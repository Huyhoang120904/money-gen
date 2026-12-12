from httpx import AsyncClient


async def test_create_project_validates_and_trims_name(api_client: AsyncClient) -> None:
    response = await api_client.post(
        "/api/projects",
        json={"name": "  Phim tập một  ", "description": "  Bản dịch nháp  "},
    )
    assert response.status_code == 201
    assert response.headers.get("ETag")
    assert response.headers.get("X-Request-Id")
    project = response.json()
    assert project["id"].isdigit()
    assert project["name"] == "Phim tập một"
    assert project["description"] == "Bản dịch nháp"
    assert project["media_count"] == 0
    assert project["active_jobs_count"] == 0
    assert project["profiles_count"] == 0
    assert project["completed_jobs_count"] == 0

    duplicate = await api_client.post("/api/projects", json={"name": "Phim tập một"})
    assert duplicate.status_code == 201

    invalid = await api_client.post("/api/projects", json={"name": "   "})
    assert invalid.status_code == 422
    err = invalid.json()
    assert err["code"] == "VALIDATION_ERROR"
    assert err["request_id"]
    assert err["errors"][0]["field"] == "name"


async def test_project_list_filters_case_insensitively_and_paginates(
    api_client: AsyncClient,
) -> None:
    for name in ["Phim A", "Phim B", "Phim C", "Nhạc phim"]:
        response = await api_client.post("/api/projects", json={"name": name})
        assert response.status_code == 201

    response = await api_client.get(
        "/api/projects", params={"query": "pHiM", "page": 1, "page_size": 2}
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["total"] == 4
    assert payload["total_pages"] == 2
    assert payload["has_next"] is True
    assert payload["has_prev"] is False
    assert len(payload["items"]) == 2
    assert payload["items"][0]["name"] == "Nhạc phim"
    assert payload["items"][1]["name"] == "Phim C"

    second_page = await api_client.get(
        "/api/projects",
        params={"query": "pHiM", "page": 2, "page_size": 2},
    )
    second_payload = second_page.json()
    assert second_payload["has_next"] is False
    assert second_payload["has_prev"] is True
    assert second_payload["items"][0]["name"] == "Phim B"


async def test_project_edit_archive_reopen_etag_and_empty_patch(
    api_client: AsyncClient,
) -> None:
    created = await api_client.post(
        "/api/projects",
        json={"name": "Bản đầu", "description": "Ghi chú"},
    )
    assert created.status_code == 201
    project_id = created.json()["id"]
    etag_v1 = created.headers["ETag"]

    # Empty PATCH {} returns current entity cleanly without changing ETag
    noop = await api_client.patch(f"/api/projects/{project_id}", json={})
    assert noop.status_code == 200
    assert noop.headers["ETag"] == etag_v1
    assert noop.json()["name"] == "Bản đầu"

    edited = await api_client.patch(
        f"/api/projects/{project_id}",
        headers={"If-Match": etag_v1},
        json={"name": " Bản sửa "},
    )
    assert edited.status_code == 200
    assert edited.json()["name"] == "Bản sửa"
    assert edited.json()["description"] == "Ghi chú"
    etag_v2 = edited.headers["ETag"]
    assert etag_v2 != etag_v1

    # Stale If-Match must fail with 409 REVISION_CONFLICT
    stale = await api_client.patch(
        f"/api/projects/{project_id}",
        headers={"If-Match": etag_v1},
        json={"name": "Ghi đè cũ"},
    )
    assert stale.status_code == 409
    assert stale.json()["code"] == "REVISION_CONFLICT"

    cleared = await api_client.patch(
        f"/api/projects/{project_id}",
        headers={"If-Match": etag_v2},
        json={"description": "   "},
    )
    assert cleared.status_code == 200
    assert cleared.json()["description"] is None

    archived = await api_client.patch(f"/api/projects/{project_id}", json={"archived": True})
    assert archived.status_code == 200
    assert archived.json()["archived_at"] is not None
    archived_again = await api_client.patch(
        f"/api/projects/{project_id}",
        json={"archived": True},
    )
    assert archived_again.status_code == 200
    assert archived_again.json()["archived_at"].removesuffix("Z") == archived.json()[
        "archived_at"
    ].removesuffix("Z")
    assert (await api_client.get("/api/projects")).json()["total"] == 0
    assert (await api_client.get("/api/projects", params={"archived": True})).json()["total"] == 1
    assert (await api_client.get(f"/api/projects/{project_id}")).status_code == 200

    reopened = await api_client.patch(f"/api/projects/{project_id}", json={"archived": False})
    assert reopened.status_code == 200
    assert reopened.json()["archived_at"] is None
    assert (
        await api_client.patch(f"/api/projects/{project_id}", json={"archived": False})
    ).status_code == 200
    assert (await api_client.get("/api/projects")).json()["total"] == 1


async def test_project_missing_ids_and_patch_null_name(api_client: AsyncClient) -> None:
    missing_get = await api_client.get("/api/projects/9223372036854775807")
    assert missing_get.status_code == 404
    assert missing_get.json()["code"] == "PROJECT_NOT_FOUND"

    missing_patch = await api_client.patch(
        "/api/projects/9223372036854775807",
        json={"name": "Hi"},
    )
    assert missing_patch.status_code == 404
    assert missing_patch.json()["code"] == "PROJECT_NOT_FOUND"

    null_name = await api_client.patch("/api/projects/1", json={"name": None})
    assert null_name.status_code == 422
    assert null_name.json()["code"] == "VALIDATION_ERROR"

    null_archived = await api_client.patch("/api/projects/1", json={"archived": None})
    assert null_archived.status_code == 422
    assert null_archived.json()["code"] == "VALIDATION_ERROR"
