import logging
from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.exceptions import AppError, serialize_domain_errors
from app.core.logging import request_id_ctx
from app.repositories.exceptions import EntityNotFoundError
from app.schemas.common import ErrorResponse, FieldError

logger = logging.getLogger("app.errors")


def _resolve_request_id(request: Request) -> str:
    state_req_id = getattr(request.state, "request_id", None)
    if isinstance(state_req_id, str) and state_req_id:
        return state_req_id
    ctx_id = request_id_ctx.get()
    return ctx_id if ctx_id and ctx_id != "-" else "-"


def _error_response(
    *,
    request: Request,
    status_code: int,
    code: str,
    message: str,
    errors: list[FieldError] | None = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    req_id = _resolve_request_id(request)
    body = ErrorResponse(
        code=code,
        message=message,
        request_id=req_id,
        errors=errors,
    )
    response_headers = {"X-Request-Id": req_id}
    if headers:
        response_headers.update(headers)
    return JSONResponse(
        status_code=status_code,
        content=body.model_dump(),
        headers=response_headers,
    )


def register_exception_handlers(app: FastAPI) -> None:
    """Register global handlers normalizing all error responses into ErrorResponse."""

    @app.exception_handler(AppError)
    async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
        raw_errors = serialize_domain_errors(exc.errors)
        parsed_errors = [FieldError(**item) for item in raw_errors] if raw_errors else None
        return _error_response(
            request=request,
            status_code=exc.status_code,
            code=exc.code,
            message=exc.message,
            errors=parsed_errors,
            headers=exc.headers,
        )

    @app.exception_handler(EntityNotFoundError)
    async def handle_repo_not_found(request: Request, exc: EntityNotFoundError) -> JSONResponse:
        return _error_response(
            request=request,
            status_code=status.HTTP_404_NOT_FOUND,
            code="NOT_FOUND",
            message=str(exc),
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:
        field_errors: list[FieldError] = []
        messages: list[str] = []
        for item in exc.errors():
            loc = item.get("loc", ())
            filtered_loc = [
                str(part) for part in loc if part not in ("body", "query", "path", "header")
            ]
            field_path = ".".join(filtered_loc) if filtered_loc else "__root__"
            raw_msg = str(item.get("msg", "Dữ liệu không hợp lệ."))
            cleaned_msg = raw_msg.removeprefix("Value error, ").strip()
            err_type = str(item.get("type", "validation_error"))
            field_errors.append(FieldError(field=field_path, code=err_type, message=cleaned_msg))
            messages.append(cleaned_msg)

        summary = "; ".join(dict.fromkeys(messages)) or "Dữ liệu đầu vào không hợp lệ."
        return _error_response(
            request=request,
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="VALIDATION_ERROR",
            message=summary,
            errors=field_errors or None,
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(
        request: Request,
        exc: StarletteHTTPException,
    ) -> JSONResponse:
        detail: Any = exc.detail
        code = f"HTTP_{exc.status_code}"
        message = str(detail) if isinstance(detail, str) and detail else f"HTTP {exc.status_code}"
        if isinstance(detail, dict):
            if isinstance(detail.get("code"), str) and detail["code"]:
                code = detail["code"]
            if isinstance(detail.get("message"), str) and detail["message"]:
                message = detail["message"]
        return _error_response(
            request=request,
            status_code=exc.status_code,
            code=code,
            message=message,
            headers=dict(exc.headers) if exc.headers else None,
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled exception on %s %s", request.method, request.url.path)
        return _error_response(
            request=request,
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            code="INTERNAL_ERROR",
            message="Đã xảy ra lỗi hệ thống nội bộ.",
        )
