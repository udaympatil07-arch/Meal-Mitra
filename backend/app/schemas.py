"""Shared request schemas. Records are otherwise flexible dicts because the
frontend seed shapes evolve; strict models live only where the UI contract is
fixed (prediction payload, match suggestion, health probe).
"""

from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str = "ok"
    version: str
    data_store: str
    gemini_enabled: bool
    predictor_mode: str


class PrepPredictionRequest(BaseModel):
    siteId: str | None = None
    serviceDate: str | None = None
    menuItem: str | None = None
    expectedAttendance: int = Field(ge=0, default=0)
    showupPct: float = Field(ge=0, le=200, default=100)
    bufferPct: float = Field(ge=0, le=100, default=0)
    contextNotes: str | None = ""


class PrepPredictionResponse(BaseModel):
    recommended_portions: int
    notes: str
    mode: str  # "rule" | "sklearn"
    advisory: bool = True
    inputs: dict


class RescueMatchRequest(BaseModel):
    rescueRequestId: str | None = None
    siteId: str | None = None
    category: str | None = None
    quantity: float = 0
    unit: str = "kg"
    pickupWindow: str | None = None
