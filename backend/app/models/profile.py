from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
    UniqueConstraint,
    false,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import BIGINT_PK, JSONB_COMPAT, TimestampedModel


class ProcessingProfile(TimestampedModel):
    """Reusable processing configuration template scoped to a project."""

    __tablename__ = "processing_profiles"
    __table_args__ = (
        UniqueConstraint("project_id", "id"),
        CheckConstraint("length(trim(name)) > 0", name="name_not_empty"),
        CheckConstraint("mode IN ('sub', 'dub', 'both')", name="mode_valid"),
        Index(
            "uq_processing_profiles_default_per_project",
            "project_id",
            unique=True,
            postgresql_where=text("is_default IS TRUE AND archived_at IS NULL"),
            sqlite_where=text("is_default = 1 AND archived_at IS NULL"),
        ),
    )

    project_id: Mapped[int] = mapped_column(
        BIGINT_PK,
        ForeignKey("projects.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    mode: Mapped[str] = mapped_column(String(16), nullable=False)
    options_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB_COMPAT,
        nullable=False,
        default=dict,
    )
    is_default: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=false(),
    )
    archived_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
        index=True,
    )
