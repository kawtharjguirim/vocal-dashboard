import os, json, time, httpx
from datetime import datetime, timezone
from pathlib import Path
from fastapi import FastAPI, HTTPException, UploadFile, File, Request
from fastapi.responses import RedirectResponse, StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Config ───────────────────────────────────────────────────────────────────
GOOGLE_CLIENT_ID     = os.getenv("GOOGLE_CLIENT_ID", "413847921350-1hs05ct38e0n8o68gf1ufvlc1qumnofc.apps.googleusercontent.com")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET", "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")
GOOGLE_REDIRECT_URI  = os.getenv("GOOGLE_REDIRECT_URI", "http://localhost:8000/api/auth/google/callback")
TOKEN_FILE           = Path("google_token.json")
SCOPES               = "https://www.googleapis.com/auth/calendar.readonly"
GROQ_API_KEY         = os.getenv("GROQ_API_KEY", "")
ANTHROPIC_API_KEY    = os.getenv("ANTHROPIC_API_KEY", "")

# ─── Gestion du token Google ──────────────────────────────────────────────────
def load_token() -> dict | None:
    if TOKEN_FILE.exists():
        return json.loads(TOKEN_FILE.read_text())
    return None

def save_token(token: dict):
    TOKEN_FILE.write_text(json.dumps(token))

async def refresh_token(token: dict) -> dict | None:
    async with httpx.AsyncClient() as c:
        r = await c.post("https://oauth2.googleapis.com/token", data={
            "client_id": GOOGLE_CLIENT_ID,
            "client_secret": GOOGLE_CLIENT_SECRET,
            "refresh_token": token.get("refresh_token"),
            "grant_type": "refresh_token",
        })
    if r.status_code != 200:
        return None
    new = r.json()
    token["access_token"] = new["access_token"]
    token["expires_at"] = time.time() + new.get("expires_in", 3600)
    save_token(token)
    return token

async def get_valid_token() -> dict | None:
    token = load_token()
    if not token:
        return None
    if time.time() > token.get("expires_at", 0) - 60:
        token = await refresh_token(token)
    return token

# ─── Routes OAuth ─────────────────────────────────────────────────────────────
@app.get("/api/auth/google")
def start_oauth():
    url = (
        f"https://accounts.google.com/o/oauth2/v2/auth"
        f"?client_id={GOOGLE_CLIENT_ID}"
        f"&redirect_uri={GOOGLE_REDIRECT_URI}"
        f"&response_type=code"
        f"&scope={SCOPES}"
        f"&access_type=offline"
        f"&prompt=consent"
    )
    return RedirectResponse(url)

@app.get("/api/auth/google/callback")
async def oauth_callback(code: str):
    async with httpx.AsyncClient() as c:
        r = await c.post("https://oauth2.googleapis.com/token", data={
            "code": code,
            "client_id": GOOGLE_CLIENT_ID,
            "client_secret": GOOGLE_CLIENT_SECRET,
            "redirect_uri": GOOGLE_REDIRECT_URI,
            "grant_type": "authorization_code",
        })
    if r.status_code != 200:
        raise HTTPException(400, f"Erreur token Google : {r.text}")
    token = r.json()
    token["expires_at"] = time.time() + token.get("expires_in", 3600)
    save_token(token)
    return RedirectResponse("http://localhost:5173?google_auth=success")

@app.get("/api/auth/google/status")
async def google_status():
    token = await get_valid_token()
    return {"connected": token is not None}

# ─── Google Calendar ──────────────────────────────────────────────────────────
async def fetch_calendar_events() -> list:
    token = await get_valid_token()
    if not token:
        return get_mock_agenda()
    now = datetime.now(timezone.utc)
    day_start = now.replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
    day_end   = now.replace(hour=23, minute=59, second=59, microsecond=0).isoformat()
    async with httpx.AsyncClient() as c:
        r = await c.get(
            "https://www.googleapis.com/calendar/v3/calendars/primary/events",
            headers={"Authorization": f"Bearer {token['access_token']}"},
            params={
                "timeMin": day_start, "timeMax": day_end,
                "singleEvents": "true", "orderBy": "startTime",
                "maxResults": 10,
            }
        )
    if r.status_code != 200:
        return get_mock_agenda()
    items = r.json().get("items", [])
    events = []
    for ev in items:
        start = ev.get("start", {})
        dt_str = start.get("dateTime") or start.get("date")
        if not dt_str:
            continue
        try:
            dt = datetime.fromisoformat(dt_str.replace("Z", "+00:00"))
            local = dt.astimezone()
            t_str = local.strftime("%H:%M")
            end_str = ev.get("end", {}).get("dateTime") or ev.get("end", {}).get("date")
            dur = 60
            if end_str:
                end_dt = datetime.fromisoformat(end_str.replace("Z", "+00:00")).astimezone()
                dur = max(15, int((end_dt - local).total_seconds() / 60))
        except Exception:
            continue
        events.append({"time": t_str, "title": ev.get("summary", "Sans titre"), "duration": dur})
    return events if events else get_mock_agenda()

