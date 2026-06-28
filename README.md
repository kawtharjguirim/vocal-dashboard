# Assistant vocal — Dashboard

Un dashboard personnel avec assistant vocal bidirectionnel (STT + TTS), données météo en direct, et agenda Google Calendar réel.

## Structure du projet

```
vocal-dashboard/
├── backend/
│   ├── main.py              # FastAPI — OAuth Google, Calendar, météo, streaming
│   ├── google_token.json    # Token OAuth Google (généré automatiquement)
│   ├── .env                 # Variables d'environnement (à créer)
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── index.html
│   ├── vite.config.js       # proxy /api → localhost:8000
│   ├── package.json
│   └── src/
│       ├── App.jsx           # Layout principal + bouton OAuth Google Calendar
│       ├── index.css         # Design system — thème été (soleil/océan/corail/citron)
│       ├── main.jsx
│       ├── components/
│       │   ├── WeatherCard.jsx      # Météo OpenWeatherMap en direct
│       │   ├── AgendaCard.jsx       # Agenda Google Calendar réel
│       │   ├── StatsCard.jsx        # Stats du jour
│       │   └── VoiceAssistant.jsx   # STT + TTS + streaming
│       ├── hooks/
│       │   └── useSpeech.js         # Groq Whisper (STT) + Web Speech API (TTS)
│       └── services/
│           └── api.js               # fetch + SSE streaming + auth Google
└── .env.example
```

## Installation

### 1. Variables d'environnement

```bash
cp .env.example .env
# Remplir les clés suivantes :
```

```env
# Météo (OpenWeatherMap — gratuit)
OPENWEATHER_API_KEY=ta_cle_ici
WEATHER_CITY=Sfax

# Google OAuth (depuis Google Cloud Console)
GOOGLE_CLIENT_ID=...apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-...
GOOGLE_REDIRECT_URI=http://localhost:8000/api/auth/google/callback

# Groq (STT Whisper + LLM)
GROQ_API_KEY=ta_cle_groq
```

### 2. Backend (Python 3.11+)

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows : venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

→ API disponible sur http://localhost:8000  
→ Docs interactives : http://localhost:8000/docs

### 3. Frontend (Node 18+)

```bash
cd frontend
npm install
npm run dev
```

→ Dashboard sur http://localhost:5173

## Utilisation

1. Ouvrir http://localhost:5173 dans **Chrome** (requis pour Web Speech API)
2. Cliquer **"Connecter Google Calendar"** en haut à droite pour autoriser l'accès à ton agenda
3. Les événements du jour apparaissent automatiquement dans la carte Agenda
4. Cliquer sur le bouton micro et parler, ou taper une commande dans le champ texte
5. Cliquer **"🌴 Résumé du jour"** pour un briefing vocal automatique

## Routes API

| Méthode | Route | Description |
|---------|-------|-------------|
| GET | `/api/dashboard-data` | Météo + agenda Google Calendar + stats |
| GET | `/api/auth/google` | Démarrer le flux OAuth Google |
| GET | `/api/auth/google/callback` | Callback OAuth — reçoit et stocke le token |
| GET | `/api/auth/google/status` | Vérifie si Google Calendar est connecté |
| POST | `/api/transcribe` | Audio → texte via Groq Whisper |
| POST | `/api/chat` | Commande texte → réponse LLM |

## Google Calendar — configuration OAuth

1. Aller sur [console.cloud.google.com](https://console.cloud.google.com)
2. Créer un projet → activer **Google Calendar API**
3. Google Auth Platform → configurer l'écran de consentement (External)
4. Ajouter ton adresse Gmail comme **utilisateur test**
5. Créer un identifiant OAuth → type **Application Web**
6. Ajouter l'URI de redirection : `http://localhost:8000/api/auth/google/callback`
7. Copier Client ID et Client Secret dans `.env`

> Le token OAuth est sauvegardé dans `backend/google_token.json` et rafraîchi automatiquement — tu n'as à autoriser qu'une seule fois.

## Thème

Le dashboard utilise un design **"Été"** — palette soleil / océan / corail / citron définie dans `index.css` via des variables CSS. Les variables principales :

```css
--sun: #f59e0b      /* Jaune soleil  */
--ocean: #0891b2    /* Bleu océan    */
--coral: #f97316    /* Corail        */
--lime: #65a30d     /* Citron vert   */


<img width="1730" height="911" alt="image" src="https://github.com/user-attachments/assets/630bb6c3-3634-4bdd-ac51-e19ee20afd96" />


## Ajouter des données réelles

**Stats GitHub** : appeler l'API GitHub REST (`/users/{user}/events`) pour les commits réels.  
**Emails** : connecter Gmail API (même flux OAuth, ajouter le scope `gmail.readonly`).  
**Tâches** : intégrer Todoist, Notion ou Trello via leurs APIs respectives.  
**TTS amélioré** : remplacer `useSpeechSynthesis` dans `useSpeech.js` par ElevenLabs pour une voix plus naturelle.
