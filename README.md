# ShifaCare Family Clinic — AI Appointment Assistant

Patients book, reschedule and cancel appointments by chatting in plain English or Roman Urdu.
**The AI only understands the request. The backend and database check every rule and save changes — and only after the patient confirms.**

| | |
|---|---|
| **Team** | Outlier |
| **University** | University of Lahore |
| **Members** | Solo team (one member covering all four roles) |
| **Live demo** | https://shifacare-clinic-lyart.vercel.app |
| **Landing page** | https://shifacare-clinic-lyart.vercel.app/landing.html |
| **Demo video** | https://drive.google.com/file/d/1yrVJzaAb1t5u6KIwmzm5t9AWx6w3JogR/view?usp=sharing |
| **Repository** | https://github.com/shahidbnriaz/shifacare-clinic |

📅 **Clinic date:** Tue 15 Dec 2026, 09:00 (Asia/Karachi), set once in `CLINIC_TODAY` / `CLINIC_NOW_TIME`

---

## Demo logins

Password for every account: **`Demo123!`** (the login page also has one-click buttons)

| Email | Role | Starts with |
|---|---|---|
| reception@shifacare.example | Reception (admin) | Sees everything · **Reset demo data** |
| bilal@shifacare.example | Patient — Bilal Hassan | Dr. Nadia · Thu 17 Dec 11:00 |
| usama@shifacare.example | Patient — Usama Tariq | Dr. Kashif · Wed 16 Dec 16:00 |
| rabia@shifacare.example | Patient — Rabia Anwar | Dr. Amna · Thu 17 Dec 11:00 (for her child) |
| hira@shifacare.example | Patient — Hira Siddiqui | No appointments |
| nadia@ / kashif@ / amna@shifacare.example | Doctors (bonus) | Own schedule, read-only |

## Doctors and rules

| Doctor | Speciality | Days | Hours (last slot) |
|---|---|---|---|
| Dr. Nadia Rehman | General Physician | Mon – Fri | 10:00 – 13:00 (12:30) |
| Dr. Kashif Mir | Dentist | Mon, Wed, Fri | 15:00 – 18:00 (17:30) |
| Dr. Amna Farooq | Paediatrician | Tue, Thu | 11:00 – 14:00 (13:30) |

30-minute slots · closed Saturday and Sunday · "tomorrow / kal", "parson", "Friday", "next Monday" are all worked out from the clinic date.

---

## Screens

1. **Login** — branded welcome page, doctors and hours, one-click demo accounts.
2. **Patient** — chat assistant with live progress messages, confirmation cards (old → new), nearest-free-slot buttons and quick replies; **My appointments** panel with the next appointment highlighted, updated the moment a change is confirmed; doctors panel with working days.
3. **Reception** — all appointments with patient, doctor, date, time, status; filter by doctor (colour pills), date and status; **change history** per appointment ("Rescheduled from Thu 17 Dec 11:00 to Fri 18 Dec 11:00 by patient (Bilal Hassan)"); **day schedule** grid showing every slot as free or booked; **Reset demo data**.
4. **Doctor** (bonus) — the same dashboard limited to the doctor's own appointments.

## How each requirement is met

| Requirement | Where it is enforced |
|---|---|
| Never double-book a doctor | `checkSlot()` before proposing **and again** before saving, plus a database `UNIQUE(doctor_id, date, time) WHERE status='BOOKED'` index — two patients confirming at the same moment cannot both win |
| Never change anything without confirmation | AI tools can only create a **pending action** (a confirmation card). Data changes only in `confirmAction()` — after the **Confirm** button, or a clear "yes / haan" in a *later* message (a confirm in the same turn as the proposal is refused by the backend) |
| Never book outside working hours | `checkSlot()`: valid date, not weekend, doctor's working day, on the 30-minute grid, inside hours (last slot 30 min before closing), not in the past |
| Never show one patient's data to another | Every query uses the patient id from the signed login token — never a name from the AI. The AI only ever receives the current patient's appointments. Reception endpoints return 403 to patients |
| AI only decides; backend checks and saves | The model picks a tool and arguments; `backend/src/clinic.js` does all checking and writing |
| Clear loading messages | The chat streams each step while it runs: *"Checking Dr. Nadia's availability on Friday 18 December at 11:00…"* |
| Double booking → offer alternatives | Failed checks return the nearest **real** free slots from the database (same day first, then next working days) as tap-able buttons |
| Emergency | Phrases like chest pain / can't breathe are caught **before** the AI: "Call 1122 or go to the nearest emergency department now", nothing is booked |
| Chat remembers the conversation | Messages are stored per patient; follow-ups like "Yes", "11:30 is fine", "No, leave it" work |
| Data survives refresh | Stored in a database (SQLite locally, hosted Turso/libSQL in production) |
| AI service fails | The patient sees "the assistant is not responding… nothing was changed" — no partial changes |

