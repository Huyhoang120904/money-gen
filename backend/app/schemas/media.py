from datetime import datetime
from typing import Any, Literal

from pydantic import Field, field_validator, model_validator

from app.schemas.common import (
    AppBaseSchema,
    PageResponse,
    PatchSchema,
    normalize_optional_text,
    patch_field,
    strip_required_text,
)

MediaSourceType = Literal["manual", "input_dir", "upload"]


class MediaCreate(AppBaseSchema):
    """Create a media item manually or by selecting a video inside input_directory."""

    name: str | None = Field(default=None, max_length=255)
    source_type: MediaSourceType = "manual"
    source_relative_path: str | None = Field(default=None, max_length=1500)
    source_filename: str | None = Field(default=None, max_length=512)
    duration_ms: int = Field(default=0, ge=0)
    metadata_json: dict[str, Any] = Field(default_factory=dict)

    @field_validator("name", "source_relative_path", "source_filename")
    @classmethod
    def trim_optional_strings(cls, value: str | None) -> str | None:
        return normalize_optional_text(value)

    @model_validator(mode="after")
    def validate_source(self) -> "MediaCreate":
        if self.source_type == "input_dir":
            if not self.source_relative_path:
                raise ValueError("Cần chọn file video từ thư mục input.")
            if not self.name:
                self.name = self.source_relative_path.rsplit("/", 1)[-1].rsplit("\\", 1)[-1]
        else:
            if not self.name:
                raise ValueError("Tên media không được để trống.")
        return self


class MediaPatch(PatchSchema):
    """Partial update payload for a media item."""

    name: str = patch_field(min_length=1, max_length=255)
    source_filename: str | None = patch_field(max_length=512)
    duration_ms: int = patch_field(ge=0)
    metadata_json: dict[str, Any] = patch_field()

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return strip_required_text(value, empty_message="Tên media không được để trống.")

    @field_validator("source_filename")
    @classmethod
    def clean_filename(cls, value: str | None) -> str | None:
        return normalize_optional_text(value)


class MediaRead(AppBaseSchema):
    """Serialized media item with speaker count and latest job summary."""

    id: str
    project_id: str
    name: str
    source_type: MediaSourceType
    source_filename: str | None
    source_path: str | None
    byte_size: int | None
    duration_ms: int
    timeline_version: int
    transcript_fingerprint: str | None
    metadata_json: dict[str, Any]
    speakers_count: int = 0
    latest_job_id: str | None = None
    latest_job_status: str | None = None
    created_at: datetime
    updated_at: datetime


MediaPage = PageResponse[MediaRead]
