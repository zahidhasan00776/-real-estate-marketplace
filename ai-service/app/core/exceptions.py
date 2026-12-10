from typing import Any
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from app.core.responses import error_response


class AppException(Exception):
    def __init__(
        self,
        message: str,
        status_code: int = 500,
        code: str = "AI_SERVICE_ERROR",
        details: Any = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code
        self.details = details


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppException)
    async def app_exception_handler(_request: Request, exc: AppException):
        return error_response(
            message=exc.message,
            code=exc.code,
            details=exc.details,
            status_code=exc.status_code,
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(_request: Request, exc: RequestValidationError):
        safe_details = [
            {
                "field": ".".join(str(part) for part in issue.get("loc", ())),
                "message": issue.get("msg", "Invalid value"),
                "type": issue.get("type", "validation_error"),
            }
            for issue in exc.errors()
        ]
        return error_response(
            message="Request validation failed",
            code="VALIDATION_ERROR",
            details=safe_details,
            status_code=422,
        )

    @app.exception_handler(HTTPException)
    async def http_exception_handler(_request: Request, exc: HTTPException):
        return error_response(
            message=str(exc.detail),
            code="HTTP_ERROR",
            status_code=exc.status_code,
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, exc: Exception):
        return error_response(
            message="Unexpected internal server error",
            code="INTERNAL_ERROR",
            status_code=500,
        )
