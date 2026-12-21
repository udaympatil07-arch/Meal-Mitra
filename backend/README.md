# Meal Mitra — FastAPI Backend

Python backend matching the documented API contract in the root `README.md`.
Stack per PPT slide 7: **FastAPI + scikit-learn + optional Gemini + optional
Firebase Firestore + Python QR library**. All AI output is **advisory**; human
approval remains required for safety, matching and allocation decisions
(PPT slide 8).

## 1. Quickstart (works tonight with no external keys)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate ; macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # optional; empty values = offline demo mode
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

- API docs (Swagger UI): http://localhost:8000/docs
- Health probe: http://localhost:8000/api/health → `{"status":"ok","version":"1.0.0",...}`

Run the frontend in another terminal (repo root):

```bash
python -m http.server 5173
```

Open http://localhost:5173 → **Settings → FastAPI Backend Connection** → URL
`http://localhost:8000` → **Test connection**. On success the UI switches from
`Local Demo Mode` to a live badge, the prep optimiser calls the backend, and
the batch passport (#4) shows a real Python-generated QR image.

## 2. What is implemented now

| Endpoint | Method | Status | Notes |
|---|---|---|---|
| `/api/health` | GET | ✅ live | Probed automatically by the UI |
| `/api/auth/me` | GET | ✅ demo | Demo identity; replace with real auth later |
| `/api/sites` | GET | ✅ live | 3 seed community sites |
| `/api/waste-logs` | GET/POST/PUT/PATCH/DELETE | ✅ CRUD | Feature #14 data; also trains predictor |
| `/api/inventory` | GET/POST/PUT/PATCH/DELETE | ✅ CRUD | Feature #13 expiry records |
| `/api/insights/waste` | GET | ✅ rule-based | Feature #1 detective patterns; optional Gemini note |
| `/api/predictions/prep` | POST | ✅ rule + Ridge | Feature #2 advisory portions; human confirms |
| `/api/experiments` | GET/POST/PUT/PATCH/DELETE | ✅ CRUD | Feature #3 baseline vs post-intervention |
| `/api/purchase-plans` | GET/POST/PUT/PATCH/DELETE | ✅ CRUD | Feature #15 |
| `/api/events` | GET/POST/PUT/PATCH/DELETE | ✅ CRUD | Feature #17 |
| `/api/batches` | GET/POST/PUT/PATCH/DELETE | ✅ CRUD | Feature #4 passport records |
| `/api/batches/{id}/qr` | GET | ✅ PNG image | Python `qrcode`; traceability only, not a safety proof |
| `/api/rescue-requests` | GET/POST/PATCH/DELETE | ✅ CRUD + guard | Consequential stages require `humanConfirmedBy` |
| `/api/rescue/matches` | POST | ✅ scoring | Feature #6 suggestions; never auto-confirmed |
| `/api/exchanges` | GET/POST/PATCH/DELETE | ✅ CRUD | Feature #8 |
| `/api/partners` | GET/POST/PUT/DELETE | ✅ CRUD | Feature #20 |
| `/api/volunteers` | GET/POST/PUT/DELETE | ✅ CRUD | Feature #19 |
| `/api/incidents` | GET/POST/PUT/DELETE | ✅ CRUD | Feature #21 |
| `/api/pathways` | GET/POST/DELETE | ✅ CRUD | Feature #10 |
| `/api/impact-ledger` | GET/POST/DELETE | ✅ CRUD | Feature #11; six categories kept separate |

Store: in-memory seed data by default (safe for demo). Set
`FIRESTORE_CREDENTIALS_JSON` to a service-account JSON to persist in Firestore;
the same CRUD interface is used and the app falls back to memory if credentials
are missing or invalid.

## 3. Optional integrations

### Firebase Firestore (PPT slide 7)

```bash
pip install -r requirements-optional.txt
```

1. Create a Firebase project → Firestore → service account JSON.
2. Set `FIRESTORE_CREDENTIALS_JSON=/absolute/path/service-account.json` in `.env`.
3. Restart; `/api/health` reports `"data_store":"firestore"`.

Collection IDs match the API slugs above (`waste-logs`, `batches`, …). Document
field names mirror the frontend seed shapes so future wiring stays simple.

### Gemini advisory explanations (advisory only)

```bash
pip install -r requirements-optional.txt
# .env
GEMINI_API_KEY=your_key_here
```

`GET /api/insights/waste` then adds a cautious `geminiAdvisory` field. The key
never reaches the browser. If the package/key is absent, the rule-based summary
is returned and the endpoint keeps working.

## 4. Safety boundaries enforced here

- Consequential rescue transitions (`Approved`, `Pickup Arranged`, `Collected`,
  `Recipient Confirmed`, `Cancelled`) are rejected without `humanConfirmedBy`.
- Prediction and matching responses carry `advisory: true` /
  `requiresHumanConfirmation: true`; the API never certifies food safety.
- QR payloads state "Traceability record only; NOT proof of food safety."
- Impact ledger records stay per category; nothing merges predicted, measured,
  donated, collected and recipient-confirmed quantities.

## 5. Folder structure

```
backend/
├── requirements.txt          # core (install these for the demo)
├── requirements-optional.txt  # firebase-admin, google-generativeai
├── .env.example
└── app/
    ├── main.py               # FastAPI app, CORS, router wiring
    ├── config.py             # env settings
    ├── db.py                 # memory store + optional Firestore adapter + seed
    ├── schemas.py            # fixed request/response models
    ├── routers/
    │   ├── system.py         # health, auth/me, sites
    │   ├── crud.py           # generic CRUD for 11 collections
    │   ├── prediction.py     # POST /api/predictions/prep
    │   ├── insights.py       # GET /api/insights/waste
    │   ├── rescue.py         # rescue-requests + matches + human-confirmation guard
    │   └── batches.py        # batches CRUD + QR PNG
    └── services/
        ├── predictor.py      # rule baseline + scikit-learn Ridge adjustment
        ├── detective.py      # recurring waste-pattern aggregates
        ├── matching.py       # transparent partner scoring
        ├── gemini.py         # optional advisory wrapper
        └── qr.py             # Python QR generation
```

## 6. Frontend wiring still to do (after the demo)

The pages currently read/write `localStorage`; only the health probe, the prep
prediction call and the batch QR call are backend-connected. Next wiring steps:

1. In each page, replace `state.mutate(...)` writes with `apiClient.request(...)`
   against the matching collection slug, then refresh state from GET list.
2. Add auth token handling (Firebase Auth ID token → FastAPI verifies it);
   `GET /api/auth/me` then returns the real user and permitted `siteIds`.
3. Push `GET /api/insights/waste` into Feature #1 and `POST /api/rescue/matches`
   into Feature #6 once the forms submit payloads.
4. Seed migration: export the browser demo JSON (Settings → Export Demo JSON)
   and POST collections into the backend/Firestore once wiring lands.

## 7. Demo verification checklist

- [ ] `GET /api/health` returns `status: ok`
- [ ] UI Settings → Test connection shows **Live Connected**
- [ ] Feature #2 returns a labelled **Live backend prediction (advisory)**
- [ ] Feature #4 passport shows a real QR image and "not proof of safety" note
- [ ] Swagger `/docs` can create a waste log, batch, ledger entry, rescue request
- [ ] Moving a rescue request to `Approved` without `humanConfirmedBy` returns 400
