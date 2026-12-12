from datetime import UTC, datetime, timedelta

from app.models import Job, MediaItem, MediaSpeaker, ProcessingProfile
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession


async def _create_project(api_client: AsyncClient, name: str) -> str:
    res = await api_client.post("/api/projects", json={"name": name})
    assert res.status_code == 201
    return str(res.json()["id"])


async def _create_media(
    api_client: AsyncClient,
    project_id: str,
    name: str,
    *,
    duration_ms: int = 0,
) -> str:
    res = await api_client.post(
        f"/api/projects/{project_id}/media",
        json={"name": name, "source_type": "manual", "duration_ms": duration_ms},
    )
    assert res.status_code == 201
    return str(res.json()["id"])


async def _create_profile(
    api_client: AsyncClient,
    project_id: str,
    name: str,
    *,
    mode: str = "both",
    is_default: bool = False,
) -> str:
    res = await api_client.post(
        f"/api/projects/{project_id}/profiles",
        json={"name": name, "mode": mode, "is_default": is_default},
    )
    assert res.status_code == 201
    return str(res.json()["id"])


async def _create_speaker(
    api_client: AsyncClient,
    project_id: str,
    media_id: str,
    label: str,
    *,
    display_name: str | None = None,
    voice_id: str | None = None,
) -> str:
    res = await api_client.post(
        f"/api/projects/{project_id}/media/{media_id}/speakers",
        json={"label": label, "display_name": display_name, "voice_id": voice_id},
    )
    assert res.status_code == 201
    return str(res.json()["id"])


async def _enqueue_job(
    api_client: AsyncClient,
    project_id: str,
    media_id: str,
    profile_id: str,
) -> str:
    res = await api_client.post(
        f"/api/projects/{project_id}/media/{media_id}/jobs",
        json={"processing_profile_id": profile_id, "profile": "cpu"},
    )
    assert res.status_code == 202
    return str(res.json()["id"])


async def test_global_and_project_dashboard_empty_state(api_client: AsyncClient) -> None:
    global_res = await api_client.get("/api/dashboard/summary")
    assert global_res.status_code == 200
    assert global_res.json() == {
        "projects": {"active": 0, "archived": 0, "total": 0},
        "media": {"total": 0, "total_duration_ms": 0},
        "profiles": {"active": 0, "total": 0},
        "speakers": {"total": 0},
        "jobs": {
            "total": 0,
            "queued": 0,
            "running": 0,
            "active": 0,
            "completed": 0,
            "needs_review": 0,
            "failed": 0,
            "cancelled": 0,
        },
        "recent_jobs": [],
    }

    project_id = await _create_project(api_client, "Empty Studio")
    project_res = await api_client.get(f"/api/projects/{project_id}/dashboard")
    assert project_res.status_code == 200
    payload = project_res.json()
    assert payload["project"]["id"] == project_id
    assert payload["project"]["name"] == "Empty Studio"
    assert payload["counts"] == {
        "media_count": 0,
        "total_duration_ms": 0,
        "speakers_count": 0,
        "speakers_with_voice_count": 0,
        "profiles_active_count": 0,
        "profiles_archived_count": 0,
        "jobs_total": 0,
        "jobs_queued": 0,
        "jobs_running": 0,
        "jobs_active": 0,
        "jobs_completed": 0,
        "jobs_needs_review": 0,
        "jobs_failed": 0,
        "jobs_cancelled": 0,
    }
    assert payload["default_profile"] is None
    assert payload["recent_media"] == []
    assert payload["recent_jobs"] == []
    assert payload["recent_activity"] == []


async def test_project_dashboard_errors_404_and_422(api_client: AsyncClient) -> None:
    missing = await api_client.get("/api/projects/999999999/dashboard")
    assert missing.status_code == 404
    assert missing.json()["code"] == "PROJECT_NOT_FOUND"

    invalid = await api_client.get("/api/projects/not-an-int/dashboard")
    assert invalid.status_code == 422
    assert invalid.json()["code"] == "VALIDATION_ERROR"


