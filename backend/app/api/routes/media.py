from typing import Annotated

from fastapi import APIRouter, Header, Query, Response, status

from app.api.dependencies import MediaServiceDependency
from app.schemas.media import MediaCreate, MediaPage, MediaPatch, MediaRead

router = APIRouter(prefix="/api/projects/{project_id}/media", tags=["media"])


@router.get("", response_model=MediaPage)
async def list_media(
    project_id: int,
    service: MediaServiceDependency,
    query: Annotated[str | None, Query(max_length=200)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> MediaPage:
    return await service.list_media(
        project_id,
        query=query,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=MediaRead, status_code=status.HTTP_201_CREATED)
async def create_media(
    project_id: int,
    payload: MediaCreate,
    service: MediaServiceDependency,
    response: Response,
) -> MediaRead:
    media, etag = await service.create_media(project_id, payload)
    response.headers["ETag"] = etag
    return media


@router.get("/{media_id}", response_model=MediaRead)
async def get_media(
    project_id: int,
    media_id: int,
    service: MediaServiceDependency,
    response: Response,
) -> MediaRead:
    media, etag = await service.get_media(project_id, media_id)
    response.headers["ETag"] = etag
    return media


@router.patch("/{media_id}", response_model=MediaRead)
async def patch_media(
    project_id: int,
    media_id: int,
    payload: MediaPatch,
    service: MediaServiceDependency,
    response: Response,
    if_match: Annotated[str | None, Header(alias="If-Match")] = None,
) -> MediaRead:
    media, etag = await service.update_media(
        project_id,
        media_id,
        payload,
        if_match=if_match,
    )
    response.headers["ETag"] = etag
    return media


@router.delete("/{media_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_media(
    project_id: int,
    media_id: int,
    service: MediaServiceDependency,
) -> None:
    await service.delete_media(project_id, media_id)
