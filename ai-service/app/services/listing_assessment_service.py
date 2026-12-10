from typing import Any
import numpy as np
from sklearn.metrics.pairwise import cosine_similarity
from app.services.embedding_service import embedding_service
from app.services.valuation_service import valuation_service
from app.core.config import get_settings
from app.services.semantic_search_service import listing_text_parts, MODEL_VERSION
from app.services.semantic_search_service import RANKING_VERSION


def assess_listing(listing: dict[str, Any], candidates: list[dict[str, Any]], training_data=None):
    flags = []
    comparable = [candidate for candidate in candidates if candidate.get("_id") != listing.get("_id")]
    if comparable:
        all_texts = [text for record in [listing, *comparable] for text in listing_text_parts(record)]
        vectors = np.asarray(embedding_service.encode(all_texts), dtype=np.float32).reshape(len(comparable) + 1, 3, -1)
        query = np.average(vectors[0], axis=0, weights=[.25, .5, .25]).reshape(1, -1)
        matrix = np.array([np.average(row, axis=0, weights=[.25, .5, .25]) for row in vectors[1:]])
        similarities = cosine_similarity(query, matrix)[0]
        best = int(np.argmax(similarities))
        similarity = float(similarities[best])
        if similarity >= get_settings().DUPLICATE_SIMILARITY_THRESHOLD:
            flags.append({"type": "possible_duplicate", "score": round(similarity * 100, 2),
                          "related_listing_id": str(comparable[best].get("_id", "")),
                          "model_version": f"{MODEL_VERSION}/duplicate-v1",
                          "reason": "Listing text is highly similar to an existing listing; administrator review required."})

    estimate = valuation_service.estimate(listing, training_data)
    asking = (listing.get("price") or {}).get("amount")
    if asking and estimate["estimated_price"] > 0:
        deviation = (float(asking) - estimate["estimated_price"]) / estimate["estimated_price"]
        if abs(deviation) >= .30:
            flags.append({"type": "price_outlier", "score": round(abs(deviation) * 100, 2),
                          "model_version": estimate["model_version"],
                          "data_source": estimate["data_source"],
                          "reason": f"Asking price is {abs(deviation) * 100:.0f}% {'above' if deviation > 0 else 'below'} indicative model estimate; administrator review required."})
    return {"flags": flags, "price_estimate": estimate, "model_version": estimate["model_version"],
            "ranking_version": RANKING_VERSION}
