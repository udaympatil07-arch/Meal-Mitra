from typing import Any

from fastapi import APIRouter, Body, HTTPException, Response, Query

from ..db import get_store
from ..services.qr import make_batch_qr_png

router = APIRouter(prefix="/api/batches")


@router.get("")
def list_batches(siteId: str | None = Query(default=None)):
    items = get_store().list("batches", siteId)
    return {"items": items, "count": len(items)}


@router.post("")
def create_batch(payload: dict[str, Any] = Body(...)):
    item = get_store().add("batches", dict(payload))
    return {"item": item}


@router.put("/{item_id}")
@router.patch("/{item_id}")
def update_batch(item_id: str, payload: dict[str, Any] = Body(...)):
    updated = get_store().update("batches", item_id, dict(payload))
    if updated is None:
        raise HTTPException(status_code=404, detail="Batch not found.")
    return {"item": updated}


@router.delete("/{item_id}")
def delete_batch(item_id: str):
    ok = get_store().delete("batches", item_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Batch not found.")
    return {"deleted": item_id}


@router.get("/{batch_id}/qr")
def batch_qr(batch_id: str):
    """Feature #4 Python-generated QR (PNG). Traceability link only — never a
    food-safety certificate."""
    batch = get_store().get("batches", batch_id)
    if batch is None:
        raise HTTPException(status_code=404, detail=f"Batch '{batch_id}' not found.")
    try:
        png = make_batch_qr_png(batch)
    except Exception as exc:  # pragma: no cover
        raise HTTPException(status_code=503, detail=f"QR rendering unavailable: {exc}")
    return Response(content=png, media_type="image/png", headers={"Cache-Control": "no-store"})
