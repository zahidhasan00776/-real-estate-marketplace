import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient
from pydantic import ValidationError
from app.schemas.natural_language import SearchCriteria
from app.services import natural_language_service as service
from app.main import create_app


class AiServiceApiSecurityTests(unittest.TestCase):
    def _client(self, key="test-service-key-long-enough-for-auth"):
        settings = SimpleNamespace(
            APP_NAME="test-ai-service", APP_VERSION="test", ENVIRONMENT="test",
            cors_origins_list=[], SERVICE_API_KEY=key,
            service_auth_configured=bool(key) and len(key) >= 32,
        )
        with patch("app.main.get_settings", return_value=settings):
            return TestClient(create_app())

    def test_health_is_public_but_service_routes_require_the_shared_key(self):
        with self._client() as client:
            self.assertEqual(client.get("/health").status_code, 200)
            self.assertEqual(client.get("/api/v1").status_code, 401)
            authorized = client.get("/api/v1", headers={"X-Service-API-Key": "test-service-key-long-enough-for-auth"})
            self.assertEqual(authorized.status_code, 200)

    def test_validation_errors_do_not_echo_submitted_values(self):
        submitted = "private-value-" + ("x" * 1001)
        with self._client() as client:
            response = client.post(
                "/api/v1/ai/search",
                headers={"X-Service-API-Key": "test-service-key-long-enough-for-auth"},
                json={"query": submitted},
            )
        self.assertEqual(response.status_code, 422)
        self.assertNotIn("private-value", response.text)
        self.assertNotIn('"input"', response.text)

    def test_service_rejects_oversized_json_bodies(self):
        with self._client() as client:
            response = client.post(
                "/api/v1/ai/search",
                headers={"X-Service-API-Key": "test-service-key-long-enough-for-auth"},
                content=b" " * (2 * 1024 * 1024 + 1),
            )
        self.assertEqual(response.status_code, 413)


class NaturalLanguageTests(unittest.IsolatedAsyncioTestCase):
    async def test_extracts_structured_rent_search(self):
        expected = SearchCriteria(location="Dhanmondi", property_type="Apartment", listing_type="Rent",
                                  bedrooms=3, max_price=40000, currency="BDT",
                                  features=["parking", "nearby schools"])
        with patch.object(service, "_invoke", new=AsyncMock(return_value=expected)):
            result = await service.extract_search_criteria("Find a 3-bedroom apartment in Dhanmondi under 40,000 BDT per month with parking and nearby schools.")
        self.assertEqual(result, expected)

    async def test_missing_information_is_nullable(self):
        expected = SearchCriteria()
        with patch.object(service, "_invoke", new=AsyncMock(return_value=expected)):
            result = await service.extract_search_criteria("Show me homes")
        self.assertIsNone(result.location)
        self.assertEqual(result.features, [])

    async def test_sale_query_with_area_and_price(self):
        expected = SearchCriteria(location="Uttara", property_type="House", listing_type="Sale",
                                  bedrooms=4, max_price=12000000, currency="BDT", features=[])
        with patch.object(service, "_invoke", new=AsyncMock(return_value=expected)):
            result = await service.extract_search_criteria("Buy a four bedroom house in Uttara for up to 12 million taka")
        self.assertEqual(result.listing_type, "Sale")
        self.assertEqual(result.max_price, 12000000)

    async def test_location_only_query(self):
        expected = SearchCriteria(location="Gulshan")
        with patch.object(service, "_invoke", new=AsyncMock(return_value=expected)):
            result = await service.extract_search_criteria("Apartments in Gulshan")
        self.assertEqual(result.location, "Gulshan")
        self.assertIsNone(result.bedrooms)

    async def test_invalid_or_extra_fields_are_rejected(self):
        with self.assertRaises(ValidationError):
            SearchCriteria.model_validate({"bedrooms": "lots", "unexpected_filter": {"$gt": 1}})

    async def test_out_of_range_values_are_rejected(self):
        with self.assertRaises(ValidationError):
            SearchCriteria.model_validate({"bedrooms": -1})

    async def test_provider_failure_is_controlled(self):
        with patch.object(service.llm_service, "get_client", side_effect=RuntimeError("private details")):
            with self.assertRaises(Exception) as raised:
                await service.extract_search_criteria("2 bedroom flat")
        self.assertIn("temporarily unavailable", str(raised.exception))
        self.assertNotIn("private details", str(raised.exception))


if __name__ == "__main__":
    unittest.main()
