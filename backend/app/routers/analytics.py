"""P2 analytics, audit, simulation, notifications, preferences, and demo reset routes."""

from __future__ import annotations

import csv
import io
from datetime import date, datetime
from typing import Any

from fastapi import APIRouter, Body, Query, Response
from pydantic import BaseModel, Field

from ..db import get_store

router = APIRouter()

IMPACT_CATEGORIES = [
    "predicted",
    "measured",
    "donated",
    "collected",
    "recipient_confirmed",
    "estimated_env",
]


class ScenarioRequest(BaseModel):
    portionsA: int = Field(ge=1, le=50000, default=100)
    portionsB: int = Field(ge=1, le=50000, default=90)
    assumedDiners: int = Field(ge=1, le=50000, default=86)
    portionWeightKg: float = Field(gt=0, le=5, default=0.35)


class PreferencesPayload(BaseModel):
    lang: str = "en"
    lowBandwidth: bool = False


@router.post("/api/scenarios")
def simulate_scenarios(req: ScenarioRequest):
    """Feature #12 — Digital Twin & Scenario Simulator (explicitly marked simulated)."""
    def calc(label: str, portions: int) -> dict[str, Any]:
        surplus_portions = max(0, portions - req.assumedDiners)
        shortfall_portions = max(0, req.assumedDiners - portions)
        return {
            "label": label,
            "portions": portions,
            "estimatedSurplusPortions": surplus_portions,
            "estimatedSurplusKg": round(surplus_portions * req.portionWeightKg, 2),
            "estimatedShortfallPortions": shortfall_portions,
            "estimatedShortfallKg": round(shortfall_portions * req.portionWeightKg, 2),
            "assumptions": f"Assumes {req.assumedDiners} diners and {req.portionWeightKg:.2f} kg/portion.",
        }

    return {
        "scenarios": [
            calc("Scenario A", req.portionsA),
            calc("Scenario B", req.portionsB),
        ],
        "simulated": True,
        "note": "Arithmetic scenario estimate only — not a live digital twin or achieved impact.",
    }


@router.get("/api/impact-ledger/totals")
def impact_ledger_totals(siteId: str | None = Query(default=None)):
    """Feature #11 — Returns six strictly separated category totals (never merged)."""
    rows = get_store().list("impact-ledger", siteId)
    totals: dict[str, float] = {cat: 0.0 for cat in IMPACT_CATEGORIES}
    counts: dict[str, int] = {cat: 0 for cat in IMPACT_CATEGORIES}
    for row in rows:
        cat = row.get("category")
        if cat in totals:
            totals[cat] = round(totals[cat] + float(row.get("quantity") or 0), 3)
            counts[cat] += 1
    return {
        "totalsByCategory": totals,
        "countsByCategory": counts,
        "mergedTotalProvided": False,
        "note": "Categories remain strictly separated; predicted, measured, donated, collected, recipient_confirmed, and estimated_env are never combined.",
    }


@router.get("/api/impact-ledger/export.csv")
def export_impact_ledger_csv(siteId: str | None = Query(default=None)):
    rows = get_store().list("impact-ledger", siteId)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["id", "date", "category", "siteId", "quantity", "unit", "source", "notes"])
    for r in rows:
        writer.writerow([
            r.get("id", ""),
            r.get("date", ""),
            r.get("category", ""),
            r.get("siteId", ""),
            r.get("quantity", ""),
            r.get("unit", ""),
            r.get("source", ""),
            r.get("notes", ""),
        ])
    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="meal-mitra-impact-ledger.csv"'},
    )


