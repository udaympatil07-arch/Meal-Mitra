"""Feature #2 — Predictive Food Preparation Optimiser (advisory only).

Rule baseline mirrors the transparent formula used in the frontend demo:
expected diners = attendance x show-up %, plus a safety buffer. When enough
logged history exists and mode != "rule", a small scikit-learn Ridge model
adjusts the estimate using past prepared vs served quantities, weekday and
month. The output is always labelled advisory: kitchen staff confirm before
food is prepared.
"""

from __future__ import annotations

import math
from datetime import date

from ..config import get_settings

SETTINGS = get_settings()
MIN_ROWS_FOR_SKLEARN = 8


def rule_portions(attendance: int, showup_pct: float, buffer_pct: float) -> tuple[int, dict]:
    diners = round(attendance * showup_pct / 100.0)
    buffer_portions = math.ceil(diners * buffer_pct / 100.0)
    return diners + buffer_portions, {
        "expected_diners": diners,
        "buffer_portions": buffer_portions,
        "basis": "attendance x show-up % plus buffer (transparent rule).",
    }


def _features(meals_served: float, day_obj: date) -> list[float]:
    return [float(meals_served), float(day_obj.weekday()), float(day_obj.month)]


def _fit_sklearn(history: list[dict], attendance: int, service_date: date):
    """Return (predicted_prepared_for_attendance, row_count) or None when the
    history is too small or sklearn unavailable."""
    try:
        import numpy as np
        from sklearn.linear_model import Ridge
    except Exception:
        return None

    X, y = [], []
    for row in history:
        served, prepared = row.get("mealsServed"), row.get("prepared")
        if served is None or prepared is None:
            continue
        try:
            row_date = date.fromisoformat(str(row.get("date")))
        except (TypeError, ValueError):
            row_date = service_date
        X.append(_features(served, row_date))
        y.append(float(prepared))

    if len(X) < MIN_ROWS_FOR_SKLEARN:
        return None
    model = Ridge(alpha=1.0).fit(np.array(X), np.array(y))
    predicted = float(model.predict(np.array([_features(attendance, service_date)]))[0])
    return predicted, len(X)


def predict(history: list[dict], payload: dict) -> dict:
    attendance = int(payload.get("expectedAttendance") or 0)
    showup_pct = float(payload.get("showupPct") or 100)
    buffer_pct = float(payload.get("bufferPct") or 0)
    service_date_raw = payload.get("serviceDate") or date.today().isoformat()
    try:
        service_date = date.fromisoformat(service_date_raw)
    except ValueError:
        service_date = date.today()

    rule_total, rule_detail = rule_portions(attendance, showup_pct, buffer_pct)
    notes_parts = [rule_detail["basis"]]
    recommended, mode = rule_total, "rule"

    if SETTINGS.predictor_mode in ("auto", "sklearn"):
        fitted = _fit_sklearn(history, attendance, service_date)
        if fitted is not None:
            predicted, row_count = fitted
            diners = rule_detail["expected_diners"]
            buffer = rule_detail["buffer_portions"]
            recommended = max(rule_total, math.ceil(predicted * (diners / max(attendance, 1)) + buffer))
            mode = "sklearn"
            notes_parts.append(
                f"Adjusted with a Ridge regression on {row_count} logged services (meals served, weekday, month); "
                "history currently comes from seed/demo records — retrain on real kitchen data before relying on numbers."
            )
        elif SETTINGS.predictor_mode == "sklearn":
            notes_parts.append("Insufficient history for sklearn; rule baseline used.")

    notes_parts.append("Advisory estimate only — kitchen staff confirm portions; AI does not approve preparation or food safety.")

    return {
        "recommended_portions": int(recommended),
        "notes": " ".join(notes_parts),
        "mode": mode,
        "advisory": True,
        "inputs": {
            "siteId": payload.get("siteId"),
            "serviceDate": payload.get("serviceDate"),
            "menuItem": payload.get("menuItem"),
            "expectedAttendance": attendance,
            "showupPct": showup_pct,
            "bufferPct": buffer_pct,
            "expectedDiners": rule_detail["expected_diners"],
        },
    }
