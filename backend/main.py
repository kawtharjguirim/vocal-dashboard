import os, json, time, httpx
from datetime import datetime, timezone
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.responses import RedirectResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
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

# ─── Config OAuth Google ───────────────────────────────────────────────────────
GOOGLE_CLIENT_ID     = os.getenv("GOOGLE_CLIENT_ID", "413847921350-1hs05ct38e0n8o68gf1ufvlc1qumnofc.apps.googleusercontent.com")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET", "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")
GOOGLE_REDIRECT_URI  = os.getenv("GOOGLE_REDIRECT_URI", "http://localhost:8000/api/auth/google/callback")
TOKEN_FILE           = Path("google_token.json")
SCOPES               = "https://www.googleapis.com/auth/calendar.readonly"

# ─── Gestion du token ─────────────────────────────────────────────────────────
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

# ─── Lecture Google Calendar ───────────────────────────────────────────────────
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
            # Durée approximative si pas d'end
            end_str = ev.get("end", {}).get("dateTime") or ev.get("end", {}).get("date")
            dur = 60
            if end_str:
                end_dt = datetime.fromisoformat(end_str.replace("Z", "+00:00")).astimezone()
                dur = max(15, int((end_dt - local).total_seconds() / 60))
        except Exception:
            continue
        events.append({
            "time": t_str,
            "title": ev.get("summary", "Sans titre"),
            "duration": dur,
        })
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

# ─── Route principale dashboard ───────────────────────────────────────────────
@app.get("/api/dashboard-data")
async def dashboard_data():
    weather = await fetch_weather()
    agenda  = await fetch_calendar_events()
    stats   = {
        "tasks_done": 5, "tasks_total": 9,
        "focus_hours": 3.5, "commits": 4, "emails_unread": 12,
    }
    return {"weather": weather, "agenda": agenda, "stats": stats}

# ─── Transcription (Groq Whisper) ─────────────────────────────────────────────
@app.post("/api/transcribe")
async def transcribe():
    return {"text": ""}

# ─── Chat ─────────────────────────────────────────────────────────────────────
@app.post("/api/chat")
async def chat():
    return {"response": ""}
