from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError
from app.db.uow import AsyncUnitOfWork
from app.models import Job, MediaItem
from app.repositories import JobRepository, MediaRepository, ProjectRepository
from app.schemas.media import MediaCreate, MediaPage, MediaPatch, MediaRead, MediaSourceType
from app.services.projects import advance_timestamp, compute_etag, normalize_if_match
from app.services.settings import SettingsService


class MediaService:
    """Coordinates project-scoped source media CRUD and concurrency checks."""

    def __init__(
        self,
        session: AsyncSession,
        *,
        settings_service: SettingsService | None = None,
    ) -> None:
        self.session = session
        self.project_repo = ProjectRepository(session)
        self.repo = MediaRepository(session)
        self.job_repo = JobRepository(session)
        self.settings_service = settings_service

    @staticmethod
    def etag_for(media: MediaItem) -> str:
        return compute_etag("media", media.id, media.updated_at)

    @staticmethod
    def to_read(
        media: MediaItem,
        *,
        speakers_count: int = 0,
        latest_job: Job | None = None,
    ) -> MediaRead:
        return MediaRead(
            id=str(media.id),
            project_id=str(media.project_id),
            name=media.name,
            source_type=media.source_type,  # type: ignore[arg-type]
            source_filename=media.source_filename,
            source_path=media.source_path,
            byte_size=media.byte_size,
            duration_ms=media.duration_ms,
            timeline_version=media.timeline_version,
            transcript_fingerprint=media.transcript_fingerprint,
            metadata_json=media.metadata_json,
            speakers_count=speakers_count,
            latest_job_id=str(latest_job.id) if latest_job is not None else None,
            latest_job_status=latest_job.status if latest_job is not None else None,
            created_at=media.created_at,
            updated_at=media.updated_at,
        )

    async def _require_project(self, project_id: int, *, for_update: bool = False) -> None:
        project = await self.project_repo.get_by_id(project_id, for_update=for_update)
        if project is None:
            raise NotFoundError("Không tìm thấy project.", code="PROJECT_NOT_FOUND")
        if for_update and project.archived_at is not None:
            raise ConflictError(
                "Project đã lưu trữ. Hãy mở lại project trước khi thêm hoặc sửa media.",
                code="PROJECT_ARCHIVED",
            )

    async def list_media(
        self,
        project_id: int,
        *,
        query: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> MediaPage:
        await self._require_project(project_id)
        page_result = await self.repo.list_for_project(
            project_id,
            query=query,
            page=page,
            page_size=page_size,
        )
        media_ids = [item.id for item in page_result.items]
        speaker_counts = await self.repo.count_speakers_by_media(media_ids)
        latest_jobs = await self.repo.latest_jobs_by_media(media_ids)
        items = [
            self.to_read(
                item,
                speakers_count=speaker_counts.get(item.id, 0),
                latest_job=latest_jobs.get(item.id),
            )
            for item in page_result.items
        ]
        return MediaPage.from_page_result(page_result, items)

    async def get_media(self, project_id: int, media_id: int) -> tuple[MediaRead, str]:
        await self._require_project(project_id)
        media = await self.repo.get_in_project(project_id, media_id)
        if media is None:
            raise NotFoundError("Không tìm thấy media trong project.", code="MEDIA_NOT_FOUND")
        speaker_counts = await self.repo.count_speakers_by_media([media.id])
        latest_jobs = await self.repo.latest_jobs_by_media([media.id])
        return (
            self.to_read(
                media,
                speakers_count=speaker_counts.get(media.id, 0),
                latest_job=latest_jobs.get(media.id),
            ),
            self.etag_for(media),
        )

    async def create_media(
        self,
        project_id: int,
        payload: MediaCreate,
    ) -> tuple[MediaRead, str]:
        source_type: MediaSourceType = payload.source_type
        source_filename = payload.source_filename
        source_path: str | None = None
        byte_size: int | None = None

        if source_type == "input_dir":
            if self.settings_service is None:
                raise RuntimeError("SettingsService is required to import from input_directory")
            resolved_path, resolved_size = await self.settings_service.resolve_selected_input_video(
                payload.source_relative_path or ""
            )
            source_path = str(resolved_path)
            source_filename = source_filename or resolved_path.name
            byte_size = resolved_size

        async with AsyncUnitOfWork(self.session).begin():
            await self._require_project(project_id, for_update=True)
            media = await self.repo.create(
                refresh=True,
                project_id=project_id,
                name=payload.name or source_filename or "Untitled video",
                source_type=source_type,
                source_filename=source_filename,
                source_path=source_path,
                byte_size=byte_size,
                duration_ms=payload.duration_ms,
                metadata_json=dict(payload.metadata_json),
            )
        return self.to_read(media), self.etag_for(media)

    async def update_media(
        self,
        project_id: int,
        media_id: int,
        payload: MediaPatch,
        *,
        if_match: str | None = None,
    ) -> tuple[MediaRead, str]:
        changes = payload.to_patch_dict()
        expected_etag = normalize_if_match(if_match)

        async with AsyncUnitOfWork(self.session).begin():
            await self._require_project(project_id, for_update=True)
            media = await self.repo.get_in_project(project_id, media_id, for_update=True)
            if media is None:
                raise NotFoundError("Không tìm thấy media trong project.", code="MEDIA_NOT_FOUND")

            current_etag = self.etag_for(media)
            if expected_etag is not None and expected_etag != "*" and expected_etag != current_etag:
                raise ConflictError(
                    "Media đã được cập nhật ở phiên khác. Vui lòng tải lại trước khi lưu.",
                    code="REVISION_CONFLICT",
                    headers={"ETag": current_etag},
                )

            mutated = False
            for field_name, value in changes.items():
                if getattr(media, field_name) != value:
                    setattr(media, field_name, value)
                    mutated = True

            if mutated:
                media.updated_at = advance_timestamp(media.updated_at)
                await self.session.flush()

            speaker_counts = await self.repo.count_speakers_by_media([media.id])
            latest_jobs = await self.repo.latest_jobs_by_media([media.id])
            result = self.to_read(
                media,
                speakers_count=speaker_counts.get(media.id, 0),
                latest_job=latest_jobs.get(media.id),
            )
            etag = self.etag_for(media)

        return result, etag

    async def delete_media(self, project_id: int, media_id: int) -> None:
        """Soft-delete a media item after locking project -> media and checking active jobs."""
        async with AsyncUnitOfWork(self.session).begin():
            await self._require_project(project_id, for_update=True)
            media = await self.repo.get_in_project(project_id, media_id, for_update=True)
            if media is None:
                raise NotFoundError("Không tìm thấy media trong project.", code="MEDIA_NOT_FOUND")
            if await self.job_repo.has_active_job_for_media(media.id):
                raise ConflictError(
                    "Không thể xóa media khi đang có job chờ hoặc đang chạy.",
                    code="MEDIA_HAS_ACTIVE_JOB",
                )
            await self.repo.soft_delete(media)
