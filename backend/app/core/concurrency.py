import asyncio
import functools
from collections.abc import AsyncIterator, Callable, Hashable
from contextlib import asynccontextmanager
from weakref import WeakKeyDictionary


class KeyedAsyncLock:
    """Loop-safe, ref-counted per-key asyncio lock registry.

    Distinct keys execute concurrently; identical keys serialize cleanly and are
    pruned when no coroutines remain queued on that key.
    """

    def __init__(self) -> None:
        self._by_loop: WeakKeyDictionary[
            asyncio.AbstractEventLoop,
            dict[Hashable, tuple[asyncio.Lock, int]],
        ] = WeakKeyDictionary()

    def _loop_registry(self) -> dict[Hashable, tuple[asyncio.Lock, int]]:
        loop = asyncio.get_running_loop()
        registry = self._by_loop.get(loop)
        if registry is None:
            registry = {}
            self._by_loop[loop] = registry
        return registry

    @asynccontextmanager
    async def acquire(self, key: Hashable) -> AsyncIterator[None]:
        """Acquire exclusive async access for the given hashable key."""
        registry = self._loop_registry()
        lock, waiters = registry.get(key, (asyncio.Lock(), 0))
        registry[key] = (lock, waiters + 1)
        try:
            async with lock:
                yield
        finally:
            current = registry.get(key)
            if current is not None:
                cur_lock, cur_waiters = current
                if cur_waiters <= 1:
                    registry.pop(key, None)
                else:
                    registry[key] = (cur_lock, cur_waiters - 1)


async def run_blocking[ResultT](
    func: Callable[..., ResultT],
    /,
    *args: object,
    semaphore: asyncio.Semaphore | None = None,
    **kwargs: object,
) -> ResultT:
    """Offload blocking sync I/O or CPU work onto a worker thread safely."""
    bound = functools.partial(func, *args, **kwargs)
    if semaphore is None:
        return await asyncio.to_thread(bound)
    async with semaphore:
        return await asyncio.to_thread(bound)
