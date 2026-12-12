import logging
import re
import time
import uuid

from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.logging import request_id_ctx

logger = logging.getLogger("app.http")
_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9._-]{1,128}$")


def _extract_request_id(scope: Scope) -> str:
    for raw_key, raw_val in scope.get("headers", ()):
        if raw_key.lower() == b"x-request-id":
            decoded = str(raw_val.decode("ascii", errors="ignore")).strip()
            if decoded and _REQUEST_ID_RE.match(decoded):
                return decoded
    return str(uuid.uuid4())


class RequestContextMiddleware:
    """Pure ASGI middleware attaching X-Request-Id, latency header, and log context."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request_id = _extract_request_id(scope)
        token = request_id_ctx.set(request_id)
        scope.setdefault("state", {})["request_id"] = request_id

        start = time.perf_counter()
        status_code = 500

        async def send_wrapper(message: Message) -> None:
            nonlocal status_code
            if message["type"] == "http.response.start":
                status_code = int(message["status"])
                elapsed_ms = (time.perf_counter() - start) * 1000.0
                headers = MutableHeaders(scope=message)
                headers["X-Request-Id"] = request_id
                headers["X-Process-Time-Ms"] = f"{elapsed_ms:.2f}"
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        finally:
            elapsed_ms = (time.perf_counter() - start) * 1000.0
            method = scope.get("method", "-")
            path = scope.get("path", "-")
            logger.info("%s %s -> %d (%.2fms)", method, path, status_code, elapsed_ms)
            request_id_ctx.reset(token)
