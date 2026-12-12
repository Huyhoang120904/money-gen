from datetime import datetime
from typing import Literal

from pydantic import Field, field_validator

from app.schemas.common import (
    AppBaseSchema,
    PatchSchema,
    normalize_optional_text,
    patch_field,
    strip_required_text,
)


class AppSettingsRead(AppBaseSchema):
    """Current local application settings and hardware availability."""

    input_directory: str | None
    output_directory: str
    default_profile: Literal["cpu", "cuda_8gb"]
    cuda_available: bool
    cuda_reason: str | None


class AppSettingsPatch(PatchSchema):
    """Partial update payload for local application settings."""

    input_directory: str | None = patch_field(max_length=2000)
    output_directory: str = patch_field(min_length=1, max_length=2000)
    default_profile: Literal["cpu", "cuda_8gb"] = patch_field()

    @field_validator("input_directory")
    @classmethod
    def clean_input_directory(cls, value: str | None) -> str | None:
        return normalize_optional_text(value)

    @field_validator("output_directory")
    @classmethod
    def clean_output_directory(cls, value: str) -> str:
        return strip_required_text(value, empty_message="Thư mục output không được để trống.")


class InputVideoItem(AppBaseSchema):
    """Discovered video file inside the configured input directory."""

    name: str
    relative_path: str
    byte_size: int = Field(ge=0)
    modified_at: datetime


class InputVideoListResponse(AppBaseSchema):
    """Response listing video files discovered under input_directory."""

    input_directory: str | None
    items: list[InputVideoItem]
    total: int
