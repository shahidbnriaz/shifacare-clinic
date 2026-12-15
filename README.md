# ShifaCare Family Clinic — AI booking assistant (MVP)

Patients chat in English or Roman Urdu to book, reschedule or cancel. The AI only **understands** the request and picks a tool;
**the backend and database** check availability, enforce the rules and save changes — and only after the patient confirms.

## Run locally
1. `.env` in the project root: `OPENROUTER_API_KEY=...`, `CLINIC_TODAY=2026-12-15`, `CLINIC_NOW_TIME=09:00`
2. `npm run install:all` then `npm run dev` → web http://localhost:5173, API http://localhost:4000
   (or `npm run build && npm start` → everything on http://localhost:4000)

## Demo logins (password `Demo123!`)
reception@ · bilal@ · usama@ · rabia@ · hira@ · nadia@ · kashif@ · amna@ — all `@shifacare.example`

## How the rules are enforced (backend, not AI)
- `backend/src/clinic.js` → `checkSlot()`: valid date, not weekend, doctor's working day, 30-minute slot, inside hours
  (last slot 30 min before closing), not in the past (clinic date), slot free, patient not double-booked. Runs when proposing **and again** when saving.
- Database: `UNIQUE(doctor_id, date, time) WHERE status='BOOKED'` — two patients can never hold the same slot.
- AI tools only create a *pending action* (confirmation card). Saving happens in `confirmAction()` after Confirm (button or a clear "yes" in a later message).
- Every tool uses the logged-in patient from the JWT; the AI never sees other patients' data.
- Emergency phrases are caught before the AI → "call 1122".
- Clinic date lives only in `CLINIC_TODAY` / `CLINIC_NOW_TIME` (`backend/src/config.js`).

## Features
- Live progress messages while the assistant works (streamed), confirm/cancel cards, nearest free slots as buttons
- Reception: all appointments with filters, change history, day schedule grid, **Reset demo data**
- Doctor logins (bonus): own schedule
- Roman Urdu requests; chat history saved in SQLite

## Deploy (Render)
Push to GitHub → Render → New → Blueprint (uses `render.yaml`) → set `OPENROUTER_API_KEY`.
