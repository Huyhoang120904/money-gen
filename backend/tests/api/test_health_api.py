from collections.abc import AsyncIterator
from typing import Annotated

import pytest
from app.db.session import db_manager, get_db_session
from app.repositories import BaseRepository
from fastapi import APIRouter, Depends, FastAPI, status
from httpx import ASGITransport, AsyncClient
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from tests.fixtures.models import SampleProject


async def test_root_endpoint(api_client: AsyncClient) -> None:
    response = await api_client.get("/")
    assert response.status_code == status.HTTP_200_OK
    payload = response.json()
    assert payload["docs"] == "/docs"
    assert payload["health"] == "/api/health"


async def test_health_endpoint_reports_connected(
    api_client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def _healthy() -> tuple[bool, str | None]:
        return True, None

    monkeypatch.setattr(db_manager, "check_health", _healthy)

    response = await api_client.get("/api/health")
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["status"] == "ok"
    assert response.json()["database"] == "connected"
    assert response.json()["detail"] is None


async def test_health_endpoint_reports_disconnected(
    api_client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def _unhealthy() -> tuple[bool, str | None]:
        return False, "connection refused"

    monkeypatch.setattr(db_manager, "check_health", _unhealthy)

    response = await api_client.get("/api/health")
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["status"] == "ok"
    assert response.json()["database"] == "disconnected"
    assert response.json()["detail"] == "connection refused"


async def test_layered_api_to_repository_roundtrip(db_session: AsyncSession) -> None:
    """Verify FastAPI route -> Depends(get_db_session) -> BaseRepository -> DB flow."""

    class _CreateProjectBody(BaseModel):
        name: str
        slug: str

    router = APIRouter(prefix="/test-projects")

    @router.post("", status_code=status.HTTP_201_CREATED)
    async def create_project(
        body: _CreateProjectBody,
        session: Annotated[AsyncSession, Depends(get_db_session)],
    ) -> dict[str, object]:
        repo = BaseRepository(session, SampleProject)
        project = await repo.create(name=body.name, slug=body.slug)
        await session.commit()
        return {"id": project.id, "slug": project.slug}

    @router.get("/{project_id}")
    async def get_project(
        project_id: int,
        session: Annotated[AsyncSession, Depends(get_db_session)],
    ) -> dict[str, object]:
        repo = BaseRepository(session, SampleProject)
        project = await repo.get_or_raise(project_id)
        return {"id": project.id, "name": project.name, "slug": project.slug}

    test_app = FastAPI()
    test_app.include_router(router)

    async def _override_session() -> AsyncIterator[AsyncSession]:
        yield db_session

    test_app.dependency_overrides[get_db_session] = _override_session

    async with AsyncClient(
        transport=ASGITransport(app=test_app),
        base_url="http://testserver",
    ) as client:
        create_res = await client.post(
            "/test-projects",
            json={"name": "API Layer Project", "slug": "api-layer-project"},
        )
        assert create_res.status_code == status.HTTP_201_CREATED
        created = create_res.json()

        get_res = await client.get(f"/test-projects/{created['id']}")
        assert get_res.status_code == status.HTTP_200_OK
        assert get_res.json()["slug"] == "api-layer-project"


async def test_cors_allows_direct_frontend_origin_and_exposes_studio_headers(
    api_client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def _healthy() -> tuple[bool, str | None]:
        return True, None

    monkeypatch.setattr(db_manager, "check_health", _healthy)

    preflight = await api_client.options(
        "/api/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "PATCH",
            "Access-Control-Request-Headers": "If-Match, Idempotency-Key, X-Request-Id",
        },
    )
    assert preflight.status_code == status.HTTP_200_OK
    assert preflight.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert preflight.headers.get("access-control-allow-credentials") == "true"

    direct_get = await api_client.get(
        "/api/health",
        headers={"Origin": "http://localhost:5173"},
    )
    assert direct_get.status_code == status.HTTP_200_OK
    assert direct_get.headers.get("access-control-allow-origin") == "http://localhost:5173"
    exposed = {
        h.strip().lower()
        for h in direct_get.headers.get("access-control-expose-headers", "").split(",")
        if h.strip()
    }
    assert {"x-request-id", "x-process-time-ms", "etag"}.issubset(exposed)
