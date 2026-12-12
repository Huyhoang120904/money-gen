from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from sqlalchemy.ext.asyncio import AsyncSession


class AsyncUnitOfWork:
    """Explicit async transaction boundary supporting top-level and nested scopes."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    @asynccontextmanager
    async def begin(self) -> AsyncIterator[AsyncSession]:
        """Execute work inside a transaction (or savepoint if already active)."""
        if self.session.in_transaction():
            async with self.session.begin_nested():
                yield self.session
        else:
            async with self.session.begin():
                yield self.session


@asynccontextmanager
async def unit_of_work(session: AsyncSession) -> AsyncIterator[AsyncSession]:
    """Convenience context manager wrapping AsyncUnitOfWork."""
    async with AsyncUnitOfWork(session).begin() as active_session:
        yield active_session
