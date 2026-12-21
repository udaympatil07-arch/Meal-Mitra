from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .db import get_store
from .routers import batches, crud, insights, prediction, rescue, system

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    store = get_store()
    print(f"[Meal Mitra API] store={store.mode} predictor={settings.predictor_mode} "
          f"gemini={'on' if settings.gemini_enabled else 'off'}")
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.version,
    description=(
        "Meal Mitra backend — advisory AI, human approval at every food-safety, matching and "
        "allocation decision. See /docs for the documented contract."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Specific routers first, generic CRUD last
app.include_router(system.router)
app.include_router(prediction.router)
app.include_router(insights.router)
app.include_router(rescue.router)
app.include_router(batches.router)
app.include_router(crud.router)


@app.get("/", include_in_schema=False)
def root():
    return {"service": settings.app_name, "docs": "/docs", "health": "/api/health"}
