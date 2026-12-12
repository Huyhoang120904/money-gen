from datetime import datetime
from typing import Any, Literal

from pydantic import Field, field_validator

from app.schemas.common import AppBaseSchema, PatchSchema, patch_field, strip_required_text

ProcessingMode = Literal["sub", "dub", "both"]


class ProfileCreate(AppBaseSchema):
    """Payload to create a reusable project processing profile."""

    name: str = Field(min_length=1, max_length=200)
    mode: ProcessingMode = "both"
    options_json: dict[str, Any] = Field(default_factory=dict)
    is_default: bool = False

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return strip_required_text(value, empty_message="Tên profile không được để trống.")


class ProfilePatch(PatchSchema):
    """Partial update payload for a processing profile."""

    name: str = patch_field(min_length=1, max_length=200)
    mode: ProcessingMode = patch_field()
    options_json: dict[str, Any] = patch_field()
    is_default: bool = patch_field()
    archived: bool = patch_field()

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return strip_required_text(value, empty_message="Tên profile không được để trống.")


class ProfileRead(AppBaseSchema):
    """Serialized project processing profile."""

    id: str
    project_id: str
    name: str
    mode: ProcessingMode
    options_json: dict[str, Any]
    is_default: bool
    archived_at: datetime | None
    created_at: datetime
    updated_at: datetime
