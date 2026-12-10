import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import numpy as np
from app.services import semantic_search_service as semantic
from app.services.valuation_service import ValuationService
from app.services import listing_assessment_service as assessment


def property_listing(listing_id, title, amenities, price=40000):
    return {"_id": listing_id, "title": title, "description": "Bright family home near transit",
            "listingType": "rent", "propertyCategorySlug": "apartment",
            "price": {"amount": price, "currency": "BDT"},
            "details": {"bedrooms": 3, "bathrooms": 2, "areaSqFt": 1200,
                        "furnished": "unfurnished", "parkingAvailable": "Parking" in amenities},
            "amenities": amenities, "location": {"city": "Dhaka", "area": "Dhanmondi"}}


class SemanticSearchTests(unittest.TestCase):
    def test_hard_filter_and_hybrid_score(self):
        listings = [property_listing("1", "Apartment near schools", ["Parking"]),
                    property_listing("2", "Apartment by the river", [])]
        vectors = [[1, 0], [1, 0], [1, 0], [1, 0], [.8, .2], [.8, .2], [.8, .2]]
        with patch.object(semantic.embedding_service, "encode", return_value=vectors):
            result = semantic.rank_listings("parking apartment", {"listing_type": "rent", "bedrooms": 2,
                "features": ["parking"]}, listings, .60, .40)
        self.assertEqual(len(result), 2)
        self.assertEqual(result[0]["listing"]["_id"], "1")
        self.assertAlmostEqual(result[0]["match_score"], .60 * 100)
        self.assertEqual(result[0]["ranking_version"], "hybrid-v1")

    def test_budget_and_bedroom_filters_apply_before_scoring(self):
        listing = property_listing("over-budget", "Apartment", [], 75000)
        with patch.object(semantic.embedding_service, "encode") as encode:
            result = semantic.rank_listings("apartment", {"max_price": 50000, "bedrooms": 4}, [listing])
        self.assertEqual(result, [])
        encode.assert_not_called()

    def test_query_and_three_listing_fields_are_embedded(self):
        listing = property_listing("1", "Title", [])
        vectors = [[1, 0], [1, 0], [1, 0], [1, 0]]
        with patch.object(semantic.embedding_service, "encode", return_value=vectors) as encode:
            semantic.rank_listings("query", {}, [listing])
        texts = encode.call_args.args[0]
        self.assertEqual(len(texts), 4)
        self.assertEqual(texts[1:3], ["Title", "Bright family home near transit"])

    def test_labeled_test_query_produces_ndcg_for_weight_review(self):
        from app.services.semantic_search_service import evaluate_ranking
        listings = [property_listing("relevant", "Parking apartment in Dhanmondi", ["Parking"]),
                    property_listing("irrelevant", "Family home by the river", [])]
        vectors = [[1, 0], [1, 0], [1, 0], [1, 0], [0, 1], [0, 1], [0, 1]]
        example = {"query": "parking apartment", "filters": {}, "listings": listings,
                   "relevance": {"relevant": 3, "irrelevant": 0}}
        with patch.object(semantic.embedding_service, "encode", return_value=vectors):
            ndcg = evaluate_ranking([example], .60, .40, 2)
        self.assertGreaterEqual(ndcg, 0)
        self.assertLessEqual(ndcg, 1)


class ValuationTests(unittest.TestCase):
    def test_marketplace_rows_do_not_retrain_model_for_each_estimate(self):
        with tempfile.TemporaryDirectory() as directory:
            service = ValuationService(Path(directory) / "model.joblib")
            service.train()
            actual_rows = [{"price": {"amount": 100000}}] * 40
            with patch.object(service, "train", wraps=service.train) as train:
                metadata = service.ensure_trained(actual_rows)
            self.assertEqual(metadata["data_source"], "synthetic_development")
            train.assert_not_called()

    def test_synthetic_training_reports_metrics_and_persists_model(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "model.joblib"
            service = ValuationService(path)
            metadata = service.train()
            self.assertEqual(metadata["data_source"], "synthetic_development")
            self.assertGreater(metadata["training_rows"], 30)
            self.assertIn("mae", metadata["metrics"])
            self.assertIn("median_per_sqft_baseline_mae", metadata["metrics"])
            self.assertTrue(path.exists())
            loaded = ValuationService(path)
            self.assertTrue(loaded.load())
            estimate = loaded.estimate(property_listing("x", "Estimate", []))
            self.assertGreater(estimate["range_high"], estimate["range_low"])
            self.assertIn("not measure Bangladesh market accuracy", estimate["limitations"])

    def test_insufficient_actual_rows_use_synthetic_development_data(self):
        with tempfile.TemporaryDirectory() as directory:
            service = ValuationService(Path(directory) / "model.joblib")
            metadata = service.train([{"price": {"amount": 1000}}] * 4)
            self.assertEqual(metadata["data_source"], "synthetic_development")


class ListingAssessmentTests(unittest.TestCase):
    def test_possible_duplicate_and_outlier_are_review_only_signals(self):
        vectors = [[1, 0]] * 6
        with patch.object(assessment.embedding_service, "encode", return_value=vectors), \
             patch.object(assessment.valuation_service, "estimate", return_value={
                 "estimated_price": 100000, "range_low": 80000, "range_high": 120000,
                 "data_source": "synthetic_development", "model_version": "price-gbr-v1"}):
            result = assessment.assess_listing(property_listing("new", "Very similar", []),
                [property_listing("old", "Very similar", [])])
        self.assertEqual({flag["type"] for flag in result["flags"]}, {"possible_duplicate", "price_outlier"})
        self.assertTrue(all("administrator review" in flag["reason"] for flag in result["flags"]))


if __name__ == "__main__":
    unittest.main()
