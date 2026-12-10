from typing import Any
import numpy as np
from sklearn.metrics.pairwise import cosine_similarity
from app.services.embedding_service import embedding_service

RANKING_VERSION = "hybrid-v1"
MODEL_VERSION = "all-MiniLM-L6-v2"


def _text(record: dict[str, Any], key: str) -> str:
    value = record.get(key)
    return value if isinstance(value, str) else ""


def listing_text_parts(listing: dict[str, Any]) -> tuple[str, str, str]:
    location = listing.get("location") or {}
    details = listing.get("details") or {}
    features = listing.get("amenities") or []
    if details.get("parkingAvailable"):
        features = [*features, "parking"]
    return (
        _text(listing, "title"),
        _text(listing, "description"),
        ", ".join(str(feature) for feature in features) + ". " + ", ".join(
            str(location.get(key, "")) for key in ("area", "city") if location.get(key)
        ),
    )


def _hard_match(listing: dict[str, Any], filters: dict[str, Any]) -> bool:
    price = listing.get("price") or {}
    details = listing.get("details") or {}
    location = listing.get("location") or {}
    if filters.get("listing_type") and listing.get("listingType", "").lower() != filters["listing_type"].lower():
        return False
    if filters.get("max_price") is not None and float(price.get("amount") or 0) > filters["max_price"]:
        return False
    property_type = filters.get("property_type")
    if property_type and listing.get("propertyCategorySlug", "").lower() != property_type.lower():
        return False
    if filters.get("bedrooms") is not None and (details.get("bedrooms") or 0) < filters["bedrooms"]:
        return False
    location_filter = filters.get("location")
    if location_filter:
        haystack = " ".join(str(location.get(key, "")) for key in ("city", "area", "address")).lower()
        if location_filter.lower() not in haystack:
            return False
    return True


def _soft_mismatch(listing: dict[str, Any], filters: dict[str, Any]) -> float:
    """0–100 penalty for unmet soft preferences; the configured equation subtracts it."""
    requested = [f.lower() for f in filters.get("features", []) if f.strip()]
    if not requested:
        return 0.0
    details = listing.get("details") or {}
    available = {str(item).lower() for item in listing.get("amenities", [])}
    if details.get("parkingAvailable"):
        available.add("parking")
    matched = sum(any(term in feature or feature in term for feature in available) for term in requested)
    return 100.0 * (len(requested) - matched) / len(requested)


def rank_listings(query: str, filters: dict[str, Any], listings: list[dict[str, Any]],
                  semantic_weight: float = 0.60, mismatch_weight: float = 0.40) -> list[dict[str, Any]]:
    eligible = [item for item in listings if _hard_match(item, filters)]
    if not eligible:
        return []
    texts = [query]
    for item in eligible:
        texts.extend(listing_text_parts(item))
    vectors = np.asarray(embedding_service.encode(texts), dtype=np.float32)
    query_vector = vectors[0:1]
    scored = []
    for index, listing in enumerate(eligible):
        # Each requested content field is embedded independently, then combined.
        components = vectors[1 + index * 3: 1 + (index + 1) * 3]
        combined = np.average(components, axis=0, weights=[0.25, 0.50, 0.25]).reshape(1, -1)
        similarity = float(cosine_similarity(query_vector, combined)[0, 0])
        semantic_score = float(np.clip((similarity + 1) * 50, 0, 100))
        soft_mismatch = _soft_mismatch(listing, filters)
        final_score = semantic_weight * semantic_score - mismatch_weight * soft_mismatch
        scored.append({
            "listing": listing,
            "match_score": round(final_score, 2),
            "semantic_similarity_score": round(semantic_score, 2),
            "soft_filter_mismatch_score": round(soft_mismatch, 2),
            "ranking_version": RANKING_VERSION,
            "model_version": MODEL_VERSION,
            "explanation": _explanation(listing, filters, semantic_score, soft_mismatch),
        })
    return sorted(scored, key=lambda row: row["match_score"], reverse=True)


def evaluate_ranking(examples: list[dict[str, Any]], semantic_weight: float, mismatch_weight: float,
                     cutoff: int = 10) -> float:
    """Mean NDCG@k against supplied query/listing relevance labels (0–3)."""
    ndcgs = []
    for example in examples:
        ranked = rank_listings(example["query"], example.get("filters", {}), example["listings"],
                               semantic_weight, mismatch_weight)
        relevance = example["relevance"]
        dcg = sum((2 ** relevance.get(str(row["listing"].get("_id", "")), 0) - 1) /
                  np.log2(index + 2) for index, row in enumerate(ranked[:cutoff]))
        ideal = sorted(relevance.values(), reverse=True)[:cutoff]
        idcg = sum((2 ** value - 1) / np.log2(index + 2) for index, value in enumerate(ideal))
        ndcgs.append(dcg / idcg if idcg else 0.0)
    return float(np.mean(ndcgs)) if ndcgs else 0.0


def _explanation(listing: dict[str, Any], filters: dict[str, Any], semantic: float, mismatch: float) -> str:
    details = listing.get("details") or {}
    price = listing.get("price") or {}
    parts = []
    if filters.get("bedrooms") is not None:
        parts.append(f"{details.get('bedrooms', 0)} bedrooms meets the {filters['bedrooms']} bedroom minimum")
    if filters.get("max_price") is not None:
        parts.append(f"asking price {price.get('amount', 'unknown')} is within budget")
    if filters.get("location"):
        loc = listing.get("location") or {}
        parts.append(f"listed in {loc.get('area') or loc.get('city', 'the requested area')}")
    if filters.get("features"):
        parts.append("some requested features are recorded" if mismatch < 100 else "requested features are not fully recorded")
    parts.append(f"description similarity {semantic:.0f}/100")
    return "; ".join(parts[:3]) + "."
