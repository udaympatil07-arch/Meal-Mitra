from fastapi import APIRouter

from ..config import get_settings
from ..db import get_store

router = APIRouter()
settings = get_settings()


@router.get("/api/health")
def health():
    store = get_store()
    return {
        "status": "ok",
        "version": settings.version,
        "data_store": store.mode,
        "gemini_enabled": settings.gemini_enabled,
        "predictor_mode": settings.predictor_mode,
    }


@router.get("/api/auth/me")
def me():
    """Demo identity. Production: JWT/session from FastAPI (or Firebase Auth)
    with RBAC enforced server-side; the frontend role switcher is only a preview."""
    store = get_store()
    site_ids = [s["id"] for s in store.list("sites")]
    return {
        "id": "demo-admin",
        "name": "Demo Administrator (local mode)",
        "role": "admin",
        "siteIds": site_ids,
        "authMode": "demo-no-token",
        "note": "Replace with authenticated login before any real deployment.",
    }


@router.get("/api/sites")
def sites():
    return {"items": get_store().list("sites")}
