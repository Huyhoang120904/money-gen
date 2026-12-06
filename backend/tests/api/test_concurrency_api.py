import asyncio
import json
from collections.abc import AsyncIterator
from pathlib import Path

import pytest
from app.api.dependencies import _cached_settings_service, get_settings_service
from app.core.config import get_settings
from app.db.base import DB_SCHEMA, Base
from app.db.session import configure_sqlite_engine, get_db_session
from app.main import app
from app.services.settings import SettingsService
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine


@pytest.fixture
async def concurrent_client(
    test_database_url: str,
    tmp_path: Path,
    isolated_settings_service: SettingsService,
) -> AsyncIterator[AsyncClient]:
    """AsyncClient with independent AsyncSession per request for true parallel tests."""
    is_sqlite = test_database_url.startswith("sqlite")
    if is_sqlite:
        db_file = tmp_path / "concurrent.db"
        engine = create_async_engine(
            f"sqlite+aiosqlite:///{db_file.as_posix()}",
            echo=False,
            connect_args={"timeout": 10},
        ).execution_options(schema_translate_map={DB_SCHEMA: None})
        configure_sqlite_engine(engine, enable_wal=True, busy_timeout_ms=5_000)
    else:
        engine = create_async_engine(test_database_url, echo=False)

    async with engine.begin() as conn:
        if not is_sqlite:
            await conn.execute(text(f"CREATE SCHEMA IF NOT EXISTS {DB_SCHEMA}"))
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)

    factory = async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )

    async def _session_per_request() -> AsyncIterator[AsyncSession]:
        async with factory() as session:
            yield session

    app.dependency_overrides[get_db_session] = _session_per_request
    app.dependency_overrides[get_settings_service] = lambda: isolated_settings_service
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
        if not is_sqlite:
            async with engine.begin() as conn:
                await conn.run_sync(Base.metadata.drop_all)
        await engine.dispose()


async def test_parallel_settings_updates_do_not_corrupt_settings_file(
    concurrent_client: AsyncClient,
    isolated_settings_service: SettingsService,
    tmp_path: Path,
) -> None:
    dirs = []
    for idx in range(6):
        d = tmp_path / f"out_{idx}"
        d.mkdir()
        dirs.append(str(d.resolve()))

    responses = await asyncio.gather(
        *[
            concurrent_client.patch(
                "/api/settings",
                headers={"X-Request-Id": f"req-settings-{idx}"},
                json={"output_directory": d},
            )
            for idx, d in enumerate(dirs)
        ]
    )

    for idx, res in enumerate(responses):
        assert res.status_code == 200
        assert res.headers["X-Request-Id"] == f"req-settings-{idx}"

    persisted = json.loads(isolated_settings_service.settings_file.read_text(encoding="utf-8"))
    assert persisted["output_directory"] in dirs
    assert list(isolated_settings_service.settings_file.parent.glob("settings-*.tmp")) == []


async def test_parallel_project_patches_enforce_if_match_and_enqueue_allows_one_active_job(
    concurrent_client: AsyncClient,
) -> None:
    created = await concurrent_client.post("/api/projects", json={"name": "Concurrent Workspace"})
    assert created.status_code == 201
    project_id = created.json()["id"]
    etag_v1 = created.headers["ETag"]

    # Four concurrent patches racing on the same ETag -> one succeeds (200), three get 409
    patch_responses = await asyncio.gather(
        *[
            concurrent_client.patch(
                f"/api/projects/{project_id}",
                headers={"If-Match": etag_v1},
                json={"name": f"Winner {idx}"},
            )
            for idx in range(4)
        ]
    )
    statuses = sorted(res.status_code for res in patch_responses)
    assert statuses.count(200) == 1
    assert statuses.count(409) == 3
    for res in patch_responses:
        if res.status_code == 409:
            assert res.json()["code"] == "REVISION_CONFLICT"
            assert res.headers.get("ETag")

    # Concurrent media patches racing on the same ETag -> one succeeds (200), one gets 409
    media_created = await concurrent_client.post(
        f"/api/projects/{project_id}/media",
        json={"name": "Clip Race"},
    )
    assert media_created.status_code == 201
    media_id = media_created.json()["id"]
    media_etag = media_created.headers["ETag"]

    media_patches = await asyncio.gather(
        concurrent_client.patch(
            f"/api/projects/{project_id}/media/{media_id}",
            headers={"If-Match": media_etag},
            json={"name": "Clip Winner A"},
        ),
        concurrent_client.patch(
            f"/api/projects/{project_id}/media/{media_id}",
            headers={"If-Match": media_etag},
            json={"name": "Clip Winner B"},
        ),
    )
    media_statuses = sorted(res.status_code for res in media_patches)
    assert media_statuses == [200, 409]
    media_loser = media_patches[0] if media_patches[0].status_code == 409 else media_patches[1]
    assert media_loser.json()["code"] == "REVISION_CONFLICT"
    assert media_loser.headers.get("ETag")

    profile_id = (
        await concurrent_client.post(
            f"/api/projects/{project_id}/profiles",
            json={"name": "Default", "mode": "both", "is_default": True},
        )
    ).json()["id"]

    # Concurrent job creation on same media -> exactly one 202 and rest 409 ACTIVE_JOB_EXISTS

    job_results = await asyncio.gather(
        *[
            concurrent_client.post(
                f"/api/projects/{project_id}/media/{media_id}/jobs",
                headers={"Idempotency-Key": f"race-key-{idx}"},
                json={"processing_profile_id": profile_id, "profile": "cpu"},
            )
            for idx in range(4)
        ]
    )
    job_statuses = sorted(res.status_code for res in job_results)
    assert job_statuses.count(202) == 1
    assert job_statuses.count(409) == 3
