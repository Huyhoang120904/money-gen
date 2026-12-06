from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Job, MediaItem, MediaSpeaker, ProcessingProfile, Project


@dataclass(frozen=True, slots=True)
class GlobalProjectCountsData:
    """Aggregated global project counts."""

    active: int = 0
    archived: int = 0
    total: int = 0


@dataclass(frozen=True, slots=True)
class MediaStatsData:
    """Aggregated active media count and total duration in milliseconds."""

    total: int = 0
    total_duration_ms: int = 0


@dataclass(frozen=True, slots=True)
class GlobalProfileCountsData:
    """Aggregated global processing profile counts."""

    active: int = 0
    total: int = 0


@dataclass(frozen=True, slots=True)
class ProjectProfileCountsData:
    """Aggregated per-project processing profile counts."""

    active: int = 0
    archived: int = 0


@dataclass(frozen=True, slots=True)
class ProjectSpeakerStatsData:
    """Aggregated per-project speaker counts across active media."""

    total: int = 0
    with_voice: int = 0


@dataclass(frozen=True, slots=True)
class JobStatusCountsData:
    """Aggregated job counts broken down by lifecycle status."""

    total: int = 0
    queued: int = 0
    running: int = 0
    active: int = 0
    completed: int = 0
    needs_review: int = 0
    failed: int = 0
    cancelled: int = 0


@dataclass(frozen=True, slots=True)
class GlobalRecentJobRow:
    """Joined recent job record for the global dashboard."""

    job: Job
    project_name: str | None
    media_name: str | None
    media_deleted: bool


@dataclass(frozen=True, slots=True)
class ProjectRecentJobRow:
    """Joined recent job record for a project dashboard."""

    job: Job
    media_name: str | None
    media_deleted: bool
    processing_profile_name: str | None


@dataclass(frozen=True, slots=True)
class ProjectSpeakerActivityRow:
    """Speaker record joined with its active parent media name."""

    speaker: MediaSpeaker
    media_name: str


