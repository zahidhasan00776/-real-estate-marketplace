from typing import Any
from pydantic import BaseModel, Field


class RankingFilters(BaseModel):
    listing_type: str | None = None
    max_price: float | None = Field(default=None, ge=0)
    property_type: str | None = None
    bedrooms: int | None = Field(default=None, ge=0, le=30)
    location: str | None = None
    features: list[str] = Field(default_factory=list)


class SemanticSearchRequest(BaseModel):
    query: str = Field(min_length=2, max_length=1000)
    filters: RankingFilters = Field(default_factory=RankingFilters)
    listings: list[dict[str, Any]] = Field(default_factory=list, max_length=300)


class PriceEstimateRequest(BaseModel):
    property: dict[str, Any]
    training_data: list[dict[str, Any]] | None = Field(default=None, max_length=1000)


class ListingAssessmentRequest(BaseModel):
    listing: dict[str, Any]
    candidates: list[dict[str, Any]] = Field(default_factory=list, max_length=300)
    training_data: list[dict[str, Any]] | None = Field(default=None, max_length=1000)


class RankingEvaluationExample(BaseModel):
    query: str = Field(min_length=2, max_length=1000)
    filters: RankingFilters = Field(default_factory=RankingFilters)
    listings: list[dict[str, Any]] = Field(max_length=300)
    relevance: dict[str, int]


class RankingEvaluationRequest(BaseModel):
    examples: list[RankingEvaluationExample] = Field(min_length=1, max_length=100)
    cutoff: int = Field(default=10, ge=1, le=50)
