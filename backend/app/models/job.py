from datetime import datetime
from typing import Any

from sqlalchemy import CheckConstraint, DateTime, ForeignKeyConstraint, Index, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import BIGINT_PK, JSONB_COMPAT, TimestampedModel


class Job(TimestampedModel):
    """Queued or processed localization job bound to same-project media and profile."""

    __tablename__ = "jobs"
    __table_args__ = (
        ForeignKeyConstraint(
            ["project_id", "media_id"],
            ["media_items.project_id", "media_items.id"],
            ondelete="RESTRICT",
        ),
        ForeignKeyConstraint(
            ["project_id", "processing_profile_id"],
            ["processing_profiles.project_id", "processing_profiles.id"],
            ondelete="RESTRICT",
        ),
        CheckConstraint("mode IN ('sub', 'dub', 'both')", name="mode_valid"),
        CheckConstraint(
            "status IN ('queued', 'running', 'completed', 'needs_review', 'failed', 'cancelled')",
            name="status_valid",
        ),
        CheckConstraint("profile IN ('cpu', 'cuda_8gb')", name="profile_valid"),
        CheckConstraint("lease_version >= 0", name="lease_version_non_negative"),
        Index(None, "project_id", "status", "created_at"),
        Index(
            "uq_jobs_one_active_per_media",
            "media_id",
            unique=True,
            postgresql_where=text("status IN ('queued', 'running')"),
            sqlite_where=text("status IN ('queued', 'running')"),
        ),
        Index(
            "uq_jobs_idempotency_per_media",
            "media_id",
            "idempotency_key",
            unique=True,
            postgresql_where=text("idempotency_key IS NOT NULL"),
            sqlite_where=text("idempotency_key IS NOT NULL"),
        ),
    )

    project_id: Mapped[int] = mapped_column(BIGINT_PK, nullable=False, index=True)
    media_id: Mapped[int] = mapped_column(BIGINT_PK, nullable=False, index=True)
    processing_profile_id: Mapped[int] = mapped_column(BIGINT_PK, nullable=False, index=True)
    mode: Mapped[str] = mapped_column(String(16), nullable=False)
    status: Mapped[str] = mapped_column(
        String(24),
        nullable=False,
        default="queued",
        server_default="queued",
    )
    profile: Mapped[str] = mapped_column(
        String(24),
        nullable=False,
        default="cpu",
        server_default="cpu",
    )
    options_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB_COMPAT,
        nullable=False,
        default=dict,
    )
    idempotency_key: Mapped[str | None] = mapped_column(String(128), nullable=True)
    request_fingerprint: Mapped[str | None] = mapped_column(String(64), nullable=True)
    lease_version: Mapped[int] = mapped_column(
        BIGINT_PK,
        nullable=False,
        default=0,
        server_default="0",
    )
    lease_expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    cancel_requested_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    error_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
