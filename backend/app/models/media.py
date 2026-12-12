from typing import Any

from sqlalchemy import CheckConstraint, ForeignKey, Index, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import BIGINT_PK, JSONB_COMPAT, BaseModel


class MediaItem(BaseModel):
    """A source video item registered within a project."""

    __tablename__ = "media_items"
    __table_args__ = (
        UniqueConstraint("project_id", "id"),
        CheckConstraint("length(trim(name)) > 0", name="name_not_empty"),
        CheckConstraint("duration_ms >= 0", name="duration_ms_non_negative"),
        CheckConstraint("timeline_version >= 0", name="timeline_version_non_negative"),
        CheckConstraint(
            "source_type IN ('manual', 'input_dir', 'upload')",
            name="source_type_valid",
        ),
        Index(None, "project_id", "updated_at"),
    )

    project_id: Mapped[int] = mapped_column(
        BIGINT_PK,
        ForeignKey("projects.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    source_type: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="manual",
        server_default="manual",
    )
    source_filename: Mapped[str | None] = mapped_column(String(512), nullable=True)
    source_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    byte_size: Mapped[int | None] = mapped_column(BIGINT_PK, nullable=True)
    duration_ms: Mapped[int] = mapped_column(
        BIGINT_PK,
        nullable=False,
        default=0,
        server_default="0",
    )
    timeline_version: Mapped[int] = mapped_column(
        BIGINT_PK,
        nullable=False,
        default=0,
        server_default="0",
    )
    transcript_fingerprint: Mapped[str | None] = mapped_column(Text, nullable=True)
    metadata_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB_COMPAT,
        nullable=False,
        default=dict,
    )
