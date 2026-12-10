from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class SearchCriteria(BaseModel):
    model_config = ConfigDict(extra="forbid")
    location: str | None = None
    property_type: str | None = None
    listing_type: Literal["Rent", "Sale"] | None = None
    bedrooms: int | None = Field(default=None, ge=0, le=30)
    max_price: float | None = Field(default=None, ge=0)
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    features: list[str] = Field(default_factory=list, max_length=20)


class SearchRequest(BaseModel):
    query: str = Field(min_length=3, max_length=1000)


class DescriptionRequest(BaseModel):
    details: dict[str, object] = Field(min_length=1)


class ExplanationRequest(BaseModel):
    criteria: SearchCriteria
    property: dict[str, object] = Field(min_length=1)
