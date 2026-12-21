"""Data layer abstraction.

Default: JSON-persisted local store seeded with clearly labelled sample records,
so the API runs with no external credentials and preserves changes across
restarts. When FIRESTORE_CREDENTIALS_JSON points to a Firebase service-account
JSON, the same interface is backed by Cloud Firestore. No secrets are ever sent
to the browser.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import secrets
import threading
import uuid
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

from .config import get_settings

SETTINGS = get_settings()

DEFAULT_STORE_PATH = Path(__file__).resolve().parents[1] / "data" / "store.json"

# API collection slug -> (id prefix used on auto-created records)
COLLECTION_PREFIXES: dict[str, str] = {
    "waste-logs": "log",
    "inventory": "inv",
    "experiments": "exp",
    "purchase-plans": "plan",
    "events": "evt",
    "batches": "batch",
    "rescue-requests": "rescue",
    "exchanges": "ex",
    "partners": "prt",
    "volunteers": "vol",
    "incidents": "inc",
    "pathways": "pw",
    "impact-ledger": "led",
    "menu-flags": "mflag",
    "sites": "site",
    "users": "usr",
    "sessions": "ses",
}


def hash_password(password: str, salt: str | None = None) -> str:
    """PBKDF2-HMAC-SHA256 password hash stored as 'salt$hex'."""
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000).hex()
    return f"{salt}${digest}"


def verify_password(password: str, stored_hash: str) -> bool:
    if not stored_hash or "$" not in stored_hash:
        return False
    salt, expected = stored_hash.split("$", 1)
    candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000).hex()
    return hmac.compare_digest(candidate, expected)


def _iso_days(n: int) -> str:
    return (date.today() - timedelta(days=n)).isoformat()


def _iso_dt(hours_offset: int = 0) -> str:
    dt = datetime.now() + timedelta(hours=hours_offset)
    return dt.strftime("%Y-%m-%dT%H:%M")


def seed_data() -> dict[str, list[dict[str, Any]]]:
    """Clearly labelled sample dataset for local/demo mode."""
    return {
        "sites": [
            {"id": "site-kor", "name": "Koramangala Community Kitchen", "area": "Koramangala, Bengaluru", "type": "Community Kitchen", "dailyMealsAvg": 240},
            {"id": "site-ind", "name": "Indiranagar Dining Hall", "area": "Indiranagar, Bengaluru", "type": "Institutional Dining", "dailyMealsAvg": 180},
            {"id": "site-jay", "name": "Jayanagar Hostel Mess", "area": "Jayanagar, Bengaluru", "type": "Student Hostel", "dailyMealsAvg": 310},
        ],
        "waste-logs": [
            {"id": "log-1", "siteId": "site-kor", "date": _iso_days(12), "dish": "Cooked Rice", "category": "Cooked Rice & Grains", "quantity": 6.2, "unit": "kg", "reason": "Over-preparation", "prepared": 220, "mealsServed": 196, "notes": "Sample seed record, not real measurement."},
            {"id": "log-2", "siteId": "site-kor", "date": _iso_days(9), "dish": "Dal Curry", "category": "Curry & Dal", "quantity": 4.1, "unit": "kg", "reason": "Attendance drop", "prepared": 200, "mealsServed": 171, "notes": "Sample seed record."},
            {"id": "log-3", "siteId": "site-kor", "date": _iso_days(6), "dish": "Cooked Rice", "category": "Cooked Rice & Grains", "quantity": 7.8, "unit": "kg", "reason": "Over-preparation", "prepared": 235, "mealsServed": 198, "notes": "Sample seed record."},
            {"id": "log-4", "siteId": "site-ind", "date": _iso_days(11), "dish": "Vegetable Stir Fry", "category": "Vegetables & Produce", "quantity": 3.5, "unit": "kg", "reason": "Plate leftover", "prepared": 150, "mealsServed": 132, "notes": "Sample seed record."},
            {"id": "log-5", "siteId": "site-ind", "date": _iso_days(7), "dish": "Chapatis", "category": "Bakery & Bread", "quantity": 5.0, "unit": "portions", "reason": "Over-preparation", "prepared": 165, "mealsServed": 140, "notes": "Sample seed record."},
            {"id": "log-6", "siteId": "site-jay", "date": _iso_days(10), "dish": "Cooked Rice", "category": "Cooked Rice & Grains", "quantity": 9.4, "unit": "kg", "reason": "Over-preparation", "prepared": 300, "mealsServed": 252, "notes": "Sample seed record."},
            {"id": "log-7", "siteId": "site-jay", "date": _iso_days(5), "dish": "Curd", "category": "Dairy & Chilled", "quantity": 2.6, "unit": "litres", "reason": "Expired in storage", "prepared": 40, "mealsServed": 33, "notes": "Sample seed record."},
            {"id": "log-8", "siteId": "site-kor", "date": _iso_days(4), "dish": "Dal Curry", "category": "Curry & Dal", "quantity": 3.2, "unit": "kg", "reason": "Over-preparation", "prepared": 210, "mealsServed": 186, "notes": "Sample seed record."},
            {"id": "log-9", "siteId": "site-ind", "date": _iso_days(3), "dish": "Cooked Rice", "category": "Cooked Rice & Grains", "quantity": 4.8, "unit": "kg", "reason": "Attendance drop", "prepared": 175, "mealsServed": 148, "notes": "Sample seed record."},
            {"id": "log-10", "siteId": "site-jay", "date": _iso_days(2), "dish": "Chapatis", "category": "Bakery & Bread", "quantity": 6.1, "unit": "portions", "reason": "Over-preparation", "prepared": 290, "mealsServed": 248, "notes": "Sample seed record."},
            {"id": "log-11", "siteId": "site-kor", "date": _iso_days(1), "dish": "Vegetable Stir Fry", "category": "Vegetables & Produce", "quantity": 2.9, "unit": "kg", "reason": "Trim / peel prep loss", "prepared": 140, "mealsServed": 129, "notes": "Sample seed record."},
            {"id": "log-12", "siteId": "site-jay", "date": _iso_days(1), "dish": "Dal Curry", "category": "Curry & Dal", "quantity": 5.7, "unit": "kg", "reason": "Over-preparation", "prepared": 285, "mealsServed": 246, "notes": "Sample seed record."},
        ],
        "inventory": [
            {"id": "inv-1", "siteId": "site-kor", "item": "Paneer (Fresh Block)", "category": "Dairy & Chilled", "quantity": 4.5, "unit": "kg", "expiryDate": _iso_days(1), "storageNotes": "Chiller rack B · seal opened 2 days ago (sample)."},
            {"id": "inv-2", "siteId": "site-kor", "item": "Whole Wheat Bread Loaves", "category": "Bakery & Bread", "quantity": 14, "unit": "packets", "expiryDate": _iso_days(0), "storageNotes": "Dry pantry shelf 2 · keep covered (sample)."},
            {"id": "inv-3", "siteId": "site-ind", "item": "Curd / Plain Yogurt", "category": "Dairy & Chilled", "quantity": 8, "unit": "litres", "expiryDate": _iso_days(-1), "storageNotes": "Cold room 4°C target (sample — verify thermometer)."},
            {"id": "inv-4", "siteId": "site-jay", "item": "Tomatoes (Local Crate)", "category": "Vegetables & Produce", "quantity": 18, "unit": "kg", "expiryDate": _iso_days(-2), "storageNotes": "Ventilated crate · sort soft tomatoes first (sample)."},
            {"id": "inv-5", "siteId": "site-jay", "item": "Sona Masoori Rice", "category": "Dry Staples", "quantity": 65, "unit": "kg", "expiryDate": _iso_days(-45), "storageNotes": "Airtight food-grade drum (sample)."},
        ],
        "partners": [
            {"id": "prt-1", "name": "Annapoorna Food Bank", "contact": "contact@example.org", "area": "Koramangala, Bengaluru", "hours": "10:00–18:00", "capacityKg": 120, "categories": ["Cooked Rice & Grains", "Curry & Dal", "Packed Meals"], "reviewStatus": "Profile reviewed", "notes": "Sample profile; review status is not a food-safety certification."},
            {"id": "prt-2", "name": "Indiranagar Community Care", "contact": "care@example.org", "area": "Indiranagar, Bengaluru", "hours": "09:00–17:00", "capacityKg": 70, "categories": ["Packed Meals", "Bakery & Bread", "Beverages & Fruits"], "reviewStatus": "Review pending", "notes": "Sample profile."},
            {"id": "prt-3", "name": "Jayanagar Night Shelter Kitchen", "contact": "shelter@example.org", "area": "Jayanagar, Bengaluru", "hours": "18:00–22:00", "capacityKg": 90, "categories": ["Cooked Rice & Grains", "Curry & Dal", "Vegetables & Produce"], "reviewStatus": "Profile entered", "notes": "Sample profile."},
        ],
        "volunteers": [
            {"id": "vol-1", "name": "Sample Volunteer A", "phone": "+91-00000-00001", "area": "Koramangala", "vehicle": "Two-wheeler", "capacityKg": 20, "availability": "Evenings", "status": "Available"},
            {"id": "vol-2", "name": "Sample Driver B", "phone": "+91-00000-00002", "area": "Central Bengaluru", "vehicle": "Mini van", "capacityKg": 80, "availability": "Flexible", "status": "Available"},
        ],
        "batches": [
            {"id": "batch-demo-1", "siteId": "site-kor", "dish": "Cooked Rice & Curds", "category": "Packed Meals", "quantity": 18, "unit": "portions", "preparedAt": _iso_dt(-1), "storageDetails": "Hot-pack, insulated carrier (sample).", "handoverStatus": "Posted", "allergens": "Dairy", "checklist": {"cleanContainers": True, "coveredSealed": True, "timeRecorded": True, "allergensNoted": True, "visualCheckByHuman": True}, "notes": "Sample batch; QR is traceability, not a safety proof."},
            {"id": "batch-demo-2", "siteId": "site-ind", "dish": "Vegetable Pulao", "category": "Packed Meals", "quantity": 12, "unit": "portions", "preparedAt": _iso_dt(-5), "storageDetails": "Chilled after service (sample).", "handoverStatus": "Needs Human Review", "allergens": "", "checklist": {"cleanContainers": False, "coveredSealed": True, "timeRecorded": True, "allergensNoted": True, "visualCheckByHuman": False}, "notes": "Missing checks -> flagged for human review (sample)."},
        ],
        "rescue-requests": [
            {"id": "rescue-1", "siteId": "site-kor", "batchId": "batch-demo-1", "title": "Surplus packed lunches — Koramangala", "category": "Packed Meals", "quantity": 18, "unit": "portions", "status": "Match Proposed", "priority": "Normal", "isEmergency": False, "partnerId": "prt-1", "volunteerId": "vol-1", "pickupWindow": "Today 16:00–18:00", "notes": "Sample record; human confirmation required.", "humanConfirmedBy": ""},
            {"id": "rescue-2", "siteId": "site-ind", "batchId": "batch-demo-2", "title": "Unserved Vegetable Pulao trays", "category": "Cooked Rice & Grains", "quantity": 12, "unit": "kg", "status": "Needs Human Review", "priority": "Urgent", "isEmergency": True, "partnerId": "", "volunteerId": "", "pickupWindow": "Today before 20:00", "notes": "Sample urgent request awaiting human review.", "humanConfirmedBy": ""},
        ],
        "events": [
            {"id": "evt-1", "siteId": "site-kor", "name": "College Fest Day 1", "date": _iso_days(-3), "expectedAttendance": 400, "menuNotes": "Rice, dal, vegetables (sample).", "pickupPlan": "Reserve NGO pickup after 15:00 if surplus (sample).", "status": "Planned"},
        ],
        "impact-ledger": [
            {"id": "led-1", "siteId": "site-kor", "date": _iso_days(1), "category": "measured", "quantity": 6.2, "unit": "kg", "source": "waste-logs/log-1", "notes": "Sample; categories kept separate and never merged."},
            {"id": "led-2", "siteId": "site-kor", "date": _iso_days(1), "category": "donated", "quantity": 5.0, "unit": "kg", "source": "rescue-1", "notes": "Sample; needs recipient confirmation before 'collected'."},
        ],
        "experiments": [
            {"id": "exp-1", "siteId": "site-kor", "title": "Split-batch late rice cooking trial", "dish": "Cooked Rice", "baselineStart": _iso_days(14), "baselineEnd": _iso_days(8), "baselineMealsServed": 620, "baselineWasteKg": 24.5, "postStart": _iso_days(7), "postEnd": _iso_days(1), "postMealsServed": 635, "postWasteKg": 16.2, "notes": "Sample experiment; check attendance variance before attributing change."},
        ],
        "purchase-plans": [
            {"id": "plan-1", "siteId": "site-kor", "ingredient": "Sona Masoori Rice", "unit": "kg", "currentStock": 42, "forecastNeed": 95, "safetyBuffer": 10, "proposedPurchase": 63, "notes": "Sample calculation — verify pantry drum before ordering."},
        ],
        "exchanges": [
            {"id": "ex-1", "siteId": "site-ind", "item": "Whole Wheat Flour", "category": "Dry Staples", "quantity": 15, "unit": "kg", "availableUntil": _iso_days(-2), "storage": "Sealed food-grade sack", "qualityNotes": "Unopened surplus ahead of weekend break (sample).", "status": "Available (Human check required)"},
        ],
        "incidents": [
            {"id": "inc-1", "siteId": "site-ind", "batchId": "batch-demo-2", "title": "Container visual check pending", "severity": "Medium", "status": "Under Human Review", "reportedBy": "Kitchen Coordinator (sample)", "date": _iso_days(0), "details": "Sample incident: verify container seal before approving rescue."},
        ],
        "pathways": [
            {"id": "pw-1", "siteId": "site-kor", "date": _iso_days(1), "item": "Vegetable peels & trimmings", "quantity": 4.2, "unit": "kg", "pathway": "composting", "authorisationChecked": True, "notes": "Sample record: on-site aerobic bin."},
        ],
        "menu-flags": [
            {"id": "mflag-1", "dish": "Cooked Rice", "flagged": True, "notes": "Recurring over-preparation noted across sites (sample)."},
        ],
        "preferences": [
            {"id": "default", "lang": "en", "lowBandwidth": False},
        ],
        "users": [
            {
                "id": "usr-kitchen-1",
                "name": "Ravi Shetty (Kitchen Lead)",
                "email": "kitchen@mealmitra.local",
                "passwordHash": hash_password("kitchen123", "mm-seed-kitchen"),
                "role": "kitchen",
                "orgName": "Koramangala Community Kitchen",
                "siteIds": ["site-kor", "site-ind", "site-jay"],
                "defaultSiteId": "site-kor",
                "isDemoUser": True,
            },
            {
                "id": "usr-ngo-1",
                "name": "Meera Nair (NGO Coordinator)",
                "email": "ngo@mealmitra.local",
                "passwordHash": hash_password("ngo123", "mm-seed-ngo"),
                "role": "ngo",
                "orgName": "Annapoorna Food Bank",
                "siteIds": ["site-kor", "site-ind", "site-jay"],
                "defaultSiteId": "all",
                "isDemoUser": True,
            },
            {
                "id": "usr-event-1",
                "name": "Arjun Rao (Event Coordinator)",
                "email": "events@mealmitra.local",
                "passwordHash": hash_password("events123", "mm-seed-event"),
                "role": "event_coordinator",
                "orgName": "Bengaluru Campus Events Desk",
                "siteIds": ["site-kor", "site-ind", "site-jay"],
                "defaultSiteId": "site-kor",
                "isDemoUser": True,
            },
            {
                "id": "usr-vol-1",
                "name": "Karthik Gowda (Pickup Driver)",
                "email": "volunteer@mealmitra.local",
                "passwordHash": hash_password("volunteer123", "mm-seed-vol"),
                "role": "volunteer",
                "orgName": "Meal Mitra Dispatch Fleet",
                "siteIds": ["site-kor", "site-ind", "site-jay"],
                "defaultSiteId": "all",
                "isDemoUser": True,
            },
            {
                "id": "usr-admin-1",
                "name": "System Administrator",
                "email": "admin@mealmitra.local",
                "passwordHash": hash_password("admin123", "mm-seed-admin"),
                "role": "admin",
                "orgName": "Meal Mitra Governance",
                "siteIds": ["site-kor", "site-ind", "site-jay"],
                "defaultSiteId": "all",
                "isDemoUser": True,
            },
        ],
        "sessions": [],
    }


class MemoryStore:
    mode = "memory"

    def __init__(self, persist_path: Path | None = DEFAULT_STORE_PATH) -> None:
        self._lock = threading.Lock()
        self._persist_path = persist_path
        self._data: dict[str, list[dict[str, Any]]] = self._load_or_seed()

    def _load_or_seed(self) -> dict[str, list[dict[str, Any]]]:
        base = seed_data()
        if self._persist_path and self._persist_path.exists():
            try:
                loaded = json.loads(self._persist_path.read_text(encoding="utf-8"))
                if isinstance(loaded, dict):
                    for key, default_rows in base.items():
                        loaded.setdefault(key, default_rows)
                    return loaded
            except Exception as exc:
                print(f"[db] Failed to read {self._persist_path} ({exc}); re-seeding.")
        self._save_unlocked(base)
        return base

    def _save_unlocked(self, data: dict[str, list[dict[str, Any]]] | None = None) -> None:
        if not self._persist_path:
            return
        try:
            self._persist_path.parent.mkdir(parents=True, exist_ok=True)
            payload = data if data is not None else self._data
            self._persist_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        except Exception as exc:
            print(f"[db] Could not persist store to {self._persist_path}: {exc}")

    def reset(self) -> dict[str, list[dict[str, Any]]]:
        with self._lock:
            self._data = seed_data()
            self._save_unlocked()
            return self._data

    def list(self, slug: str, site_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            rows = list(self._data.setdefault(slug, []))
        if site_id and site_id != "all":
            rows = [r for r in rows if r.get("siteId") == site_id]
        return rows

    def get(self, slug: str, item_id: str) -> dict[str, Any] | None:
        with self._lock:
            return next((dict(r) for r in self._data.setdefault(slug, []) if r.get("id") == item_id), None)

    def add(self, slug: str, record: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            record = dict(record)
            prefix = COLLECTION_PREFIXES.get(slug, "rec")
            record.setdefault("id", f"{prefix}-{uuid.uuid4().hex[:8]}")
            self._data.setdefault(slug, []).insert(0, record)
            self._save_unlocked()
            return dict(record)

    def update(self, slug: str, item_id: str, patch: dict[str, Any]) -> dict[str, Any] | None:
        with self._lock:
            rows = self._data.setdefault(slug, [])
            row = next((r for r in rows if r.get("id") == item_id), None)
            if row is None:
                return None
            row.update({k: v for k, v in patch.items() if k != "id"})
            self._save_unlocked()
            return dict(row)

    def delete(self, slug: str, item_id: str) -> bool:
        with self._lock:
            rows = self._data.setdefault(slug, [])
            before = len(rows)
            self._data[slug] = [r for r in rows if r.get("id") != item_id]
            changed = len(self._data[slug]) != before
            if changed:
                self._save_unlocked()
            return changed


class FirestoreStore:
    """Optional Firestore backend. Imported lazily so core install stays light."""

    mode = "firestore"

    def __init__(self, credentials_path: str) -> None:
        import firebase_admin  # type: ignore
        from firebase_admin import credentials  # type: ignore

        if not firebase_admin._apps:
            cred = credentials.Certificate(credentials_path)
            firebase_admin.initialize_app(cred)
        from firebase_admin import firestore  # type: ignore

        self._client = firestore.client()

    def _col(self, slug: str):
        return self._client.collection(slug)

    def list(self, slug: str, site_id: str | None = None) -> list[dict[str, Any]]:
        query = self._col(slug)
        if site_id and site_id != "all":
            query = query.where("siteId", "==", site_id)
        return [{"id": doc.id, **doc.to_dict()} for doc in query.stream()]

    def get(self, slug: str, item_id: str) -> dict[str, Any] | None:
        doc = self._col(slug).document(item_id).get()
        return {"id": doc.id, **doc.to_dict()} if doc.exists else None

    def add(self, slug: str, record: dict[str, Any]) -> dict[str, Any]:
        record = dict(record)
        prefix = COLLECTION_PREFIXES.get(slug, "rec")
        item_id = record.get("id") or f"{prefix}-{uuid.uuid4().hex[:8]}"
        record["id"] = item_id
        self._col(slug).document(item_id).set(record)
        return record

    def update(self, slug: str, item_id: str, patch: dict[str, Any]) -> dict[str, Any] | None:
        if self.get(slug, item_id) is None:
            return None
        self._col(slug).document(item_id).set({k: v for k, v in patch.items() if k != "id"}, merge=True)
        return self.get(slug, item_id)

    def delete(self, slug: str, item_id: str) -> bool:
        exists = self.get(slug, item_id) is not None
        if exists:
            self._col(slug).document(item_id).delete()
        return exists


_store: MemoryStore | FirestoreStore | None = None


def get_store():
    global _store
    if _store is not None:
        return _store
    cred_path = SETTINGS.firestore_credentials_json
    if cred_path and os.path.exists(cred_path):
        try:
            _store = FirestoreStore(cred_path)
        except Exception as exc:  # pragma: no cover - fallback keeps demo runnable
            print(f"[db] Firestore unavailable ({exc}); falling back to local JSON-backed store.")
    if _store is None:
        _store = MemoryStore()
    return _store
