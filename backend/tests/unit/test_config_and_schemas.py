import pytest
from app.core.config import Settings
from app.schemas.health import HealthResponse
from pydantic import ValidationError


def test_settings_defaults_and_env_overrides(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("APP_NAME", "Dubbing Test API")
    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("SQL_ECHO", "true")

    settings = Settings(_env_file=None)
    assert settings.app_name == "Dubbing Test API"
    assert settings.app_env == "test"
    assert settings.sql_echo is True
    assert "asyncpg" in settings.database_url.get_secret_value()


def test_health_response_forbids_extra_fields() -> None:
    valid = HealthResponse(
        status="ok",
        service="Dubbing V2 API",
        environment="test",
        database="connected",
    )
    assert valid.detail is None

    with pytest.raises(ValidationError):
        HealthResponse(
            status="ok",
            service="Dubbing V2 API",
            environment="test",
            database="connected",
            unexpected="boom",  # type: ignore[call-arg]
        )
