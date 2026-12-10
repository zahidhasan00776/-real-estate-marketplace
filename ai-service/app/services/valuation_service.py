from pathlib import Path
from threading import RLock
from typing import Any
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
from app.core.config import get_settings

MODEL_VERSION = "price-gbr-v1"
CATEGORICAL = ["city", "property_type", "listing_type", "furnished"]
NUMERIC = ["area_sqft", "bedrooms", "bathrooms", "parking_spaces", "year_built"]
FEATURES = CATEGORICAL + NUMERIC


def _synthetic_data(rows: int = 500) -> pd.DataFrame:
    rng = np.random.default_rng(271828)
    cities = np.array(["Dhaka", "Chattogram", "Sylhet", "Rajshahi"])
    city_factor = {"Dhaka": 1.45, "Chattogram": 1.0, "Sylhet": .82, "Rajshahi": .7}
    types = np.array(["apartment", "house", "villa", "studio"])
    type_factor = {"apartment": 1.0, "house": 1.15, "villa": 1.5, "studio": .85}
    frame = pd.DataFrame({
        "city": rng.choice(cities, rows), "property_type": rng.choice(types, rows),
        "listing_type": rng.choice(["sale", "rent"], rows, p=[.65, .35]),
        "furnished": rng.choice(["unfurnished", "semi-furnished", "furnished"], rows),
        "area_sqft": rng.integers(450, 3501, rows), "bedrooms": rng.integers(0, 7, rows),
        "bathrooms": rng.integers(1, 6, rows), "parking_spaces": rng.integers(0, 4, rows),
        "year_built": rng.integers(1980, 2027, rows),
    })
    base_per_sqft = np.array([city_factor[c] * type_factor[t] for c, t in zip(frame.city, frame.property_type)])
    sale_value = base_per_sqft * 8500 * frame.area_sqft * (1 + frame.bedrooms * .025) * rng.normal(1, .12, rows)
    rent_value = base_per_sqft * 38 * frame.area_sqft * (1 + frame.bedrooms * .025) * rng.normal(1, .15, rows)
    frame["price"] = np.where(frame.listing_type.eq("sale"), sale_value, rent_value).clip(5000).round(0)
    return frame


def _normalize(row: dict[str, Any]) -> dict[str, Any]:
    details = row.get("details") or {}
    location = row.get("location") or {}
    price = row.get("price") or {}
    return {
        "city": location.get("city") or row.get("city"),
        "property_type": row.get("propertyCategorySlug") or row.get("property_type"),
        "listing_type": row.get("listingType") or row.get("listing_type"),
        "furnished": details.get("furnished") or row.get("furnished"),
        "area_sqft": details.get("areaSqFt") or row.get("area_sqft"),
        "bedrooms": details.get("bedrooms") if details.get("bedrooms") is not None else row.get("bedrooms"),
        "bathrooms": details.get("bathrooms") if details.get("bathrooms") is not None else row.get("bathrooms"),
        "parking_spaces": details.get("parkingSpaces") or row.get("parking_spaces"),
        "year_built": details.get("yearBuilt") or row.get("year_built"),
        "price": price.get("amount") if price.get("amount") is not None else row.get("price"),
    }


