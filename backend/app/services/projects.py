import hashlib
from datetime import UTC, datetime, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError
from app.db.base import utc_now
from app.db.uow import AsyncUnitOfWork
from app.models import Project
from app.repositories import JobRepository, ProjectCounts, ProjectRepository
from app.schemas.projects import ProjectCreate, ProjectPage, ProjectPatch, ProjectRead


def compute_etag(prefix: str, entity_id: int, updated_at: datetime) -> str:
    """Generate a stable strong ETag from resource identity and UTC timestamp."""
    normalized = (
        updated_at.astimezone(UTC)
        if updated_at.tzinfo is not None
        else updated_at.replace(tzinfo=UTC)
    )
    raw = f"{prefix}:{entity_id}:{normalized.isoformat()}".encode()
    digest = hashlib.sha256(raw).hexdigest()[:16]
    return f'"{prefix}-{entity_id}-{digest}"'


def normalize_if_match(header_value: str | None) -> str | None:
    """Normalize strong/weak ETag header value for comparison."""
    if header_value is None:
        return None
    cleaned = header_value.strip()
    if cleaned.startswith("W/"):
        cleaned = cleaned[2:].strip()
    return cleaned or None


def advance_timestamp(previous: datetime | None) -> datetime:
    """Return a UTC timestamp strictly greater than previous even on coarse clocks."""
    now = utc_now()
    if previous is None:
        return now
    normalized_prev = (
        previous.astimezone(UTC) if previous.tzinfo is not None else previous.replace(tzinfo=UTC)
    )
    if now <= normalized_prev:
        return normalized_prev + timedelta(microseconds=1)
    return now


class ProjectService:
    """Coordinates project workspace queries and transactional mutations."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = ProjectRepository(session)
        self.job_repo = JobRepository(session)

    @staticmethod
    def to_read(project: Project, counts: ProjectCounts | None = None) -> ProjectRead:
        metrics = counts or ProjectCounts()
        return ProjectRead(
            id=str(project.id),
            name=project.name,
            description=project.description,
            archived_at=project.archived_at,
            created_at=project.created_at,
            updated_at=project.updated_at,
            media_count=metrics.media_count,
            active_jobs_count=metrics.active_jobs_count,
            profiles_count=metrics.profiles_count,
            completed_jobs_count=metrics.completed_jobs_count,
        )

    @staticmethod
    def etag_for(project: Project) -> str:
        return compute_etag("project", project.id, project.updated_at)

    async def list_projects(
        self,
        *,
        archived: bool = False,
        query: str | None = None,
        page: int = 1,
        page_size: int = 12,
    ) -> ProjectPage:
        page_result = await self.repo.list_filtered(
            archived=archived,
            query=query,
            page=page,
            page_size=page_size,
        )
        counts_map = await self.repo.fetch_project_counts([p.id for p in page_result.items])
        items = [self.to_read(p, counts_map.get(p.id)) for p in page_result.items]
        return ProjectPage.from_page_result(page_result, items)

    async def get_project(self, project_id: int) -> tuple[ProjectRead, str]:
        project = await self.repo.get_by_id(project_id)
        if project is None:
            raise NotFoundError("Không tìm thấy project.", code="PROJECT_NOT_FOUND")
        counts_map = await self.repo.fetch_project_counts([project.id])
        return self.to_read(project, counts_map.get(project.id)), self.etag_for(project)

    async def create_project(self, payload: ProjectCreate) -> tuple[ProjectRead, str]:
        async with AsyncUnitOfWork(self.session).begin():
            project = await self.repo.create(
                refresh=True,
                name=payload.name,
                description=payload.description,
            )
        return self.to_read(project), self.etag_for(project)

    async def update_project(
        self,
        project_id: int,
        payload: ProjectPatch,
        *,
        if_match: str | None = None,
    ) -> tuple[ProjectRead, str]:
        changes = payload.to_patch_dict()
        expected_etag = normalize_if_match(if_match)

        async with AsyncUnitOfWork(self.session).begin():
            project = await self.repo.get_for_update(project_id)
            if project is None:
                raise NotFoundError("Không tìm thấy project.", code="PROJECT_NOT_FOUND")

            current_etag = self.etag_for(project)
            if expected_etag is not None and expected_etag != "*" and expected_etag != current_etag:
                raise ConflictError(
                    "Project đã được cập nhật ở phiên khác. Vui lòng tải lại trước khi lưu.",
                    code="REVISION_CONFLICT",
                    headers={"ETag": current_etag},
                )

            mutated = False
            if "archived" in changes:
                archived = bool(changes.pop("archived"))
                if archived and project.archived_at is None:
                    if await self.job_repo.has_active_job_for_project(project.id):
                        raise ConflictError(
                            "Không thể lưu trữ project khi vẫn còn job đang chờ hoặc đang chạy.",
                            code="PROJECT_HAS_ACTIVE_JOBS",
                        )
                    project.archived_at = utc_now()
                    mutated = True
                elif not archived and project.archived_at is not None:
                    project.archived_at = None
                    mutated = True

            for field_name, value in changes.items():
                if getattr(project, field_name) != value:
                    setattr(project, field_name, value)
                    mutated = True

            if mutated:
                project.updated_at = advance_timestamp(project.updated_at)
                await self.session.flush()

            counts_map = await self.repo.fetch_project_counts([project.id])
            result = self.to_read(project, counts_map.get(project.id))
            etag = self.etag_for(project)

        return result, etag
