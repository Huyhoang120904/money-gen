from fastapi import APIRouter

from app.core.config import get_settings
from app.db.session import db_manager
from app.schemas.health import HealthResponse

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    """Return service and PostgreSQL connectivity status."""
    settings = get_settings()
    is_healthy, detail = await db_manager.check_health()
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        environment=settings.app_env,
        database="connected" if is_healthy else "disconnected",
        detail=detail,
    )
