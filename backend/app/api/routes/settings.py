from fastapi import APIRouter

from app.api.dependencies import SettingsServiceDependency
from app.schemas.settings import AppSettingsPatch, AppSettingsRead, InputVideoListResponse

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("", response_model=AppSettingsRead)
async def read_settings(service: SettingsServiceDependency) -> AppSettingsRead:
    return await service.get_settings()


@router.patch("", response_model=AppSettingsRead)
async def patch_settings(
    payload: AppSettingsPatch,
    service: SettingsServiceDependency,
) -> AppSettingsRead:
    return await service.update_settings(payload)


@router.get("/input/videos", response_model=InputVideoListResponse)
async def list_input_videos(service: SettingsServiceDependency) -> InputVideoListResponse:
    return await service.list_input_videos()
