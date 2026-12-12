from typing import Literal

from app.schemas.common import AppBaseSchema


class HealthResponse(AppBaseSchema):
    """Health check response schema."""

    status: Literal["ok"]
    service: str
    environment: str
    database: Literal["connected", "disconnected"]
    detail: str | None = None
    scheduler: Literal["running", "stopped", "disabled"] = "disabled"
    pool: dict[str, int | str | None] | None = None
