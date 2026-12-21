# Meal Mitra

**Topic:** Food Reduction and Expiry System Management  
**Project Type:** Community Project

## Project Team
- Suhas S. Holla
- Uday Gouda Patil
- Shantesh
- Sujay S. Shetty

---

## Overview

Meal Mitra is a lightweight, responsive, accessible frontend built strictly with **HTML, CSS, Vanilla JavaScript (ES Modules), and Chart.js** — zero build step and zero framework dependencies. It provides a complete interface for kitchens, NGOs/community partners, volunteers/drivers, and administrators across all **23 planned feature areas**.

### Design & Trust Principles
- **Forest green, warm off-white, muted mint, amber/red alerts** — statuses always use color + text + inline SVG icons.
- **No fake claims:** Demo AI insights, forecasts, scenario comparisons, simulated routes, and offline QR placeholders are explicitly labelled.
- **No fake QR codes:** When the Python/FastAPI QR generation endpoint is unavailable, the UI shows an unavailable/demo badge and Batch ID instead of drawing a fake QR image.
- **Human-in-the-loop:** Consequential rescue transitions, food-safety checks, partner matches, and disposal pathways require explicit human confirmation.
- **Honest measurement:** The Impact Ledger (#11) keeps **Predicted**, **Measured**, **Donated**, **Collected**, **Recipient-confirmed**, and **Estimated environmental impact** strictly separate and never merges them into a single total.
- **Demo role preview ≠ authentication:** Role switching only previews role-focused UI navigation. Production authorization must be enforced by the FastAPI backend.

---

## How to Run Locally

Because the app uses ES Modules (`type="module"`), serve it over HTTP rather than opening `index.html` directly via `file://`:

### Option 1: Python (recommended)
```powershell
python -m http.server 5173
```
Then open <http://localhost:5173> in your browser.

### Option 2: Node (`npx serve`)
```powershell
npx serve . -l 5173
```

---

## Live Backend vs Local Demo Mode

No backend directory or FastAPI server was present in this workspace when the frontend was built, so Meal Mitra starts in **Local Demo Mode** using browser `localStorage`:

| Area | Local Demo Mode | Requires FastAPI Backend |
|---|---|---|
| All 10 workspaces & 23 feature screens | Fully usable & persisted in `localStorage` | Syncs with Firestore via FastAPI |
| Waste logs (#14), Inventory & Expiry (#13), Events (#17), Pathways (#10), Incidents (#21) | Full CRUD, filters, CSV export | Shared multi-user persistence |
| AI Food Waste Detective (#1) & Prep Optimiser (#2) | Rule-based demo insights / illustrative formulas | Gemini / ML endpoints |
| Digital Food Passport QR (#4) | Shows Batch ID + "QR unavailable in demo mode" | `GET /api/batches/{id}/qr` (Python QR PNG/SVG) |
| Rescue Task Board (#18), Matches (#6), Routes (#7), Volunteers (#19) | Simulated transitions, rule-based matches, simulated route estimates | Real partner/volunteer dispatch & mapping API |
| Impact Ledger (#11) | 6 separate categories + CSV export + Chart.js | Verified server-side audit log |
| Role Preview & Multi-Site (#23) | Preview switcher in UI | Auth tokens + RBAC enforced by FastAPI |
| Multilingual EN/ಕನ್ನಡ & Low-Bandwidth (#22) | Active client-side (`html[lang]`, flat SVG chart mode) | Optional server-stored user preference |

> **Charts:** Chart.js 4.4.7 loads via CDN for interactive charts. If Chart.js cannot load (offline) or **Low-Bandwidth Mode** is enabled, `js/components/charts.js` automatically falls back to built-in labeled inline SVG charts.

---

## Documented FastAPI API Contract (Ready to Connect)

Configure the API base URL in `js/config.js` or inside **Settings → FastAPI Backend Connection**. Never put Gemini API keys or Firebase service credentials in frontend code.

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/health` | `GET` | Health probe → `{ "status": "ok", "version": "1.0.0" }` |
| `/api/auth/me` | `GET` | Authenticated profile, role, and permitted `siteIds` |
| `/api/sites` | `GET` | List sites permitted for the current user |
| `/api/waste-logs` | `GET/POST/PUT/DELETE` | Manage measured waste logs (`dish, category, quantity, unit, reason, date, siteId, prepared, mealsServed, notes`) |
| `/api/inventory` | `GET/POST/PUT/DELETE` | Manage inventory items & expiry dates |
| `/api/insights/waste` | `GET` | Server/AI recurring pattern analysis from saved waste logs |
| `/api/predictions/prep` | `POST` | Request `{ siteId, serviceDate, menuItem, expectedAttendance, showupPct, bufferPct, contextNotes }` → `{ recommended_portions, notes }` |
| `/api/experiments` | `GET/POST/PUT/DELETE` | Baseline vs post-intervention records |
| `/api/purchase-plans` | `GET/POST/PUT/DELETE` | Ingredient stock & purchase plans |
| `/api/events` | `GET/POST/PUT/DELETE` | Community event pre-plans |
| `/api/batches` | `GET/POST/PUT/DELETE` | Digital Food Passport batch records |
| `/api/batches/{id}/qr` | `GET` | Returns Python-generated QR image (`image/png`, `image/svg+xml`, or `{ "qr_data_url": "..." }`) |
| `/api/rescue-requests` | `GET/POST/PATCH/DELETE` | Rescue tasks across all 9 stages with audit trail |
| `/api/rescue/matches` | `POST` | Transparent NGO match suggestions for a rescue request |
| `/api/exchanges` | `GET/POST/PATCH/DELETE` | Inter-kitchen ingredient exchange listings |
| `/api/partners` | `GET/POST/PUT/DELETE` | Partner profiles with `Profile entered` / `Review pending` / `Profile reviewed` |
| `/api/volunteers` | `GET/POST/PUT/DELETE` | Volunteer/driver profiles & availability |
| `/api/incidents` | `GET/POST/PUT/DELETE` | Batch-linked incident & alert records |
| `/api/pathways` | `GET/POST/DELETE` | Non-rescuable surplus pathway records |
| `/api/impact-ledger` | `GET/POST/DELETE` | Separate records by category (`predicted`, `measured`, `donated`, `collected`, `recipient_confirmed`, `estimated_env`) |

---

## File Structure

```text
meal-mitra/
├── index.html
├── css/
│   └── styles.css
├── js/
│   ├── app.js               # Shell, navigation, top bar, search, notifications, router bootstrap
│   ├── config.js            # Central configuration, team names, roles, stages, categories
│   ├── router.js            # Hash router + deep links (#/feature/1 .. #/feature/23)
│   ├── state.js             # Reactive state store, expiry logic, safety flags, detective rules, matching
│   ├── services/
│   │   ├── api.js           # FastAPI client with timeout, error handling, QR fetch, demo fallback
│   │   └── storage.js       # localStorage persistence, sample seed data, reset helpers
│   ├── i18n/
│   │   ├── index.js         # Translation helper & document lang updater
│   │   ├── en.js            # English dictionary
│   │   └── kn.js            # Kannada (ಕನ್ನಡ) dictionary
│   ├── components/
│   │   ├── icons.js         # Lightweight inline SVG icons
│   │   ├── ui.js            # Badges, notices, modals, confirm dialogs, validation, CSV/JSON export
│   │   └── charts.js        # Chart.js integration + accessible SVG fallback
│   └── pages/
│       ├── catalog.js       # All 23 Features directory
│       ├── overview.js      # Overview dashboard
│       ├── prepMenu.js      # Features #1, #2, #3, #12, #15, #16, #17
│       ├── wasteInventory.js# Features #13, #14, #10
│       ├── rescueHub.js     # Features #6, #7, #8, #9, #18, #19
│       ├── foodSafety.js    # Features #4, #5, #21
│       ├── impactReports.js # Feature #11
│       ├── partnersAdmin.js # Features #20, #23
│       ├── settings.js      # Feature #22 + API config + Reset Demo Data
│       └── about.js         # About / Team & Principles
└── README.md
```

## Backend (`backend/`)

A runnable FastAPI implementation of the contract above lives in [`backend/`](backend/README.md).

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000      # API docs: http://localhost:8000/docs
```

Then run the frontend on port 5173 and set **Settings → FastAPI Backend Connection**
to `http://localhost:8000`. Implemented tonight: `/api/health`, `/api/auth/me`,
`/api/sites`, generic CRUD for 11 collections, `POST /api/predictions/prep`
(rule + scikit-learn Ridge, advisory only), `GET /api/insights/waste` (rule-based
patterns; optional Gemini note), `POST /api/rescue/matches` (scored suggestions
requiring human confirmation), and `GET /api/batches/{id}/qr` (real Python QR PNG).
In-memory demo store by default; Firebase Firestore adapter and Gemini wrapper are
optional via `.env`. See [`STATUS_AND_PLAN.md`](STATUS_AND_PLAN.md) for the
feature-by-feature status table, demo script, and phased build plan.
