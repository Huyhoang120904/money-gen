import asyncio
from pathlib import Path
from typing import Any, Literal
from weakref import WeakKeyDictionary

from app.core.concurrency import run_blocking
from app.core.exceptions import ConflictError
from app.core.filesystem import (
    atomic_write_json,
    ensure_readable_directory,
    ensure_writable_directory,
    read_json_object,
    resolve_directory,
    resolve_input_video_file,
    scan_input_videos,
    stat_file_signature,
)
from app.schemas.settings import (
    AppSettingsPatch,
    AppSettingsRead,
    InputVideoItem,
    InputVideoListResponse,
)


def _validate_profile(value: str) -> Literal["cpu", "cuda_8gb"]:
    if value == "cuda_8gb":
        raise ConflictError(
            "CUDA sẽ khả dụng khi backend cài đặt và xác minh runtime GPU.",
            code="GPU_UNAVAILABLE",
        )
    return "cpu"


def _validate_paths_sync(
    input_directory: str | None,
    output_directory: str,
    default_output_directory: Path,
) -> tuple[str | None, str]:
    validated_input: str | None = None
    if input_directory:
        input_path = resolve_directory(
            input_directory,
            "thư mục input",
            field_key="input_directory",
        )
        ensure_readable_directory(input_path, "thư mục input", field_key="input_directory")
        validated_input = str(input_path)

    is_default_output = Path(output_directory).expanduser() == default_output_directory
    output_path = resolve_directory(
        output_directory,
        "thư mục output",
        field_key="output_directory",
        create=is_default_output,
    )
    ensure_writable_directory(output_path, "thư mục output", field_key="output_directory")
    return validated_input, str(output_path)


class SettingsService:
    """Async non-blocking local settings store with mtime-validated caching."""

    def __init__(
        self,
        *,
        settings_file: Path,
        default_output_directory: Path,
    ) -> None:
        self.settings_file = settings_file
        self.default_output_directory = default_output_directory.resolve()
        self._locks: WeakKeyDictionary[asyncio.AbstractEventLoop, asyncio.Lock] = (
            WeakKeyDictionary()
        )
        self._cached_signature: tuple[int, int] | None = None
        self._cached_payload: dict[str, Any] | None = None

    def _lock(self) -> asyncio.Lock:
        loop = asyncio.get_running_loop()
        lock = self._locks.get(loop)
        if lock is None:
            lock = asyncio.Lock()
            self._locks[loop] = lock
        return lock

    def _to_response(self, data: dict[str, Any]) -> AppSettingsRead:
        return AppSettingsRead(
            input_directory=data.get("input_directory"),
            output_directory=data.get("output_directory") or str(self.default_output_directory),
            default_profile=data.get("default_profile", "cpu"),
            cuda_available=False,
            cuda_reason="Backend chưa cài đặt và xác minh runtime CUDA.",
        )

    def _load_or_init_sync(self) -> dict[str, Any]:
        sig = stat_file_signature(self.settings_file)
        if (
            sig is not None
            and sig == self._cached_signature
            and self._cached_payload is not None
            and Path(str(self._cached_payload.get("output_directory", ""))).is_dir()
        ):
            return dict(self._cached_payload)

        current = read_json_object(self.settings_file)
        original = dict(current)
        current.setdefault("input_directory", None)
        current.setdefault("default_profile", "cpu")
        output_directory = current.get("output_directory") or str(self.default_output_directory)
        if output_directory == str(self.default_output_directory):
            validated_output = resolve_directory(
                output_directory,
                "thư mục output",
                field_key="output_directory",
                create=True,
            )
            ensure_writable_directory(
                validated_output,
                "thư mục output",
                field_key="output_directory",
            )
            current["output_directory"] = str(validated_output)

        if current != original or sig is None:
            atomic_write_json(self.settings_file, current)

        self._cached_signature = stat_file_signature(self.settings_file)
        self._cached_payload = dict(current)
        return dict(current)

    def _update_sync(self, changes: dict[str, Any]) -> dict[str, Any]:
        current = read_json_object(self.settings_file)
        profile = _validate_profile(
            str(changes.pop("default_profile", current.get("default_profile", "cpu")))
        )
        input_directory = changes.get("input_directory", current.get("input_directory"))
        output_directory = changes.get("output_directory", current.get("output_directory")) or str(
            self.default_output_directory
        )
        validated_input, validated_output = _validate_paths_sync(
            input_directory,
            str(output_directory),
            self.default_output_directory,
        )
        updated: dict[str, Any] = {
            "input_directory": validated_input,
            "output_directory": validated_output,
            "default_profile": profile,
        }
        atomic_write_json(self.settings_file, updated)
        self._cached_signature = stat_file_signature(self.settings_file)
        self._cached_payload = dict(updated)
        return updated

    async def get_settings(self) -> AppSettingsRead:
        """Read and validate current local settings without blocking the event loop."""
        async with self._lock():
            data = await run_blocking(self._load_or_init_sync)
            return self._to_response(data)

    async def update_settings(self, payload: AppSettingsPatch) -> AppSettingsRead:
        """Validate changed paths/profile and persist settings atomically."""
        changes = payload.to_patch_dict()
        async with self._lock():
            if not changes:
                data = await run_blocking(self._load_or_init_sync)
                return self._to_response(data)
            updated = await run_blocking(self._update_sync, changes)
            return self._to_response(updated)

    async def list_input_videos(self) -> InputVideoListResponse:
        """Scan configured input directory for supported video files (.mp4, .mov, .mkv)."""
        current = await self.get_settings()
        if not current.input_directory:
            return InputVideoListResponse(input_directory=None, items=[], total=0)

        def _scan() -> list[dict[str, Any]]:
            input_path = resolve_directory(
                current.input_directory or "",
                "thư mục input",
                field_key="input_directory",
            )
            ensure_readable_directory(input_path, "thư mục input", field_key="input_directory")
            return scan_input_videos(input_path)

        raw_items = await run_blocking(_scan)
        items = [InputVideoItem(**entry) for entry in raw_items]
        return InputVideoListResponse(
            input_directory=current.input_directory,
            items=items,
            total=len(items),
        )

    async def resolve_selected_input_video(self, relative_path: str) -> tuple[Path, int]:
        """Validate and return resolved Path and byte size for a selected input video."""
        current = await self.get_settings()
        if not current.input_directory:
            raise ConflictError(
                "Chưa cấu hình thư mục input trong Cài đặt.",
                code="INPUT_DIRECTORY_NOT_CONFIGURED",
            )

        def _resolve() -> tuple[Path, int]:
            root = resolve_directory(
                current.input_directory or "",
                "thư mục input",
                field_key="input_directory",
            )
            ensure_readable_directory(root, "thư mục input", field_key="input_directory")
            return resolve_input_video_file(root, relative_path)

        return await run_blocking(_resolve)
