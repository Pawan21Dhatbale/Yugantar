"""Application configuration loaded from environment variables / backend/.env."""

import json
from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed settings for DnyanSetu API (Team Yugantar)."""

    app_name: str = "DnyanSetu API"
    app_env: str = "development"
    api_prefix: str = "/api/v1"
    cors_origins: list[str] | str = ["http://localhost:5173", "http://127.0.0.1:5173"]

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> list[str]:
        """Accept JSON list, comma-separated string, or a single URL from hosting dashboards."""
        if isinstance(value, list):
            return [str(v).strip().rstrip("/") for v in value if str(v).strip()]
        if isinstance(value, str):
            raw = value.strip()
            if not raw:
                return ["http://localhost:5173"]
            if raw.startswith("["):
                try:
                    parsed = json.loads(raw)
                    if isinstance(parsed, list):
                        return [str(v).strip().rstrip("/") for v in parsed if str(v).strip()]
                except json.JSONDecodeError:
                    pass
            return [part.strip().rstrip("/") for part in raw.split(",") if part.strip()]
        return ["http://localhost:5173"]
    # When Supabase is not configured, run transparently in local in-memory prototype mode.
    demo_mode: bool = True

    # Supabase PostgreSQL, Auth, Storage
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""
    supabase_storage_bucket: str = "resumes"

    # Google Gemini API (LLM + Embeddings)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.8-flash"
    gemini_embedding_model: str = "gemini-embedding-001"
    embedding_dim: int = 768

    # Optional external verification providers (backend-only)
    github_token: str = ""
    judge0_api_url: str = ""
    judge0_api_key: str = ""

    # Document ingestion guardrails
    max_upload_mb: int = 5

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def is_supabase_configured(self) -> bool:
        return bool(self.supabase_url and self.supabase_service_role_key)

    @property
    def is_gemini_configured(self) -> bool:
        return bool(self.gemini_api_key)

    @property
    def is_github_configured(self) -> bool:
        return bool(self.github_token)

    @property
    def is_judge0_configured(self) -> bool:
        return bool(self.judge0_api_url and self.judge0_api_key)


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance so .env is only parsed once."""
    return Settings()


settings = get_settings()
