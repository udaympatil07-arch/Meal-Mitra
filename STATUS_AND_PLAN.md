# Meal Mitra — What Works Tonight & Backend Build Plan

**Basis:** `Meal_Mitra_Community_Project.pptx` (13 slides, 23 features) + repo `Suhas-Holla02/meal-mitra`.
**Date:** before tomorrow's community-project demonstration.

Status legend:
- ✅ **Local works** — usable screen now; data saved in the browser (`localStorage`).
- 🟡 **Demo-labelled logic** — real UI/flow, but numbers are illustrative rules or simulations; PPT slide 8 requires the label to stay visible.
- 🔌 **Backend-upgraded** — backend endpoint exists in `backend/`; becomes "Live" when the server runs and the UI is connected.

---

## 1. What the website can show tomorrow (according to the PPT)

The repo currently ships a **complete frontend prototype** (HTML + CSS + vanilla JS ES modules + Chart.js, zero build step) covering all six workflow steps and all 23 feature screens. There is **no production database or authentication yet**; records live in the browser and are clearly labelled sample/demo data. The new `backend/` FastAPI service upgrades three things tonight: the **live connection badge**, the **real QR code** (#4), and the **advisory prep prediction** (#2); matching (#6) and detective (#1) endpoints are also ready for wiring.

### PPT stack (slide 7) vs what exists

| PPT component | State tonight |
|---|---|
| Frontend — HTML, CSS, JavaScript | ✅ Built and responsive |
| Visualisation — Chart.js (+ offline SVG fallback) | ✅ Built |
| Backend — Python, FastAPI | 🔌 Scaffolded in `backend/` (runs on `:8000`) |
| AI/intelligence — scikit-learn | 🔌 Prep predictor (rule + Ridge) and detective aggregates ready |
| AI/intelligence — Gemini API | 🔌 Optional wrapper ready; needs a key; advisory only |
| Database — Firebase Firestore | 🔌 Adapter ready; in-memory demo store by default; Firestore when a service-account JSON is supplied |
| QR generation — Python QR library | ✅ Working PNG endpoint for batch passports (#4) |
| GitHub / VS Code development | ✅ Repo under Git |

### 23-feature status (slides 5–6)

| # | Feature (PPT name) | Tonight state | What upgrades it later |
|---|---|---|---|
| 1 | AI Food Waste Detective | 🟡 Rule-based local pattern view | 🔌 `GET /api/insights/waste` (rule aggregates + optional Gemini note); wire page to it |
| 2 | Predictive Prep Optimiser | 🟡 Local illustrative formula | 🔌 `POST /api/predictions/prep` (rule + scikit-learn Ridge); already called by the UI when live |
| 3 | AI Waste Experiment Lab | ✅ Baseline vs post-intervention comparison tool | Server-side `experiments` CRUD ready; statistics auditable |
| 4 | Digital Food Passport + QR | 🔌 Batch records local; QR placeholder | 🔌 Real PNG from `GET /api/batches/{id}/qr`; already called by the UI when live |
| 5 | Food Safety & Rescue Window Engine | 🟡 Human-review flagging (never auto-certifies) | Persist flagged batches/incidents server-side |
| 6 | NGO Demand Prediction & Matching | 🟡 Transparent local match suggestions | 🔌 `POST /api/rescue/matches` scoring ready; wire form; human confirmation still mandatory |
| 7 | Intelligent Rescue Logistics | 🟡 Simulated route estimates (no map API) | Real routing/maps integration after demo; UI must keep "simulated" label |
| 8 | Smart Ingredient Exchange Network | ✅ Local CRUD listings with quality notes | `exchanges` CRUD ready for multi-user sharing |
| 9 | Emergency Food Rescue Mode | ✅ Urgent draft → Needs Human Review flow | Persist `rescue-requests` with priority/emergency flags |
| 10 | Zero-Waste Pathway Selector | ✅ Pathway records + authorised-rule notes | `pathways` CRUD ready; compliance remains human-checked |
| 11 | Verified Sustainability Impact Ledger | ✅ Six separated categories + CSV export | `impact-ledger` CRUD ready; server-side audit trail |
| 12 | Digital Twin & Simulator | 🟡 Local scenario comparison (100 vs 90 portions) | Server-side scenario service later; labelled estimate |
| 13 | Smart Inventory & Expiry Tracker | ✅ CRUD + expired/today/soon alerts | `inventory` CRUD ready for shared persistence |
| 14 | Quick Waste Logging Assistant | ✅ Validated logging, filters, CSV export | `waste-logs` CRUD ready; same data trains the predictor |
| 15 | Ingredient Purchase Planner | 🟡 Illustrative stock + buffer calculation | `purchase-plans` CRUD ready; connect to demand forecast |
| 16 | Menu & Portion Insights | ✅ Derived from saved waste logs | Backed by server waste-log queries |
| 17 | Event Pre-Planning | ✅ Local event plans + draft rescue link | `events` CRUD ready |
| 18 | Rescue Task Board & Notifications | 🟡 9-stage simulated board with confirm dialogs | 🔌 `rescue-requests` CRUD + human-confirmation guard ready |
| 19 | Volunteer & Driver Management | 🟡 Profiles/availability/capacity local | `volunteers` CRUD ready; no live SMS/dispatch yet |
| 20 | Verified Partner Profiles | ✅ Review states: entered / pending / reviewed | `partners` CRUD ready; review ≠ safety certification |
| 21 | Incident & Batch Alert Manager | ✅ Local CRUD + alert feed | `incidents` CRUD ready; batch-linked records |
| 22 | Multilingual EN / ಕನ್ನಡ + low bandwidth | ✅ Active language switch + SVG chart fallback | Optional server-stored preference later |
| 23 | Multi-Site Admin Dashboard | 🟡 Local multi-site summary | RBAC enforced by backend; site-scoped queries ready |

**Bottom line for tomorrow:** demo a working **prevention → prediction → investigation → assessment → rescue → measurement** prototype with honest labels. Do **not** claim measured impact, live routing, real auth, or food-safety certification (slides 3, 8, 10 explicitly forbid those before testing).

---

## 2. Demo script (suggested order, with honest-label lines)

Start both servers (commands in section 4). Open `http://localhost:5173`.

1. **Welcome (#/welcome)** — role preview (kitchen / NGO / volunteer / admin); say "role preview only; production login comes with the backend."
2. **Overview (#/overview)** — counts from sample data; show the **sample demo data** tag.
3. **Collect — #/feature/14** (Quick Waste Log) and **#/feature/13** (Inventory expiry alerts). Log an item; show CSV export.
4. **Predict — #/feature/2** (Prep Optimiser). With backend live it shows **"Live backend prediction (advisory)"**; state "AI suggests, kitchen staff confirm portions."
5. **Investigate — #/feature/1** (Detective) and **#/feature/16** (Menu insights). Explain patterns are hypotheses for investigation, not conclusions.
6. **Assess — #/feature/5** (Safety Window flags) and **#/feature/21** (Incident report): "the system flags; a human decides safety."
7. **Rescue — #/feature/9** (Emergency request), **#/feature/6** (matches), **#/feature/18** (task board), **#/feature/19** (volunteers), **#/feature/8** (exchanges). Emphasize every consequential stage asks for explicit human confirmation; routes are simulated.
8. **Passport — #/feature/4**: with backend live show the **real QR**; say "traceability link only — not proof the food is safe."
9. **Measure — #/feature/11**: show the six ledger columns (Predicted / Measured / Donated / Collected / Recipient-confirmed / Estimated CO2e) never merged; CSV export.
10. **Access — #/feature/22** toggle ಕನ್ನಡ and low-bandwidth mode; **#/feature/23** compare sites; **#/feature/3** experiment lab and **#/feature/12** scenario simulator labelled estimates.
11. **Settings (#/settings)** — show the connected backend status and `/docs` Swagger URL as evidence of the API contract.

---

## 3. Backend: what was built and how it works now

`backend/` (FastAPI, Python 3.12) implements the README contract:

- **Store abstraction** (`app/db.py`): in-memory seeded store by default; identical interface for Firestore when `FIRESTORE_CREDENTIALS_JSON` points to a service-account JSON.
- **Prediction** (`services/predictor.py`): transparent rule baseline; scikit-learn `Ridge` adjustment when ≥8 logged services exist; always `advisory: true`.
- **Detective** (`services/detective.py`): recurring dishes, reasons, site totals; optional cautious Gemini note (`services/gemini.py`) only when `GEMINI_API_KEY` is set.
- **Matching** (`services/matching.py`): category fit + spare capacity + area; suggestions carry `requiresHumanConfirmation: true`.
- **QR** (`services/qr.py`): Python `qrcode` PNG; payload states it is not a safety proof.
- **Human guard** (`routers/rescue.py`): `Approved`, `Pickup Arranged`, `Collected`, `Recipient Confirmed`, `Cancelled` rejected without `humanConfirmedBy` (slide 8).
- **Generic CRUD** (`routers/crud.py`): 11 collections with site filtering; dedicated routers for batches/QR and rescue/matches.
- **CORS** open for local dev; all secrets (Gemini key, Firebase credentials) stay server-side.

Verified end-to-end: `/api/health`, `/api/sites`, `/api/auth/me`, prediction, insights, matches, batch QR PNG, CRUD create/list, and the 400/200 rescue guard.

### Endpoint status vs README contract

Implemented and runnable: `health`, `auth/me`, `sites`, `waste-logs`, `inventory`, `insights/waste`, `predictions/prep`, `experiments`, `purchase-plans`, `events`, `batches` + `batches/{id}/qr`, `rescue-requests`, `rescue/matches`, `exchanges`, `partners`, `volunteers`, `incidents`, `pathways`, `impact-ledger`.

**Important wiring note:** the pages still read/write `localStorage`; only the health probe, prep prediction and QR call the backend today. The CRUD endpoints are demoable through `/docs` now; page wiring is Phase B below.

---

## 4. Run it tonight (two terminals)

Terminal 1 — backend (repo root):

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000
```

Terminal 2 — frontend (repo root):

```bash
python -m http.server 5173
```

Browser: `http://localhost:5173` → **Settings → FastAPI Backend Connection** → `http://localhost:8000` → **Test connection**. Swagger: `http://localhost:8000/docs`.

Optional keys (fill `backend/.env`; leave blank for offline demo):

- `GEMINI_API_KEY=` → advisory detective narration.
- `FIRESTORE_CREDENTIALS_JSON=/abs/path/service-account.json` + `pip install -r requirements-optional.txt` → persistent Firestore.

---

## 5. Phased build plan after the demo (maps to PPT slide 9 roadmap + team roles)

| PPT phase | Backend tasks | Owner (slide 9) | Status |
|---|---|---|---|
| **1. UI + database structure** | Frontend done; store adapter done; **next:** Firestore collections with seed field names; Firebase Auth ID-token verification in FastAPI; server-enforced RBAC for sites/roles | Shantesh | 🟡 |
| **2. Data entry + inventory/logging** | CRUD endpoints ready; **next:** wire waste-logs, inventory, events, pathways, incidents pages to API; seed migration from Settings JSON export | Shantesh / Suhas | 🟡 endpoints ready |
| **3. Prediction + investigation** | Predictor + detective ready; **next:** train Ridge on real logged data; wire #1/#2/#15/#16; model version + retrain log; never label estimates as facts | Uday | 🟡 core ready |
| **4. Matching + QR + task board** | Matching, QR, rescue CRUD ready; **next:** wire #6/#18/#19/#20; partner review workflow states; notifications table; (later) real routing/dispatch, clearly marked | Shantesh | 🟡 core ready |
| **5. Impact + workflow integration** | Ledger/events CRUD ready; **next:** server audit trail with immutable entries; scenario service for #12; multi-site aggregation endpoints; event rescue drafts | Sujay | 🟡 core ready |
| **6. Testing + validation + readiness** | Guard tests; **next:** slide-10 metric endpoints (waste per meal, predicted-vs-actual accuracy, collected surplus, completion %, prevented surplus); safety-boundary test list; Kannada string review; demo runbook | Sujay | ⬜ |

### Frontend wiring checklist (Phase B, after demo)

1. `js/services/api.js` already exposes endpoints; add CRUD helper calls per collection and replace `state.mutate()` writes with POST/PUT/DELETE + refresh.
2. Add bearer token header once auth exists; `GET /api/auth/me` drives role and permitted `siteIds`.
3. Feature pages to connect in order: #14 waste-logs, #13 inventory, #11 ledger, #4 batches, #18 rescue-requests, #6 matches, #20 partners, #19 volunteers, #21 incidents, #17 events, #10 pathways, #15 purchase-plans, #3 experiments.
4. Keep every current "demo/simulated/advisory" label until the data behind it is real and tested.

### Firestore schema sketch (Phase 1)

Collection IDs equal API slugs; documents mirror the frontend seed fields:

- `waste-logs`: `siteId, date, dish, category, quantity, unit, reason, prepared, mealsServed, notes, createdAt`
- `inventory`: `siteId, item, category, quantity, unit, expiryDate, storageNotes`
- `batches`: `siteId, dish, category, quantity, unit, preparedAt, storageDetails, handoverStatus, allergens, checklist{...}`
- `rescue-requests`: `siteId, batchId, title, category, quantity, unit, status, priority, isEmergency, partnerId, volunteerId, pickupWindow, humanConfirmedBy`
- `partners`: `name, contact, area, hours, capacityKg, categories[], reviewStatus, notes`
- `volunteers`: `name, phone, area, vehicle, capacityKg, availability, status`
- `impact-ledger`: `siteId, date, category, quantity, unit, source, notes` (six `category` values kept separate)
- `events`, `exchanges`, `incidents`, `pathways`, `experiments`, `purchase-plans` mirror seed shapes in `js/services/storage.js`.

### Slide-10 validation metrics → future endpoints (Phase 6)

| Metric | Future backend measure |
|---|---|
| Waste per meal served | `waste-logs.quantity / mealsServed` trend vs baseline |
| Predicted vs actual demand | Compare `predictions/prep` output with logged `prepared`/`mealsServed` |
| Surplus successfully collected | `rescue-requests` ending `Collected` / created |
| Rescue requests completed (%) | `Recipient Confirmed` and `Collected` vs total requests |
| Quantity prevented from becoming surplus | Difference between predicted surplus and logged waste per menu item |

---

## 6. Tonight's commit/push checklist

1. Run both servers; verify the six items in `backend/README.md` section 7.
2. Keep sample data clearly labelled; do not alter honest-label copy for the demo.
3. `git add backend STATUS_AND_PLAN.md` → commit (e.g. "Add FastAPI backend scaffold: health, predictor, detective, matching, QR, CRUD") → push to `main`.
4. Prepare one backup of the seeded demo data via Settings → Export Demo JSON.
5. rehearse the section-2 script; keep `/docs` open as supporting evidence of the API.
