import os
from collections.abc import AsyncIterator
from pathlib import Path

import pytest
from app.api.dependencies import _cached_settings_service, get_settings_service
from app.core.config import get_settings
from app.db.base import DB_SCHEMA, Base
from app.db.session import get_db_session
from app.main import app
from app.services.settings import SettingsService
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event, text
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

# Register test-only ORM models onto Base.metadata for test DDL creation while
# keeping app.models free of test tables during production Alembic runs.
import tests.fixtures.models  # noqa: F401

LAYER_MARKERS = ("unit", "repository", "service", "api")


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    """Automatically attach layer markers based on the test directory."""
    for item in items:
        parts = Path(str(item.path)).parts
        for layer in LAYER_MARKERS:
            if layer in parts:
                item.add_marker(getattr(pytest.mark, layer))
                break


def pytest_runtest_setup(item: pytest.Item) -> None:
    """Skip PostgreSQL-only tests unless TEST_DATABASE_URL targets PostgreSQL."""
    if item.get_closest_marker("postgres") is not None:
        db_url = os.getenv("TEST_DATABASE_URL", "")
        if not db_url.startswith("postgresql"):
            pytest.skip("Requires TEST_DATABASE_URL pointing to PostgreSQL")


@pytest.fixture(scope="session")
def test_database_url() -> str:
    """Return TEST_DATABASE_URL when set, otherwise an in-memory async SQLite URL."""
    return os.getenv("TEST_DATABASE_URL", "sqlite+aiosqlite:///:memory:")


def _is_sqlite(url: str) -> bool:
    return url.startswith("sqlite")


def _enable_sqlite_foreign_keys(engine: AsyncEngine) -> None:
    @event.listens_for(engine.sync_engine, "connect")
    def _set_sqlite_pragma(dbapi_connection: object, _connection_record: object) -> None:
        cursor = dbapi_connection.cursor()  # type: ignore[attr-defined]
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


@pytest.fixture
async def async_engine(test_database_url: str) -> AsyncIterator[AsyncEngine]:
    """Provision an isolated async SQLAlchemy engine and clean schema per test."""
    is_sqlite = _is_sqlite(test_database_url)
    engine = create_async_engine(test_database_url, echo=False)
    if is_sqlite:
        engine = engine.execution_options(schema_translate_map={DB_SCHEMA: None})
        _enable_sqlite_foreign_keys(engine)

    async with engine.begin() as conn:
        if not is_sqlite:
            await conn.execute(text(f"CREATE SCHEMA IF NOT EXISTS {DB_SCHEMA}"))
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)

    try:
        yield engine
    finally:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.drop_all)
        await engine.dispose()


@pytest.fixture
def session_factory(async_engine: AsyncEngine) -> async_sessionmaker[AsyncSession]:
    """Create an async session factory bound to the isolated test engine."""
    return async_sessionmaker(
        bind=async_engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )


@pytest.fixture
async def db_session(
    session_factory: async_sessionmaker[AsyncSession],
) -> AsyncIterator[AsyncSession]:
    """Yield an AsyncSession for repository, service, or API tests."""
    async with session_factory() as session:
        yield session
        if session.in_transaction():
            await session.rollback()


@pytest.fixture
def isolated_settings_service(tmp_path: Path) -> SettingsService:
    """Provide an isolated SettingsService writing under a temporary directory."""
    return SettingsService(
        settings_file=tmp_path / "data" / "settings.json",
        default_output_directory=tmp_path / "exports",
    )


@pytest.fixture
async def api_client(
    db_session: AsyncSession,
    isolated_settings_service: SettingsService,
) -> AsyncIterator[AsyncClient]:
    """Yield an AsyncClient wired to the FastAPI app with isolated DB & settings."""

    async def _override_get_db_session() -> AsyncIterator[AsyncSession]:
        yield db_session

    def _override_settings_service() -> SettingsService:
        return isolated_settings_service

    app.dependency_overrides[get_db_session] = _override_get_db_session
    app.dependency_overrides[get_settings_service] = _override_settings_service
    get_settings.cache_clear()
    _cached_settings_service.cache_clear()
    transport = ASGITransport(app=app)
    try:
        async with AsyncClient(transport=transport, base_url="http://testserver") as client:
            yield client
    finally:
        app.dependency_overrides.clear()
        get_settings.cache_clear()
        _cached_settings_service.cache_clear()