class DashboardRepository:
    """Read-only SQL aggregation queries for global and per-project dashboards."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def fetch_global_project_counts(self) -> GlobalProjectCountsData:
        active = int(
            (
                await self.session.scalar(
                    select(func.count()).select_from(Project).where(Project.archived_at.is_(None))
                )
            )
            or 0
        )
        archived = int(
            (
                await self.session.scalar(
                    select(func.count())
                    .select_from(Project)
                    .where(Project.archived_at.is_not(None))
                )
            )
            or 0
        )
        return GlobalProjectCountsData(
            active=active,
            archived=archived,
            total=active + archived,
        )

    async def fetch_global_media_stats(self) -> MediaStatsData:
        total = int(
            (
                await self.session.scalar(
                    select(func.count())
                    .select_from(MediaItem)
                    .where(MediaItem.deleted_at.is_(None))
                )
            )
            or 0
        )
        total_duration_ms = int(
            (
                await self.session.scalar(
                    select(func.coalesce(func.sum(MediaItem.duration_ms), 0)).where(
                        MediaItem.deleted_at.is_(None)
                    )
                )
            )
            or 0
        )
        return MediaStatsData(total=total, total_duration_ms=total_duration_ms)

    async def fetch_global_profile_counts(self) -> GlobalProfileCountsData:
        active = int(
            (
                await self.session.scalar(
                    select(func.count())
                    .select_from(ProcessingProfile)
                    .where(ProcessingProfile.archived_at.is_(None))
                )
            )
            or 0
        )
        total = int(
            (await self.session.scalar(select(func.count()).select_from(ProcessingProfile))) or 0
        )
        return GlobalProfileCountsData(active=active, total=total)

    async def fetch_global_speakers_count(self) -> int:
        return int(
            (
                await self.session.scalar(
                    select(func.count())
                    .select_from(MediaSpeaker)
                    .join(MediaItem, MediaSpeaker.media_id == MediaItem.id)
                    .where(MediaItem.deleted_at.is_(None))
                )
            )
            or 0
        )

    async def fetch_job_status_counts(
        self,
        *,
        project_id: int | None = None,
    ) -> JobStatusCountsData:
        stmt = select(Job.status, func.count()).group_by(Job.status)
        if project_id is not None:
            stmt = stmt.where(Job.project_id == project_id)

        counts: dict[str, int] = {}
        for status_val, cnt in (await self.session.execute(stmt)).all():
            counts[str(status_val)] = int(cnt)

        queued = counts.get("queued", 0)
        running = counts.get("running", 0)
        completed = counts.get("completed", 0)
        needs_review = counts.get("needs_review", 0)
        failed = counts.get("failed", 0)
        cancelled = counts.get("cancelled", 0)
        total = queued + running + completed + needs_review + failed + cancelled
        return JobStatusCountsData(
            total=total,
            queued=queued,
            running=running,
            active=queued + running,
            completed=completed,
            needs_review=needs_review,
            failed=failed,
            cancelled=cancelled,
        )

    async def fetch_global_recent_jobs(self, *, limit: int = 6) -> list[GlobalRecentJobRow]:
        stmt = (
            select(
                Job,
                Project.name,
                MediaItem.name,
                MediaItem.deleted_at,
            )
            .outerjoin(Project, Job.project_id == Project.id)
            .outerjoin(MediaItem, Job.media_id == MediaItem.id)
            .order_by(Job.updated_at.desc(), Job.id.desc())
            .limit(limit)
        )
        rows = (await self.session.execute(stmt)).all()
        result: list[GlobalRecentJobRow] = []
        for job, project_name, media_name, media_deleted_at in rows:
            deleted_flag = (media_deleted_at is not None) or (media_name is None)
            result.append(
                GlobalRecentJobRow(
                    job=job,
                    project_name=project_name,
                    media_name=media_name,
                    media_deleted=deleted_flag,
                )
            )
        return result

    async def fetch_project_media_stats(self, project_id: int) -> MediaStatsData:
        total = int(
            (
                await self.session.scalar(
                    select(func.count())
                    .select_from(MediaItem)
                    .where(MediaItem.project_id == project_id, MediaItem.deleted_at.is_(None))
                )
            )
            or 0
        )
        total_duration_ms = int(
            (
                await self.session.scalar(
                    select(func.coalesce(func.sum(MediaItem.duration_ms), 0)).where(
                        MediaItem.project_id == project_id,
                        MediaItem.deleted_at.is_(None),
                    )
                )
            )
            or 0
        )
        return MediaStatsData(total=total, total_duration_ms=total_duration_ms)

    async def fetch_project_speaker_stats(self, project_id: int) -> ProjectSpeakerStatsData:
        total = int(
            (
                await self.session.scalar(
                    select(func.count())
                    .select_from(MediaSpeaker)
                    .join(MediaItem, MediaSpeaker.media_id == MediaItem.id)
                    .where(
                        MediaItem.project_id == project_id,
                        MediaItem.deleted_at.is_(None),
                    )
                )
            )
            or 0
        )
        with_voice = int(
            (
                await self.session.scalar(
                    select(func.count())
                    .select_from(MediaSpeaker)
                    .join(MediaItem, MediaSpeaker.media_id == MediaItem.id)
                    .where(
                        MediaItem.project_id == project_id,
                        MediaItem.deleted_at.is_(None),
                        MediaSpeaker.voice_id.is_not(None),
                        func.length(func.trim(MediaSpeaker.voice_id)) > 0,
                    )
                )
            )
            or 0
        )
        return ProjectSpeakerStatsData(total=total, with_voice=with_voice)

    async def fetch_project_profile_counts(self, project_id: int) -> ProjectProfileCountsData:
        active = int(
            (
                await self.session.scalar(
                    select(func.count())
                    .select_from(ProcessingProfile)
                    .where(
                        ProcessingProfile.project_id == project_id,
                        ProcessingProfile.archived_at.is_(None),
                    )
                )
            )
            or 0
        )
        archived = int(
            (
                await self.session.scalar(
                    select(func.count())
                    .select_from(ProcessingProfile)
                    .where(
                        ProcessingProfile.project_id == project_id,
                        ProcessingProfile.archived_at.is_not(None),
                    )
                )
            )
            or 0
        )
        return ProjectProfileCountsData(active=active, archived=archived)

    async def fetch_project_recent_media(
        self,
        project_id: int,
        *,
        limit: int = 5,
    ) -> list[MediaItem]:
        stmt = (
            select(MediaItem)
            .where(MediaItem.project_id == project_id, MediaItem.deleted_at.is_(None))
            .order_by(MediaItem.updated_at.desc(), MediaItem.id.desc())
            .limit(limit)
        )
        return list((await self.session.scalars(stmt)).all())

    async def fetch_project_recent_jobs(
        self,
        project_id: int,
        *,
        limit: int = 6,
    ) -> list[ProjectRecentJobRow]:
        stmt = (
            select(
                Job,
                MediaItem.name,
                MediaItem.deleted_at,
                ProcessingProfile.name,
            )
            .outerjoin(MediaItem, Job.media_id == MediaItem.id)
            .outerjoin(ProcessingProfile, Job.processing_profile_id == ProcessingProfile.id)
            .where(Job.project_id == project_id)
            .order_by(Job.updated_at.desc(), Job.id.desc())
            .limit(limit)
        )
        rows = (await self.session.execute(stmt)).all()
        result: list[ProjectRecentJobRow] = []
        for job, media_name, media_deleted_at, profile_name in rows:
            media_deleted_marker: datetime | None = media_deleted_at
            deleted_flag = (media_deleted_marker is not None) or (media_name is None)
            result.append(
                ProjectRecentJobRow(
                    job=job,
                    media_name=media_name,
                    media_deleted=deleted_flag,
                    processing_profile_name=profile_name,
                )
            )
        return result

    async def fetch_project_recent_profiles(
        self,
        project_id: int,
        *,
        limit: int = 8,
    ) -> list[ProcessingProfile]:
        stmt = (
            select(ProcessingProfile)
            .where(ProcessingProfile.project_id == project_id)
            .order_by(ProcessingProfile.updated_at.desc(), ProcessingProfile.id.desc())
            .limit(limit)
        )
        return list((await self.session.scalars(stmt)).all())

    async def fetch_project_recent_speakers(
        self,
        project_id: int,
        *,
        limit: int = 8,
    ) -> list[ProjectSpeakerActivityRow]:
        stmt = (
            select(MediaSpeaker, MediaItem.name)
            .join(MediaItem, MediaSpeaker.media_id == MediaItem.id)
            .where(
                MediaItem.project_id == project_id,
                MediaItem.deleted_at.is_(None),
            )
            .order_by(MediaSpeaker.updated_at.desc(), MediaSpeaker.id.desc())
            .limit(limit)
        )
        rows = (await self.session.execute(stmt)).all()
        return [
            ProjectSpeakerActivityRow(speaker=speaker, media_name=media_name)
            for speaker, media_name in rows
        ]
