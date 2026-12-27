# PaisaWise

A personal finance management platform with a React dashboard, FastAPI backend, MongoDB storage, spending forecasts, and an OpenAI-compatible AI financial assistant.

## Run the frontend

```powershell
cd frontend
npm install
npm run dev
```

## Run the backend

Requires Python 3.12+ and Docker (for MongoDB):

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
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
is unavailable. The email is sent in the background: the signup flow reports when
SMTP is not configured, and later delivery failures are written to the backend
log. For local testing, use a local SMTP catcher such as Mailpit.

## AI assistant setup

The AI assistant uses an OpenAI-compatible chat-completions endpoint. Ollama can run locally:

```bash
ollama pull qwen2.5:3b
ollama serve
```

Copy `backend/.env.example` to `backend/.env` and configure:

```env
AI_BASE_URL=http://localhost:11434/v1
AI_MODEL=qwen2.5:3b
AI_API_KEY=
AI_TIMEOUT_SECONDS=45
```

For a hosted OpenAI-compatible provider, set its chat-completions base URL, model name, and API key. The backend does not expose the provider key to the browser.

## Runtime configuration

- Set `JWT_SECRET_KEY` to a unique random value of at least 32 characters in production.
- Set `CORS_ALLOWED_ORIGINS` to a comma-separated list of trusted frontend origins.
- `USD_TO_PKR_RATE` is a configurable conversion rate used when recording transactions. Its default remains 280 for backward compatibility; update it deliberately. It is not a live market quote.
- The authenticated AI endpoint is `POST /api/v1/assistant/ask`.
- The spending forecast endpoint is `GET /api/v1/analytics/forecast`. It fits a least-squares linear regression once at least four completed months of expense history exist, and falls back to a simple moving average for shorter histories.
- Download a user's transaction history from `GET /api/v1/reports/transactions.csv`.

## Checks and tests

From `backend`:

```powershell
ruff check app tests
pytest
```

From `frontend`:

```powershell
npm run lint
npm run build
```
