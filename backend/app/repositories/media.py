from collections.abc import Sequence

from sqlalchemy import ColumnElement, func, select

from app.models import Job, MediaItem, MediaSpeaker
from app.repositories._helpers import escape_like
from app.repositories.base import BaseRepository, PageResult


class MediaRepository(BaseRepository[MediaItem]):
    """Data access repository for project-scoped source media items."""

    model = MediaItem

    async def list_for_project(
        self,
        project_id: int,
        *,
        query: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> PageResult[MediaItem]:
        """List non-deleted media items belonging to a project."""
        criteria: list[ColumnElement[bool]] = []
        normalized_query = query.strip() if query else ""
        if normalized_query:
            criteria.append(MediaItem.name.ilike(f"%{escape_like(normalized_query)}%", escape="\\"))

        return await self.list_paginated(
            *criteria,
            page=page,
            page_size=page_size,
            order_by=(MediaItem.updated_at.desc(), MediaItem.id.desc()),
            project_id=project_id,
        )

    async def get_in_project(
        self,
        project_id: int,
        media_id: int,
        *,
        for_update: bool = False,
    ) -> MediaItem | None:
        """Fetch an active media item scoped strictly to project_id."""
        return await self.get_one_by(
            for_update=for_update,
            id=media_id,
            project_id=project_id,
        )

    async def count_speakers_by_media(self, media_ids: Sequence[int]) -> dict[int, int]:
        """Return speaker counts grouped by media_id."""
        ids = list(dict.fromkeys(media_ids))
        if not ids:
            return {}
        stmt = (
            select(MediaSpeaker.media_id, func.count())
            .where(MediaSpeaker.media_id.in_(ids))
            .group_by(MediaSpeaker.media_id)
        )
        return {mid: int(cnt) for mid, cnt in (await self.session.execute(stmt)).all()}

    async def latest_jobs_by_media(self, media_ids: Sequence[int]) -> dict[int, Job]:
        """Return the latest job per media_id using one batched ordered query."""
        ids = list(dict.fromkeys(media_ids))
        if not ids:
            return {}
        stmt = (
            select(Job).where(Job.media_id.in_(ids)).order_by(Job.created_at.desc(), Job.id.desc())
        )
        latest: dict[int, Job] = {}
        for job in (await self.session.scalars(stmt)).all():
            if job.media_id not in latest:
                latest[job.media_id] = job
        return latest