# ─── Météo ────────────────────────────────────────────────────────────────────
async def fetch_weather():
    api_key = os.getenv("OPENWEATHER_API_KEY", "")
    city    = os.getenv("WEATHER_CITY", "Sfax")
    if not api_key:
        return {"city": city, "temp": 27, "feels_like": 29, "description": "Ciel dégagé", "humidity": 55, "wind": 12, "uv": 9}
    async with httpx.AsyncClient() as c:
        r = await c.get(
            "https://api.openweathermap.org/data/2.5/weather",
            params={"q": city, "appid": api_key, "units": "metric", "lang": "fr"},
            timeout=5,
        )
    if r.status_code != 200:
        return {"city": city, "temp": "--", "feels_like": "--", "description": "Météo indisponible", "humidity": "--", "wind": "--"}
    d = r.json()
    return {
        "city": d["name"],
        "temp": round(d["main"]["temp"]),
        "feels_like": round(d["main"]["feels_like"]),
        "description": d["weather"][0]["description"].capitalize(),
        "humidity": d["main"]["humidity"],
        "wind": round(d["wind"]["speed"] * 3.6),
    }

def get_mock_agenda():
    return [
        {"time": "09:00", "title": "Stand-up équipe", "duration": 30},
        {"time": "11:00", "title": "Review PR backend", "duration": 60},
        {"time": "14:30", "title": "Démo client", "duration": 90},
        {"time": "17:00", "title": "Retrospective sprint", "duration": 45},
    ]

# ─── Dashboard ────────────────────────────────────────────────────────────────
@app.get("/api/dashboard-data")
async def dashboard_data():
    weather = await fetch_weather()
    agenda  = await fetch_calendar_events()
    stats   = {
        "tasks_done": 5, "tasks_total": 9,
        "focus_hours": 3.5, "commits": 4, "emails_unread": 12,
    }
    return {"weather": weather, "agenda": agenda, "stats": stats}

# ─── Transcription Groq Whisper ───────────────────────────────────────────────
@app.post("/api/transcribe")
async def transcribe(file: UploadFile = File(...)):
    if not GROQ_API_KEY:
        raise HTTPException(500, "GROQ_API_KEY manquante dans .env")
    audio_bytes = await file.read()
    async with httpx.AsyncClient(timeout=30) as c:
        r = await c.post(
            "https://api.groq.com/openai/v1/audio/transcriptions",
            headers={"Authorization": f"Bearer {GROQ_API_KEY}"},
            files={"file": (file.filename or "audio.webm", audio_bytes, file.content_type or "audio/webm")},
            data={"model": "whisper-large-v3", "language": "fr"},
        )
    if r.status_code != 200:
        raise HTTPException(500, f"Erreur Groq : {r.text}")
    return {"text": r.json().get("text", "")}

# ─── Chat avec streaming ──────────────────────────────────────────────────────
class ChatRequest(BaseModel):
    message: str

@app.post("/api/chat")
async def chat(req: ChatRequest):
    if not GROQ_API_KEY:
        raise HTTPException(500, "GROQ_API_KEY manquante dans .env")

    # Récupérer le contexte du dashboard
    weather = await fetch_weather()
    agenda = await fetch_calendar_events()
    now = datetime.now().strftime("%A %d %B %Y, %H:%M")

    agenda_text = "\n".join(
        f"- {ev['time']} : {ev['title']} ({ev['duration']} min)" for ev in agenda
    ) or "Aucun événement aujourd'hui."

    system_prompt = f"""Tu es un assistant personnel vocal en français. Réponds de façon concise et naturelle.

Voici les données actuelles du dashboard de l'utilisateur :

📅 Date et heure : {now}
🌤️ Météo ({weather['city']}) : {weather['temp']}°C, ressenti {weather['feels_like']}°C, {weather['description']}, humidité {weather['humidity']}%, vent {weather['wind']} km/h

📋 Agenda du jour :
{agenda_text}

📊 Stats du jour :
- Tâches : 5/9 complétées (56%)
- Focus : 3.5h
- Commits GitHub : 4
- Emails non lus : 12

Utilise ces informations pour répondre aux questions de l'utilisateur sur sa journée."""

    async def generate():
        async with httpx.AsyncClient(timeout=60) as c:
            async with c.stream(
                "POST",
                "https://api.groq.com/openai/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {GROQ_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": "llama-3.1-8b-instant",
                    "max_tokens": 1024,
                    "stream": True,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": req.message},
                    ],
                },
            ) as resp:
                async for line in resp.aiter_lines():
                    if not line.startswith("data: "):
                        continue
                    data = line[6:].strip()
                    if data == "[DONE]":
                        yield "data: [DONE]\n\n"
                        return
                    try:
                        event = json.loads(data)
                        text = event["choices"][0]["delta"].get("content", "")
                        if text:
                            yield f"data: {json.dumps({'text': text})}\n\n"
                    except Exception:
                        pass
        yield "data: [DONE]\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")
