from fastapi import APIRouter

from ..db import get_store
from ..schemas import PrepPredictionRequest
from ..services.predictor import predict

router = APIRouter()


@router.post("/api/predictions/prep")
def prep_prediction(req: PrepPredictionRequest):
    """Feature #2 advisory portion estimate. Always advisory; human confirms."""
    history = get_store().list("waste-logs")
    result = predict(history, req.model_dump(exclude_none=False))
    return result
