import logging
from collections.abc import Callable
from datetime import UTC
from typing import Any, Literal

from apscheduler.events import EVENT_JOB_ERROR, EVENT_JOB_MISSED, JobExecutionEvent
from apscheduler.schedulers.asyncio import AsyncIOScheduler

logger = logging.getLogger("app.scheduler")


class SchedulerManager:
    """Manages APScheduler AsyncIOScheduler lifecycle and maintenance jobs."""

    def __init__(self) -> None:
        self._scheduler: AsyncIOScheduler | None = None
        self._enabled: bool = True
        self._registered_jobs: dict[str, tuple[Callable[..., Any], int, dict[str, Any]]] = {}

    def configure(self, *, enabled: bool) -> None:
        """Enable or disable background scheduling before start()."""
        self._enabled = enabled

    def add_interval_job(
        self,
        job_id: str,
        func: Callable[..., Any],
        *,
        seconds: int,
        kwargs: dict[str, Any] | None = None,
    ) -> None:
        """Register an idempotent interval job (applied immediately if running)."""
        job_kwargs = dict(kwargs or {})
        self._registered_jobs[job_id] = (func, seconds, job_kwargs)
        if self._scheduler is not None and self._scheduler.running:
            self._scheduler.add_job(
                func,
                trigger="interval",
                seconds=seconds,
                id=job_id,
                replace_existing=True,
                kwargs=job_kwargs,
            )

    def _on_job_event(self, event: JobExecutionEvent) -> None:
        if event.exception is not None:
            logger.error(
                "Scheduled job %s failed",
                event.job_id,
                exc_info=event.exception,
            )
        else:
            logger.warning("Scheduled job %s missed execution window", event.job_id)

    def start(self) -> None:
        """Start AsyncIOScheduler inside the active event loop if enabled."""
        if not self._enabled:
            logger.info("Scheduler disabled by configuration")
            return
        if self._scheduler is not None and self._scheduler.running:
            return

        scheduler = AsyncIOScheduler(
            timezone=UTC,
            job_defaults={
                "coalesce": True,
                "max_instances": 1,
                "misfire_grace_time": 30,
            },
        )
        scheduler.add_listener(self._on_job_event, EVENT_JOB_ERROR | EVENT_JOB_MISSED)
        for job_id, (func, seconds, job_kwargs) in self._registered_jobs.items():
            scheduler.add_job(
                func,
                trigger="interval",
                seconds=seconds,
                id=job_id,
                replace_existing=True,
                kwargs=job_kwargs,
            )
        scheduler.start()
        self._scheduler = scheduler
        logger.info("Scheduler started with %d job(s)", len(self._registered_jobs))

    def shutdown(self, *, wait: bool = False) -> None:
        """Stop scheduler cleanly during application teardown."""
        if self._scheduler is not None:
            if self._scheduler.running:
                self._scheduler.shutdown(wait=wait)
            self._scheduler = None
            logger.info("Scheduler shut down")

    def clear_jobs(self) -> None:
        """Clear registered job definitions (useful between isolated tests)."""
        self._registered_jobs.clear()
        if self._scheduler is not None:
            self._scheduler.remove_all_jobs()

    def get_status(self) -> Literal["running", "stopped", "disabled"]:
        """Return current lifecycle state of the scheduler."""
        if not self._enabled:
            return "disabled"
        if self._scheduler is not None and self._scheduler.running:
            return "running"
        return "stopped"

    def list_jobs(self) -> list[dict[str, Any]]:
        """Inspect scheduled jobs and their next execution times."""
        if self._scheduler is None:
            return [
                {"id": job_id, "interval_seconds": seconds, "next_run_time": None}
                for job_id, (_, seconds, _) in self._registered_jobs.items()
            ]
        return [
            {
                "id": job.id,
                "next_run_time": job.next_run_time.isoformat() if job.next_run_time else None,
            }
            for job in self._scheduler.get_jobs()
        ]


scheduler_manager = SchedulerManager()
