# Meal Mitra — Backend Feature Spec (ready to hand to an AI builder)

Project: **Meal Mitra — Food Reduction and Expiry System Management** (community project, SDG 12.3).
Audience roles: kitchen staff, NGO/partner, volunteer/driver, admin.
Workflow: Collect → Predict → Investigate → Assess → Rescue → Measure.
Frontend already exists (vanilla JS ESM + Chart.js, `localStorage` demo mode). This document lists exactly what the backend must add, in priority order.

> **Start prompt for the builder:**
> "Build the Python FastAPI backend for the Meal Mitra repo following `BACKEND_FEATURE_SPEC.md`. Match the endpoint contract in `README.md`, keep every AI output advisory, enforce human confirmation on consequential actions, and keep `localStorage` frontend fallback working when the backend is offline. Extend the existing `backend/` scaffold; do not change frontend files until Phase B wiring."

---

## 1. Non-negotiable rules (from PPT slides 7–8 — never violate)

1. AI/predictions/matching are **advisory only**; the API never certifies food safety, never approves handover, never books a pickup.
2. Consequential rescue stages (`Approved`, `Pickup Arranged`, `Collected`, `Recipient Confirmed`, `Cancelled`) require `humanConfirmedBy`; reject with `400` otherwise.
3. QR code = batch traceability link only; payload and API response must state it is **not proof of food safety**.
4. Impact quantities stay in six separate categories and are **never merged** into one total: `predicted`, `measured`, `donated`, `collected`, `recipient_confirmed`, `estimated_env`.
5. Photo/voice quantities are estimates; label them `isEstimate: true` unless staff confirm.
6. Simulated routes/maps, demo data and rule-based math must carry `simulated` / `demo` / `advisory` markers in responses.
7. Secrets (Gemini key, Firebase service account) live only on the backend; never send them to the browser.
8. If Firestore/Gemini are not configured, the API still runs on an in-memory store and rule-based logic (offline demo mode).

## 2. Stack & setup constraints

- Python 3.11+ · FastAPI · Uvicorn · Pydantic v2 · scikit-learn · NumPy · `qrcode[pil]`.
- Optional extras (lazy import, safe fallback): `firebase-admin`, `google-generativeai`.
- CORS enabled for the frontend dev origin (`http://localhost:5173`; `*` acceptable in dev).
- Config via `.env` (pydantic-settings): `CORS_ORIGINS`, `PREDICTOR_MODE=auto|sklearn|rule`, `GEMINI_API_KEY`, `FIRESTORE_CREDENTIALS_JSON`, `PUBLIC_BASE_URL`.
- Run: `uvicorn app.main:app --port 8000`; Swagger UI at `/docs`; health at `/api/health`.
- Folder: `backend/app/` with `main.py`, `config.py`, `db.py`, `schemas.py`, `routers/`, `services/`.

---

## 3. Feature backlog (build in this order)

### P0 — Needed for tomorrow's demo (highest value first)

### F1. Health, identity probe and sites
- `GET /api/health` → `{ status:"ok", version, data_store:"memory"|"firestore", gemini_enabled, predictor_mode }`.
- `GET /api/auth/me` → demo profile `{ id, name, role:"admin", siteIds:[...], authMode:"demo-no-token", note }`. Real auth replaces this later.
- `GET /api/sites` → sites list (3 seed community kitchens).
- Acceptance: UI Settings probe shows **Live Connected**; `curl /api/health` returns 200.

### F2. Prep portion predictor — Feature #2
- `POST /api/predictions/prep`
  - Request: `{ siteId, serviceDate, menuItem, expectedAttendance:int, showupPct:float(0–200), bufferPct:float(0–100), contextNotes }`.
  - Logic:
    1. Rule baseline: `expectedDiners = round(attendance × showupPct/100)`; `buffer = ceil(expectedDiners × bufferPct/100)`; base = diners + buffer.
    2. If ≥8 historical `waste-logs` with `mealsServed` and `prepared`, fit scikit-learn `Ridge(alpha=1)` on features `[mealsServed, weekday, month]` → target `prepared`; adjust the rule estimate; clearly state model used and row count.
    3. Mode `rule` when history is insufficient; `PREDICTOR_MODE=rule` forces baseline.
  - Response: `{ recommended_portions:int, notes:str, mode:"rule"|"sklearn", advisory:true, inputs:{...} }`.
  - Notes must end with: "Advisory estimate — kitchen staff confirm portions; AI does not approve preparation or food safety."
