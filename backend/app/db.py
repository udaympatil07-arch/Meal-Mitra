"""Data layer abstraction.

Default: JSON-persisted local store starting completely empty (no demo records).
When FIRESTORE_CREDENTIALS_JSON points to a Firebase service-account JSON, the
same interface is backed by Cloud Firestore. No secrets are ever sent to the
browser.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import secrets
import threading
import uuid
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


def seed_data() -> dict[str, list[dict[str, Any]]]:
    """Clean empty store with one default primary site."""
    return {
        "sites": [
            {
                "id": "site-main",
                "name": "Main Site",
                "area": "Primary Location",
                "type": "Kitchen / Organisation",
                "dailyMealsAvg": 0,
            },
        ],
        "waste-logs": [],
        "inventory": [],
        "partners": [],
        "volunteers": [],
        "batches": [],
        "rescue-requests": [],
        "events": [],
        "impact-ledger": [],
        "experiments": [],
        "purchase-plans": [],
        "exchanges": [],
        "incidents": [],
        "pathways": [],
        "menu-flags": [],
        "preferences": [
            {"id": "default", "lang": "en", "lowBandwidth": False},
        ],
        "users": [],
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
                print(f"[db] Failed to read {self._persist_path} ({exc}); resetting store.")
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
        except Exception as exc:  # pragma: no cover - fallback keeps app runnable
            print(f"[db] Firestore unavailable ({exc}); falling back to local JSON-backed store.")
    if _store is None:
        _store = MemoryStore()
    return _store
