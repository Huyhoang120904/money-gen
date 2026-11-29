from unittest.mock import MagicMock

import pytest
from app.repositories import (
    BaseRepository,
    EntityNotFoundError,
    PageResult,
    SoftDeleteNotSupportedError,
)
from sqlalchemy.dialects import postgresql
from sqlalchemy.ext.asyncio import AsyncSession
from tests.fixtures.models import SampleAuditLog, SampleCompositeEntry, SampleProject


def _mock_session() -> AsyncSession:
    return MagicMock(spec=AsyncSession)


def test_repository_requires_valid_model() -> None:
    session = _mock_session()

    class UnboundRepo(BaseRepository[SampleProject]):
        pass

    with pytest.raises(TypeError, match="requires a SQLAlchemy Base subclass"):
        UnboundRepo(session)

    with pytest.raises(TypeError, match="requires a SQLAlchemy Base subclass"):
        BaseRepository(session, model=dict)  # type: ignore[type-var]


def test_repository_supports_soft_delete_detection() -> None:
    session = _mock_session()
    assert BaseRepository(session, SampleProject).supports_soft_delete is True
    assert BaseRepository(session, SampleAuditLog).supports_soft_delete is False
    assert BaseRepository(session, SampleCompositeEntry).supports_soft_delete is False


def test_page_result_derived_properties() -> None:
    empty: PageResult[str] = PageResult(items=[], total=0, page=1, page_size=20)
    assert empty.total_pages == 0
    assert empty.has_next is False
    assert empty.has_prev is False

    first = PageResult(items=["a", "b"], total=5, page=1, page_size=2)
    assert first.total_pages == 3
    assert first.has_next is True
    assert first.has_prev is False

    middle = PageResult(items=["c", "d"], total=5, page=2, page_size=2)
    assert middle.has_next is True
    assert middle.has_prev is True

    last = PageResult(items=["e"], total=5, page=3, page_size=2)
    assert last.has_next is False
    assert last.has_prev is True


def test_build_select_soft_delete_and_for_update_skip_locked_sql() -> None:
    repo = BaseRepository(_mock_session(), SampleProject)

    active_sql = str(repo._build_select(slug="demo").compile(dialect=postgresql.dialect()))
    assert "deleted_at IS NULL" in active_sql

    all_sql = str(
        repo._build_select(include_deleted=True, for_update=True, skip_locked=True).compile(
            dialect=postgresql.dialect()
        )
    )
    assert "deleted_at IS NULL" not in all_sql
    assert "FOR UPDATE SKIP LOCKED" in all_sql


def test_validation_guards_on_filters_locking_and_composite_keys() -> None:
    repo = BaseRepository(_mock_session(), SampleProject)
    composite_repo = BaseRepository(_mock_session(), SampleCompositeEntry)

    with pytest.raises(ValueError, match="skip_locked=True requires for_update=True"):
        repo._build_select(skip_locked=True)

    with pytest.raises(ValueError, match="Unknown field 'does_not_exist'"):
        repo._build_select(does_not_exist="x")

    with pytest.raises(ValueError, match="requires a tuple/sequence or mapping"):
        composite_repo._pk_criteria(123)

    with pytest.raises(ValueError, match="Expected 2 primary key values"):
        composite_repo._pk_criteria((1,))

    with pytest.raises(ValueError, match="Missing composite primary key field 'role'"):
        composite_repo._pk_criteria({"parent_id": 1})


async def test_validation_guards_on_pagination_and_soft_delete_support() -> None:
    session = _mock_session()
    project_repo = BaseRepository(session, SampleProject)
    audit_repo = BaseRepository(session, SampleAuditLog)

    with pytest.raises(ValueError, match="offset must be greater than or equal to 0"):
        await project_repo.list(offset=-1)

    with pytest.raises(ValueError, match="limit must be greater than 0"):
        await project_repo.list(limit=0)

    with pytest.raises(ValueError, match="page must be greater than or equal to 1"):
        await project_repo.list_paginated(page=0)

    with pytest.raises(ValueError, match="page_size must be greater than or equal to 1"):
        await project_repo.list_paginated(page_size=0)

    with pytest.raises(SoftDeleteNotSupportedError, match="SampleAuditLog"):
        await audit_repo.soft_delete(SampleAuditLog(event_type="boot"))


def test_exception_attributes() -> None:
    not_found = EntityNotFoundError("SampleProject", 99)
    assert not_found.model_name == "SampleProject"
    assert not_found.identifier == 99

    not_supported = SoftDeleteNotSupportedError("SampleAuditLog")
    assert not_supported.model_name == "SampleAuditLog"
