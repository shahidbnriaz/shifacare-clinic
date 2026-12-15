# Hackathon MVP

## Run
1. Put your API key in `.env` (`OPENROUTER_API_KEY=...` with `AI_PROVIDER=openrouter`; model via `OPENROUTER_MODEL`, default `anthropic/claude-sonnet-5.5`).
2. `npm run dev` — starts API on http://localhost:4000 and web on http://localhost:5173

## Stack
- **Frontend:** React + Vite + Tailwind (`frontend/`)
- **Backend:** Express + Node built-in SQLite + JWT auth (`backend/`)
- **AI:** `backend/src/ai.js` → `askJSON(prompt, jsonSchema)` returns structured JSON (OpenRouter, Claude or Gemini)

## API
- `GET /api/health`
- `POST /api/auth/register` · `POST /api/auth/login` · `GET /api/auth/me`
- `POST /api/ai/test`
