from dataclasses import dataclass
from unittest.mock import AsyncMock

import pytest
from app.db.session import DatabaseSessionManager
from app.repositories import BaseRepository
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from tests.fixtures.models import SampleMedia, SampleProject


@dataclass
class _ProjectImportService:
    """Example service coordinating repositories inside caller-owned transactions."""

    session: AsyncSession
    project_repo: BaseRepository[SampleProject]
    media_repo: BaseRepository[SampleMedia]

    async def create_project_with_media(
        self,
        *,
        name: str,
        slug: str,
        media_title: str,
        fail_after_project: bool = False,
    ) -> tuple[SampleProject, SampleMedia]:
        if not name.strip():
            raise ValueError("Project name cannot be blank")

        try:
            project = await self.project_repo.create(name=name.strip(), slug=slug)
            if fail_after_project:
                raise RuntimeError("Simulated mid-transaction failure")
            media = await self.media_repo.create(project_id=project.id, title=media_title)
            await self.session.commit()
            return project, media
        except Exception:
            await self.session.rollback()
            raise


async def test_service_unit_validation_uses_mocked_repos_without_db() -> None:
    session = AsyncMock(spec=AsyncSession)
    project_repo = AsyncMock(spec=BaseRepository)
    media_repo = AsyncMock(spec=BaseRepository)
    service = _ProjectImportService(
        session=session,
        project_repo=project_repo,
        media_repo=media_repo,
    )

    with pytest.raises(ValueError, match="Project name cannot be blank"):
        await service.create_project_with_media(
            name="   ",
            slug="blank",
            media_title="clip.mp4",
        )

    project_repo.create.assert_not_called()
    session.commit.assert_not_called()


async def test_service_commit_persists_across_sessions(
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    async with session_factory() as writer_session:
        service = _ProjectImportService(
            session=writer_session,
            project_repo=BaseRepository(writer_session, SampleProject),
            media_repo=BaseRepository(writer_session, SampleMedia),
        )
        project, media = await service.create_project_with_media(
            name="Dubbing Drama",
            slug="dubbing-drama",
            media_title="ep01.mp4",
        )

    async with session_factory() as reader_session:
        persisted_project = await BaseRepository(reader_session, SampleProject).get_by_id(
            project.id
        )
        persisted_media = await BaseRepository(reader_session, SampleMedia).get_by_id(media.id)
        assert persisted_project is not None
        assert persisted_media is not None
        assert persisted_media.project_id == persisted_project.id


async def test_service_rollback_reverts_flushed_repository_changes(
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    async with session_factory() as writer_session:
        service = _ProjectImportService(
            session=writer_session,
            project_repo=BaseRepository(writer_session, SampleProject),
            media_repo=BaseRepository(writer_session, SampleMedia),
        )
        with pytest.raises(RuntimeError, match="Simulated mid-transaction failure"):
            await service.create_project_with_media(
                name="Atomic Rollback",
                slug="atomic-rollback",
                media_title="ep01.mp4",
                fail_after_project=True,
            )

    async with session_factory() as reader_session:
        count = await BaseRepository(reader_session, SampleProject).count(slug="atomic-rollback")
        assert count == 0


async def test_database_session_manager_lifecycle() -> None:
    manager = DatabaseSessionManager()

    is_healthy, detail = await manager.check_health()
    assert is_healthy is False
    assert detail == "Database engine not initialized"

    with pytest.raises(RuntimeError, match="not initialized"):
        async for _ in manager.session():
            pass

    manager.init("sqlite+aiosqlite:///:memory:")
    try:
        is_healthy, detail = await manager.check_health()
        assert is_healthy is True
        assert detail is None
    finally:
        await manager.close()

    is_healthy_after_close, _ = await manager.check_health()
    assert is_healthy_after_close is False
