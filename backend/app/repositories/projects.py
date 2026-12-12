from collections.abc import Sequence
from dataclasses import dataclass

from sqlalchemy import ColumnElement, func, select

from app.models import Job, MediaItem, ProcessingProfile, Project
from app.repositories._helpers import escape_like
from app.repositories.base import BaseRepository, PageResult


@dataclass(frozen=True, slots=True)
class ProjectCounts:
    """Aggregated workspace counts for a project."""

    media_count: int = 0
    profiles_count: int = 0
    active_jobs_count: int = 0
    completed_jobs_count: int = 0


class ProjectRepository(BaseRepository[Project]):
    """Data access repository for Project workspaces."""

    model = Project

    async def list_filtered(
        self,
        *,
        archived: bool = False,
        query: str | None = None,
        page: int = 1,
        page_size: int = 12,
    ) -> PageResult[Project]:
        """List active or archived projects with safe case-insensitive search."""
        criteria: list[ColumnElement[bool]] = [
            Project.archived_at.is_not(None) if archived else Project.archived_at.is_(None)
        ]
        normalized_query = query.strip() if query else ""
        if normalized_query:
            criteria.append(Project.name.ilike(f"%{escape_like(normalized_query)}%", escape="\\"))

        return await self.list_paginated(
            *criteria,
            page=page,
            page_size=page_size,
            order_by=(Project.updated_at.desc(), Project.id.desc()),
        )

    async def get_for_update(self, project_id: int) -> Project | None:
        """Fetch a project row locked with FOR UPDATE."""
        return await self.get_by_id(project_id, for_update=True)

    async def fetch_project_counts(self, project_ids: Sequence[int]) -> dict[int, ProjectCounts]:
        """Compute media, profile, active-job, and completed-job counts in batched queries."""
        ids = list(dict.fromkeys(project_ids))
        if not ids:
            return {}

        media_stmt = (
            select(MediaItem.project_id, func.count())
            .where(MediaItem.project_id.in_(ids), MediaItem.deleted_at.is_(None))
            .group_by(MediaItem.project_id)
        )
        profile_stmt = (
            select(ProcessingProfile.project_id, func.count())
            .where(
                ProcessingProfile.project_id.in_(ids),
                ProcessingProfile.archived_at.is_(None),
            )
            .group_by(ProcessingProfile.project_id)
        )
        jobs_stmt = (
            select(Job.project_id, Job.status, func.count())
            .where(
                Job.project_id.in_(ids),
                Job.status.in_(("queued", "running", "completed")),
            )
            .group_by(Job.project_id, Job.status)
        )

        media_map = {pid: int(cnt) for pid, cnt in (await self.session.execute(media_stmt)).all()}
        profile_map = {
            pid: int(cnt) for pid, cnt in (await self.session.execute(profile_stmt)).all()
        }

        active_map: dict[int, int] = {}
        completed_map: dict[int, int] = {}
        for pid, status, cnt in (await self.session.execute(jobs_stmt)).all():
            count_val = int(cnt)
            if status in ("queued", "running"):
                active_map[pid] = active_map.get(pid, 0) + count_val
            elif status == "completed":
                completed_map[pid] = completed_map.get(pid, 0) + count_val

        return {
            pid: ProjectCounts(
                media_count=media_map.get(pid, 0),
                profiles_count=profile_map.get(pid, 0),
                active_jobs_count=active_map.get(pid, 0),
                completed_jobs_count=completed_map.get(pid, 0),
            )
            for pid in ids
        }
