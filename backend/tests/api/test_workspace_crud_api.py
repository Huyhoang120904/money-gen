from pathlib import Path

from httpx import AsyncClient


async def _create_project(api_client: AsyncClient, name: str) -> str:
    res = await api_client.post("/api/projects", json={"name": name})
    assert res.status_code == 201
    return str(res.json()["id"])


async def test_media_crud_input_dir_import_and_traversal_block(
    api_client: AsyncClient,
    tmp_path: Path,
) -> None:
    project_id = await _create_project(api_client, "Drama Media")

    input_dir = tmp_path / "inputs"
    input_dir.mkdir()
    video_file = input_dir / "ep01.mp4"
    video_file.write_bytes(b"fake-mp4-bytes")
    (tmp_path / "outside.mp4").write_bytes(b"secret")

    await api_client.patch("/api/settings", json={"input_directory": str(input_dir)})

    # Path traversal must be rejected
    traversal = await api_client.post(
        f"/api/projects/{project_id}/media",
        json={"source_type": "input_dir", "source_relative_path": "../outside.mp4"},
    )
    assert traversal.status_code == 422
    assert traversal.json()["code"] == "INVALID_MEDIA_SOURCE"

    # Import valid file from input_directory
    imported = await api_client.post(
        f"/api/projects/{project_id}/media",
        json={
            "source_type": "input_dir",
            "source_relative_path": "ep01.mp4",
            "duration_ms": 120000,
        },
    )
    assert imported.status_code == 201
    media = imported.json()
    media_id = media["id"]
    etag_v1 = imported.headers["ETag"]
    assert media["name"] == "ep01.mp4"
    assert media["byte_size"] == len(b"fake-mp4-bytes")
    assert media["duration_ms"] == 120000

    # Manual media item
    manual = await api_client.post(
        f"/api/projects/{project_id}/media",
        json={"name": "  Clip Nháp  ", "source_type": "manual"},
    )
    assert manual.status_code == 201
    assert manual.json()["name"] == "Clip Nháp"

    # List + project count updated
    listed = await api_client.get(f"/api/projects/{project_id}/media", params={"query": "ep01"})
    assert listed.status_code == 200
    assert listed.json()["total"] == 1

    project_detail = await api_client.get(f"/api/projects/{project_id}")
    assert project_detail.json()["media_count"] == 2

    # PATCH with ETag and conflict detection
    patched = await api_client.patch(
        f"/api/projects/{project_id}/media/{media_id}",
        headers={"If-Match": etag_v1},
        json={"name": "Tập 01 · Chính thức"},
    )
    assert patched.status_code == 200
    assert patched.json()["name"] == "Tập 01 · Chính thức"

    stale = await api_client.patch(
        f"/api/projects/{project_id}/media/{media_id}",
        headers={"If-Match": etag_v1},
        json={"name": "Cũ"},
    )
    assert stale.status_code == 409
    assert stale.json()["code"] == "REVISION_CONFLICT"

    # Soft delete media
    deleted = await api_client.delete(f"/api/projects/{project_id}/media/{media_id}")
    assert deleted.status_code == 204
    assert (await api_client.get(f"/api/projects/{project_id}/media/{media_id}")).status_code == 404
    assert (await api_client.get(f"/api/projects/{project_id}")).json()["media_count"] == 1


async def test_profiles_atomic_default_swap_and_archive(api_client: AsyncClient) -> None:
    project_id = await _create_project(api_client, "Profile Studio")

    p1 = await api_client.post(
        f"/api/projects/{project_id}/profiles",
        json={"name": "Bản sub kiểm tra", "mode": "sub", "is_default": True},
    )
    assert p1.status_code == 201
    p1_id = p1.json()["id"]
    assert p1.json()["is_default"] is True

    p2 = await api_client.post(
        f"/api/projects/{project_id}/profiles",
        json={
            "name": "Bản Việt hoàn chỉnh",
            "mode": "both",
            "options_json": {"default_voice_id": "mai-anh"},
            "is_default": True,
        },
    )
    assert p2.status_code == 201
    p2_id = p2.json()["id"]
    assert p2.json()["is_default"] is True

    # Previous default must have been cleared atomically
    p1_after = await api_client.get(f"/api/projects/{project_id}/profiles/{p1_id}")
    assert p1_after.json()["is_default"] is False

    # Archiving p2 clears is_default so it can be restored cleanly later
    archived_p2 = await api_client.patch(
        f"/api/projects/{project_id}/profiles/{p2_id}",
        json={"archived": True},
    )
    assert archived_p2.status_code == 200
    assert archived_p2.json()["archived_at"] is not None
    assert archived_p2.json()["is_default"] is False

    # Cannot set archived profile as default directly without unarchiving
    err_default = await api_client.patch(
        f"/api/projects/{project_id}/profiles/{p2_id}",
        json={"is_default": True},
    )
    assert err_default.status_code == 409
    assert err_default.json()["code"] == "PROFILE_ARCHIVED"


