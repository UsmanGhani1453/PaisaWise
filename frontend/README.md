# PaisaWise Frontend

React 19 + TypeScript + Vite dashboard for PaisaWise.

## Scripts

```powershell
npm install
npm run dev      # Start Vite dev server on http://localhost:5173
npm run lint     # Run oxlint
npm run build    # Type-check and build production bundle
npm run preview  # Preview the production build locally
```

Configure `VITE_API_BASE_URL` in `.env` (copy from `.env.example`) if the FastAPI backend is not running at `http://localhost:8000/api/v1`.
