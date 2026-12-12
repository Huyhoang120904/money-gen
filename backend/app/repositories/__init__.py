from app.repositories.base import BaseRepository, PageResult
from app.repositories.dashboard import (
    DashboardRepository,
    GlobalProfileCountsData,
    GlobalProjectCountsData,
    GlobalRecentJobRow,
    JobStatusCountsData,
    MediaStatsData,
    ProjectProfileCountsData,
    ProjectRecentJobRow,
    ProjectSpeakerActivityRow,
    ProjectSpeakerStatsData,
)
from app.repositories.exceptions import (
    EntityNotFoundError,
    RepositoryError,
    SoftDeleteNotSupportedError,
)
from app.repositories.jobs import ACTIVE_JOB_STATUSES, JobRepository
from app.repositories.media import MediaRepository
from app.repositories.profiles import ProfileRepository
from app.repositories.projects import ProjectCounts, ProjectRepository
from app.repositories.speakers import SpeakerRepository

__all__ = [
    "ACTIVE_JOB_STATUSES",
    "BaseRepository",
    "DashboardRepository",
    "EntityNotFoundError",
    "GlobalProfileCountsData",
    "GlobalProjectCountsData",
    "GlobalRecentJobRow",
    "JobRepository",
    "JobStatusCountsData",
    "MediaRepository",
    "MediaStatsData",
    "PageResult",
    "ProfileRepository",
    "ProjectCounts",
    "ProjectProfileCountsData",
    "ProjectRecentJobRow",
    "ProjectRepository",
    "ProjectSpeakerActivityRow",
    "ProjectSpeakerStatsData",
    "RepositoryError",
    "SoftDeleteNotSupportedError",
    "SpeakerRepository",
]
