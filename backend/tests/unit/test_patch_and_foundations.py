import asyncio
import json
import os
import warnings
from pathlib import Path
from unittest.mock import patch

import pytest
from app.core.concurrency import KeyedAsyncLock, run_blocking
from app.core.filesystem import atomic_write_json, cleanup_stale_temp_files, is_within_directory
from app.core.scheduler import SchedulerManager
from app.main import app
from app.schemas import UNSET, ProjectPatch
from app.services.maintenance import RuntimeStatusStore, cleanup_temp_files_job
from pydantic import ValidationError


def test_patch_schema_unset_vs_none_and_openapi_generation() -> None:
    empty = ProjectPatch()
    assert empty.name is UNSET
    assert empty.description is UNSET
    assert empty.archived is UNSET
    assert empty.to_patch_dict() == {}
    assert empty.has_changes is False

    clear_desc = ProjectPatch(description="   ")
    assert clear_desc.to_patch_dict() == {"description": None}
    assert clear_desc.has_changes is True

    with pytest.raises(ValidationError):
        ProjectPatch(name=None)  # type: ignore[arg-type]

    with pytest.raises(ValidationError):
        ProjectPatch(archived=None)  # type: ignore[arg-type]

    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter("always")
        spec = app.openapi()
        assert len(caught) == 0
        assert "/api/projects" in spec["paths"]
        assert "/api/projects/{project_id}/media" in spec["paths"]


async def test_keyed_async_lock_serializes_same_key_and_runs_distinct_keys_parallel() -> None:
    locks = KeyedAsyncLock()
    order: list[str] = []

    async def worker_same(label: str) -> None:
        async with locks.acquire("same"):
            order.append(f"enter:{label}")
            await asyncio.sleep(0.02)
            order.append(f"exit:{label}")

    await asyncio.gather(worker_same("a"), worker_same("b"))
    # Must not interleave enter:b before exit:a
    assert order in (
        ["enter:a", "exit:a", "enter:b", "exit:b"],
        ["enter:b", "exit:b", "enter:a", "exit:a"],
    )

    active = 0
    max_active = 0

    async def worker_distinct(key: int) -> None:
        nonlocal active, max_active
        async with locks.acquire(key):
            active += 1
            max_active = max(max_active, active)
            await asyncio.sleep(0.02)
            active -= 1

    await asyncio.gather(worker_distinct(1), worker_distinct(2), worker_distinct(3))
    assert max_active == 3


def test_windows_atomic_write_retries_transient_permission_error(tmp_path: Path) -> None:
    target = tmp_path / "settings.json"
    real_replace = os.replace
    attempts = 0

    def flaky_replace(
        src: str | bytes | os.PathLike[str], dst: str | bytes | os.PathLike[str]
    ) -> None:
        nonlocal attempts
        attempts += 1
        if attempts < 2:
            raise PermissionError("simulated transient lock")
        real_replace(src, dst)

    with patch("app.core.filesystem.os.replace", side_effect=flaky_replace):
        atomic_write_json(target, {"default_profile": "cpu"}, retries=3)

    assert attempts == 2
    assert json.loads(target.read_text(encoding="utf-8")) == {"default_profile": "cpu"}


def test_is_within_directory_blocks_traversal(tmp_path: Path) -> None:
    root = tmp_path / "input"
    root.mkdir()
    inside = root / "sub" / "clip.mp4"
    inside.parent.mkdir()
    inside.write_bytes(b"0")
    outside = tmp_path / "secret.mp4"
    outside.write_bytes(b"0")

    assert is_within_directory(inside, root) is True
    assert is_within_directory(root / ".." / "secret.mp4", root) is False
    assert is_within_directory(outside, root) is False


async def test_scheduler_manager_lifecycle_and_temp_cleanup_job(tmp_path: Path) -> None:
    stale_tmp = tmp_path / "settings-stale.tmp"
    fresh_tmp = tmp_path / "settings-fresh.tmp"
    keep_file = tmp_path / "settings.json"
    stale_tmp.write_text("old", encoding="utf-8")
    fresh_tmp.write_text("new", encoding="utf-8")
    keep_file.write_text("{}", encoding="utf-8")

    old_mtime = stale_tmp.stat().st_mtime - 3600
    os.utime(stale_tmp, (old_mtime, old_mtime))

    removed_direct = await run_blocking(cleanup_stale_temp_files, tmp_path, max_age_seconds=600)
    assert removed_direct == 1
    assert not stale_tmp.exists()
    assert fresh_tmp.exists()
    assert keep_file.exists()

    # Verify SchedulerManager interval execution + clean shutdown
    stale_two = tmp_path / ".dubbing-write-check-old"
    stale_two.write_text("old", encoding="utf-8")
    os.utime(stale_two, (old_mtime, old_mtime))

    store = RuntimeStatusStore()
    scheduler = SchedulerManager()
    scheduler.configure(enabled=True)
    scheduler.add_interval_job(
        "test.cleanup",
        cleanup_temp_files_job,
        seconds=1,
        kwargs={
            "data_directory": tmp_path,
            "max_age_seconds": 600,
            "status_store": store,
        },
    )
    assert scheduler.get_status() == "stopped"
    scheduler.start()
    try:
        assert scheduler.get_status() == "running"
        assert len(scheduler.list_jobs()) == 1
        await cleanup_temp_files_job(
            data_directory=tmp_path,
            max_age_seconds=600,
            status_store=store,
        )
        assert store.snapshot().last_tmp_removed_count == 1
        assert not stale_two.exists()
    finally:
        scheduler.shutdown(wait=False)
        assert scheduler.get_status() == "stopped"
