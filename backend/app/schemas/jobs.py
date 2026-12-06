from datetime import datetime
from typing import Any, Literal

from pydantic import Field

from app.schemas.common import AppBaseSchema, PageResponse
from app.schemas.profiles import ProcessingMode

HardwareProfile = Literal["cpu", "cuda_8gb"]
JobStatus = Literal["queued", "running", "completed", "needs_review", "failed", "cancelled"]


class JobCreate(AppBaseSchema):
    """Enqueue a localization job for a media item with locked configuration."""

    processing_profile_id: str | None = Field(default=None, min_length=1, max_length=64)
    profile: HardwareProfile | None = None
    options: dict[str, Any] = Field(default_factory=dict)


class JobRead(AppBaseSchema):
    """Serialized job queue record with resolved snapshot configuration."""

    id: str
    project_id: str
    media_id: str
    processing_profile_id: str
    mode: ProcessingMode
    status: JobStatus
    profile: HardwareProfile
    options_json: dict[str, Any]
    idempotency_key: str | None
    lease_version: int
    lease_expires_at: datetime | None
    cancel_requested_at: datetime | None
    error_code: str | None
    error_message: str | None
    created_at: datetime
    updated_at: datetime


JobPage = PageResponse[JobRead]
