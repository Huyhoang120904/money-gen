import hashlib
import json
from typing import Any

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError, ValidationDomainError, field_error
from app.db.base import utc_now
from app.db.uow import AsyncUnitOfWork
from app.models import Job
from app.repositories import JobRepository, MediaRepository, ProfileRepository, ProjectRepository
from app.schemas.jobs import HardwareProfile, JobCreate, JobPage, JobRead, JobStatus
from app.schemas.profiles import ProcessingMode
from app.services.projects import advance_timestamp
from app.services.settings import SettingsService


def _compute_request_fingerprint(
    *,
    processing_profile_id: int,
    hardware_profile: str,
    options: dict[str, Any],
) -> str:
    canonical = json.dumps(
        {
            "processing_profile_id": processing_profile_id,
            "profile": hardware_profile,
            "options": options,
        },
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


class JobService:
    """Coordinates locked job enqueue, idempotency, listing, and cancellation."""

    def __init__(
        self,
        session: AsyncSession,
        *,
        settings_service: SettingsService,
    ) -> None:
        self.session = session
        self.project_repo = ProjectRepository(session)
        self.media_repo = MediaRepository(session)
        self.profile_repo = ProfileRepository(session)
        self.repo = JobRepository(session)
        self.settings_service = settings_service

    @staticmethod
    def to_read(job: Job) -> JobRead:
        mode: ProcessingMode = job.mode  # type: ignore[assignment]
        status: JobStatus = job.status  # type: ignore[assignment]
        profile: HardwareProfile = job.profile  # type: ignore[assignment]
        return JobRead(
            id=str(job.id),
            project_id=str(job.project_id),
            media_id=str(job.media_id),
            processing_profile_id=str(job.processing_profile_id),
            mode=mode,
            status=status,
            profile=profile,
            options_json=job.options_json,
            idempotency_key=job.idempotency_key,
            lease_version=job.lease_version,
            lease_expires_at=job.lease_expires_at,
            cancel_requested_at=job.cancel_requested_at,
            error_code=job.error_code,
            error_message=job.error_message,
            created_at=job.created_at,
            updated_at=job.updated_at,
        )

    async def list_project_jobs(
        self,
        project_id: int,
        *,
        media_id: int | None = None,
        status: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> JobPage:
        project = await self.project_repo.get_by_id(project_id)
        if project is None:
            raise NotFoundError("Không tìm thấy project.", code="PROJECT_NOT_FOUND")
        page_result = await self.repo.list_for_project(
            project_id,
            media_id=media_id,
            status=status,
            page=page,
            page_size=page_size,
        )
        return JobPage.from_page_result(
            page_result,
            [self.to_read(job) for job in page_result.items],
        )

    async def get_job(self, job_id: int) -> JobRead:
        job = await self.repo.get_by_id(job_id)
        if job is None:
            raise NotFoundError("Không tìm thấy job.", code="JOB_NOT_FOUND")
        return self.to_read(job)

    async def create_job(
        self,
        project_id: int,
        media_id: int,
        payload: JobCreate,
        *,
        idempotency_key: str | None = None,
    ) -> JobRead:
        cleaned_key = idempotency_key.strip() if idempotency_key else None
        if cleaned_key == "":
            cleaned_key = None

        current_settings = await self.settings_service.get_settings()
        hardware_profile: HardwareProfile = payload.profile or current_settings.default_profile
        if hardware_profile == "cuda_8gb":
            raise ConflictError(
                "CUDA runtime chưa khả dụng trên máy này. Vui lòng chọn CPU only.",
                code="GPU_UNAVAILABLE",
            )

        try:
            async with AsyncUnitOfWork(self.session).begin():
                # Strict lock order: project -> media -> job (FSR section 3)
                project = await self.project_repo.get_for_update(project_id)
                if project is None:
                    raise NotFoundError("Không tìm thấy project.", code="PROJECT_NOT_FOUND")
                if project.archived_at is not None:
                    raise ConflictError(
                        "Không thể tạo job trong project đã lưu trữ.",
                        code="PROJECT_ARCHIVED",
                    )

                media = await self.media_repo.get_in_project(
                    project_id,
                    media_id,
                    for_update=True,
                )
                if media is None:
                    raise NotFoundError(
                        "Không tìm thấy media trong project.",
                        code="MEDIA_NOT_FOUND",
                    )

                if payload.processing_profile_id is not None:
                    try:
                        profile_id = int(payload.processing_profile_id)
                    except ValueError as exc:
                        raise ValidationDomainError(
                            "processing_profile_id không hợp lệ.",
                            code="INVALID_PROFILE_ID",
                            errors=[
                                field_error(
                                    "processing_profile_id",
                                    "INVALID_PROFILE_ID",
                                    "ID profile phải là số nguyên hợp lệ.",
                                )
                            ],
                        ) from exc
                    proc_profile = await self.profile_repo.get_in_project(project_id, profile_id)
                    if proc_profile is None:
                        raise NotFoundError(
                            "Không tìm thấy profile xử lý thuộc project này.",
                            code="PROFILE_NOT_FOUND",
                        )
                else:
                    proc_profile = await self.profile_repo.get_default_for_project(project_id)
                    if proc_profile is None:
                        raise ValidationDomainError(
                            "Project chưa có profile mặc định. Vui lòng chọn profile xử lý.",
                            code="DEFAULT_PROFILE_REQUIRED",
                            errors=[
                                field_error(
                                    "processing_profile_id",
                                    "DEFAULT_PROFILE_REQUIRED",
                                    "Cần chọn profile xử lý cho job.",
                                )
                            ],
                        )

                if proc_profile.archived_at is not None:
                    raise ConflictError(
                        "Không thể tạo job bằng profile đã lưu trữ.",
                        code="PROFILE_ARCHIVED",
                    )

                snapshot_options: dict[str, Any] = {
                    **proc_profile.options_json,
                    **payload.options,
                    "output_directory": current_settings.output_directory,
                }
                fingerprint = _compute_request_fingerprint(
                    processing_profile_id=proc_profile.id,
                    hardware_profile=hardware_profile,
                    options=snapshot_options,
                )

                if cleaned_key is not None:
                    existing_idem = await self.repo.get_by_idempotency_key(media.id, cleaned_key)
                    if existing_idem is not None:
                        if existing_idem.request_fingerprint != fingerprint:
                            raise ConflictError(
                                "Idempotency-Key đã được dùng với cấu hình job khác.",
                                code="IDEMPOTENCY_CONFLICT",
                            )
                        return self.to_read(existing_idem)

                if await self.repo.has_active_job_for_media(media.id):
                    raise ConflictError(
                        "Media này đã có một job đang chờ hoặc đang chạy.",
                        code="ACTIVE_JOB_EXISTS",
                    )

                job = await self.repo.create(
                    refresh=True,
                    project_id=project.id,
                    media_id=media.id,
                    processing_profile_id=proc_profile.id,
                    mode=proc_profile.mode,
                    status="queued",
                    profile=hardware_profile,
                    options_json=snapshot_options,
                    idempotency_key=cleaned_key,
                    request_fingerprint=fingerprint,
                )
                return self.to_read(job)
        except IntegrityError as exc:
            # Handle concurrent DB unique constraint race gracefully
            if cleaned_key is not None:
                existing = await self.repo.get_by_idempotency_key(media_id, cleaned_key)
                if existing is not None:
                    if existing.request_fingerprint == fingerprint:
                        return self.to_read(existing)
                    raise ConflictError(
                        "Idempotency-Key đã được dùng với cấu hình job khác.",
                        code="IDEMPOTENCY_CONFLICT",
                    ) from exc
            raise ConflictError(
                "Media này đã có một job đang chờ hoặc đang chạy.",
                code="ACTIVE_JOB_EXISTS",
            ) from exc

    async def cancel_job(self, job_id: int) -> JobRead:
        """Cancel a queued job immediately or record cancel request on running job."""
        async with AsyncUnitOfWork(self.session).begin():
            job = await self.repo.get_for_update(job_id)
            if job is None:
                raise NotFoundError("Không tìm thấy job.", code="JOB_NOT_FOUND")

            if job.status == "cancelled":
                return self.to_read(job)

            if job.status in ("completed", "failed", "needs_review"):
                raise ConflictError(
                    "Job đã kết thúc nên không thể hủy.",
                    code="JOB_ALREADY_FINISHED",
                )

            now = utc_now()
            if job.cancel_requested_at is None:
                job.cancel_requested_at = now
            if job.status == "queued":
                job.status = "cancelled"
            job.updated_at = advance_timestamp(job.updated_at)
            await self.session.flush()
            return self.to_read(job)
