from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[3]
ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env file."""

    app_name: str = "Dubbing V2 API"
    app_env: str = "development"
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"

    database_url: SecretStr = SecretStr(
        "postgresql+asyncpg://postgres:postgres@127.0.0.1:5432/dubbing_v2"
    )
    sql_echo: bool = False
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ]

    data_directory: Path | None = None

    db_pool_size: int = Field(default=10, ge=1, le=100)
    db_max_overflow: int = Field(default=20, ge=0, le=100)
    db_pool_timeout: float = Field(default=10.0, gt=0)
    db_pool_recycle: int = Field(default=1800, ge=60)
    db_connect_timeout: float = Field(default=3.0, gt=0)
    db_command_timeout: float = Field(default=30.0, gt=0)
    db_statement_timeout_ms: int = Field(default=15_000, ge=1000)
    db_lock_timeout_ms: int = Field(default=5_000, ge=500)

    scheduler_enabled: bool = True
    scheduler_tmp_cleanup_interval_seconds: int = Field(default=300, ge=10)
    scheduler_tmp_max_age_seconds: int = Field(default=900, ge=60)
    scheduler_health_interval_seconds: int = Field(default=30, ge=5)

    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def resolved_data_directory(self) -> Path:
        """Return resolved local data directory path."""
        base = self.data_directory if self.data_directory is not None else REPO_ROOT / "data"
        return base.expanduser().resolve()


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
