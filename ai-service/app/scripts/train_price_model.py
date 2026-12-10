"""Train and persist the configured price model using the documented dev dataset.

Run from ai-service/: python -m app.scripts.train_price_model
For marketplace data, call the authenticated POST /api/v1/ml/train-price-model
endpoint with at least 30 normalized records.
"""

import json
from app.services.valuation_service import valuation_service


if __name__ == "__main__":
    print(json.dumps(valuation_service.train(), indent=2, sort_keys=True))
