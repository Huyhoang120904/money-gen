"""Add project indexes and workspace CRUD tables (media, profiles, speakers, jobs).

Revision ID: 0002_workspace_crud
Revises: 0001_projects
Create Date: 2026-12-06 00:00:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0002_workspace_crud"
down_revision: str | None = "0001_projects"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_index(
        "ix_projects_active_updated_id",
        "projects",
        ["updated_at", "id"],
        schema="dubbing",
        postgresql_where=sa.text("archived_at IS NULL"),
    )
    op.create_index(
        "ix_projects_archived_updated_id",
        "projects",
        ["updated_at", "id"],
        schema="dubbing",
        postgresql_where=sa.text("archived_at IS NOT NULL"),
    )

    op.create_table(
        "media_items",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=True), nullable=False),
        sa.Column("project_id", sa.BigInteger(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("source_type", sa.String(length=32), server_default="manual", nullable=False),
        sa.Column("source_filename", sa.String(length=512), nullable=True),
        sa.Column("source_path", sa.Text(), nullable=True),
        sa.Column("byte_size", sa.BigInteger(), nullable=True),
        sa.Column("duration_ms", sa.BigInteger(), server_default="0", nullable=False),
        sa.Column("timeline_version", sa.BigInteger(), server_default="0", nullable=False),
        sa.Column("transcript_fingerprint", sa.Text(), nullable=True),
        sa.Column(
            "metadata_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id", name="pk_media_items"),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["dubbing.projects.id"],
            name="fk_media_items_project_id_projects",
            ondelete="RESTRICT",
        ),
        sa.UniqueConstraint("project_id", "id", name="uq_media_items_project_id_id"),
        sa.CheckConstraint("length(trim(name)) > 0", name="ck_media_items_name_not_empty"),
        sa.CheckConstraint("duration_ms >= 0", name="ck_media_items_duration_ms_non_negative"),
        sa.CheckConstraint(
            "timeline_version >= 0", name="ck_media_items_timeline_version_non_negative"
        ),
        sa.CheckConstraint(
            "source_type IN ('manual', 'input_dir', 'upload')",
            name="ck_media_items_source_type_valid",
        ),
        schema="dubbing",
    )
    op.create_index("ix_media_items_deleted_at", "media_items", ["deleted_at"], schema="dubbing")
    op.create_index("ix_media_items_project_id", "media_items", ["project_id"], schema="dubbing")
    op.create_index(
        "ix_media_items_project_id_updated_at",
        "media_items",
        ["project_id", "updated_at"],
        schema="dubbing",
    )

    op.create_table(
        "processing_profiles",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=True), nullable=False),
        sa.Column("project_id", sa.BigInteger(), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("mode", sa.String(length=16), nullable=False),
        sa.Column(
            "options_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
        ),
        sa.Column(
            "is_default",
            sa.Boolean(),
            server_default=sa.false(),
            nullable=False,
        ),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name="pk_processing_profiles"),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["dubbing.projects.id"],
            name="fk_processing_profiles_project_id_projects",
            ondelete="RESTRICT",
        ),
        sa.UniqueConstraint("project_id", "id", name="uq_processing_profiles_project_id_id"),
        sa.CheckConstraint("length(trim(name)) > 0", name="ck_processing_profiles_name_not_empty"),
        sa.CheckConstraint(
            "mode IN ('sub', 'dub', 'both')", name="ck_processing_profiles_mode_valid"
        ),
        schema="dubbing",
    )
    op.create_index(
        "ix_processing_profiles_archived_at",
        "processing_profiles",
        ["archived_at"],
        schema="dubbing",
    )
    op.create_index(
        "ix_processing_profiles_project_id",
        "processing_profiles",
        ["project_id"],
        schema="dubbing",
    )
    op.create_index(
        "uq_processing_profiles_default_per_project",
        "processing_profiles",
        ["project_id"],
        unique=True,
        schema="dubbing",
        postgresql_where=sa.text("is_default IS TRUE AND archived_at IS NULL"),
    )

    op.create_table(
        "media_speakers",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=True), nullable=False),
        sa.Column("media_id", sa.BigInteger(), nullable=False),
        sa.Column("label", sa.String(length=100), nullable=False),
        sa.Column("display_name", sa.String(length=200), nullable=True),
        sa.Column("voice_id", sa.String(length=100), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name="pk_media_speakers"),
        sa.ForeignKeyConstraint(
            ["media_id"],
            ["dubbing.media_items.id"],
            name="fk_media_speakers_media_id_media_items",
            ondelete="CASCADE",
        ),
        sa.UniqueConstraint("media_id", "label", name="uq_media_speakers_media_id_label"),
        sa.CheckConstraint("length(trim(label)) > 0", name="ck_media_speakers_label_not_empty"),
        schema="dubbing",
    )
    op.create_index(
        "ix_media_speakers_media_id",
        "media_speakers",
        ["media_id"],
        schema="dubbing",
    )

    op.create_table(
        "jobs",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=True), nullable=False),
        sa.Column("project_id", sa.BigInteger(), nullable=False),
        sa.Column("media_id", sa.BigInteger(), nullable=False),
        sa.Column("processing_profile_id", sa.BigInteger(), nullable=False),
        sa.Column("mode", sa.String(length=16), nullable=False),
        sa.Column("status", sa.String(length=24), server_default="queued", nullable=False),
        sa.Column("profile", sa.String(length=24), server_default="cpu", nullable=False),
        sa.Column(
            "options_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
        ),
        sa.Column("idempotency_key", sa.String(length=128), nullable=True),
        sa.Column("request_fingerprint", sa.String(length=64), nullable=True),
        sa.Column("lease_version", sa.BigInteger(), server_default="0", nullable=False),
        sa.Column("lease_expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("cancel_requested_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("error_code", sa.String(length=64), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name="pk_jobs"),
        sa.ForeignKeyConstraint(
            ["project_id", "media_id"],
            ["dubbing.media_items.project_id", "dubbing.media_items.id"],
            name="fk_jobs_project_id_media_id_media_items",
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["project_id", "processing_profile_id"],
            ["dubbing.processing_profiles.project_id", "dubbing.processing_profiles.id"],
            name="fk_jobs_project_id_processing_profile_id_processing_profiles",
            ondelete="RESTRICT",
        ),
        sa.CheckConstraint("mode IN ('sub', 'dub', 'both')", name="ck_jobs_mode_valid"),
        sa.CheckConstraint(
            "status IN ('queued', 'running', 'completed', 'needs_review', 'failed', 'cancelled')",
            name="ck_jobs_status_valid",
        ),
        sa.CheckConstraint("profile IN ('cpu', 'cuda_8gb')", name="ck_jobs_profile_valid"),
        sa.CheckConstraint(
            "lease_version >= 0",
            name="ck_jobs_lease_version_non_negative",
        ),
        schema="dubbing",
    )
    op.create_index("ix_jobs_media_id", "jobs", ["media_id"], schema="dubbing")
    op.create_index(
        "ix_jobs_processing_profile_id",
        "jobs",
        ["processing_profile_id"],
        schema="dubbing",
    )
    op.create_index("ix_jobs_project_id", "jobs", ["project_id"], schema="dubbing")
    op.create_index(
        "ix_jobs_project_id_status_created_at",
        "jobs",
        ["project_id", "status", "created_at"],
        schema="dubbing",
    )
    op.create_index(
        "uq_jobs_idempotency_per_media",
        "jobs",
        ["media_id", "idempotency_key"],
        unique=True,
        schema="dubbing",
        postgresql_where=sa.text("idempotency_key IS NOT NULL"),
    )
    op.create_index(
        "uq_jobs_one_active_per_media",
        "jobs",
        ["media_id"],
        unique=True,
        schema="dubbing",
        postgresql_where=sa.text("status IN ('queued', 'running')"),
    )


def downgrade() -> None:
    op.drop_index("uq_jobs_one_active_per_media", table_name="jobs", schema="dubbing")
    op.drop_index("uq_jobs_idempotency_per_media", table_name="jobs", schema="dubbing")
    op.drop_index("ix_jobs_project_id_status_created_at", table_name="jobs", schema="dubbing")
    op.drop_index("ix_jobs_project_id", table_name="jobs", schema="dubbing")
    op.drop_index("ix_jobs_processing_profile_id", table_name="jobs", schema="dubbing")
    op.drop_index("ix_jobs_media_id", table_name="jobs", schema="dubbing")
    op.drop_table("jobs", schema="dubbing")

    op.drop_index("ix_media_speakers_media_id", table_name="media_speakers", schema="dubbing")
    op.drop_table("media_speakers", schema="dubbing")

    op.drop_index(
        "uq_processing_profiles_default_per_project",
        table_name="processing_profiles",
        schema="dubbing",
    )
    op.drop_index(
        "ix_processing_profiles_project_id",
        table_name="processing_profiles",
        schema="dubbing",
    )
    op.drop_index(
        "ix_processing_profiles_archived_at",
        table_name="processing_profiles",
        schema="dubbing",
    )
    op.drop_table("processing_profiles", schema="dubbing")

    op.drop_index(
        "ix_media_items_project_id_updated_at",
        table_name="media_items",
        schema="dubbing",
    )
    op.drop_index("ix_media_items_project_id", table_name="media_items", schema="dubbing")
    op.drop_index("ix_media_items_deleted_at", table_name="media_items", schema="dubbing")
    op.drop_table("media_items", schema="dubbing")

    op.drop_index("ix_projects_archived_updated_id", table_name="projects", schema="dubbing")
    op.drop_index("ix_projects_active_updated_id", table_name="projects", schema="dubbing")
