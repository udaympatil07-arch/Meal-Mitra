"""Optional Gemini advisory wrapper (PPT slide 7: explanations and advice only).

The API key lives only here, on the backend. If the package or key is missing,
callers receive None and the rule-based summary stands. Gemini output never
approves food safety or allocation.
"""

from __future__ import annotations

import json

from ..config import get_settings

SETTINGS = get_settings()


def advisory(analysis: dict) -> str | None:
    if not SETTINGS.gemini_enabled:
        return None
    try:
        import google.generativeai as genai  # type: ignore

        genai.configure(api_key=SETTINGS.gemini_api_key)
        model = genai.GenerativeModel("gemini-1.5-flash")
        prompt = (
            "You are an advisory assistant for a food-waste prevention platform. "
            "Using ONLY the rule-based pattern data below, give 3 short, cautious suggestions "
            "for kitchen staff to investigate. Do not certify food safety, do not state impact results, "
            "and remind that a human decides. Data: "
            + json.dumps(analysis.get("topDishes", [])[:5])
            + " reasons: " + json.dumps(analysis.get("topReasons", [])[:5])
        )
        response = model.generate_content(prompt)
        text = (response.text or "").strip()
        return text or None
    except Exception as exc:  # pragma: no cover - optional integration
        return f"Gemini advisory unavailable ({exc}); rule-based summary used instead."
