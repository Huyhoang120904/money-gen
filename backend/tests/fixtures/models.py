from typing import Any

from app.db.base import (
    BIGINT_PK,
    JSONB_COMPAT,
    Base,
    BaseModel,
    TimestampedModel,
    TimestampMixin,
)
from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    String,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column


class SampleProject(BaseModel):
    """Test-only ORM model exercising BaseModel, unique constraints, checks, and JSONB."""

    __tablename__ = "sample_projects"
    __table_args__ = (CheckConstraint("length(name) > 0", name="name_not_empty"),)

    name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    slug: Mapped[str] = mapped_column(String(120), nullable=False, unique=True)
    settings_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB_COMPAT,
        nullable=False,
        default=dict,
    )


class SampleMedia(BaseModel):
    """Test-only ORM model exercising FK, composite index, and partial unique index."""

    __tablename__ = "sample_media"
    __table_args__ = (
        UniqueConstraint("project_id", "id"),
        Index(None, "project_id", "status"),
        Index(
            "uq_sample_media_active_title",
            "project_id",
            "title",
            unique=True,
            postgresql_where=text("deleted_at IS NULL"),
            sqlite_where=text("deleted_at IS NULL"),
        ),
    )

    project_id: Mapped[int] = mapped_column(
        BIGINT_PK,
        ForeignKey("sample_projects.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="ready")
    duration_ms: Mapped[int] = mapped_column(BIGINT_PK, nullable=False, default=0)


class SampleJob(BaseModel):
    """Test-only ORM model exercising composite FK and multi-column index naming."""

    __tablename__ = "sample_jobs"
    __table_args__ = (
        ForeignKeyConstraint(
            ["project_id", "media_id"],
            ["sample_media.project_id", "sample_media.id"],
            ondelete="CASCADE",
        ),
        Index(None, "status", "created_at"),
    )

    project_id: Mapped[int] = mapped_column(BIGINT_PK, nullable=False)
    media_id: Mapped[int] = mapped_column(BIGINT_PK, nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="queued")


class SampleAuditLog(TimestampedModel):
    """Test-only append-only model without SoftDeleteMixin."""

    __tablename__ = "sample_audit_logs"

    event_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    payload: Mapped[dict[str, Any]] = mapped_column(
        JSONB_COMPAT,
        nullable=False,
        default=dict,
    )


class SampleCompositeEntry(Base, TimestampMixin):
    """Test-only composite primary key model without IdentityPKMixin or SoftDeleteMixin."""

    __tablename__ = "sample_composite_entries"

    parent_id: Mapped[int] = mapped_column(BIGINT_PK, primary_key=True)
    role: Mapped[str] = mapped_column(String(32), primary_key=True)
    label: Mapped[str] = mapped_column(String(120), nullable=False)