## How a request flows

```mermaid
sequenceDiagram
    participant P as Patient (chat)
    participant API as Backend (Express)
    participant AI as LLM (Claude via OpenRouter)
    participant DB as Database
    P->>API: "Parson busy hoon, Friday kar do"
    API->>AI: request + calendar + patient's own appointments + tools
    AI->>API: propose_reschedule(appointment 1, 2026-12-18, 11:00)
    API-->>P: progress "Checking Dr. Nadia's availability on Friday 18 December…"
    API->>DB: check day, hours, slot free, no clash
    API->>DB: save PENDING action (no appointment change)
    API-->>P: confirmation card: Thu 17 Dec 11:00 → Fri 18 Dec 11:00
    P->>API: presses Confirm
    API->>DB: re-check all rules, update appointment + change log (one atomic batch)
    API-->>P: "Done!" — My appointments updates
```

**AI tools** (`backend/src/assistant.js`): `list_doctors`, `get_my_appointments`, `get_available_slots`, `propose_booking`, `propose_reschedule`, `propose_cancel`, `confirm_pending_action`, `cancel_pending_action`.
The system prompt gives the model a 3-week calendar from the clinic date (with "kal", "parson", weekday names), doctor routing (dentist → Dr. Kashif, child → Dr. Amna) and Roman Urdu vocabulary.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4 |
| Backend | Node.js, Express 5, JWT auth, bcrypt |
| Database | libSQL — SQLite file locally, Turso in production |
| AI | Claude Sonnet 5.5 via OpenRouter, tool calling |
| Hosting | Vercel (static frontend + serverless API) |

## Project structure

```
backend/src/
  config.js      clinic name + CLINIC_TODAY / CLINIC_NOW_TIME (single source of the demo date)
  db.js          schema, seed data, resetDemo()
  clinic.js      all scheduling rules, proposals, confirm/cancel
  assistant.js   AI prompt, tools, progress messages, emergency guard
  auth.js        login, role checks
  app.js         API routes;  server.js runs it locally
api/index.js     Vercel serverless entry
frontend/src/
  components/    Login, Header, Chat, ConfirmCard, MyAppointments, PatientView, ReceptionView
```

## Run locally

```bash
# .env in the project root
OPENROUTER_API_KEY=sk-or-...
CLINIC_TODAY=2026-12-15
CLINIC_NOW_TIME=09:00

npm run install:all
npm run dev        # web http://localhost:5173 · API http://localhost:4000
```

## Environment variables

| Name | Required | Purpose |
|---|---|---|
| `OPENROUTER_API_KEY` | yes | AI model access (OpenRouter) |
| `OPENROUTER_MODEL` | no | Model id, default `anthropic/claude-sonnet-5.5` |
| `JWT_SECRET` | yes | Signs login tokens |
| `CLINIC_TODAY` | yes | Fixed clinic date, `2026-12-15` |
| `CLINIC_NOW_TIME` | yes | Fixed clinic time, `09:00` |
| `TURSO_DATABASE_URL` | production | Hosted database URL (added by the Vercel Turso integration) |
| `TURSO_AUTH_TOKEN` | production | Hosted database token (added by the Vercel Turso integration) |
| `PORT` | no | Local API port, default `4000` |

Only `.env.example` with empty placeholders is committed. Real values live in `.env` (git-ignored) and in Vercel's settings.

## Deploy (Vercel)

Import the repo → preset **Other** (settings come from `vercel.json`) → add `OPENROUTER_API_KEY`, `CLINIC_TODAY`, `CLINIC_NOW_TIME`, `JWT_SECRET` → Storage → **Turso** (adds `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`) → redeploy.
The database creates its tables and demo data on first request.

## Team roles

Team Outlier is a solo team: one member delivered all four roles.

| Role | Delivered |
|---|---|
| M1 Frontend / UI | Login, patient chat + My appointments, reception dashboard, day schedule, responsive layout |
| M2 Backend | Express API, database schema, rule engine, JWT auth, reset, change log |
| M3 AI / Integration | Tool-calling assistant, prompt with date resolution and Roman Urdu, streamed progress, emergency guard |
| M4 Product / Full-stack | End-to-end flow, automated judge-scenario tests, deployment, demo script |

## Known limitations (MVP)

- No real clock: the clinic date is fixed by design so every judge sees the same situation.
- No sign-up, password reset or notifications (not required for the MVP).
- One AI provider at a time (OpenRouter); if it is down, the chat says so and nothing changes.

See [DEMO_SCRIPT.md](DEMO_SCRIPT.md) for the presentation walkthrough.
