from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.api.exception_handlers import register_exception_handlers
from app.api.middleware import RequestContextMiddleware
from app.api.router import api_router
from app.core.config import get_settings
from app.core.logging import configure_logging
from app.core.scheduler import scheduler_manager
from app.db.session import db_manager
from app.services.maintenance import register_default_jobs, runtime_status_store

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    """Manage SQLAlchemy async engine and APScheduler lifecycle."""
    configure_logging(settings.log_level)
    db_manager.init(
        settings.database_url.get_secret_value(),
        echo=settings.sql_echo,
        pool_size=settings.db_pool_size,
        max_overflow=settings.db_max_overflow,
        pool_timeout=settings.db_pool_timeout,
        pool_recycle=settings.db_pool_recycle,
        connect_timeout=settings.db_connect_timeout,
        command_timeout=settings.db_command_timeout,
        statement_timeout_ms=settings.db_statement_timeout_ms,
        lock_timeout_ms=settings.db_lock_timeout_ms,
        application_name=settings.app_name,
    )
    register_default_jobs(scheduler_manager, settings, db_manager, runtime_status_store)
    scheduler_manager.start()
    try:
        yield
    finally:
        scheduler_manager.shutdown(wait=False)
        await db_manager.close()


def create_app() -> FastAPI:
    """Build and configure the FastAPI application instance."""
    application = FastAPI(
        title=settings.app_name,
        version="0.2.0",
        lifespan=lifespan,
    )

    register_exception_handlers(application)

    application.add_middleware(GZipMiddleware, minimum_size=1024)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["X-Request-Id", "X-Process-Time-Ms", "ETag"],
    )
    application.add_middleware(RequestContextMiddleware)

    application.include_router(api_router)

    @application.get("/")
    async def root() -> dict[str, str]:
        """Return basic service metadata."""
        return {
            "service": settings.app_name,
            "environment": settings.app_env,
            "docs": "/docs",
            "health": "/api/health",
        }

    return application


app = create_app()