- Acceptance: payload with 220 attendance / 85% / 10% returns an integer; notes mention rule or sklearn row count; `advisory:true` always.

### F3. Digital Food Passport QR — Feature #4
- CRUD `GET/POST/PUT/PATCH/DELETE /api/batches`.
- `GET /api/batches/{batchId}/qr` → `image/png` QR (Python `qrcode`), 404 if batch missing.
- QR payload text example:
  `MEALMITRA|BATCH={id}|SITE={siteId}|TRACE={PUBLIC_BASE_URL}/#/feature/4?batch={id}|NOTE=Traceability record only; NOT proof of food safety.`
- Batch fields: `siteId, dish, category, quantity, unit, preparedAt, storageDetails, handoverStatus, allergens[], checklist{cleanContainers, coveredSealed, timeRecorded, allergensNoted, visualCheckByHuman}, notes`.
- Acceptance: response content-type `image/png`, decodes to text containing the batch id and the safety disclaimer; no QR returned for unknown batch.

### F4. Waste detective insights — Feature #1
- `GET /api/insights/waste?siteId=`
- Aggregates saved `waste-logs`: top dishes by frequency/average quantity (flag `recurring: occurrences ≥ 2`), top reasons, per-site totals, short rule-based insight strings.
- Optional `geminiAdvisory` field from Gemini only when `GEMINI_API_KEY` set; on any failure fall back to rule summary, never 500.
- Response marker: `{ mode:"rule-based"|"gemini-augmented", humanDecisionRequired:true }`.
- Acceptance: seed logs return recurring dishes; missing key still returns 200 with `geminiAdvisory:null`.

### F5. NGO match suggestions — Feature #6
- `POST /api/rescue/matches`
  - Request: `{ rescueRequestId?, siteId?, category, quantity, unit, pickupWindow? }`.
  - Score partners (0–100): category overlap 50, declared capacity vs quantity 30, area overlap 20, reviewed profile bonus 5.
  - Response: `{ suggestions:[{ partnerId, partnerName, reviewStatus, capacityKg, score, reasons[], requiresHumanConfirmation:true }], humanConfirmationRequired:true, note:"Suggestions only…" }`.
  - Never auto-picks or sends a partner contact to a dispatch step.
- Acceptance: ranked suggestions with reasons; a pending-review partner ranks below a reviewed one for a fitting category.

### F6. Rescue task board with human guard — Features #9, #18
- `GET/POST/PATCH/DELETE /api/rescue-requests`.
- Stages: `Draft, Posted, Needs Human Review, Match Proposed, Approved, Pickup Arranged, Collected, Recipient Confirmed, Cancelled`.
- Guard: PATCH into a consequential stage without `humanConfirmedBy` → `400` with a clear detail; successful PATCH stamps `updatedAt`.
- Fields: `siteId, batchId, title, category, quantity, unit, status, priority, isEmergency, partnerId, volunteerId, pickupWindow, notes, createdAt, humanConfirmedBy`.
- Acceptance: PATCH `{status:"Approved"}` with no confirmer → 400; with `humanConfirmedBy:"staff-name"` → 200.

### P1 — Persistence and real data (after demo)

### F7. Generic collection CRUD
Implement these slugs (allowed methods in parentheses); optional `?siteId=` filter on every list; POST stamps `createdAt`; IDs auto-prefixed per collection:

