from fastapi import APIRouter
from app.core.config import get_settings
from app.core.responses import success_response
from app.schemas.health import HealthStatusData, ServiceCapabilities
from app.services.llm_service import llm_service
from app.services.embedding_service import embedding_service
from app.services.valuation_service import valuation_service

router = APIRouter()


@router.get("")
def health_check():
    settings = get_settings()
    payload = HealthStatusData(
        service=settings.APP_NAME,
        status="healthy" if embedding_service.is_loaded and valuation_service.packages_ready else "degraded",
        version=settings.APP_VERSION,
        environment=settings.ENVIRONMENT,
        capabilities=ServiceCapabilities(
            llm_provider="mistral-langchain",
            llm_model=settings.MISTRAL_MODEL,
            mistral_configured=llm_service.is_configured(),
            embedding_model=settings.EMBEDDING_MODEL_NAME,
            embedding_loaded=embedding_service.is_loaded,
            ml_packages_ready=valuation_service.packages_ready,
        ),
    )
    return success_response(
        data=payload.model_dump(),
        message="AI service is running",
    )
