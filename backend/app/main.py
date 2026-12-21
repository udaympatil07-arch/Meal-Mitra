from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .config import get_settings
from .db import get_store
from .routers import analytics, batches, crud, insights, prediction, rescue, system

settings = get_settings()
ROOT_DIR = Path(__file__).resolve().parents[2]


@asynccontextmanager
async def lifespan(app: FastAPI):
    store = get_store()
    print(
        f"[Meal Mitra API] store={store.mode} predictor={settings.predictor_mode} "
        f"gemini={'on' if settings.gemini_enabled else 'off'}"
    )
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

# Specific API routers first, generic CRUD last
app.include_router(system.router)
app.include_router(prediction.router)
app.include_router(insights.router)
app.include_router(rescue.router)
app.include_router(batches.router)
app.include_router(analytics.router)
app.include_router(crud.router)

# Serve frontend static directories directly so http://localhost:8000 runs the full website
for static_dir in ("css", "js", "assets"):
    dir_path = ROOT_DIR / static_dir
    if dir_path.is_dir():
        app.mount(f"/{static_dir}", StaticFiles(directory=str(dir_path)), name=static_dir)


@app.get("/", include_in_schema=False)
def serve_frontend():
    index_file = ROOT_DIR / "index.html"
    if index_file.is_file():
        return FileResponse(str(index_file))
    return {"service": settings.app_name, "docs": "/docs", "health": "/api/health"}
