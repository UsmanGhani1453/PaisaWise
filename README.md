# PaisaWise

A personal finance management platform with a React dashboard, FastAPI backend foundation, and planned ML/LLM financial insights.

## Run the frontend

```powershell
cd frontend
npm install
npm run dev
```

## Run the backend

```powershell
cd backend
py -3.14 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
cd ..
docker compose up -d --wait mongodb
cd backend
uvicorn app.main:app --reload --port 8000
```

MongoDB stores application data in the `paisawise_mongodb_data` Docker volume,
so records persist across API and MongoDB container restarts. The database port
is bound to localhost only. Copy `backend\.env.example` to `backend\.env` to
customize settings; keep `ALLOW_IN_MEMORY_FALLBACK=false` for persistent use.
`docker compose down` stops MongoDB without removing its data volume.
If MongoDB is unavailable, the API fails at startup rather than silently
accepting data that would be lost on restart. Set the fallback flag to `true`
only for disposable local/test runs.

## Login, signup, and welcome email

The dashboard links to dedicated `/login` and `/signup` pages. New account
registration attempts to send a welcome email through SMTP. Configure
`SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, and
`SMTP_FROM_EMAIL` in `backend\.env` with your email provider's SMTP settings.
Use either `SMTP_USE_STARTTLS=true` (commonly port 587) or `SMTP_USE_SSL=true`
(commonly port 465), not both. The account is still created if email delivery
is unavailable; the signup flow will clearly report that the welcome email
could not be sent. For local testing, use a local SMTP catcher such as Mailpit.