async def test_dashboard_multi_project_statuses_voice_coverage_and_soft_delete(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    proj_a = await _create_project(api_client, "Phim Tài Liệu A")
    proj_b = await _create_project(api_client, "Archive Studio B")

    prof_a_default = await _create_profile(
        api_client, proj_a, "Mặc định · Sub + Dub", mode="both", is_default=True
    )
    prof_a_arch = await _create_profile(api_client, proj_a, "Profile cũ", mode="sub")
    await api_client.patch(
        f"/api/projects/{proj_a}/profiles/{prof_a_arch}",
        json={"archived": True},
    )
    prof_b = await _create_profile(api_client, proj_b, "Profile B", mode="dub", is_default=True)

    # Project A media (6 active + 1 to be soft-deleted)
    media_a_ids: list[str] = []
    for idx in range(1, 7):
        mid = await _create_media(api_client, proj_a, f"Tập 0{idx}", duration_ms=idx * 100_000)
        media_a_ids.append(mid)

    media_a_deleted = await _create_media(api_client, proj_a, "Tập Đã Xóa", duration_ms=999_000)
    media_b = await _create_media(api_client, proj_b, "Video B1", duration_ms=250_000)

    # Speakers:
    # - 2 on active media_a_ids[0]: 1 with voice, 1 without voice
    # - 1 on active media_a_ids[1]: whitespace-only voice_id (must NOT count as assigned)
    # - 1 on media_a_deleted: must be excluded after soft delete
    # - 1 on media_b: counts globally, not in project A
    await _create_speaker(
        api_client, proj_a, media_a_ids[0], "SPK_01", display_name="Minh", voice_id="mai-anh"
    )
    await _create_speaker(api_client, proj_a, media_a_ids[0], "SPK_02", display_name="Lan")
    blank_voice_speaker = MediaSpeaker(
        media_id=int(media_a_ids[1]),
        label="SPK_03",
        display_name="Blank",
        voice_id="   ",
    )
    db_session.add(blank_voice_speaker)
    await db_session.commit()

    await _create_speaker(
        api_client,
        proj_a,
        media_a_deleted,
        "SPK_DEL",
        display_name="Ghost",
        voice_id="hai-dang",
    )
    await _create_speaker(api_client, proj_b, media_b, "SPK_B1", voice_id="mai-anh")

    # Archive project B after populating its fixtures (no active jobs)
    arch_proj_b = await api_client.patch(f"/api/projects/{proj_b}", json={"archived": True})
    assert arch_proj_b.status_code == 200

    # Enqueue jobs across all 6 statuses in Project A + 1 completed in Project B
    job_queued = await _enqueue_job(api_client, proj_a, media_a_ids[0], prof_a_default)
    job_running = await _enqueue_job(api_client, proj_a, media_a_ids[1], prof_a_default)
    job_completed = await _enqueue_job(api_client, proj_a, media_a_ids[2], prof_a_default)
    job_needs_review = await _enqueue_job(api_client, proj_a, media_a_ids[3], prof_a_default)
    job_failed = await _enqueue_job(api_client, proj_a, media_a_ids[4], prof_a_default)
    job_cancelled = await _enqueue_job(api_client, proj_a, media_a_ids[5], prof_a_default)
    job_deleted_media = await _enqueue_job(api_client, proj_a, media_a_deleted, prof_a_default)

    # Direct status transitions via DB session for non-queued states + project B job
    job_b = Job(
        project_id=int(proj_b),
        media_id=int(media_b),
        processing_profile_id=int(prof_b),
        mode="dub",
        status="completed",
        profile="cpu",
    )
    db_session.add(job_b)
    await db_session.flush()

    base_time = datetime(2026, 12, 6, 4, 0, 0, tzinfo=UTC)
    status_updates = {
        int(job_queued): ("queued", None, None, base_time + timedelta(minutes=1)),
        int(job_running): ("running", None, None, base_time + timedelta(minutes=2)),
        int(job_completed): ("completed", None, None, base_time + timedelta(minutes=3)),
        int(job_needs_review): ("needs_review", None, None, base_time + timedelta(minutes=4)),
        int(job_failed): ("failed", "FFMPEG_ERR", "Codec error", base_time + timedelta(minutes=5)),
        int(job_cancelled): ("cancelled", None, None, base_time + timedelta(minutes=6)),
        int(job_deleted_media): ("completed", None, None, base_time + timedelta(minutes=7)),
    }
    jobs_in_db = (
        await db_session.scalars(select(Job).where(Job.id.in_(list(status_updates.keys()))))
    ).all()
    for job in jobs_in_db:
        st, err_code, err_msg, upd = status_updates[job.id]
        job.status = st
        job.error_code = err_code
        job.error_message = err_msg
        job.updated_at = upd
    job_b.updated_at = base_time + timedelta(minutes=8)
    await db_session.commit()

    # Now soft-delete media_a_deleted (its job is completed, so deletion is allowed)
    del_res = await api_client.delete(f"/api/projects/{proj_a}/media/{media_a_deleted}")
    assert del_res.status_code == 204

    # 1. Verify global dashboard summary
    global_res = await api_client.get("/api/dashboard/summary")
    assert global_res.status_code == 200
    g = global_res.json()

    assert g["projects"] == {"active": 1, "archived": 1, "total": 2}
    # Active media: 6 in A (100k+200k+300k+400k+500k+600k = 2_100_000) + 1 in B (250_000)
    assert g["media"] == {"total": 7, "total_duration_ms": 2_350_000}
    # Profiles: prof_a_default (active), prof_a_arch (archived), prof_b (active)
    assert g["profiles"] == {"active": 2, "total": 3}
    # Speakers on active media: 3 in A + 1 in B = 4 (excludes SPK_DEL on deleted media)
    assert g["speakers"] == {"total": 4}
    # Jobs: 7 in A + 1 completed in B
    assert g["jobs"] == {
        "total": 8,
        "queued": 1,
        "running": 1,
        "active": 2,
        "completed": 3,
        "needs_review": 1,
        "failed": 1,
        "cancelled": 1,
    }
    # recent_jobs capped at 6, ordered by updated_at desc
    assert len(g["recent_jobs"]) == 6
    assert g["recent_jobs"][0]["id"] == str(job_b.id)
    assert g["recent_jobs"][0]["project_name"] == "Archive Studio B"
    assert g["recent_jobs"][0]["media_deleted"] is False

    deleted_job_item = g["recent_jobs"][1]
    assert deleted_job_item["id"] == job_deleted_media
    assert deleted_job_item["media_name"] == "Tập Đã Xóa"
    assert deleted_job_item["media_deleted"] is True

    # 2. Verify per-project dashboard for Project A
    proj_detail = (await api_client.get(f"/api/projects/{proj_a}")).json()
    proj_dash_res = await api_client.get(f"/api/projects/{proj_a}/dashboard")
    assert proj_dash_res.status_code == 200
    pd = proj_dash_res.json()

    assert pd["project"] == proj_detail
    assert pd["counts"] == {
        "media_count": 6,
        "total_duration_ms": 2_100_000,
        "speakers_count": 3,
        "speakers_with_voice_count": 1,
        "profiles_active_count": 1,
        "profiles_archived_count": 1,
        "jobs_total": 7,
        "jobs_queued": 1,
        "jobs_running": 1,
        "jobs_active": 2,
        "jobs_completed": 2,
        "jobs_needs_review": 1,
        "jobs_failed": 1,
        "jobs_cancelled": 1,
    }
    assert pd["default_profile"] is not None
    assert pd["default_profile"]["id"] == prof_a_default

    # recent_media capped at 5 and excludes soft-deleted media
    assert len(pd["recent_media"]) == 5
    recent_media_ids = {item["id"] for item in pd["recent_media"]}
    assert media_a_deleted not in recent_media_ids

    # recent_jobs capped at 6, keeps soft-deleted media name and profile name
    assert len(pd["recent_jobs"]) == 6
    assert pd["recent_jobs"][0]["id"] == job_deleted_media
    assert pd["recent_jobs"][0]["media_name"] == "Tập Đã Xóa"
    assert pd["recent_jobs"][0]["media_deleted"] is True
    assert pd["recent_jobs"][0]["processing_profile_name"] == "Mặc định · Sub + Dub"

    # Failed job metadata preserved when within top 6
    failed_items = [j for j in pd["recent_jobs"] if j["id"] == job_failed]
    assert len(failed_items) == 1
    assert failed_items[0]["error_code"] == "FFMPEG_ERR"
    assert failed_items[0]["error_message"] == "Codec error"

    # recent_activity excludes media/speaker items belonging to soft-deleted media
    for act in pd["recent_activity"]:
        if act["kind"] in ("media", "speaker"):
            assert act["media_id"] != media_a_deleted


async def test_project_dashboard_recent_activity_ordering_and_limit(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    project_id = await _create_project(api_client, "Activity Ordering")
    prof_added = await _create_profile(api_client, project_id, "Profile Added", is_default=True)
    prof_archived = await _create_profile(api_client, project_id, "Profile Archived")
    await api_client.patch(
        f"/api/projects/{project_id}/profiles/{prof_archived}",
        json={"archived": True},
    )

    media_1 = await _create_media(api_client, project_id, "Video 1", duration_ms=10_000)
    media_2 = await _create_media(api_client, project_id, "Video 2", duration_ms=20_000)
    media_3 = await _create_media(api_client, project_id, "Video 3", duration_ms=30_000)
    media_4 = await _create_media(api_client, project_id, "Video 4", duration_ms=40_000)

    # Update media_1 so updated_at > created_at -> action="updated"
    await api_client.patch(
        f"/api/projects/{project_id}/media/{media_1}",
        json={"name": "Video 1 Edited"},
    )

    spk_1 = await _create_speaker(
        api_client, project_id, media_1, "S1", display_name="An", voice_id="mai-anh"
    )
    spk_2 = await _create_speaker(api_client, project_id, media_2, "S2")
    await api_client.patch(
        f"/api/projects/{project_id}/media/{media_2}/speakers/{spk_2}",
        json={"voice_id": "hai-dang"},
    )

    job_1 = await _enqueue_job(api_client, project_id, media_1, prof_added)
    job_2 = await _enqueue_job(api_client, project_id, media_2, prof_added)
    job_3 = await _enqueue_job(api_client, project_id, media_3, prof_added)
    job_4 = await _enqueue_job(api_client, project_id, media_4, prof_added)

    # Assign deterministic staggered timestamps across >10 entities so ordering & cap(10) are exact
    t0 = datetime(2026, 12, 6, 1, 0, 0, tzinfo=UTC)
    media_rows = (
        await db_session.scalars(select(MediaItem).where(MediaItem.project_id == int(project_id)))
    ).all()
    for idx, m in enumerate(media_rows):
        m.created_at = t0
        m.updated_at = t0 + timedelta(minutes=1 + idx)

    prof_rows = (
        await db_session.scalars(
            select(ProcessingProfile).where(ProcessingProfile.project_id == int(project_id))
        )
    ).all()
    for idx, p in enumerate(prof_rows):
        p.created_at = t0
        p.updated_at = t0 + timedelta(minutes=10 + idx)

    speaker_rows = (
        await db_session.scalars(
            select(MediaSpeaker).where(MediaSpeaker.id.in_([int(spk_1), int(spk_2)]))
        )
    ).all()
    for idx, s in enumerate(speaker_rows):
        s.created_at = t0
        s.updated_at = t0 + timedelta(minutes=20 + idx)

    job_rows = (
        await db_session.scalars(
            select(Job).where(Job.id.in_([int(job_1), int(job_2), int(job_3), int(job_4)]))
        )
    ).all()
    for idx, j in enumerate(job_rows):
        j.created_at = t0
        j.updated_at = t0 + timedelta(minutes=30 + idx)

    await db_session.commit()

    res = await api_client.get(f"/api/projects/{project_id}/dashboard")
    assert res.status_code == 200
    activity = res.json()["recent_activity"]

    # 4 media + 2 profiles + 2 speakers + 4 jobs = 12 events -> sliced to 10
    assert len(activity) == 10

    occurred_times = [datetime.fromisoformat(item["occurred_at"]) for item in activity]
    assert occurred_times == sorted(occurred_times, reverse=True)

    # Top 4 must be jobs (30..33), next 2 speakers (20..21), next 2 profiles (10..11), 2 media
    assert [item["kind"] for item in activity[:4]] == ["job", "job", "job", "job"]
    assert [item["kind"] for item in activity[4:6]] == ["speaker", "speaker"]
    assert [item["kind"] for item in activity[6:8]] == ["profile", "profile"]
    assert [item["kind"] for item in activity[8:10]] == ["media", "media"]

    # Verify profile archived action
    archived_profile_events = [
        item
        for item in activity
        if item["kind"] == "profile" and item["entity_id"] == prof_archived
    ]
    assert len(archived_profile_events) == 1
    assert archived_profile_events[0]["action"] == "archived"

    # Verify speaker status & subtitle
    assigned_speaker_events = [
        item for item in activity if item["kind"] == "speaker" and item["entity_id"] == spk_2
    ]
    assert len(assigned_speaker_events) == 1
    assert assigned_speaker_events[0]["status"] == "assigned"
    assert assigned_speaker_events[0]["action"] == "updated"
