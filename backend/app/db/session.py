from collections.abc import AsyncIterator
from typing import Any

from sqlalchemy import event, text
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)


def configure_sqlite_engine(
    engine: AsyncEngine,
    *,
    enable_wal: bool = False,
    busy_timeout_ms: int = 5_000,
) -> None:
    """Configure SQLite connections for foreign keys and serializable IMMEDIATE transactions.

    SQLite ignores ``SELECT ... FOR UPDATE`` and Python's default sqlite3 driver
    starts transactions lazily only on DML statements, allowing concurrent
    read-modify-write requests to observe stale state and cause lost updates.
    Disabling legacy implicit transactions and issuing ``BEGIN IMMEDIATE`` ensures
    competing writers serialize cleanly while respecting ``busy_timeout``.
    """

    @event.listens_for(engine.sync_engine, "connect")
    def _on_sqlite_connect(dbapi_connection: Any, _connection_record: Any) -> None:
        dbapi_connection.isolation_level = None
        cursor = dbapi_connection.cursor()
        try:
            cursor.execute(f"PRAGMA busy_timeout={int(busy_timeout_ms)}")
            cursor.execute("PRAGMA foreign_keys=ON")
            if enable_wal:
                cursor.execute("PRAGMA journal_mode=WAL")
        finally:
            cursor.close()

    @event.listens_for(engine.sync_engine, "begin")
    def _on_sqlite_begin(conn: Any) -> None:
        conn.exec_driver_sql("BEGIN IMMEDIATE")


class DatabaseSessionManager:
    """Manages SQLAlchemy AsyncEngine and AsyncSession lifecycle."""

    def __init__(self) -> None:
        self.engine: AsyncEngine | None = None
        self._sessionmaker: async_sessionmaker[AsyncSession] | None = None

    def init(
        self,
        database_url: str,
        *,
        echo: bool = False,
        pool_size: int = 10,
        max_overflow: int = 20,
        pool_timeout: float = 10.0,
        pool_recycle: int = 1800,
        connect_timeout: float = 3.0,
        command_timeout: float = 30.0,
        statement_timeout_ms: int = 15_000,
        lock_timeout_ms: int = 5_000,
        application_name: str = "dubbing-v2-api",
    ) -> None:
        """Create a dialect-aware async engine and session factory."""
        parsed_url = make_url(database_url)
        backend_name = parsed_url.get_backend_name()
        engine_kwargs: dict[str, Any] = {"echo": echo}

        if backend_name == "postgresql":
            engine_kwargs.update(
                pool_size=pool_size,
                max_overflow=max_overflow,
                pool_timeout=pool_timeout,
                pool_recycle=pool_recycle,
                pool_pre_ping=True,
                connect_args={
                    "timeout": connect_timeout,
                    "command_timeout": command_timeout,
                    "server_settings": {
                        "application_name": application_name,
                        "statement_timeout": str(statement_timeout_ms),
                        "lock_timeout": str(lock_timeout_ms),
                    },
                },
            )
        else:
            engine_kwargs.update(
                pool_pre_ping=True,
                connect_args={"timeout": connect_timeout},
            )

        self.engine = create_async_engine(database_url, **engine_kwargs)
        if backend_name == "sqlite":
            is_file_sqlite = bool(parsed_url.database and parsed_url.database != ":memory:")
            configure_sqlite_engine(
                self.engine,
                enable_wal=is_file_sqlite,
                busy_timeout_ms=max(1_000, int(connect_timeout * 1_000)),
            )
        self._sessionmaker = async_sessionmaker(
            bind=self.engine,
            class_=AsyncSession,
            expire_on_commit=False,
            autoflush=False,
        )

    async def close(self) -> None:
        """Dispose the async engine cleanly on shutdown."""
        if self.engine is not None:
            await self.engine.dispose()
            self.engine = None
            self._sessionmaker = None

    async def check_health(self) -> tuple[bool, str | None]:
        """Verify database connectivity without crashing if PostgreSQL is offline."""
        if self.engine is None:
            return False, "Database engine not initialized"
        try:
            async with self.engine.connect() as conn:
                await conn.execute(text("SELECT 1"))
            return True, None
        except Exception as exc:
            return False, str(exc)

    def get_pool_stats(self) -> dict[str, int | str | None]:
        """Return lightweight pool utilization metrics without triggering I/O."""
        if self.engine is None:
            return {"pool_type": None, "size": None, "checked_in": None, "checked_out": None}

        pool = self.engine.pool
        stats: dict[str, int | str | None] = {
            "pool_type": type(pool).__name__,
            "size": None,
            "checked_in": None,
            "checked_out": None,
            "overflow": None,
        }
        for key, attr in (
            ("size", "size"),
            ("checked_in", "checkedin"),
            ("checked_out", "checkedout"),
            ("overflow", "overflow"),
        ):
            fn = getattr(pool, attr, None)
            if callable(fn):
                try:
                    value = fn()
                except Exception:
                    value = None
                if isinstance(value, int):
                    stats[key] = value
        return stats

    async def session(self) -> AsyncIterator[AsyncSession]:
        """Yield a fresh unused AsyncSession per request/task.

        Does not start or commit transactions; services own transaction boundaries.
        """
        if self._sessionmaker is None:
            raise RuntimeError("DatabaseSessionManager is not initialized")
        async with self._sessionmaker() as session:
            yield session


db_manager = DatabaseSessionManager()


async def get_db_session() -> AsyncIterator[AsyncSession]:
    """FastAPI dependency providing one AsyncSession per request."""
    async for session in db_manager.session():
        yield session
