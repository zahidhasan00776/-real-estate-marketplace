from contextlib import asynccontextmanager
import hmac
from fastapi import Request
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.exceptions import register_exception_handlers
from app.core.responses import success_response


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    if settings.ENVIRONMENT == "production":
        missing = []
        if not settings.service_auth_configured:
            missing.append("SERVICE_API_KEY")
        if not settings.mistral_configured:
            missing.append("MISTRAL_API_KEY")
        if missing:
            raise RuntimeError(f"Missing production configuration: {', '.join(missing)}")
    print(f"[AI Service] Starting {settings.APP_NAME} ({settings.ENVIRONMENT})")
    yield
    print("[AI Service] Shutting down")


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title="Real Estate Marketplace AI Service",
        version=settings.APP_VERSION,
        description="FastAPI microservice for Mistral/LangChain chat, Sentence-Transformers embeddings, and ML valuations.",
        lifespan=lifespan,
        docs_url="/docs" if settings.ENVIRONMENT != "production" else None,
        redoc_url="/redoc" if settings.ENVIRONMENT != "production" else None,
        openapi_url="/openapi.json" if settings.ENVIRONMENT != "production" else None,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_exception_handlers(app)

    @app.middleware("http")
    async def require_backend_service_key(request: Request, call_next):
        public_paths = {"/health", "/api/v1/health"}
        development_docs = {"/docs", "/redoc", "/openapi.json"}
        if request.method == "OPTIONS" or request.url.path in public_paths:
            return await call_next(request)
        if settings.ENVIRONMENT != "production" and request.url.path in development_docs:
            return await call_next(request)

        configured_key = settings.SERVICE_API_KEY
        if not settings.service_auth_configured:
            return JSONResponse(
                status_code=503,
                content={"success": False, "message": "AI service authentication is not configured", "error": {"code": "SERVICE_AUTH_NOT_CONFIGURED"}},
            )
        provided_key = request.headers.get("X-Service-API-Key", "")
        if not hmac.compare_digest(provided_key, configured_key):
            return JSONResponse(
                status_code=401,
                content={"success": False, "message": "Service authentication required", "error": {"code": "SERVICE_UNAUTHORIZED"}},
            )
        content_length = request.headers.get("content-length")
        if content_length and content_length.isdigit() and int(content_length) > 2 * 1024 * 1024:
            return JSONResponse(
                status_code=413,
                content={"success": False, "message": "Request body is too large", "error": {"code": "REQUEST_TOO_LARGE"}},
            )
        return await call_next(request)

    @app.get("/health", tags=["Health"])
    def root_health():
        return success_response(
            data={
                "service": settings.APP_NAME,
                "status": "healthy",
                "version": settings.APP_VERSION,
            },
            message="AI service is running",
        )

    app.include_router(api_router, prefix="/api/v1")

    return app


app = create_app()
