from fastapi import APIRouter, status

from app.api.dependencies import ProfileServiceDependency
from app.schemas.profiles import ProfileCreate, ProfilePatch, ProfileRead

router = APIRouter(prefix="/api/projects/{project_id}/profiles", tags=["profiles"])


@router.get("", response_model=list[ProfileRead])
async def list_profiles(
    project_id: int,
    service: ProfileServiceDependency,
    archived: bool | None = False,
) -> list[ProfileRead]:
    return await service.list_profiles(project_id, archived=archived)


@router.post("", response_model=ProfileRead, status_code=status.HTTP_201_CREATED)
async def create_profile(
    project_id: int,
    payload: ProfileCreate,
    service: ProfileServiceDependency,
) -> ProfileRead:
    return await service.create_profile(project_id, payload)


@router.get("/{profile_id}", response_model=ProfileRead)
async def get_profile(
    project_id: int,
    profile_id: int,
    service: ProfileServiceDependency,
) -> ProfileRead:
    return await service.get_profile(project_id, profile_id)


@router.patch("/{profile_id}", response_model=ProfileRead)
async def patch_profile(
    project_id: int,
    profile_id: int,
    payload: ProfilePatch,
    service: ProfileServiceDependency,
) -> ProfileRead:
    return await service.update_profile(project_id, profile_id, payload)
