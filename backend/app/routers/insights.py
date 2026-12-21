from fastapi import APIRouter, Query

from ..db import get_store
from ..services import detective, gemini

router = APIRouter()


@router.get("/api/insights/waste")
def waste_insights(siteId: str | None = Query(default=None)):
    """Feature #1 recurring-pattern summary (rule-based; optional Gemini note)."""
    logs = get_store().list("waste-logs", siteId)
    analysis = detective.analyze(logs)
    analysis["geminiAdvisory"] = gemini.advisory(analysis)
    analysis["humanDecisionRequired"] = True
    return analysis
