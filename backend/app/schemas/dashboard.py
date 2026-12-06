from datetime import datetime
from typing import Literal

from app.schemas.common import AppBaseSchema
from app.schemas.jobs import HardwareProfile, JobStatus
from app.schemas.media import MediaRead
from app.schemas.profiles import ProcessingMode, ProfileRead
from app.schemas.projects import ProjectRead

ProjectActivityKind = Literal["media", "job", "profile", "speaker"]
ProjectActivityAction = Literal[
    "added",
    "updated",
    "queued",
    "running",
    "completed",
    "needs_review",
    "failed",
    "cancelled",
    "archived",
]


class GlobalProjectsCounts(AppBaseSchema):
    """Cross-project workspace counts."""

    active: int = 0
    archived: int = 0
    total: int = 0


class GlobalMediaCounts(AppBaseSchema):
    """Cross-project active media counts and total duration."""

    total: int = 0
    total_duration_ms: int = 0


class GlobalProfilesCounts(AppBaseSchema):
    """Cross-project processing profile counts."""

    active: int = 0
    total: int = 0


class GlobalSpeakersCounts(AppBaseSchema):
    """Cross-project speaker count across active media."""

    total: int = 0


class GlobalJobsCounts(AppBaseSchema):
    """Cross-project job counts broken down by lifecycle status."""

    total: int = 0
    queued: int = 0
    running: int = 0
    active: int = 0
    completed: int = 0
    needs_review: int = 0
    failed: int = 0
    cancelled: int = 0


class GlobalRecentJobItem(AppBaseSchema):
    """Recent job item for the global studio dashboard."""

    id: str
    project_id: str
    project_name: str | None
    media_id: str
    media_name: str | None
    media_deleted: bool
    mode: ProcessingMode
    status: JobStatus
    profile: HardwareProfile
    created_at: datetime
    updated_at: datetime


class GlobalDashboardSummary(AppBaseSchema):
    """Cross-project global dashboard aggregation payload."""

    projects: GlobalProjectsCounts
    media: GlobalMediaCounts
    profiles: GlobalProfilesCounts
    speakers: GlobalSpeakersCounts
    jobs: GlobalJobsCounts
    recent_jobs: list[GlobalRecentJobItem]


class ProjectDashboardCounts(AppBaseSchema):
    """Per-project aggregated media, speaker, profile, and job counts."""

    media_count: int = 0
    total_duration_ms: int = 0
    speakers_count: int = 0
    speakers_with_voice_count: int = 0
    profiles_active_count: int = 0
    profiles_archived_count: int = 0
    jobs_total: int = 0
    jobs_queued: int = 0
    jobs_running: int = 0
    jobs_active: int = 0
    jobs_completed: int = 0
    jobs_needs_review: int = 0
    jobs_failed: int = 0
    jobs_cancelled: int = 0


class ProjectRecentJobItem(AppBaseSchema):
    """Recent job item scoped to a single project."""

    id: str
    project_id: str
    media_id: str
    media_name: str | None
    media_deleted: bool
    processing_profile_id: str
    processing_profile_name: str | None
    mode: ProcessingMode
    status: JobStatus
    profile: HardwareProfile
    error_code: str | None
    error_message: str | None
    created_at: datetime
    updated_at: datetime


class ProjectActivityItem(AppBaseSchema):
    """Unified timeline activity item for a project dashboard."""

    id: str
    kind: ProjectActivityKind
    action: ProjectActivityAction
    title: str
    subtitle: str | None = None
    status: str | None = None
    entity_id: str
    media_id: str | None = None
    occurred_at: datetime


class ProjectDashboardSummary(AppBaseSchema):
    """Per-project dashboard summary payload."""

    project: ProjectRead
    counts: ProjectDashboardCounts
    default_profile: ProfileRead | None
    recent_media: list[MediaRead]
    recent_jobs: list[ProjectRecentJobItem]
    recent_activity: list[ProjectActivityItem]
