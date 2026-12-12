from fastapi import APIRouter

from app.api.routes import dashboard, health, jobs, media, profiles, projects, settings, speakers

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(dashboard.router)
api_router.include_router(settings.router)
api_router.include_router(projects.router)
api_router.include_router(media.router)
api_router.include_router(profiles.router)
api_router.include_router(speakers.router)
api_router.include_router(jobs.router)
