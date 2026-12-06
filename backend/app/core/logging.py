import logging
from contextvars import ContextVar

request_id_ctx: ContextVar[str] = ContextVar("request_id", default="-")


class RequestIdLogFilter(logging.Filter):
    """Inject active request correlation ID into log records."""

    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id_ctx.get()
        return True


def configure_logging(level: str = "INFO") -> None:
    """Configure application logging format with request_id context."""
    numeric_level = getattr(logging, level.upper(), logging.INFO)
    app_logger = logging.getLogger("app")
    app_logger.setLevel(numeric_level)

    if not app_logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(
            logging.Formatter(
                "%(asctime)s | %(levelname)-7s | req=%(request_id)s | %(name)s | %(message)s"
            )
        )
        handler.addFilter(RequestIdLogFilter())
        app_logger.addHandler(handler)
        app_logger.propagate = False
    else:
        for existing_handler in app_logger.handlers:
            if not any(isinstance(flt, RequestIdLogFilter) for flt in existing_handler.filters):
                existing_handler.addFilter(RequestIdLogFilter())
