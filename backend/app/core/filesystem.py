import json
import os
import tempfile
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from app.core.exceptions import StorageError, ValidationDomainError, field_error

VIDEO_EXTENSIONS = frozenset({".mp4", ".mov", ".mkv"})
_TEMP_PREFIXES = ("settings-", ".dubbing-write-check-")


def is_within_directory(candidate: Path, root: Path) -> bool:
    """Return True when resolved candidate lies inside resolved root directory."""
    try:
        resolved_root = root.resolve(strict=False)
        resolved_candidate = candidate.resolve(strict=False)
    except OSError:
        return False
    return resolved_candidate.is_relative_to(resolved_root)


def resolve_directory(
    value: str,
    field_name: str,
    *,
    field_key: str,
    create: bool = False,
) -> Path:
    """Resolve and validate an absolute directory path without blocking assumptions."""
    raw = value.strip()
    if not raw:
        raise ValidationDomainError(
            f"{field_name} không được để trống.",
            code="INVALID_PATH",
            errors=[field_error(field_key, "INVALID_PATH", f"{field_name} không được để trống.")],
        )
    path = Path(raw).expanduser()
    if not path.is_absolute():
        msg = f"{field_name} cần là đường dẫn tuyệt đối."
        raise ValidationDomainError(
            msg,
            code="INVALID_PATH",
            errors=[field_error(field_key, "INVALID_PATH", msg)],
        )
    try:
        if create:
            path.mkdir(parents=True, exist_ok=True)
        resolved_path = path.resolve(strict=True)
    except (OSError, RuntimeError) as exc:
        msg = f"Không thể mở {field_name}: {exc}"
        raise ValidationDomainError(
            msg,
            code="INVALID_PATH",
            errors=[field_error(field_key, "INVALID_PATH", msg)],
        ) from exc
    if not resolved_path.is_dir():
        msg = f"{field_name} phải là một thư mục."
        raise ValidationDomainError(
            msg,
            code="INVALID_PATH",
            errors=[field_error(field_key, "INVALID_PATH", msg)],
        )
    return resolved_path


def ensure_readable_directory(path: Path, field_name: str, *, field_key: str) -> None:
    """Verify read and list access on a resolved directory."""
    if not os.access(path, os.R_OK | os.X_OK):
        msg = f"Không có quyền đọc {field_name}."
        raise ValidationDomainError(
            msg,
            code="INVALID_PATH",
            errors=[field_error(field_key, "INVALID_PATH", msg)],
        )
    try:
        next(path.iterdir(), None)
    except OSError as exc:
        msg = f"Không thể đọc {field_name}: {exc}"
        raise ValidationDomainError(
            msg,
            code="INVALID_PATH",
            errors=[field_error(field_key, "INVALID_PATH", msg)],
        ) from exc


def ensure_writable_directory(path: Path, field_name: str, *, field_key: str) -> None:
    """Verify write access by probing a sibling temporary file."""
    if not os.access(path, os.W_OK | os.X_OK):
        msg = f"Không có quyền ghi {field_name}."
        raise ValidationDomainError(
            msg,
            code="INVALID_PATH",
            errors=[field_error(field_key, "INVALID_PATH", msg)],
        )
    probe_path: str | None = None
    try:
        with tempfile.NamedTemporaryFile(
            dir=path,
            prefix=".dubbing-write-check-",
            delete=False,
        ) as probe:
            probe_path = probe.name
    except OSError as exc:
        msg = f"Không thể ghi vào {field_name}: {exc}"
        raise ValidationDomainError(
            msg,
            code="INVALID_PATH",
            errors=[field_error(field_key, "INVALID_PATH", msg)],
        ) from exc
    finally:
        if probe_path is not None:
            Path(probe_path).unlink(missing_ok=True)


def read_json_object(target: Path, *, error_code: str = "SETTINGS_READ_FAILED") -> dict[str, Any]:
    """Read a JSON object from disk, returning empty dict when missing."""
    try:
        loaded = json.loads(target.read_text(encoding="utf-8"))
        if not isinstance(loaded, dict):
            raise ValueError("Cấu hình cần là một JSON object.")
        return loaded
    except FileNotFoundError:
        return {}
    except (OSError, ValueError) as exc:
        raise StorageError(
            f"Không thể đọc cấu hình local: {exc}",
            code=error_code,
        ) from exc


def atomic_write_json(
    target: Path,
    data: dict[str, Any],
    *,
    retries: int = 3,
    error_code: str = "SETTINGS_WRITE_FAILED",
) -> None:
    """Atomically write JSON with fsync and transient Windows replace retry."""
    temporary_path: str | None = None
    try:
        target.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            newline="\n",
            dir=target.parent,
            prefix="settings-",
            suffix=".tmp",
            delete=False,
        ) as temporary_file:
            temporary_path = temporary_file.name
            json.dump(data, temporary_file, ensure_ascii=False, indent=2)
            temporary_file.write("\n")
            temporary_file.flush()
            os.fsync(temporary_file.fileno())

        attempt = 0
        while True:
            try:
                os.replace(temporary_path, target)
                break
            except PermissionError:
                attempt += 1
                if attempt >= retries:
                    raise
                time.sleep(0.015 * (2 ** (attempt - 1)))
    except OSError as exc:
        raise StorageError(
            f"Không thể lưu cấu hình local: {exc}",
            code=error_code,
        ) from exc
    finally:
        if temporary_path is not None:
            Path(temporary_path).unlink(missing_ok=True)


