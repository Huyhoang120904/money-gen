from typing import Literal

from pydantic import BaseModel, ConfigDict


class HealthResponse(BaseModel):
    """Health check response schema."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["ok"]
    service: str
    environment: str
    database: Literal["connected", "disconnected"]
    detail: str | None = None
