from typing import Any

from pydantic import MISSING, BaseModel, ConfigDict, Field

from app.repositories.base import PageResult

UNSET: Any = MISSING


def patch_field(**kwargs: Any) -> Any:
    """Declare an optional PATCH field defaulting to Pydantic's MISSING sentinel."""
    return Field(default=UNSET, **kwargs)


class AppBaseSchema(BaseModel):
    """Strict shared Pydantic v2 base schema rejecting unexpected payload keys."""

    model_config = ConfigDict(extra="forbid")


class PatchSchema(AppBaseSchema):
    """Base schema for partial PATCH updates backed by the MISSING/UNSET sentinel."""

    def to_patch_dict(self) -> dict[str, Any]:
        """Return only explicitly supplied fields (preserving explicit None)."""
        return self.model_dump()

    @property
    def has_changes(self) -> bool:
        """Return True when at least one field was explicitly provided."""
        return bool(self.to_patch_dict())


class PageResponse[ItemT](AppBaseSchema):
    """Standard paginated API envelope matching repository PageResult metadata."""

    items: list[ItemT]
    page: int
    page_size: int
    total: int
    total_pages: int
    has_next: bool
    has_prev: bool

    @classmethod
    def from_page_result[ModelT](
        cls,
        page_result: PageResult[ModelT],
        items: list[ItemT],
    ) -> "PageResponse[ItemT]":
        return cls(
            items=items,
            page=page_result.page,
            page_size=page_result.page_size,
            total=page_result.total,
            total_pages=page_result.total_pages,
            has_next=page_result.has_next,
            has_prev=page_result.has_prev,
        )


class FieldError(AppBaseSchema):
    """Structured per-field validation error item."""

    field: str
    code: str
    message: str


class ErrorResponse(AppBaseSchema):
    """Unified top-level API error envelope."""

    code: str
    message: str
    request_id: str
    errors: list[FieldError] | None = None


def strip_required_text(value: str, *, empty_message: str) -> str:
    """Trim whitespace and reject blank strings."""
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(empty_message)
    return cleaned


def normalize_optional_text(value: str | None) -> str | None:
    """Trim optional string and normalize blank values to None."""
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned or None
