import asyncio
import json
from pathlib import Path

import pytest
from app.core import filesystem as core_fs
from app.services.settings import SettingsService
from httpx import AsyncClient


async def test_settings_defaults_and_persist_across_reads(
    api_client: AsyncClient,
    isolated_settings_service: SettingsService,
    tmp_path: Path,
) -> None:
    local_settings_file = isolated_settings_service.settings_file
    defaults = await api_client.get("/api/settings")
    assert defaults.status_code == 200
    assert defaults.json()["input_directory"] is None
    assert defaults.json()["output_directory"] == str((tmp_path / "exports").resolve())
    assert defaults.json()["default_profile"] == "cpu"
    assert defaults.json()["cuda_available"] is False
    assert (tmp_path / "exports").is_dir()

    default_file = json.loads(
        await asyncio.to_thread(local_settings_file.read_text, encoding="utf-8")
    )
    assert default_file == {
        "input_directory": None,
        "default_profile": "cpu",
        "output_directory": str((tmp_path / "exports").resolve()),
    }

    input_directory = tmp_path / "source"
    output_directory = tmp_path / "rendered"
    input_directory.mkdir()
    output_directory.mkdir()
    response = await api_client.patch(
        "/api/settings",
        json={
            "input_directory": f"  {input_directory}  ",
            "output_directory": f"  {output_directory}  ",
            "default_profile": "cpu",
        },
    )
    assert response.status_code == 200
    assert response.json()["input_directory"] == str(input_directory.resolve())

    persisted = json.loads(await asyncio.to_thread(local_settings_file.read_text, encoding="utf-8"))
    assert persisted["output_directory"] == str(output_directory.resolve())
    assert (await api_client.get("/api/settings")).json()["output_directory"] == str(
        output_directory.resolve()
    )


async def test_settings_validate_paths_and_reject_gpu_without_changing_saved_values(
    api_client: AsyncClient,
    isolated_settings_service: SettingsService,
    tmp_path: Path,
) -> None:
    local_settings_file = isolated_settings_service.settings_file
    output_directory = tmp_path / "safe-output"
    output_directory.mkdir()
    saved = await api_client.patch(
        "/api/settings", json={"output_directory": str(output_directory)}
    )
    assert saved.status_code == 200

    invalid_input = await api_client.patch(
        "/api/settings",
        json={"input_directory": str(tmp_path / "missing")},
    )
    assert invalid_input.status_code == 422
    assert invalid_input.json()["code"] == "INVALID_PATH"
    assert invalid_input.json()["errors"][0]["field"] == "input_directory"

    gpu = await api_client.patch("/api/settings", json={"default_profile": "cuda_8gb"})
    assert gpu.status_code == 409
    assert gpu.json()["code"] == "GPU_UNAVAILABLE"

    persisted = json.loads(await asyncio.to_thread(local_settings_file.read_text, encoding="utf-8"))
    assert persisted["output_directory"] == str(output_directory.resolve())

    relative_output = await api_client.patch("/api/settings", json={"output_directory": "relative"})
    assert relative_output.status_code == 422
    assert relative_output.json()["code"] == "INVALID_PATH"

    blank_output = await api_client.patch("/api/settings", json={"output_directory": None})
    assert blank_output.status_code == 422
    assert blank_output.json()["code"] == "VALIDATION_ERROR"


async def test_failed_atomic_settings_write_keeps_existing_settings(
    api_client: AsyncClient,
    isolated_settings_service: SettingsService,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    local_settings_file = isolated_settings_service.settings_file
    original_output = tmp_path / "original"
    updated_output = tmp_path / "updated"
    original_output.mkdir()
    updated_output.mkdir()
    await api_client.patch("/api/settings", json={"output_directory": str(original_output)})
    original_bytes = await asyncio.to_thread(local_settings_file.read_bytes)

    def fail_replace(_source: str | bytes | Path, _target: str | bytes | Path) -> None:
        raise OSError("simulated disk error")

    monkeypatch.setattr(core_fs.os, "replace", fail_replace)
    failed = await api_client.patch("/api/settings", json={"output_directory": str(updated_output)})
    assert failed.status_code == 500
    assert failed.json()["code"] == "SETTINGS_WRITE_FAILED"
    assert await asyncio.to_thread(local_settings_file.read_bytes) == original_bytes
    assert list(local_settings_file.parent.glob("settings-*.tmp")) == []


async def test_list_input_videos_scans_supported_extensions(
    api_client: AsyncClient,
    tmp_path: Path,
) -> None:
    empty_scan = await api_client.get("/api/settings/input/videos")
    assert empty_scan.status_code == 200
    assert empty_scan.json() == {"input_directory": None, "items": [], "total": 0}

    input_dir = tmp_path / "videos"
    nested = input_dir / "drama"
    nested.mkdir(parents=True)
    (input_dir / "clip01.mp4").write_bytes(b"mp4-data")
    (nested / "clip02.mkv").write_bytes(b"mkv-data")
    (input_dir / "notes.txt").write_text("ignored", encoding="utf-8")

    await api_client.patch("/api/settings", json={"input_directory": str(input_dir)})
    listed = await api_client.get("/api/settings/input/videos")
    assert listed.status_code == 200
    payload = listed.json()
    assert payload["total"] == 2
    paths = {item["relative_path"] for item in payload["items"]}
    assert paths == {"clip01.mp4", "drama/clip02.mkv"}