class ValuationService:
    def __init__(self, model_path: Path | None = None):
        configured_path = get_settings().PRICE_MODEL_PATH
        self.model_path = model_path or configured_path or Path(__file__).resolve().parents[2] / "data" / "models" / "price_model.joblib"
        self.pipeline = None
        self.metadata: dict[str, Any] = {}
        self._model_lock = RLock()

    @property
    def packages_ready(self) -> bool:
        # The module imports required NumPy/pandas/scikit-learn/joblib components at startup.
        return True

    def train(self, rows: list[dict[str, Any]] | None = None) -> dict[str, Any]:
        with self._model_lock:
            return self._train_unlocked(rows)

    def _train_unlocked(self, rows: list[dict[str, Any]] | None = None) -> dict[str, Any]:
        source = "marketplace" if rows and len(rows) >= 30 else "synthetic_development"
        df = pd.DataFrame([_normalize(row) for row in rows]) if source == "marketplace" else _synthetic_data()
        df = df.replace([np.inf, -np.inf], np.nan).dropna(subset=["price"])
        df["price"] = pd.to_numeric(df["price"], errors="coerce")
        df = df[df["price"].astype(float) > 0]
        if len(df) < 30 and source == "marketplace":
            source = "synthetic_development"
            df = _synthetic_data()
        if len(df) < 30:
            raise ValueError("Unable to construct a usable training dataset")
        for col in CATEGORICAL + NUMERIC:
            if col not in df: df[col] = np.nan
        for col in NUMERIC:
            df[col] = pd.to_numeric(df[col], errors="coerce")
        df["area_sqft"] = df["area_sqft"].where(df["area_sqft"] > 0, np.nan)
        x, y = df[FEATURES], df["price"].astype(float)
        x_train, x_test, y_train, y_test = train_test_split(x, y, test_size=.2, random_state=42)
        preprocessing = ColumnTransformer([
            ("numeric", Pipeline([("imputer", SimpleImputer(strategy="median"))]), NUMERIC),
            ("categorical", Pipeline([("imputer", SimpleImputer(strategy="constant", fill_value="unknown")),
                                      ("encoder", OneHotEncoder(handle_unknown="ignore"))]), CATEGORICAL),
        ])
        pipeline = Pipeline([("preprocessing", preprocessing),
                             ("regressor", GradientBoostingRegressor(n_estimators=120, max_depth=2, random_state=42))])
        pipeline.fit(x_train, y_train)
        predictions = pipeline.predict(x_test)
        ratios = (y_train / x_train["area_sqft"].replace(0, np.nan)).replace([np.inf, -np.inf], np.nan)
        baseline_frame = x_train[["listing_type", "property_type"]].copy()
        baseline_frame["price_per_sqft"] = ratios
        group_medians = baseline_frame.groupby(["listing_type", "property_type"])["price_per_sqft"].median()
        median_per_sqft = float(ratios.median()) if ratios.notna().any() else 0.0
        baseline = []
        typical_area = float(x_train["area_sqft"].median()) if x_train["area_sqft"].notna().any() else 0.0
        for idx, row in x_test.iterrows():
            group_key = (row["listing_type"], row["property_type"])
            per_sqft = group_medians.get(group_key, median_per_sqft)
            area = row["area_sqft"] if pd.notna(row["area_sqft"]) else typical_area
            baseline.append(float(per_sqft) * float(area or 0))
        self.pipeline = pipeline
        self.metadata = {
            "model_version": MODEL_VERSION, "data_source": source, "training_rows": int(len(df)),
            "metrics": {"mae": float(mean_absolute_error(y_test, predictions)),
                        "rmse": float(mean_squared_error(y_test, predictions) ** .5),
                        "r2": float(r2_score(y_test, predictions)),
                        "median_per_sqft_baseline_mae": float(mean_absolute_error(y_test, baseline))},
            "median_price_per_sqft": median_per_sqft,
            "residual_margin": float(np.quantile(np.abs(y_test.to_numpy() - predictions), .8)),
            "limitations": "Synthetic development data is illustrative only and does not measure Bangladesh market accuracy." if source == "synthetic_development" else "Metrics reflect the supplied marketplace dataset and are not a certified valuation.",
        }
        self.model_path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump({"pipeline": pipeline, "metadata": self.metadata}, self.model_path)
        return self.metadata

    def load(self) -> bool:
        if not self.model_path.exists(): return False
        saved = joblib.load(self.model_path)
        self.pipeline, self.metadata = saved["pipeline"], saved["metadata"]
        return True

    def ensure_trained(self, rows: list[dict[str, Any]] | None = None):
        with self._model_lock:
            if self.pipeline is not None:
                return self.metadata
            if self.load():
                if rows and len(rows) >= 30 and self.metadata.get("data_source") != "marketplace":
                    return self._train_unlocked(rows)
                return self.metadata
            return self._train_unlocked(rows if rows and len(rows) >= 30 else None)

    def estimate(self, listing: dict[str, Any], rows: list[dict[str, Any]] | None = None) -> dict[str, Any]:
        with self._model_lock:
            metadata = self.ensure_trained(rows)
            pipeline = self.pipeline
        values = _normalize(listing)
        frame = pd.DataFrame([{key: values.get(key) for key in FEATURES}])
        estimate = float(max(0, pipeline.predict(frame)[0]))
        margin = max(metadata["residual_margin"], estimate * .10)
        return {"estimated_price": round(estimate), "range_low": round(max(0, estimate - margin)),
                "range_high": round(estimate + margin), "currency": (listing.get("price") or {}).get("currency", "BDT"),
                "data_source": metadata["data_source"], "model_version": MODEL_VERSION,
                "metrics": metadata["metrics"], "limitations": metadata["limitations"]}


valuation_service = ValuationService()
