# Price model data and artifact

The service uses actual marketplace listing rows when an administrator triggers model training with at least 30 usable records. The row fields are normalized from listing records and include city, property type, sale/rent, furnishing, area in square feet, bedrooms, bathrooms, parking spaces, year built, and asking price.

Until enough actual marketplace rows exist, `ValuationService` generates 500 deterministic synthetic development rows (seed `271828`) across Dhaka, Chattogram, Sylhet, and Rajshahi. Synthetic sale/rent prices are generated from area, location/type multipliers, bedroom adjustments, and random noise. This dataset is only a pipeline-development fixture; its evaluation metrics do not estimate Bangladesh market accuracy.

Run `python -m app.scripts.train_price_model` from `ai-service/` to train and save the synthetic development model. The resulting `data/models/price_model.joblib` file is ignored by Git. For production persistence, set `PRICE_MODEL_PATH` to a path on a mounted persistent disk. Without persistent storage, a missing model is recreated on the first estimate request.

`POST /api/v1/ml/train-price-model` accepts normalized marketplace rows and saves a model with a `marketplace` data-source label. Protect the service key, validate training rows before sending them, and review its reported MAE/RMSE/R² and baseline MAE before using its estimates. Model output is indicative and is not a certified valuation.
