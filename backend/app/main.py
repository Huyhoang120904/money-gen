from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import health
from app.core.config import get_settings
from app.db.session import db_manager

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    """Manage SQLAlchemy async engine lifecycle on startup and shutdown."""
    db_manager.init(
        settings.database_url.get_secret_value(),
        echo=settings.sql_echo,
    )
    try:
        yield
    finally:
        await db_manager.close()


app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)


@app.get("/")
async def root() -> dict[str, str]:
    """Return basic service metadata."""
    return {
        "service": settings.app_name,
        "environment": settings.app_env,
        "docs": "/docs",
        "health": "/api/health",
    }
