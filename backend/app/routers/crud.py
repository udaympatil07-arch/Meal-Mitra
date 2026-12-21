"""Generic CRUD for the documented collections (README contract).

`batches` and `rescue-requests` live in dedicated routers because they add QR
generation and human-confirmation rules respectively.
"""

from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Body, HTTPException, Query, Request

from ..db import get_store

router = APIRouter()

# slug -> allowed HTTP methods (production RBAC will narrow these per role)
COLLECTIONS: dict[str, set[str]] = {
    "waste-logs": {"GET", "POST", "PUT", "PATCH", "DELETE"},
    "inventory": {"GET", "POST", "PUT", "PATCH", "DELETE"},
    "experiments": {"GET", "POST", "PUT", "PATCH", "DELETE"},
    "purchase-plans": {"GET", "POST", "PUT", "PATCH", "DELETE"},
    "events": {"GET", "POST", "PUT", "PATCH", "DELETE"},
    "exchanges": {"GET", "POST", "PATCH", "DELETE"},
    "partners": {"GET", "POST", "PUT", "DELETE"},
    "volunteers": {"GET", "POST", "PUT", "DELETE"},
    "incidents": {"GET", "POST", "PUT", "DELETE"},
    "pathways": {"GET", "POST", "DELETE"},
    "impact-ledger": {"GET", "POST", "DELETE"},
    "menu-flags": {"GET", "POST", "PUT", "PATCH", "DELETE"},
    "sites": {"GET", "POST", "PUT", "PATCH", "DELETE"},
}


def _guard(slug: str, method: str) -> None:
    if slug not in COLLECTIONS:
        raise HTTPException(status_code=404, detail=f"Unknown collection '{slug}'.")
    if method not in COLLECTIONS[slug]:
        raise HTTPException(status_code=405, detail=f"Method {method} not allowed for '{slug}'.")


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


@router.get("/api/{slug}")
def list_items(slug: str, siteId: str | None = Query(default=None)):
    _guard(slug, "GET")
    items = get_store().list(slug, siteId)
    return {"items": items, "count": len(items)}


@router.post("/api/{slug}")
def create_item(slug: str, payload: dict[str, Any] = Body(...)):
    _guard(slug, "POST")
    payload = dict(payload)
    payload.setdefault("createdAt", _now())
    item = get_store().add(slug, payload)
    return {"item": item}


@router.put("/api/{slug}/{item_id}")
@router.patch("/api/{slug}/{item_id}")
def update_item(request: Request, slug: str, item_id: str, payload: dict[str, Any] = Body(...)):
    method = request.method
    _guard(slug, method)
    payload = dict(payload)
    payload["updatedAt"] = _now()
    updated = get_store().update(slug, item_id, payload)
    if updated is None:
        raise HTTPException(status_code=404, detail=f"'{slug}' record '{item_id}' not found.")
    return {"item": updated}


@router.delete("/api/{slug}/{item_id}")
def delete_item(slug: str, item_id: str):
    _guard(slug, "DELETE")
    ok = get_store().delete(slug, item_id)
    if not ok:
        raise HTTPException(status_code=404, detail=f"'{slug}' record '{item_id}' not found.")
    return {"deleted": item_id}
