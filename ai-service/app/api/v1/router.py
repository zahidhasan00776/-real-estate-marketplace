from fastapi import APIRouter
from app.api.v1.endpoints import health, natural_language, ml
from app.core.responses import success_response

api_router = APIRouter()


@api_router.get("")
def api_root():
    return success_response(
        data={
            "name": "Real Estate Marketplace AI Service",
            "version": "v1",
            "endpoints": {
                "health": "/api/v1/health",
                "semantic_search": "/api/v1/ml/semantic-search",
                "price_estimate": "/api/v1/ml/price-estimate",
                "ranking_evaluation": "/api/v1/ml/evaluate-ranking",
                "listing_assessment": "/api/v1/ml/assess-listing",
            },
        },
        message="AI Service API v1",
    )


api_router.include_router(health.router, prefix="/health", tags=["Health"])
api_router.include_router(natural_language.router, prefix="/ai", tags=["Natural Language AI"])
api_router.include_router(ml.router, prefix="/ml", tags=["Machine Learning"])
