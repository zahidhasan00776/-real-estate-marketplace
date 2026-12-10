from functools import lru_cache
from pathlib import Path
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    APP_NAME: str = "real-estate-marketplace-ai-service"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    HOST: str = "0.0.0.0"
    PORT: int = 8000

    CORS_ORIGINS: str = "http://localhost:5000,http://127.0.0.1:5000,http://localhost:5173"
    BACKEND_URL: str = "http://localhost:5000"
    SERVICE_API_KEY: str = ""
    PRICE_MODEL_PATH: Path | None = None

    MISTRAL_API_KEY: str = ""
    MISTRAL_MODEL: str = "mistral-small-latest"
    MISTRAL_TEMPERATURE: float = 0.2

    EMBEDDING_MODEL_NAME: str = "sentence-transformers/all-MiniLM-L6-v2"
    SEMANTIC_WEIGHT: float = Field(default=0.60, ge=0, le=1)
    SOFT_FILTER_MISMATCH_WEIGHT: float = Field(default=0.40, ge=0, le=1)
    DUPLICATE_SIMILARITY_THRESHOLD: float = Field(default=0.88, ge=0, le=1)

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def mistral_configured(self) -> bool:
        return bool(self.MISTRAL_API_KEY) and not self.MISTRAL_API_KEY.startswith("your_")

    @property
    def service_auth_configured(self) -> bool:
        return len(self.SERVICE_API_KEY) >= 32 and not self.SERVICE_API_KEY.startswith("replace_with_")


@lru_cache
def get_settings() -> Settings:
    return Settings()
