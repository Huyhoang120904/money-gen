import logging
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from app.core.concurrency import run_blocking
from app.core.config import Settings
from app.core.filesystem import cleanup_stale_temp_files
from app.core.scheduler import SchedulerManager
from app.db.base import utc_now
from app.db.session import DatabaseSessionManager

logger = logging.getLogger("app.maintenance")


@dataclass(slots=True)
class RuntimeHealthSnapshot:
    """In-memory snapshot of the latest background DB & temp-cleanup telemetry."""

    db_connected: bool | None = None
    db_detail: str | None = None
    db_checked_at: datetime | None = None
    pool: dict[str, int | str | None] = field(default_factory=dict)
    last_tmp_cleanup_at: datetime | None = None
    last_tmp_removed_count: int = 0


class RuntimeStatusStore:
    """Thread/async-safe container holding latest maintenance snapshots."""

    def __init__(self) -> None:
        self._snapshot = RuntimeHealthSnapshot()

    def update_db(
        self,
        *,
        connected: bool,
        detail: str | None,
        pool: dict[str, int | str | None],
    ) -> None:
        self._snapshot.db_connected = connected
        self._snapshot.db_detail = detail
        self._snapshot.db_checked_at = utc_now()
        self._snapshot.pool = pool

    def update_cleanup(self, *, removed_count: int) -> None:
        self._snapshot.last_tmp_cleanup_at = utc_now()
        self._snapshot.last_tmp_removed_count = removed_count

    def snapshot(self) -> RuntimeHealthSnapshot:
        return self._snapshot

    def to_dict(self) -> dict[str, Any]:
        snap = self._snapshot
        return {
            "db_connected": snap.db_connected,
            "db_detail": snap.db_detail,
            "db_checked_at": (
                snap.db_checked_at.astimezone(UTC).isoformat() if snap.db_checked_at else None
            ),
            "pool": dict(snap.pool),
            "last_tmp_cleanup_at": (
                snap.last_tmp_cleanup_at.astimezone(UTC).isoformat()
                if snap.last_tmp_cleanup_at
                else None
            ),
            "last_tmp_removed_count": snap.last_tmp_removed_count,
        }


runtime_status_store = RuntimeStatusStore()


async def cleanup_temp_files_job(
    *,
    data_directory: Path,
    max_age_seconds: int,
    status_store: RuntimeStatusStore,
) -> int:
    """Periodically prune orphaned temporary files in the local data directory."""
    removed = await run_blocking(
        cleanup_stale_temp_files,
        data_directory,
        max_age_seconds=max_age_seconds,
    )
    status_store.update_cleanup(removed_count=removed)
    if removed > 0:
        logger.info("Removed %d stale temporary file(s) from %s", removed, data_directory)
    return removed


async def refresh_runtime_health_job(
    *,
    db: DatabaseSessionManager,
    status_store: RuntimeStatusStore,
) -> None:
    """Periodically sample DB connectivity and SQLAlchemy pool stats in memory."""
    connected, detail = await db.check_health()
    pool_stats = db.get_pool_stats()
    status_store.update_db(connected=connected, detail=detail, pool=pool_stats)


def register_default_jobs(
    scheduler: SchedulerManager,
    settings: Settings,
    db: DatabaseSessionManager,
    status_store: RuntimeStatusStore,
) -> None:
    """Register baseline maintenance jobs (and extension points for later FSR phases)."""
    scheduler.configure(enabled=settings.scheduler_enabled)
    scheduler.add_interval_job(
        "maintenance.cleanup_orphan_temp_files",
        cleanup_temp_files_job,
        seconds=settings.scheduler_tmp_cleanup_interval_seconds,
        kwargs={
            "data_directory": settings.resolved_data_directory,
            "max_age_seconds": settings.scheduler_tmp_max_age_seconds,
            "status_store": status_store,
        },
    )
    scheduler.add_interval_job(
        "maintenance.refresh_runtime_health",
        refresh_runtime_health_job,
        seconds=settings.scheduler_health_interval_seconds,
        kwargs={
            "db": db,
            "status_store": status_store,
        },
    )
