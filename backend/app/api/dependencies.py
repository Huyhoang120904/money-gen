from functools import lru_cache
from pathlib import Path
from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.session import get_db_session
from app.services.dashboard import DashboardService
from app.services.jobs import JobService
from app.services.media import MediaService
from app.services.profiles import ProfileService
from app.services.projects import ProjectService
from app.services.settings import SettingsService
from app.services.speakers import SpeakerService

SessionDependency = Annotated[AsyncSession, Depends(get_db_session)]


@lru_cache(maxsize=8)
def _cached_settings_service(data_dir: Path) -> SettingsService:
    return SettingsService(
        settings_file=data_dir / "settings.json",
        default_output_directory=data_dir / "exports",
    )


def get_settings_service() -> SettingsService:
    """Provide SettingsService bound to the resolved local data directory."""
    data_dir = get_settings().resolved_data_directory
    return _cached_settings_service(data_dir)


SettingsServiceDependency = Annotated[SettingsService, Depends(get_settings_service)]


def get_dashboard_service(session: SessionDependency) -> DashboardService:
    """Provide DashboardService scoped to the active request session."""
    return DashboardService(session)


def get_project_service(session: SessionDependency) -> ProjectService:
    """Provide ProjectService scoped to the active request session."""
    return ProjectService(session)


def get_media_service(
    session: SessionDependency,
    settings_service: SettingsServiceDependency,
) -> MediaService:
    """Provide MediaService scoped to the active request session."""
    return MediaService(session, settings_service=settings_service)


def get_profile_service(session: SessionDependency) -> ProfileService:
    """Provide ProfileService scoped to the active request session."""
    return ProfileService(session)


def get_speaker_service(session: SessionDependency) -> SpeakerService:
    """Provide SpeakerService scoped to the active request session."""
    return SpeakerService(session)


def get_job_service(
    session: SessionDependency,
    settings_service: SettingsServiceDependency,
) -> JobService:
    """Provide JobService scoped to the active request session."""
    return JobService(session, settings_service=settings_service)


DashboardServiceDependency = Annotated[DashboardService, Depends(get_dashboard_service)]
ProjectServiceDependency = Annotated[ProjectService, Depends(get_project_service)]
MediaServiceDependency = Annotated[MediaService, Depends(get_media_service)]
ProfileServiceDependency = Annotated[ProfileService, Depends(get_profile_service)]
SpeakerServiceDependency = Annotated[SpeakerService, Depends(get_speaker_service)]
JobServiceDependency = Annotated[JobService, Depends(get_job_service)]
