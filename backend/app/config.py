from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Meal Mitra API"
    version: str = "1.0.0"

    # CORS: comma-separated origins; "*" for local development
    cors_origins: str = "*"

    # predictor: "auto" | "sklearn" | "rule"
    predictor_mode: str = "auto"

    # Optional integrations — leave unset to run offline demo mode
    gemini_api_key: str | None = None
    firestore_credentials_json: str | None = None

    # Public frontend URL embedded in batch QR payloads (traceability only)
    public_base_url: str = "http://localhost:8000"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def gemini_enabled(self) -> bool:
        return bool(self.gemini_api_key)


@lru_cache
def get_settings() -> Settings:
    return Settings()
