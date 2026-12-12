from datetime import datetime

from pydantic import Field, field_validator

from app.schemas.common import (
    AppBaseSchema,
    PageResponse,
    PatchSchema,
    normalize_optional_text,
    patch_field,
    strip_required_text,
)


class ProjectCreate(AppBaseSchema):
    """Payload to create a new dubbing workspace project."""

    name: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return strip_required_text(value, empty_message="Tên project không được để trống.")

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        return normalize_optional_text(value)


class ProjectPatch(PatchSchema):
    """Partial update payload for a project using explicit UNSET vs None semantics."""

    name: str = patch_field(min_length=1, max_length=200)
    description: str | None = patch_field(max_length=5000)
    archived: bool = patch_field()

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return strip_required_text(value, empty_message="Tên project không được để trống.")

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        return normalize_optional_text(value)


class ProjectRead(AppBaseSchema):
    """Serialized project workspace representation with live counts."""

    id: str
    name: str
    description: str | None
    archived_at: datetime | None
    created_at: datetime
    updated_at: datetime
    media_count: int = 0
    active_jobs_count: int = 0
    profiles_count: int = 0
    completed_jobs_count: int = 0


ProjectPage = PageResponse[ProjectRead]
