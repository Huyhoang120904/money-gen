from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError
from app.db.base import utc_now
from app.db.uow import AsyncUnitOfWork
from app.models import ProcessingProfile
from app.repositories import ProfileRepository, ProjectRepository
from app.schemas.profiles import ProcessingMode, ProfileCreate, ProfilePatch, ProfileRead
from app.services.projects import advance_timestamp


class ProfileService:
    """Coordinates project-scoped processing profiles and atomic default switching."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.project_repo = ProjectRepository(session)
        self.repo = ProfileRepository(session)

    @staticmethod
    def to_read(profile: ProcessingProfile) -> ProfileRead:
        return ProfileRead(
            id=str(profile.id),
            project_id=str(profile.project_id),
            name=profile.name,
            mode=profile.mode,  # type: ignore[arg-type]
            options_json=profile.options_json,
            is_default=profile.is_default,
            archived_at=profile.archived_at,
            created_at=profile.created_at,
            updated_at=profile.updated_at,
        )

    async def _require_project(
        self,
        project_id: int,
        *,
        for_update: bool = False,
        reject_archived: bool = False,
    ) -> None:
        project = await self.project_repo.get_by_id(project_id, for_update=for_update)
        if project is None:
            raise NotFoundError("Không tìm thấy project.", code="PROJECT_NOT_FOUND")
        if reject_archived and project.archived_at is not None:
            raise ConflictError(
                "Project đã lưu trữ. Hãy mở lại project trước khi chỉnh sửa profile.",
                code="PROJECT_ARCHIVED",
            )

    async def list_profiles(
        self,
        project_id: int,
        *,
        archived: bool | None = False,
    ) -> list[ProfileRead]:
        await self._require_project(project_id)
        profiles = await self.repo.list_for_project(project_id, archived=archived)
        return [self.to_read(item) for item in profiles]

    async def get_profile(self, project_id: int, profile_id: int) -> ProfileRead:
        await self._require_project(project_id)
        profile = await self.repo.get_in_project(project_id, profile_id)
        if profile is None:
            raise NotFoundError("Không tìm thấy profile xử lý.", code="PROFILE_NOT_FOUND")
        return self.to_read(profile)

    async def create_profile(self, project_id: int, payload: ProfileCreate) -> ProfileRead:
        async with AsyncUnitOfWork(self.session).begin():
            await self._require_project(project_id, for_update=True, reject_archived=True)
            if payload.is_default:
                await self.repo.clear_default_for_project(project_id)
            mode: ProcessingMode = payload.mode
            profile = await self.repo.create(
                refresh=True,
                project_id=project_id,
                name=payload.name,
                mode=mode,
                options_json=dict(payload.options_json),
                is_default=payload.is_default,
            )
        return self.to_read(profile)

    async def update_profile(
        self,
        project_id: int,
        profile_id: int,
        payload: ProfilePatch,
    ) -> ProfileRead:
        changes = payload.to_patch_dict()

        async with AsyncUnitOfWork(self.session).begin():
            await self._require_project(project_id, for_update=True, reject_archived=True)
            profile = await self.repo.get_in_project(project_id, profile_id, for_update=True)
            if profile is None:
                raise NotFoundError("Không tìm thấy profile xử lý.", code="PROFILE_NOT_FOUND")

            if not changes:
                return self.to_read(profile)

            mutated = False
            archived_flag = changes.pop("archived", None)
            if archived_flag is True:
                if profile.archived_at is None:
                    profile.archived_at = utc_now()
                    mutated = True
                if profile.is_default:
                    profile.is_default = False
                    mutated = True
            elif archived_flag is False and profile.archived_at is not None:
                profile.archived_at = None
                mutated = True

            want_default = changes.pop("is_default", None)
            if want_default is True:
                if profile.archived_at is not None:
                    raise ConflictError(
                        "Không thể đặt profile đã lưu trữ làm mặc định.",
                        code="PROFILE_ARCHIVED",
                    )
                await self.repo.clear_default_for_project(project_id, exclude_profile_id=profile.id)
                if not profile.is_default:
                    profile.is_default = True
                    mutated = True
            elif want_default is False and profile.is_default:
                profile.is_default = False
                mutated = True

            for field_name, value in changes.items():
                if getattr(profile, field_name) != value:
                    setattr(profile, field_name, value)
                    mutated = True

            if mutated:
                profile.updated_at = advance_timestamp(profile.updated_at)
                await self.session.flush()

            return self.to_read(profile)