| Slug (feature) | Methods | Key fields |
|---|---|---|
| `waste-logs` (#14) | GET/POST/PUT/PATCH/DELETE | `siteId,date,dish,category,quantity,unit,reason,prepared,mealsServed,notes` |
| `inventory` (#13) | GET/POST/PUT/PATCH/DELETE | `siteId,item,category,quantity,unit,expiryDate,storageNotes` |
| `experiments` (#3) | GET/POST/PUT/PATCH/DELETE | `siteId,title,dish,baselineStart,baselineEnd,baselineMealsServed,baselineWasteKg,postStart,postEnd,postMealsServed,postWasteKg,notes` |
| `purchase-plans` (#15) | GET/POST/PUT/PATCH/DELETE | `siteId,ingredient,unit,currentStock,forecastNeed,safetyBuffer,proposedPurchase,notes` |
| `events` (#17) | GET/POST/PUT/PATCH/DELETE | `siteId,name,date,expectedAttendance,menuNotes,pickupPlan,status` |
| `exchanges` (#8) | GET/POST/PATCH/DELETE | `siteId,item,category,quantity,unit,availableUntil,storage,qualityNotes,status` |
| `partners` (#20) | GET/POST/PUT/DELETE | `name,contact,area,hours,capacityKg,categories[],reviewStatus,notes`; statuses `Profile entered / Review pending / Profile reviewed` |
| `volunteers` (#19) | GET/POST/PUT/DELETE | `name,phone,area,vehicle,capacityKg,availability,status` |
| `incidents` (#21) | GET/POST/PUT/DELETE | `siteId,batchId,title,severity,status,reportedBy,date,details` |
| `pathways` (#10) | GET/POST/DELETE | `siteId,date,item,quantity,unit,pathway,authorisationChecked,notes`; pathways `animal_feed, composting, biogas, regulated_disposal` |
| `impact-ledger` (#11) | GET/POST/DELETE | `siteId,date,category,quantity,unit,source,notes`; category restricted to the six ledger categories |

### F8. Firestore persistence adapter
- Same interface as the memory store; collection ID = slug; documents carry their `id` field.
- When `FIRESTORE_CREDENTIALS_JSON` is missing/invalid → log warning and fall back to memory (never crash the demo).
- Seed bootstrap inserts the sample records only on first empty collection; mark seeds `meta.isDemoSeed: true`.
- Acceptance: `/api/health` shows `data_store:"firestore"` with credentials; `data_store:"memory"` without.

### F9. Authentication + RBAC (replaces demo identity)
- Verify Firebase Auth ID tokens (or dev JWT) in a dependency; attach `user {id, role, siteIds}`.
- Roles: `kitchen`, `ngo`, `volunteer`, `admin`; every list query filtered to permitted `siteIds`; admin can list all sites.
- Consequential PATCH also records the acting user id in `humanConfirmedBy`.
- Missing/invalid token → anonymous demo mode with a clear `authMode` flag (do not expose real records).

### F10. Frontend integration contract (interface targets, frontend work)
- Extend `js/services/api.js` with CRUD helpers per slug; pages switch from `state.mutate()` to API calls when `isLive`; keep localStorage fallback on failure.
- Connect first: #14 waste-logs, #13 inventory, #11 ledger, #4 batches, #18 rescue-requests, #6 matches, #20 partners, #19 volunteers, #21 incidents.

### P2 — Analysis, audit and validation (PPT phases 3–6)

### F11. Experiment Lab stats (#3) — server-side baseline vs post
Waste-per-meal = `baselineWasteKg / baselineMealsServed` vs post period; return deltas with a caution note that demand changes must be accounted for.

### F12. Purchase planner (#15)
`forecastNeed` from predictor output × recipe usage; `proposedPurchase = max(0, forecastNeed + safetyBuffer − currentStock)`; labelled planning suggestion, not an order.

### F13. Digital twin scenario simulator (#12)
`POST /api/scenarios` comparing two portion plans (e.g. 100 vs 90) against historical `prepared`/`mealsServed`; response fields `{ scenarios:[{label, portions, estimatedSurplusKg, assumptions}], simulated:true }`.

### F14. Impact ledger audit (#11)
Append-only entries; totals endpoint `GET /api/impact-ledger/totals` returning six separate sums; CSV export `GET /api/impact-ledger/export.csv`; no edit/delete that merges categories.

### F15. Validation metrics (PPT slide 10)
`GET /api/metrics` returning: waste per meal served; predicted-vs-actual error (compare F2 output with logged `prepared`/`mealsServed`); collected surplus; rescue completion % (`Recipient Confirmed` + `Collected` ÷ created); prevented surplus estimate. Mark anything before prototype testing as planned/unmeasured.

### F16. Incident workflow (#21)
Severity levels; review status timestamps (`reportedAt`, `reviewedAt`, `reviewedBy`); list filtered by open status; never auto-closes an incident.

### F17. Notifications / task reminders (#18)
`GET /api/notifications` derived from pending `rescue-requests` and near-expiry inventory; no external SMS — mark `delivery:"in-app-simulated"` until a messaging integration exists.

### F18. User preferences (#22)
Store `{lang: "en"|"kn", lowBandwidth: bool}` per user; `GET/PUT /api/preferences`; translations themselves stay frontend-owned and marked unverified until reviewed.

### F19. Quality & safety test suite
- pytest: predictor math (rule values), guard 400 cases, QR non-empty PNG bytes, ledger category restriction, CORS headers, 404 on unknown batch.
- Seed-data loader and a `make demo` script that starts API + static frontend together.

---

## 4. Endpoint contract summary (already expected by the frontend README)

| Endpoint | Methods | Feature |
|---|---|---|
| `/api/health` | GET | Connectivity probe |
| `/api/auth/me` | GET | Profile, role, permitted sites |
| `/api/sites` | GET | Site directory |
| `/api/waste-logs` | GET/POST/PUT/PATCH/DELETE | #14 |
| `/api/inventory` | GET/POST/PUT/PATCH/DELETE | #13 |
| `/api/insights/waste` | GET | #1 |
| `/api/predictions/prep` | POST | #2 |
| `/api/experiments` | GET/POST/PUT/PATCH/DELETE | #3 |
| `/api/purchase-plans` | GET/POST/PUT/PATCH/DELETE | #15 |
| `/api/events` | GET/POST/PUT/PATCH/DELETE | #17 |
| `/api/batches` | GET/POST/PUT/PATCH/DELETE | #4 records |
| `/api/batches/{id}/qr` | GET (image/png) | #4 QR |
| `/api/rescue-requests` | GET/POST/PATCH/DELETE | #9, #18 |
| `/api/rescue/matches` | POST | #6 |
| `/api/exchanges` | GET/POST/PATCH/DELETE | #8 |
| `/api/partners` | GET/POST/PUT/DELETE | #20 |
| `/api/volunteers` | GET/POST/PUT/DELETE | #19 |
| `/api/incidents` | GET/POST/PUT/DELETE | #21 |
| `/api/pathways` | GET/POST/DELETE | #10 |
| `/api/impact-ledger` | GET/POST/DELETE | #11 |

## 5. Acceptance smoke tests (curl)

```bash
curl http://localhost:8000/api/health
curl -X POST http://localhost:8000/api/predictions/prep \
  -H 'Content-Type: application/json' \
  -d '{"expectedAttendance":220,"showupPct":85,"bufferPct":10}'
curl -o batch.png http://localhost:8000/api/batches/batch-demo-1/qr
curl "http://localhost:8000/api/insights/waste?siteId=site-kor"
curl -X POST http://localhost:8000/api/rescue/matches \
  -H 'Content-Type: application/json' \
  -d '{"siteId":"site-kor","category":"Packed Meals","quantity":30}'
curl -i -X PATCH http://localhost:8000/api/rescue-requests/rescue-1 \
  -H 'Content-Type: application/json' -d '{"status":"Approved"}'   # expect 400 without humanConfirmedBy
```

## 6. Team ownership (PPT slide 9)

- **Uday (AI/prediction):** F2, F4, F11, F12, F13, F15.
- **Shantesh (DB, QR, matching):** F1, F3, F5, F6, F7, F8, F9.
- **Sujay (experiments, impact, testing):** F11, F14, F15, F16, F19.
- **Suhas (frontend/dashboard):** F10 wiring, F18 preferences, demo UI labels.
