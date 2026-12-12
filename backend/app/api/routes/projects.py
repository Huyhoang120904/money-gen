from typing import Annotated

from fastapi import APIRouter, Header, Query, Response, status

from app.api.dependencies import ProjectServiceDependency
from app.schemas.projects import ProjectCreate, ProjectPage, ProjectPatch, ProjectRead

router = APIRouter(prefix="/api/projects", tags=["projects"])


@router.get("", response_model=ProjectPage)
async def get_projects(
    service: ProjectServiceDependency,
    archived: bool = False,
    query: Annotated[str | None, Query(max_length=200)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 12,
) -> ProjectPage:
    return await service.list_projects(
        archived=archived,
        query=query,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=ProjectRead, status_code=status.HTTP_201_CREATED)
async def post_project(
    payload: ProjectCreate,
    service: ProjectServiceDependency,
    response: Response,
) -> ProjectRead:
    project, etag = await service.create_project(payload)
    response.headers["ETag"] = etag
    return project


@router.get("/{project_id}", response_model=ProjectRead)
async def get_project_by_id(
    project_id: int,
    service: ProjectServiceDependency,
    response: Response,
) -> ProjectRead:
    project, etag = await service.get_project(project_id)
    response.headers["ETag"] = etag
    return project


@router.patch("/{project_id}", response_model=ProjectRead)
async def patch_project(
    project_id: int,
    payload: ProjectPatch,
    service: ProjectServiceDependency,
    response: Response,
    if_match: Annotated[str | None, Header(alias="If-Match")] = None,
) -> ProjectRead:
    project, etag = await service.update_project(project_id, payload, if_match=if_match)
    response.headers["ETag"] = etag
    return project
