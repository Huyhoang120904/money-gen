from typing import Annotated

from fastapi import APIRouter, Header, Query, status

from app.api.dependencies import JobServiceDependency
from app.schemas.jobs import JobCreate, JobPage, JobRead, JobStatus

router = APIRouter(tags=["jobs"])


@router.get("/api/projects/{project_id}/jobs", response_model=JobPage)
async def list_project_jobs(
    project_id: int,
    service: JobServiceDependency,
    media_id: int | None = None,
    job_status: Annotated[JobStatus | None, Query(alias="status")] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> JobPage:
    return await service.list_project_jobs(
        project_id,
        media_id=media_id,
        status=job_status,
        page=page,
        page_size=page_size,
    )


@router.post(
    "/api/projects/{project_id}/media/{media_id}/jobs",
    response_model=JobRead,
    status_code=status.HTTP_202_ACCEPTED,
)
async def create_job(
    project_id: int,
    media_id: int,
    payload: JobCreate,
    service: JobServiceDependency,
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key", max_length=128)] = None,
) -> JobRead:
    return await service.create_job(
        project_id,
        media_id,
        payload,
        idempotency_key=idempotency_key,
    )


@router.get("/api/jobs/{job_id}", response_model=JobRead)
async def get_job(job_id: int, service: JobServiceDependency) -> JobRead:
    return await service.get_job(job_id)


@router.post("/api/jobs/{job_id}/cancel", response_model=JobRead)
async def cancel_job(job_id: int, service: JobServiceDependency) -> JobRead:
    return await service.cancel_job(job_id)
