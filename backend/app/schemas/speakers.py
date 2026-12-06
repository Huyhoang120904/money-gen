from datetime import datetime

from pydantic import Field, field_validator

from app.schemas.common import (
    AppBaseSchema,
    PatchSchema,
    normalize_optional_text,
    patch_field,
    strip_required_text,
)


class SpeakerCreate(AppBaseSchema):
    """Payload to register a speaker label and optional voice preset on a media item."""

    label: str = Field(min_length=1, max_length=100)
    display_name: str | None = Field(default=None, max_length=200)
    voice_id: str | None = Field(default=None, max_length=100)

    @field_validator("label")
    @classmethod
    def clean_label(cls, value: str) -> str:
        return strip_required_text(value, empty_message="Nhãn người nói không được để trống.")

    @field_validator("display_name", "voice_id")
    @classmethod
    def clean_optional(cls, value: str | None) -> str | None:
        return normalize_optional_text(value)


class SpeakerPatch(PatchSchema):
    """Partial update payload for a media speaker."""

    label: str = patch_field(min_length=1, max_length=100)
    display_name: str | None = patch_field(max_length=200)
    voice_id: str | None = patch_field(max_length=100)

    @field_validator("label")
    @classmethod
    def clean_label(cls, value: str) -> str:
        return strip_required_text(value, empty_message="Nhãn người nói không được để trống.")

    @field_validator("display_name", "voice_id")
    @classmethod
    def clean_optional(cls, value: str | None) -> str | None:
        return normalize_optional_text(value)


class SpeakerRead(AppBaseSchema):
    """Serialized media speaker."""

    id: str
    media_id: str
    label: str
    display_name: str | None
    voice_id: str | None
    created_at: datetime
    updated_at: datetime
