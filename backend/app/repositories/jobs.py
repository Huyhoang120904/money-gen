from sqlalchemy import ColumnElement

from app.models import Job
from app.repositories.base import BaseRepository, PageResult

ACTIVE_JOB_STATUSES = ("queued", "running")


class JobRepository(BaseRepository[Job]):
    """Data access repository for queued and executed localization jobs."""

    model = Job

    async def list_for_project(
        self,
        project_id: int,
        *,
        media_id: int | None = None,
        status: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> PageResult[Job]:
        """List jobs for a project with optional media_id and status filtering."""
        criteria: list[ColumnElement[bool]] = [Job.project_id == project_id]
        if media_id is not None:
            criteria.append(Job.media_id == media_id)
        if status is not None:
            criteria.append(Job.status == status)

        return await self.list_paginated(
            *criteria,
            page=page,
            page_size=page_size,
            order_by=(Job.created_at.desc(), Job.id.desc()),
        )

    async def get_by_idempotency_key(self, media_id: int, idempotency_key: str) -> Job | None:
        """Look up an existing job by (media_id, idempotency_key)."""
        return await self.get_one_by(
            media_id=media_id,
            idempotency_key=idempotency_key,
        )

    async def has_active_job_for_media(self, media_id: int) -> bool:
        """Return True if the media currently has a queued or running job."""
        return await self.exists(
            Job.media_id == media_id,
            Job.status.in_(ACTIVE_JOB_STATUSES),
        )

    async def has_active_job_for_project(self, project_id: int) -> bool:
        """Return True if any media in the project has a queued or running job."""
        return await self.exists(
            Job.project_id == project_id,
            Job.status.in_(ACTIVE_JOB_STATUSES),
        )

    async def get_for_update(self, job_id: int) -> Job | None:
        """Fetch a job row locked with FOR UPDATE."""
        return await self.get_by_id(job_id, for_update=True)
