from datetime import UTC, datetime
from typing import cast

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.repositories import (
    DashboardRepository,
    MediaRepository,
    ProfileRepository,
    ProjectRepository,
)
from app.schemas.dashboard import (
    GlobalDashboardSummary,
    GlobalJobsCounts,
    GlobalMediaCounts,
    GlobalProfilesCounts,
    GlobalProjectsCounts,
    GlobalRecentJobItem,
    GlobalSpeakersCounts,
    ProjectActivityAction,
    ProjectActivityItem,
    ProjectDashboardCounts,
    ProjectDashboardSummary,
    ProjectRecentJobItem,
)
from app.schemas.jobs import HardwareProfile, JobStatus
from app.schemas.profiles import ProcessingMode
from app.services.media import MediaService
from app.services.profiles import ProfileService
from app.services.projects import ProjectService


def _normalize_utc(value: datetime) -> datetime:
    """Normalize naive or offset datetimes to timezone-aware UTC."""
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


class DashboardService:
    """Coordinates read-only global and per-project dashboard aggregations."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = DashboardRepository(session)
        self.project_repo = ProjectRepository(session)
        self.media_repo = MediaRepository(session)
        self.profile_repo = ProfileRepository(session)

    async def get_global_summary(self) -> GlobalDashboardSummary:
        project_counts = await self.repo.fetch_global_project_counts()
        media_stats = await self.repo.fetch_global_media_stats()
        profile_counts = await self.repo.fetch_global_profile_counts()
        speakers_total = await self.repo.fetch_global_speakers_count()
        job_counts = await self.repo.fetch_job_status_counts()
        recent_job_rows = await self.repo.fetch_global_recent_jobs(limit=6)

        recent_jobs = [
            GlobalRecentJobItem(
                id=str(row.job.id),
                project_id=str(row.job.project_id),
                project_name=row.project_name,
                media_id=str(row.job.media_id),
                media_name=row.media_name,
                media_deleted=row.media_deleted,
                mode=cast(ProcessingMode, row.job.mode),
                status=cast(JobStatus, row.job.status),
                profile=cast(HardwareProfile, row.job.profile),
                created_at=_normalize_utc(row.job.created_at),
                updated_at=_normalize_utc(row.job.updated_at),
            )
            for row in recent_job_rows
        ]

        return GlobalDashboardSummary(
            projects=GlobalProjectsCounts(
                active=project_counts.active,
                archived=project_counts.archived,
                total=project_counts.total,
            ),
            media=GlobalMediaCounts(
                total=media_stats.total,
                total_duration_ms=media_stats.total_duration_ms,
            ),
            profiles=GlobalProfilesCounts(
                active=profile_counts.active,
                total=profile_counts.total,
            ),
            speakers=GlobalSpeakersCounts(total=speakers_total),
            jobs=GlobalJobsCounts(
                total=job_counts.total,
                queued=job_counts.queued,
                running=job_counts.running,
                active=job_counts.active,
                completed=job_counts.completed,
                needs_review=job_counts.needs_review,
                failed=job_counts.failed,
                cancelled=job_counts.cancelled,
            ),
            recent_jobs=recent_jobs,
        )

    async def get_project_dashboard(self, project_id: int) -> ProjectDashboardSummary:
        project = await self.project_repo.get_by_id(project_id)
        if project is None:
            raise NotFoundError("Không tìm thấy project.", code="PROJECT_NOT_FOUND")

        project_counts_map = await self.project_repo.fetch_project_counts([project.id])
        media_stats = await self.repo.fetch_project_media_stats(project.id)
        speaker_stats = await self.repo.fetch_project_speaker_stats(project.id)
        profile_counts = await self.repo.fetch_project_profile_counts(project.id)
        job_counts = await self.repo.fetch_job_status_counts(project_id=project.id)
        default_profile = await self.profile_repo.get_default_for_project(project.id)

        activity_media = await self.repo.fetch_project_recent_media(project.id, limit=8)
        recent_media_models = activity_media[:5]
        recent_media_ids = [item.id for item in recent_media_models]
        speaker_counts = await self.media_repo.count_speakers_by_media(recent_media_ids)
        latest_jobs = await self.media_repo.latest_jobs_by_media(recent_media_ids)

        recent_media = [
            MediaService.to_read(
                item,
                speakers_count=speaker_counts.get(item.id, 0),
                latest_job=latest_jobs.get(item.id),
            )
            for item in recent_media_models
        ]

        activity_job_rows = await self.repo.fetch_project_recent_jobs(project.id, limit=8)
        recent_jobs = [
            ProjectRecentJobItem(
                id=str(row.job.id),
                project_id=str(row.job.project_id),
                media_id=str(row.job.media_id),
                media_name=row.media_name,
                media_deleted=row.media_deleted,
                processing_profile_id=str(row.job.processing_profile_id),
                processing_profile_name=row.processing_profile_name,
                mode=cast(ProcessingMode, row.job.mode),
                status=cast(JobStatus, row.job.status),
                profile=cast(HardwareProfile, row.job.profile),
                error_code=row.job.error_code,
                error_message=row.job.error_message,
                created_at=_normalize_utc(row.job.created_at),
                updated_at=_normalize_utc(row.job.updated_at),
            )
            for row in activity_job_rows[:6]
        ]

        activity_profiles = await self.repo.fetch_project_recent_profiles(project.id, limit=8)
        activity_speakers = await self.repo.fetch_project_recent_speakers(project.id, limit=8)

        activities: list[ProjectActivityItem] = []

        for media in activity_media:
            media_created = _normalize_utc(media.created_at)
            media_updated = _normalize_utc(media.updated_at)
            media_action: ProjectActivityAction = (
                "updated" if media_updated > media_created else "added"
            )
            activities.append(
                ProjectActivityItem(
                    id=f"media-{media.id}",
                    kind="media",
                    action=media_action,
                    title=media.name,
                    subtitle=media.source_filename or media.source_type,
                    status=None,
                    entity_id=str(media.id),
                    media_id=str(media.id),
                    occurred_at=media_updated,
                )
            )

        for row in activity_job_rows:
            job = row.job
            job_action = cast(ProjectActivityAction, job.status)
            job_title = f"Job #{job.id} · {row.media_name}" if row.media_name else f"Job #{job.id}"
            activities.append(
                ProjectActivityItem(
                    id=f"job-{job.id}",
                    kind="job",
                    action=job_action,
                    title=job_title,
                    subtitle=f"Mode {job.mode} · {job.profile}",
                    status=job.status,
                    entity_id=str(job.id),
                    media_id=str(job.media_id),
                    occurred_at=_normalize_utc(job.updated_at),
                )
            )

        for profile in activity_profiles:
            profile_created = _normalize_utc(profile.created_at)
            profile_updated = _normalize_utc(profile.updated_at)
            if profile.archived_at is not None:
                profile_action: ProjectActivityAction = "archived"
                profile_status = "archived"
            elif profile_updated > profile_created:
                profile_action = "updated"
                profile_status = "default" if profile.is_default else "active"
            else:
                profile_action = "added"
                profile_status = "default" if profile.is_default else "active"
            profile_subtitle = f"Mode {profile.mode}" + (
                " · Mặc định" if profile.is_default else ""
            )
            activities.append(
                ProjectActivityItem(
                    id=f"profile-{profile.id}",
                    kind="profile",
                    action=profile_action,
                    title=profile.name,
                    subtitle=profile_subtitle,
                    status=profile_status,
                    entity_id=str(profile.id),
                    media_id=None,
                    occurred_at=profile_updated,
                )
            )

        for speaker_row in activity_speakers:
            speaker = speaker_row.speaker
            speaker_created = _normalize_utc(speaker.created_at)
            speaker_updated = _normalize_utc(speaker.updated_at)
            speaker_action: ProjectActivityAction = (
                "updated" if speaker_updated > speaker_created else "added"
            )
            speaker_title = (
                f"{speaker.display_name} ({speaker.label})"
                if speaker.display_name
                else speaker.label
            )
            voice_id = speaker.voice_id.strip() if speaker.voice_id else ""
            speaker_subtitle = (
                f"{speaker_row.media_name} · {voice_id}" if voice_id else speaker_row.media_name
            )
            activities.append(
                ProjectActivityItem(
                    id=f"speaker-{speaker.id}",
                    kind="speaker",
                    action=speaker_action,
                    title=speaker_title,
                    subtitle=speaker_subtitle,
                    status="assigned" if voice_id else None,
                    entity_id=str(speaker.id),
                    media_id=str(speaker.media_id),
                    occurred_at=speaker_updated,
                )
            )

        activities.sort(
            key=lambda item: (
                item.occurred_at,
                int(item.entity_id) if item.entity_id.isdigit() else 0,
                item.id,
            ),
            reverse=True,
        )

        return ProjectDashboardSummary(
            project=ProjectService.to_read(project, project_counts_map.get(project.id)),
            counts=ProjectDashboardCounts(
                media_count=media_stats.total,
                total_duration_ms=media_stats.total_duration_ms,
                speakers_count=speaker_stats.total,
                speakers_with_voice_count=speaker_stats.with_voice,
                profiles_active_count=profile_counts.active,
                profiles_archived_count=profile_counts.archived,
                jobs_total=job_counts.total,
                jobs_queued=job_counts.queued,
                jobs_running=job_counts.running,
                jobs_active=job_counts.active,
                jobs_completed=job_counts.completed,
                jobs_needs_review=job_counts.needs_review,
                jobs_failed=job_counts.failed,
                jobs_cancelled=job_counts.cancelled,
            ),
            default_profile=(
                ProfileService.to_read(default_profile) if default_profile is not None else None
            ),
            recent_media=recent_media,
            recent_jobs=recent_jobs,
            recent_activity=activities[:10],
        )