@router.get("/api/metrics")
def validation_metrics(siteId: str | None = Query(default=None)):
    """Validation metrics aligned with PPT slide 10."""
    store = get_store()
    waste_logs = store.list("waste-logs", siteId)
    rescue_requests = store.list("rescue-requests", siteId)
    ledger = store.list("impact-ledger", siteId)

    total_waste = sum(float(w.get("quantity") or 0) for w in waste_logs)
    total_meals = sum(float(w.get("mealsServed") or 0) for w in waste_logs)
    waste_per_meal = round(total_waste / total_meals, 4) if total_meals > 0 else None

    active_rescues = [r for r in rescue_requests if r.get("status") != "Cancelled"]
    completed_rescues = [
        r for r in active_rescues if r.get("status") in {"Collected", "Recipient Confirmed"}
    ]
    completion_pct = (
        round((len(completed_rescues) / len(active_rescues)) * 100, 1)
        if active_rescues
        else None
    )

    collected_total = sum(
        float(r.get("quantity") or 0) for r in ledger if r.get("category") == "collected"
    )

    return {
        "wastePerMealServed": waste_per_meal,
        "totalLoggedWasteQty": round(total_waste, 2),
        "totalLoggedMealsServed": int(total_meals),
        "rescueCompletionPct": completion_pct,
        "activeRescueCount": len(active_rescues),
        "completedRescueCount": len(completed_rescues),
        "ledgerCollectedQty": round(collected_total, 2),
        "note": "Metrics computed from current store records (sample/demo records unless real measurements are entered).",
    }


@router.get("/api/notifications")
def list_notifications(siteId: str | None = Query(default=None), role: str | None = Query(default=None)):
    """In-app reminders derived from near-expiry inventory (restaurant owner) & rescue tasks."""
    store = get_store()
    items: list[dict[str, Any]] = []
    today = date.today()

    if role in (None, "", "kitchen"):
        for inv in store.list("inventory", siteId):
            exp_str = inv.get("expiryDate")
            if not exp_str:
                continue
            try:
                exp_date = datetime.strptime(exp_str, "%Y-%m-%d").date()
            except ValueError:
                continue
            diff = (exp_date - today).days
            if diff <= 3:
                severity = "red" if diff <= 0 else "amber"
                if diff < 0:
                    label = f"Expired {abs(diff)} day(s) ago"
                elif diff == 0:
                    label = "Expires today"
                elif diff == 1:
                    label = "Expires tomorrow"
                else:
                    label = f"Expires in {diff} days"
                items.append({
                    "id": f"ntf-inv-{inv.get('id')}",
                    "siteId": inv.get("siteId"),
                    "severity": severity,
                    "title": f"{label}: {inv.get('item')}",
                    "message": f"{inv.get('quantity')} {inv.get('unit')} — check storage condition before expiry.",
                    "link": "#/feature/13",
                    "read": False,
                    "delivery": "in-app-simulated",
                })

    for task in store.list("rescue-requests", siteId):
        if task.get("status") == "Needs Human Review" or task.get("isEmergency"):
            if task.get("status") == "Cancelled":
                continue
            items.append({
                "id": f"ntf-rsc-{task.get('id')}",
                "siteId": task.get("siteId"),
                "severity": "red" if task.get("isEmergency") else "amber",
                "title": f"Human review needed: {task.get('title')}",
                "message": f"Current stage: {task.get('status')}. Confirm partner/safety before dispatch.",
                "link": "#/feature/18",
                "read": False,
                "delivery": "in-app-simulated",
            })

    return {"items": items, "count": len(items), "delivery": "in-app-simulated"}


@router.get("/api/preferences")
def get_preferences():
    prefs = get_store().get("preferences", "default") or {"id": "default", "lang": "en", "lowBandwidth": False}
    return {"preferences": prefs}


@router.put("/api/preferences")
def save_preferences(payload: PreferencesPayload):
    store = get_store()
    data = {"lang": payload.lang if payload.lang in {"en", "kn"} else "en", "lowBandwidth": bool(payload.lowBandwidth)}
    updated = store.update("preferences", "default", data)
    if updated is None:
        updated = store.add("preferences", {"id": "default", **data})
    return {"preferences": updated}


@router.post("/api/demo/reset")
def reset_demo_store():
    """Resets local store to the clearly labelled sample seed dataset."""
    store = get_store()
    if hasattr(store, "reset"):
        store.reset()
        return {"reset": True, "mode": store.mode}
    return {"reset": False, "mode": store.mode, "note": "Reset is only available for local store."}
