from fastapi import APIRouter, status

from app.api.dependencies import SpeakerServiceDependency
from app.schemas.speakers import SpeakerCreate, SpeakerPatch, SpeakerRead

router = APIRouter(
    prefix="/api/projects/{project_id}/media/{media_id}/speakers",
    tags=["speakers"],
)


@router.get("", response_model=list[SpeakerRead])
async def list_speakers(
    project_id: int,
    media_id: int,
    service: SpeakerServiceDependency,
) -> list[SpeakerRead]:
    return await service.list_speakers(project_id, media_id)


@router.post("", response_model=SpeakerRead, status_code=status.HTTP_201_CREATED)
async def create_speaker(
    project_id: int,
    media_id: int,
    payload: SpeakerCreate,
    service: SpeakerServiceDependency,
) -> SpeakerRead:
    return await service.create_speaker(project_id, media_id, payload)


@router.patch("/{speaker_id}", response_model=SpeakerRead)
async def patch_speaker(
    project_id: int,
    media_id: int,
    speaker_id: int,
    payload: SpeakerPatch,
    service: SpeakerServiceDependency,
) -> SpeakerRead:
    return await service.update_speaker(project_id, media_id, speaker_id, payload)


@router.delete("/{speaker_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_speaker(
    project_id: int,
    media_id: int,
    speaker_id: int,
    service: SpeakerServiceDependency,
) -> None:
    await service.delete_speaker(project_id, media_id, speaker_id)
