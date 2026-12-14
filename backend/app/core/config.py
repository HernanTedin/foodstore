from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parents[2]  # carpeta backend/


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BASE_DIR / ".env", extra="ignore")

    DATABASE_URL: str
    SECRET_KEY: str = Field(min_length=32)
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    CORS_ORIGINS: list[str] = ["http://localhost:5173"]
    ENVIRONMENT: Literal["development", "production", "test"] = "development"
    # Carpeta de las imágenes subidas. Vacío = backend/media.
    MEDIA_DIR: Path = BASE_DIR / "media"

    @property
    def cookie_secure(self) -> bool:
        return self.ENVIRONMENT == "production"

    @field_validator("MEDIA_DIR", mode="before")
    @classmethod
    def media_por_defecto(cls, valor: object) -> object:
        """MEDIA_DIR vacío en el .env usa la carpeta por defecto (y no la carpeta actual)."""
        return BASE_DIR / "media" if valor in (None, "") else valor

    @field_validator("DATABASE_URL")
    @classmethod
    def usar_driver_psycopg(cls, valor: str) -> str:
        return valor.replace("postgresql://", "postgresql+psycopg://", 1)


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]


settings = get_settings()
