from fastapi import APIRouter, Body
from app.core.config import get_settings
from app.core.responses import success_response
from app.schemas.ml import SemanticSearchRequest, PriceEstimateRequest, ListingAssessmentRequest, RankingEvaluationRequest
from app.services.semantic_search_service import rank_listings, evaluate_ranking as calculate_ranking_ndcg, MODEL_VERSION, RANKING_VERSION
from app.services.valuation_service import valuation_service
from app.services.listing_assessment_service import assess_listing

router = APIRouter()


@router.post("/semantic-search")
def semantic_search(request: SemanticSearchRequest):
    settings = get_settings()
    ranked = rank_listings(request.query, request.filters.model_dump(), request.listings,
                           settings.SEMANTIC_WEIGHT, settings.SOFT_FILTER_MISMATCH_WEIGHT)
    return success_response(data={"results": ranked, "model_version": MODEL_VERSION,
                                 "ranking_version": RANKING_VERSION,
                                 "weights": {"semantic": settings.SEMANTIC_WEIGHT,
                                             "soft_filter_mismatch": settings.SOFT_FILTER_MISMATCH_WEIGHT},
                                 "ranking_weights_provisional": True,
                                 "ranking_evaluation": "No relevance-label evaluation dataset has been supplied."}, message="Semantic results ranked")


@router.post("/evaluate-ranking")
def evaluate_ranking(request: RankingEvaluationRequest):
    settings = get_settings()
    score = calculate_ranking_ndcg([example.model_dump() for example in request.examples], settings.SEMANTIC_WEIGHT,
                             settings.SOFT_FILTER_MISMATCH_WEIGHT, request.cutoff)
    return success_response(data={"ndcg_at_k": score,
                                  "cutoff": request.cutoff, "labeled_queries": len(request.examples),
                                  "weights": {"semantic": settings.SEMANTIC_WEIGHT,
                                              "soft_filter_mismatch": settings.SOFT_FILTER_MISMATCH_WEIGHT},
                                  "ranking_version": RANKING_VERSION}, message="Ranking evaluation complete")


@router.post("/price-estimate")
def price_estimate(request: PriceEstimateRequest):
    return success_response(data=valuation_service.estimate(request.property, request.training_data),
                            message="Indicative price estimate")


@router.post("/assess-listing")
def assess_new_listing(request: ListingAssessmentRequest):
    return success_response(data=assess_listing(request.listing, request.candidates, request.training_data),
                            message="Listing review signals generated")


@router.post("/train-price-model")
def train_price_model(rows: list[dict] = Body(min_length=30, max_length=10000)):
    return success_response(data=valuation_service.train(rows), message="Price model trained and saved")
