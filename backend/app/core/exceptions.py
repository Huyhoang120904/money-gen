from typing import Any


class AppError(Exception):
    """Base domain exception translated by global FastAPI error handlers."""

    status_code: int = 500
    default_code: str = "INTERNAL_ERROR"

    def __init__(
        self,
        message: str,
        *,
        code: str | None = None,
        status_code: int | None = None,
        errors: list[dict[str, str]] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code or self.default_code
        if status_code is not None:
            self.status_code = status_code
        self.errors = errors
        self.headers = headers


class NotFoundError(AppError):
    """Requested resource does not exist or is inaccessible."""

    status_code = 404
    default_code = "NOT_FOUND"


class ConflictError(AppError):
    """State conflict, duplicate constraint, or stale revision/ETag."""

    status_code = 409
    default_code = "CONFLICT"


class ValidationDomainError(AppError):
    """Domain-level validation failure with optional field diagnostics."""

    status_code = 422
    default_code = "VALIDATION_ERROR"


class StorageError(AppError):
    """Filesystem or atomic persistence failure."""

    status_code = 500
    default_code = "STORAGE_ERROR"


class ServiceUnavailableError(AppError):
    """Required local runtime dependency or capability is unavailable."""

    status_code = 503
    default_code = "SERVICE_UNAVAILABLE"


def field_error(field: str, code: str, message: str) -> dict[str, str]:
    """Create a normalized field error dictionary."""
    return {"field": field, "code": code, "message": message}


def serialize_domain_errors(errors: list[dict[str, Any]] | None) -> list[dict[str, str]] | None:
    """Ensure error entries contain string field, code, and message keys."""
    if not errors:
        return None
    return [
        {
            "field": str(item.get("field", "")),
            "code": str(item.get("code", "INVALID_VALUE")),
            "message": str(item.get("message", "")),
        }
        for item in errors
    ]
