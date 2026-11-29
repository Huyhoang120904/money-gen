from collections.abc import AsyncIterator

from sqlalchemy import text
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)


class DatabaseSessionManager:
    """Manages SQLAlchemy AsyncEngine and AsyncSession lifecycle."""

    def __init__(self) -> None:
        self.engine: AsyncEngine | None = None
        self._sessionmaker: async_sessionmaker[AsyncSession] | None = None

    def init(self, database_url: str, *, echo: bool = False) -> None:
        """Create the async engine and session factory."""
        self.engine = create_async_engine(
            database_url,
            echo=echo,
            pool_pre_ping=True,
            connect_args={"timeout": 3},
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
