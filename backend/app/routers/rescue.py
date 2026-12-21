from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Body, HTTPException, Query

from ..db import get_store
from ..schemas import RescueMatchRequest
from ..services.matching import suggest_partners

router = APIRouter()

# Stages where PPT slide 8 requires explicit human confirmation before moving on.
CONSEQUENTIAL_STATUSES = {
    "Approved",
    "Pickup Arranged",
    "Collected",
    "Recipient Confirmed",
    "Cancelled",
}


@router.get("/api/rescue-requests")
def list_rescue(siteId: str | None = Query(default=None)):
    items = get_store().list("rescue-requests", siteId)
    return {"items": items, "count": len(items)}


@router.post("/api/rescue-requests")
def create_rescue(payload: dict[str, Any] = Body(...)):
    payload = dict(payload)
    payload.setdefault("status", "Needs Human Review")
    payload.setdefault("createdAt", datetime.now(timezone.utc).isoformat())
    item = get_store().add("rescue-requests", payload)
    return {"item": item}


@router.patch("/api/rescue-requests/{item_id}")
def patch_rescue(item_id: str, payload: dict[str, Any] = Body(...)):
    store = get_store()
    current = store.get("rescue-requests", item_id)
    if current is None:
        raise HTTPException(status_code=404, detail="Rescue request not found.")

    new_status = payload.get("status")
    if new_status in CONSEQUENTIAL_STATUSES and not payload.get("humanConfirmedBy"):
        raise HTTPException(
            status_code=400,
            detail=f"Stage '{new_status}' requires humanConfirmedBy (human approval per project safety boundary).",
        )
    payload = dict(payload)
    payload["updatedAt"] = datetime.now(timezone.utc).isoformat()
    updated = store.update("rescue-requests", item_id, payload)
    return {"item": updated}


@router.delete("/api/rescue-requests/{item_id}")
def delete_rescue(item_id: str):
    ok = get_store().delete("rescue-requests", item_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Rescue request not found.")
    return {"deleted": item_id}


@router.post("/api/rescue/matches")
def matches(req: RescueMatchRequest):
    """Feature #6 transparent match suggestions; human confirms every handover."""
    store = get_store()
    site = store.get("sites", req.siteId) if req.siteId else None
    suggestions = suggest_partners(
        store.list("partners"), req.category, float(req.quantity or 0), site
    )
    return {
        "request": req.model_dump(exclude_none=True),
        "suggestions": suggestions,
        "humanConfirmationRequired": True,
        "note": "Suggestions only — no dispatch, allocation or safety decision is made by the API.",
    }
