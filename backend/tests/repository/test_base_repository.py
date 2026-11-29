import pytest
from app.repositories import (
    BaseRepository,
    EntityNotFoundError,
    SoftDeleteNotSupportedError,
)
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from tests.fixtures.models import (
    SampleAuditLog,
    SampleCompositeEntry,
    SampleJob,
    SampleMedia,
    SampleProject,
)


class ProjectRepository(BaseRepository[SampleProject]):
    model = SampleProject


async def test_crud_and_timestamps_without_missing_greenlet(
    db_session: AsyncSession,
) -> None:
    repo = ProjectRepository(db_session)

    created = await repo.create(
        name="Project One",
        slug="project-one",
        settings_json={"mode": "both"},
    )
    assert created.id > 0
    assert created.created_at is not None
    assert created.updated_at is not None
    assert created.deleted_at is None

    fetched = await repo.get_by_id(created.id)
    assert fetched is not None
    assert fetched.slug == "project-one"
    assert fetched.settings_json == {"mode": "both"}

    updated = await repo.update(created, name="Project One Renamed")
    assert updated.name == "Project One Renamed"
    # Accessing updated_at immediately after flush must work under expire_on_commit=False
    assert updated.updated_at is not None

    by_slug = await repo.get_one_by(slug="project-one")
    assert by_slug is not None
    assert by_slug.id == created.id


async def test_get_or_raise_and_unknown_update_field(db_session: AsyncSession) -> None:
    repo = ProjectRepository(db_session)

    with pytest.raises(EntityNotFoundError) as exc_info:
        await repo.get_or_raise(9999)
    assert exc_info.value.model_name == "SampleProject"
    assert exc_info.value.identifier == 9999

    project = await repo.create(name="Alpha", slug="alpha")
    with pytest.raises(ValueError, match="Unknown field 'missing_col'"):
        await repo.update(project, missing_col="x")


async def test_list_pagination_count_and_exists(db_session: AsyncSession) -> None:
    repo = ProjectRepository(db_session)
    await repo.add_many(
        [
            SampleProject(name="Item A", slug="item-a"),
            SampleProject(name="Item B", slug="item-b"),
            SampleProject(name="Item C", slug="item-c"),
            SampleProject(name="Other", slug="other"),
        ]
    )

    assert await repo.count() == 4
    assert await repo.count(SampleProject.name.like("Item %")) == 3
    assert await repo.exists(slug="item-b") is True
    assert await repo.exists(slug="non-existent") is False

    page_1 = await repo.list_paginated(
        SampleProject.name.like("Item %"),
        page=1,
        page_size=2,
        order_by=(SampleProject.slug.asc(),),
    )
    assert page_1.total == 3
    assert page_1.total_pages == 2
    assert page_1.has_next is True
    assert page_1.has_prev is False
    assert [item.slug for item in page_1.items] == ["item-a", "item-b"]

    page_2 = await repo.list_paginated(
        SampleProject.name.like("Item %"),
        page=2,
        page_size=2,
        order_by=(SampleProject.slug.asc(),),
    )
    assert page_2.has_next is False
    assert page_2.has_prev is True
    assert [item.slug for item in page_2.items] == ["item-c"]

    out_of_range = await repo.list_paginated(page=9, page_size=2)
    assert out_of_range.items == []
    assert out_of_range.total == 4

    ordered_single = await repo.list(order_by=SampleProject.slug.desc(), limit=2)
    assert [item.slug for item in ordered_single] == ["other", "item-c"]


async def test_soft_delete_restore_and_hard_delete_lifecycle(
    db_session: AsyncSession,
) -> None:
    repo = ProjectRepository(db_session)
    project = await repo.create(name="Temp Project", slug="temp-project")

    deleted = await repo.soft_delete_by_id(project.id)
    assert deleted is not None
    assert deleted.is_deleted is True

    # Hidden from default queries
    assert await repo.get_by_id(project.id) is None
    assert await repo.get_one_by(slug="temp-project") is None
    assert await repo.exists(slug="temp-project") is False
    assert await repo.count() == 0
    assert await repo.list() == []
    assert await repo.update_by_id(project.id, name="Ignored") is None
    assert await repo.soft_delete_by_id(project.id) is None

    # Visible when include_deleted=True
    assert await repo.get_by_id(project.id, include_deleted=True) is not None
    assert await repo.count(include_deleted=True) == 1
    assert await repo.exists(slug="temp-project", include_deleted=True) is True

    restored = await repo.restore_by_id(project.id)
    assert restored is not None
    assert restored.is_deleted is False
    assert await repo.get_by_id(project.id) is not None
    assert await repo.count() == 1

    assert await repo.hard_delete_by_id(project.id) is True
    assert await repo.get_by_id(project.id, include_deleted=True) is None
    assert await repo.hard_delete_by_id(project.id) is False


async def test_partial_unique_index_and_composite_fk_constraints(
    db_session: AsyncSession,
) -> None:
    project_repo = ProjectRepository(db_session)
    media_repo = BaseRepository(db_session, SampleMedia)
    job_repo = BaseRepository(db_session, SampleJob)

    p1 = await project_repo.create(name="P1", slug="p1")
    p2 = await project_repo.create(name="P2", slug="p2")

    m1 = await media_repo.create(project_id=p1.id, title="episode-01.mp4")
    await media_repo.soft_delete(m1)

    # Partial unique index allows reusing active title after soft delete
    m2 = await media_repo.create(project_id=p1.id, title="episode-01.mp4")
    assert m2.id != m1.id

    # Valid composite FK (p1.id, m2.id) succeeds
    job = await job_repo.create(project_id=p1.id, media_id=m2.id, status="queued")
    assert job.id > 0

    # Cross-project composite FK (p2.id, m2.id) must fail at DB level
    with pytest.raises(IntegrityError):
        await job_repo.create(project_id=p2.id, media_id=m2.id, status="queued")


async def test_non_soft_deletable_and_composite_pk_models(
    db_session: AsyncSession,
) -> None:
    audit_repo = BaseRepository(db_session, SampleAuditLog)
    entry = await audit_repo.create(event_type="job.queued", payload={"job_id": 1})
    assert entry.id > 0

    with pytest.raises(SoftDeleteNotSupportedError):
        await audit_repo.soft_delete_by_id(entry.id)

    composite_repo = BaseRepository(db_session, SampleCompositeEntry)
    await composite_repo.create(parent_id=10, role="srt", label="Chinese SRT")

    by_tuple = await composite_repo.get_by_id((10, "srt"))
    by_dict = await composite_repo.get_by_id({"parent_id": 10, "role": "srt"})
    assert by_tuple is not None
    assert by_dict is not None
    assert by_tuple.label == "Chinese SRT"
    assert by_dict.label == "Chinese SRT"
