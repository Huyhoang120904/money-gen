from fastapi import APIRouter

from app.api.dependencies import DashboardServiceDependency
from app.schemas.dashboard import GlobalDashboardSummary, ProjectDashboardSummary

router = APIRouter(tags=["dashboard"])


@router.get("/api/dashboard/summary", response_model=GlobalDashboardSummary)
async def get_global_dashboard_summary(
    service: DashboardServiceDependency,
) -> GlobalDashboardSummary:
    return await service.get_global_summary()


@router.get("/api/projects/{project_id}/dashboard", response_model=ProjectDashboardSummary)
async def get_project_dashboard_summary(
    project_id: int,
    service: DashboardServiceDependency,
) -> ProjectDashboardSummary:
    return await service.get_project_dashboard(project_id)