def stat_file_signature(target: Path) -> tuple[int, int] | None:
    """Return (mtime_ns, size) signature if file exists, else None."""
    try:
        stat_result = target.stat()
        return (stat_result.st_mtime_ns, stat_result.st_size)
    except FileNotFoundError:
        return None


def scan_input_videos(root: Path, *, max_entries: int = 500) -> list[dict[str, Any]]:
    """List video files (.mp4, .mov, .mkv) inside root directory safely."""
    resolved_root = root.resolve(strict=True)
    discovered: list[dict[str, Any]] = []
    for current_dir, dir_names, file_names in os.walk(resolved_root):
        dir_names[:] = sorted(name for name in dir_names if not name.startswith("."))
        current_path = Path(current_dir)
        for file_name in sorted(file_names):
            candidate = current_path / file_name
            if candidate.suffix.lower() not in VIDEO_EXTENSIONS:
                continue
            try:
                resolved_file = candidate.resolve(strict=True)
            except OSError:
                continue
            if not resolved_file.is_file() or not is_within_directory(resolved_file, resolved_root):
                continue
            stat_result = resolved_file.stat()
            relative = resolved_file.relative_to(resolved_root).as_posix()
            discovered.append(
                {
                    "name": resolved_file.name,
                    "relative_path": relative,
                    "byte_size": stat_result.st_size,
                    "modified_at": datetime.fromtimestamp(stat_result.st_mtime, tz=UTC),
                }
            )
            if len(discovered) >= max_entries:
                break
        if len(discovered) >= max_entries:
            break

    discovered.sort(key=lambda item: (item["modified_at"], item["name"]), reverse=True)
    return discovered


def resolve_input_video_file(root: Path, relative_path: str) -> tuple[Path, int]:
    """Resolve a user-selected relative video path strictly within configured input directory."""
    cleaned = relative_path.strip().replace("\\", "/")
    if not cleaned:
        raise ValidationDomainError(
            "Đường dẫn file trong thư mục input không được để trống.",
            code="INVALID_MEDIA_SOURCE",
            errors=[
                field_error(
                    "source_relative_path",
                    "INVALID_MEDIA_SOURCE",
                    "Đường dẫn file không được để trống.",
                )
            ],
        )

    rel_obj = Path(cleaned)
    if rel_obj.is_absolute() or ".." in rel_obj.parts:
        raise ValidationDomainError(
            "Đường dẫn file phải là đường dẫn tương đối hợp lệ trong thư mục input.",
            code="INVALID_MEDIA_SOURCE",
            errors=[
                field_error(
                    "source_relative_path",
                    "INVALID_MEDIA_SOURCE",
                    "Đường dẫn không được vượt ra ngoài thư mục input.",
                )
            ],
        )

    resolved_root = root.resolve(strict=True)
    candidate = (resolved_root / rel_obj).resolve(strict=False)
    if not is_within_directory(candidate, resolved_root):
        raise ValidationDomainError(
            "File được chọn nằm ngoài thư mục input đã cấu hình.",
            code="INVALID_MEDIA_SOURCE",
            errors=[
                field_error(
                    "source_relative_path",
                    "INVALID_MEDIA_SOURCE",
                    "File nằm ngoài thư mục input đã cấu hình.",
                )
            ],
        )
    if not candidate.is_file():
        raise ValidationDomainError(
            "Không tìm thấy file video trong thư mục input.",
            code="MEDIA_SOURCE_NOT_FOUND",
            errors=[
                field_error(
                    "source_relative_path",
                    "MEDIA_SOURCE_NOT_FOUND",
                    f"Không tìm thấy file '{cleaned}' trong thư mục input.",
                )
            ],
        )
    if candidate.suffix.lower() not in VIDEO_EXTENSIONS:
        raise ValidationDomainError(
            "Chỉ hỗ trợ định dạng MP4, MOV hoặc MKV.",
            code="UNSUPPORTED_MEDIA_FORMAT",
            errors=[
                field_error(
                    "source_relative_path",
                    "UNSUPPORTED_MEDIA_FORMAT",
                    "Định dạng video không được hỗ trợ (chỉ MP4, MOV, MKV).",
                )
            ],
        )

    return candidate, candidate.stat().st_size


def cleanup_stale_temp_files(root: Path, *, max_age_seconds: int) -> int:
    """Delete orphaned settings/write-check temp files older than max_age_seconds."""
    if not root.exists() or not root.is_dir():
        return 0
    cutoff = time.time() - max_age_seconds
    removed = 0
    for entry in root.iterdir():
        if not entry.is_file():
            continue
        name = entry.name
        if not any(name.startswith(prefix) for prefix in _TEMP_PREFIXES):
            continue
        if name.startswith("settings-") and not name.endswith(".tmp"):
            continue
        try:
            if entry.stat().st_mtime <= cutoff:
                entry.unlink(missing_ok=True)
                removed += 1
        except OSError:
            continue
    return removed
