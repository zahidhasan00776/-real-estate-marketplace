from datetime import datetime, timezone
from typing import Any
from fastapi.responses import JSONResponse


def utc_timestamp() -> str:
    return datetime.now(timezone.utc).isoformat()


def success_response(
    data: Any = None,
    message: str = "Success",
    meta: Any = None,
    status_code: int = 200,
) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={
            "success": True,
            "message": message,
            "data": data,
            "meta": meta,
            "timestamp": utc_timestamp(),
        },
    )


def error_response(
    message: str,
    code: str = "INTERNAL_ERROR",
    details: Any = None,
    status_code: int = 500,
) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={
            "success": False,
            "message": message,
            "data": None,
            "error": {
                "code": code,
                "details": details,
            },
            "timestamp": utc_timestamp(),
        },
    )
