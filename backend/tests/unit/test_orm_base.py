from datetime import UTC, datetime
from typing import cast

from app.db.base import DB_SCHEMA, NAMING_CONVENTION, Base
from sqlalchemy import Table, inspect
from sqlalchemy.dialects import postgresql
from sqlalchemy.schema import CreateTable
from tests.fixtures.models import (
    SampleAuditLog,
    SampleCompositeEntry,
    SampleJob,
    SampleMedia,
    SampleProject,
)


def _table(model: type[Base]) -> Table:
    return cast(Table, inspect(model).local_table)


def test_metadata_schema_and_naming_convention_keys() -> None:
    assert Base.metadata.schema == DB_SCHEMA
    assert DB_SCHEMA == "dubbing"
    assert set(NAMING_CONVENTION) == {"ix", "uq", "ck", "fk", "pk"}
    assert NAMING_CONVENTION["ix"] == "ix_%(table_name)s_%(column_0_N_name)s"


def test_index_naming_convention_single_and_composite_indexes() -> None:
    project_indexes = {idx.name for idx in _table(SampleProject).indexes}
    assert "ix_sample_projects_name" in project_indexes
    assert "ix_sample_projects_deleted_at" in project_indexes

    media_indexes = {idx.name for idx in _table(SampleMedia).indexes}
    assert "ix_sample_media_project_id" in media_indexes
    assert "ix_sample_media_deleted_at" in media_indexes
    assert "ix_sample_media_project_id_status" in media_indexes
    assert "uq_sample_media_active_title" in media_indexes

    job_indexes = {idx.name for idx in _table(SampleJob).indexes}
    assert "ix_sample_jobs_status_created_at" in job_indexes
    assert "ix_sample_jobs_deleted_at" in job_indexes


def test_constraint_naming_convention_pk_uq_ck_fk() -> None:
    project_constraints = {c.name for c in _table(SampleProject).constraints}
    assert "pk_sample_projects" in project_constraints
    assert "uq_sample_projects_slug" in project_constraints
    assert "ck_sample_projects_name_not_empty" in project_constraints

    media_constraints = {c.name for c in _table(SampleMedia).constraints}
    assert "pk_sample_media" in media_constraints
    assert "uq_sample_media_project_id_id" in media_constraints
    assert "fk_sample_media_project_id_sample_projects" in media_constraints

    job_constraints = {c.name for c in _table(SampleJob).constraints}
    assert "pk_sample_jobs" in job_constraints
    assert "fk_sample_jobs_project_id_media_id_sample_media" in job_constraints


def test_postgresql_ddl_renders_dubbing_schema_identity_and_timestamptz() -> None:
    ddl = str(CreateTable(_table(SampleProject)).compile(dialect=postgresql.dialect()))
    assert "CREATE TABLE dubbing.sample_projects" in ddl
    assert "id BIGINT GENERATED ALWAYS AS IDENTITY" in ddl
    assert "created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL" in ddl
    assert "updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL" in ddl
    assert "deleted_at TIMESTAMP WITH TIME ZONE" in ddl
    assert "CONSTRAINT pk_sample_projects PRIMARY KEY (id)" in ddl


def test_eager_defaults_enabled_on_base_mappers() -> None:
    assert inspect(SampleProject).eager_defaults is True
    assert inspect(SampleAuditLog).eager_defaults is True


def test_soft_delete_mixin_lifecycle_helpers() -> None:
    project = SampleProject(name="Demo", slug="demo")
    assert project.is_deleted is False
    assert project.deleted_at is None

    explicit_time = datetime(2026, 11, 29, 10, 0, tzinfo=UTC)
    project.soft_delete(at=explicit_time)
    assert project.is_deleted is True
    assert project.deleted_at == explicit_time

    project.restore()
    assert project.is_deleted is False
    assert project.deleted_at is None

    project.soft_delete()
    assert project.is_deleted is True
    assert project.deleted_at is not None
    assert project.deleted_at.tzinfo == UTC


def test_base_repr_renders_without_db_io() -> None:
    project = SampleProject(name="Alpha", slug="alpha")
    assert repr(project) == "SampleProject(id=None)"

    composite = SampleCompositeEntry(parent_id=42, role="srt", label="Chinese SRT")
    assert repr(composite) == "SampleCompositeEntry(parent_id=42, role='srt')"