async def test_speakers_crud_and_duplicate_label_guard(api_client: AsyncClient) -> None:
    project_id = await _create_project(api_client, "Speakers Studio")
    media_id = (
        await api_client.post(
            f"/api/projects/{project_id}/media",
            json={"name": "Hội thoại 01"},
        )
    ).json()["id"]

    s1 = await api_client.post(
        f"/api/projects/{project_id}/media/{media_id}/speakers",
        json={"label": "Người A", "display_name": "Nhân vật chính", "voice_id": "mai-anh"},
    )
    assert s1.status_code == 201
    speaker_id = s1.json()["id"]

    dup = await api_client.post(
        f"/api/projects/{project_id}/media/{media_id}/speakers",
        json={"label": "Người A"},
    )
    assert dup.status_code == 409
    assert dup.json()["code"] == "SPEAKER_LABEL_EXISTS"

    patched = await api_client.patch(
        f"/api/projects/{project_id}/media/{media_id}/speakers/{speaker_id}",
        json={"voice_id": "hai-dang"},
    )
    assert patched.status_code == 200
    assert patched.json()["voice_id"] == "hai-dang"

    listed = await api_client.get(f"/api/projects/{project_id}/media/{media_id}/speakers")
    assert listed.status_code == 200
    assert len(listed.json()) == 1

    deleted = await api_client.delete(
        f"/api/projects/{project_id}/media/{media_id}/speakers/{speaker_id}"
    )
    assert deleted.status_code == 204
    assert (
        await api_client.get(f"/api/projects/{project_id}/media/{media_id}/speakers")
    ).json() == []


async def test_jobs_enqueue_idempotency_cross_project_isolation_and_cancel(
    api_client: AsyncClient,
) -> None:
    proj_a = await _create_project(api_client, "Project A")
    proj_b = await _create_project(api_client, "Project B")

    media_a = (
        await api_client.post(f"/api/projects/{proj_a}/media", json={"name": "Video A1"})
    ).json()["id"]
    prof_a = (
        await api_client.post(
            f"/api/projects/{proj_a}/profiles",
            json={"name": "Default A", "mode": "both", "is_default": True},
        )
    ).json()["id"]
    prof_b = (
        await api_client.post(
            f"/api/projects/{proj_b}/profiles",
            json={"name": "Other B", "mode": "sub", "is_default": True},
        )
    ).json()["id"]

    # Cross-project profile must be rejected (AC-17)
    cross = await api_client.post(
        f"/api/projects/{proj_a}/media/{media_a}/jobs",
        json={"processing_profile_id": prof_b, "profile": "cpu"},
    )
    assert cross.status_code == 404
    assert cross.json()["code"] == "PROFILE_NOT_FOUND"

    # Enqueue with Idempotency-Key -> 202
    idem_key = "enqueue-a1-v1"
    payload = {
        "processing_profile_id": prof_a,
        "profile": "cpu",
        "options": {"mix_mode": "voice_only"},
    }
    j1 = await api_client.post(
        f"/api/projects/{proj_a}/media/{media_a}/jobs",
        headers={"Idempotency-Key": idem_key},
        json=payload,
    )
    assert j1.status_code == 202
    job_id = j1.json()["id"]
    assert j1.json()["status"] == "queued"
    assert "output_directory" in j1.json()["options_json"]

    # Same Idempotency-Key + same payload -> returns same job
    j1_replay = await api_client.post(
        f"/api/projects/{proj_a}/media/{media_a}/jobs",
        headers={"Idempotency-Key": idem_key},
        json=payload,
    )
    assert j1_replay.status_code == 202
    assert j1_replay.json()["id"] == job_id

    # Same Idempotency-Key + different payload -> 409 IDEMPOTENCY_CONFLICT
    j1_conflict = await api_client.post(
        f"/api/projects/{proj_a}/media/{media_a}/jobs",
        headers={"Idempotency-Key": idem_key},
        json={
            "processing_profile_id": prof_a,
            "profile": "cpu",
            "options": {"mix_mode": "provided_background"},
        },
    )
    assert j1_conflict.status_code == 409
    assert j1_conflict.json()["code"] == "IDEMPOTENCY_CONFLICT"

    # Different key while active job exists -> 409 ACTIVE_JOB_EXISTS
    j2 = await api_client.post(
        f"/api/projects/{proj_a}/media/{media_a}/jobs",
        headers={"Idempotency-Key": "enqueue-a1-v2"},
        json=payload,
    )
    assert j2.status_code == 409
    assert j2.json()["code"] == "ACTIVE_JOB_EXISTS"

    # Cannot archive project or delete media while active job exists
    arch_blocked = await api_client.patch(f"/api/projects/{proj_a}", json={"archived": True})
    assert arch_blocked.status_code == 409
    assert arch_blocked.json()["code"] == "PROJECT_HAS_ACTIVE_JOBS"

    del_blocked = await api_client.delete(f"/api/projects/{proj_a}/media/{media_a}")
    assert del_blocked.status_code == 409
    assert del_blocked.json()["code"] == "MEDIA_HAS_ACTIVE_JOB"

    # Cancel job idempotently -> project can now be archived
    c1 = await api_client.post(f"/api/jobs/{job_id}/cancel")
    assert c1.status_code == 200
    assert c1.json()["status"] == "cancelled"
    c2 = await api_client.post(f"/api/jobs/{job_id}/cancel")
    assert c2.status_code == 200
    assert c2.json()["status"] == "cancelled"

    # Now project can be archived, and creating media/job inside archived project is blocked
    arch_ok = await api_client.patch(f"/api/projects/{proj_a}", json={"archived": True})
    assert arch_ok.status_code == 200

    blocked_media = await api_client.post(
        f"/api/projects/{proj_a}/media",
        json={"name": "Late Video"},
    )
    assert blocked_media.status_code == 409
    assert blocked_media.json()["code"] == "PROJECT_ARCHIVED"
