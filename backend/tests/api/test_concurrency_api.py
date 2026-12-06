import asyncio
import json
from collections.abc import AsyncIterator
from pathlib import Path

import pytest
from app.api.dependencies import get_settings_service
from app.db.base import DB_SCHEMA, Base
from app.db.session import get_db_session
from app.main import app
from app.services.settings import SettingsService
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine


@pytest.fixture
async def concurrent_client(
    tmp_path: Path,
    isolated_settings_service: SettingsService,
) -> AsyncIterator[AsyncClient]:
    """AsyncClient with independent AsyncSession per request for true parallel tests."""
    db_file = tmp_path / "concurrent.db"
    engine = create_async_engine(
        f"sqlite+aiosqlite:///{db_file.as_posix()}",
        echo=False,
        connect_args={"timeout": 10},
    ).execution_options(schema_translate_map={DB_SCHEMA: None})

    @event.listens_for(engine.sync_engine, "connect")
    def _pragma(dbapi_conn: object, _rec: object) -> None:
        cur = dbapi_conn.cursor()  # type: ignore[attr-defined]
        cur.execute("PRAGMA foreign_keys=ON")
        cur.execute("PRAGMA journal_mode=WAL")
        cur.execute("PRAGMA busy_timeout=5000")
        cur.close()

    async with engine.begin() as conn:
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
    transport = ASGITransport(app=app)
    try:
        async with AsyncClient(transport=transport, base_url="http://testserver") as client:
            yield client
    finally:
        app.dependency_overrides.clear()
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

    # Two concurrent patches racing on the same ETag -> one succeeds (200), one gets 409
    r1, r2 = await asyncio.gather(
        concurrent_client.patch(
            f"/api/projects/{project_id}",
            headers={"If-Match": etag_v1},
            json={"name": "Winner A"},
        ),
        concurrent_client.patch(
            f"/api/projects/{project_id}",
            headers={"If-Match": etag_v1},
            json={"name": "Winner B"},
        ),
    )
    statuses = sorted([r1.status_code, r2.status_code])
    assert statuses == [200, 409]
    loser = r1 if r1.status_code == 409 else r2
    assert loser.json()["code"] == "REVISION_CONFLICT"

    # Concurrent job creation on same media -> exactly one 202 and rest 409 ACTIVE_JOB_EXISTS
    media_id = (
        await concurrent_client.post(
            f"/api/projects/{project_id}/media",
            json={"name": "Clip Race"},
        )
    ).json()["id"]
    profile_id = (
        await concurrent_client.post(
            f"/api/projects/{project_id}/profiles",
            json={"name": "Default", "mode": "both", "is_default": True},
        )
    ).json()["id"]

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
