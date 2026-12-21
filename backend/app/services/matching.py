"""Feature #6 — NGO Demand Prediction & Matching (transparent suggestions only).

Scoring explains category fit, spare capacity and area overlap. Every suggestion
requires human confirmation before handover; the endpoint never books a pickup.
"""

from __future__ import annotations


def _area_score(partner_area: str | None, site_area: str | None) -> int:
    if not partner_area or not site_area:
        return 0
    p_tokens = set(partner_area.lower().replace(",", " ").split())
    s_tokens = set(site_area.lower().replace(",", " ").split())
    common = p_tokens & s_tokens - {"bengaluru", "karnataka", "india"}
    return 30 if common else 8


def suggest_partners(partners: list[dict], category: str | None, quantity: float, site: dict | None) -> list[dict]:
    suggestions = []
    site_area = (site or {}).get("area")
    for p in partners:
        reasons = []
        score = 0

        p_cats = p.get("categories") or []
        if category and any(c.lower() == category.lower() for c in p_cats):
            score += 50
            reasons.append(f"accepts category '{category}'")
        elif category:
            score += 12
            reasons.append("category not explicitly listed — verify with partner")

        capacity = float(p.get("capacityKg") or 0)
        if capacity >= quantity:
            score += 30
            reasons.append(f"declared capacity {capacity:g} kg covers request ~{quantity:g}")
        else:
            score += 10
            reasons.append(f"declared capacity {capacity:g} kg may be insufficient for {quantity:g}")

        score += _area_score(p.get("area"), site_area)
        if site_area and p.get("area"):
            reasons.append(f"location: {p.get('area')} (kitchen: {site_area})")

        if p.get("reviewStatus") == "Profile reviewed":
            score += 5
            reasons.append("profile already reviewed (still not a food-safety guarantee)")

        suggestions.append({
            "partnerId": p.get("id"),
            "partnerName": p.get("name"),
            "reviewStatus": p.get("reviewStatus"),
            "capacityKg": capacity,
            "score": round(score, 1),
            "reasons": reasons,
            "requiresHumanConfirmation": True,
        })

    suggestions.sort(key=lambda s: s["score"], reverse=True)
    return suggestions
