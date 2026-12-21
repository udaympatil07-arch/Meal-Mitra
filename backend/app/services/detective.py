"""Feature #1 — AI Food Waste Detective (rule-based pattern summary today;
Gemini can add plain-language narration when a key is configured)."""

from __future__ import annotations

from collections import defaultdict


def analyze(waste_logs: list[dict]) -> dict:
    total_qty: dict[str, float] = defaultdict(float)
    by_dish: dict[str, list[dict]] = defaultdict(list)
    reason_counts: dict[str, int] = defaultdict(int)
    site_totals: dict[str, float] = defaultdict(float)

    for row in waste_logs:
        qty = float(row.get("quantity") or 0)
        unit = row.get("unit") or "kg"
        total_qty[unit] += qty
        dish = row.get("dish") or "Unnamed dish"
        reason = row.get("reason") or "Unspecified reason"
        site = row.get("siteId") or "unknown-site"
        by_dish[dish].append(row)
        reason_counts[reason] += 1
        site_totals[site] += qty

    top_dishes = []
    for dish, rows in by_dish.items():
        avg = sum(float(r.get("quantity") or 0) for r in rows) / len(rows)
        top_dishes.append({
            "dish": dish,
            "occurrences": len(rows),
            "avgQuantity": round(avg, 2),
            "units": rows[0].get("unit") or "kg",
            "recurring": len(rows) >= 2,
            "commonReason": max(rows, key=lambda r: reason_counts.get(r.get("reason") or "", 0)).get("reason"),
        })
    top_dishes.sort(key=lambda d: (d["recurring"], d["occurrences"], d["avgQuantity"]), reverse=True)

    top_reasons = sorted(
        ({"reason": k, "count": v} for k, v in reason_counts.items()),
        key=lambda r: r["count"], reverse=True,
    )

    recurring = [d for d in top_dishes if d["recurring"]]
    insights = []
    if recurring:
        names = ", ".join(d["dish"] for d in recurring[:3])
        insights.append(f"Recurring waste appears around: {names}. Review portions, recipes and prep counts for these dishes.")
    if top_reasons:
        insights.append(f"Most frequent logged reason: {top_reasons[0]['reason']} ({top_reasons[0]['count']} records).")
    insights.append("Pattern summary derived from saved waste logs; it flags areas for investigation, not conclusions about food safety.")

    return {
        "recordCount": len(waste_logs),
        "totalsByUnit": dict(total_qty),
        "topDishes": top_dishes[:8],
        "topReasons": top_reasons,
        "siteTotalsKgLike": dict(site_totals),
        "recurringDishes": recurring,
        "insights": insights,
        "mode": "rule-based",
    }
