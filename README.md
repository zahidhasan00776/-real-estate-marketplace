# Real Estate Marketplace

An AI-assisted real estate marketplace focused on Bangladesh. The app is a monorepo with a React/Vite frontend, an Express/MongoDB application API, and a private FastAPI AI service. Natural-language parsing uses Mistral through LangChain. Semantic ranking and valuation use local Python models.

## Architecture

```text
Browser (React + Vite + Leaflet)
        │ HTTPS/JSON, JWT
        ▼
Express API ───────── MongoDB Atlas
   │  ├────────────── Cloudinary image storage
   │  └── private HTTP + shared service key
   ▼
FastAPI (Mistral + Sentence Transformers + scikit-learn)
```

The browser only calls Express. Express owns authentication, authorization, validation, persistence, moderation, uploads, and orchestration. FastAPI is a server-to-server dependency and requires `X-Service-API-Key` for all non-health routes. See [architecture](docs/architecture.md), [API reference](docs/api-reference.md), and [database schema](docs/database-schema.md).

## Stack and folder structure

- `frontend/`: React 18, Vite 8, React Router, Tailwind CSS, Axios, Leaflet/OpenStreetMap, Vitest.
- `backend/`: Node.js 22+, Express 4, Mongoose, MongoDB, JWT, bcrypt, Zod, Cloudinary.
- `ai-service/`: Python 3.10+, FastAPI, Pydantic, LangChain/Mistral, `all-MiniLM-L6-v2`, NumPy, pandas, scikit-learn.
- `docs/`: architecture, API reference, database schema, deployment, and AI/data workflow.
- `render.yaml`: Render private AI service and public Express API blueprint.
- `frontend/vercel.json`: Vercel Vite build, SPA routing, and browser security headers.

## Prerequisites

- Node.js **22.12 or newer** and npm.
- Python **3.10 or newer** and pip.
- MongoDB Atlas with a valid `mongodb+srv://` URI and an IP access policy that permits this backend.
- Cloudinary credentials for image uploads.
- Mistral API key for natural-language parsing, description drafts, and explanations.
- Network access for the first Hugging Face embedding-model download and OpenStreetMap tiles.

The Express API does not start until it has connected to MongoDB. AI and Cloudinary credentials are optional for local development; those dependent features return controlled unavailable responses until configured.

## Local setup

Copy the environment templates, then set the secrets in each file. Use the same randomly generated secret for `AI_SERVICE_API_KEY` and `SERVICE_API_KEY`.

```powershell
Copy-Item frontend\.env.example frontend\.env
Copy-Item backend\.env.example backend\.env
Copy-Item ai-service\.env.example ai-service\.env
```

Generate a long shared AI-service key and a JWT secret using a trusted password manager or a local cryptographic generator. Never commit `.env` files or put secrets in Vite variables.

Install dependencies:

```powershell
cd frontend; npm ci
cd ..\backend; npm ci
cd ..\ai-service; python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Start each service in its own terminal from the repository root:

```powershell
cd ai-service; .\.venv\Scripts\Activate.ps1; uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

```powershell
cd backend; npm run dev
```

```powershell
cd frontend; npm run dev
```

Local URLs: frontend `http://localhost:5173`, Express `http://localhost:5000`, FastAPI `http://localhost:8000`. Start Express only after `backend/.env` contains a valid Atlas URI and Atlas allows the machine's public IP. Verify `/api/v1/health` on the backend and AI service, and `/api/v1/health/system` on Express. The `/status` page displays service connectivity. The AI health route is public; AI operations require the matching service key.

### MongoDB and Cloudinary integration checks

From `backend/`, run `npm run verify:integrations` after configuring the actual Atlas and Cloudinary values. The check resolves the Atlas SRV records, connects and pings the database, performs a temporary read/write/delete probe, checks Cloudinary credentials with its ping API, uploads two small PNG test assets to the properties folder, and deletes them. It prints service hostnames and result codes, never connection strings or secrets. To test real local images instead, pass one or more JPEG, PNG, or WebP paths after the command. If a test upload cannot be deleted, inspect the cleanup log and retry with `npm run cleanup:cloudinary`.

Cloudinary images are uploaded through the authenticated `POST /api/v1/listings/upload-images` endpoint. Each upload is recorded against the authenticated account, and create/update only accept Cloudinary public IDs owned by that account (or already attached to that listing). Failed Cloudinary removals are stored as cleanup tasks; run the cleanup command after the service recovers. New objects use the `real-estate-marketplace/properties` folder.

## Environment variables

See each service's `.env.example`. Atlas and Cloudinary verification and troubleshooting are documented in [MongoDB Atlas and Cloudinary setup](docs/mongodb-cloudinary.md). Key settings:

| Service | Variable | Purpose |
| --- | --- | --- |
| Frontend | `VITE_API_BASE_URL` | Public Express base URL, including `/api/v1` |
| Backend | `MONGODB_URI` | MongoDB Atlas connection URI |
| Backend | `MONGODB_DATABASE` | Optional database name; defaults to the URI path or `real_estate_marketplace` |
| Backend | `MONGODB_DNS_FALLBACK_SERVERS` | Comma-separated DNS resolvers used only if Atlas SRV lookup fails; defaults to Cloudflare and Google DNS |
| Backend | `JWT_SECRET`, `JWT_EXPIRES_IN` | Access token signing and duration |
| Backend | `CORS_ORIGINS` | Comma-separated exact frontend origins |
| Backend | `AI_SERVICE_URL`, `AI_SERVICE_API_KEY`, `AI_SERVICE_TIMEOUT_MS` | Private FastAPI connection and request controls |
| Backend | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Server-side image storage |
| AI service | `SERVICE_API_KEY` | Must match the Express service key |
| AI service | `MISTRAL_API_KEY`, `MISTRAL_MODEL` | LangChain Mistral access |
| AI service | `EMBEDDING_MODEL_NAME` | Local embedding model (default `sentence-transformers/all-MiniLM-L6-v2`) |
| AI service | `SEMANTIC_WEIGHT`, `SOFT_FILTER_MISMATCH_WEIGHT` | Configurable provisional ranking weights |
| AI service | `PRICE_MODEL_PATH` | Optional persistent model artifact path |

Do not use `VITE_` prefixes for credentials. Anything prefixed with `VITE_` is compiled into public frontend assets.

## Main workflows

- Buyers and renters register, search by filters or natural language, review/edit extracted criteria, view approved properties, request an indicative price range, save favourites/searches, and message owners.
- Owners and agents create listings, upload images, choose coordinates on the map, generate editable description drafts from their own entered fields, manage listings, and respond to inquiries. Generated descriptions are drafts and are not saved until the owner edits/confirms the listing.
- Administrators view platform activity, manage accounts and catalog values, moderate listings, and review AI duplicate/outlier flags. AI flags never approve or reject a listing automatically.
- Map pages display approved listings with valid stored `[longitude, latitude]` coordinates. Tiles use OpenStreetMap; map pins are marketplace records, not demo pins.

## AI/ML workflow and limits

- Express sends server-side requests to the private FastAPI service with a shared secret. Mistral is used for structured natural-language criteria, owner description drafts, and match explanations. Prompts constrain these outputs to user-provided or stored property facts; all criteria are schema-validated before use.
- Semantic ranking embeds query, title, description, and property features with local `all-MiniLM-L6-v2`. Sale/rent, budget, type, bedroom, and location filters run before ranking. Component scores are normalized to 0–100. The configured score is `semantic_weight × semantic_score − mismatch_weight × soft_feature_mismatch`; the latter is a penalty. Weights are provisional and are configurable/evaluated using relevance labels. A match score is not a probability.
- Valuation uses a scikit-learn Gradient Boosting pipeline, missing-value handling, categorical encoding, train/test split, MAE/RMSE/R², and a median price-per-area baseline. Under 30 usable marketplace records, the service uses a deterministic synthetic development dataset. Synthetic metrics do **not** indicate Bangladesh market accuracy. Estimates are indicative ranges, not certified valuations.
- Listing assessment compares embeddings for duplicate review and asking price against model estimates for outlier review. Flags are administrator review signals only.
- See [AI and data workflow](ai-service/data/README.md). Train/persist the documented synthetic development model from `ai-service/` with `python -m app.scripts.train_price_model`. Actual marketplace training is available only to the authenticated service client.

## API and database documentation

- [API reference and route access](docs/api-reference.md)
- [Mongoose collections and important fields](docs/database-schema.md)
- [Response envelopes and conventions](docs/api-conventions.md)
- Interactive FastAPI docs are enabled outside production at `/docs`; production disables public API docs. Express health endpoints are `/health`, `/api/v1/health`, `/api/v1/health/system`.

## Tests and verification

Run checks from their service folders:

```powershell
cd backend; npm test
cd frontend; npm test
cd frontend; npm run build
cd ai-service; python -m unittest discover -s tests -v
```

Backend auth/marketplace integration tests require `JWT_SECRET` and a reachable MongoDB instance configured in `backend/.env`. AI model tests require the Python dependencies. The embedding model may download from Hugging Face on first use. No service or deployment should be described as verified until its actual configured health and workflow checks have passed.

The backend suite includes the buyer/owner marketplace integration workflow (registration, listing creation and moderation, natural-language criteria, semantic ranking, estimate, favourite, inquiry and owner reply). The Python suite covers NLP validation, ranking, valuation, persistence, duplicate flags, and AI service authentication. Frontend tests cover navigation, validation, API error states, and moderation workflows.

## Deployment

Deployment templates and provider-specific setup are in [deployment instructions](docs/deployment.md). Render and Vercel deployments are not automatically created by this repository. Set provider secrets in their dashboards, set the Vercel API URL and exact CORS origin, configure Atlas network access and Cloudinary, then deploy and run the post-deployment checks before treating the app as live.

For cross-origin browser authentication, use frontend and API custom domains under the same registrable domain (for example, `app.example.com` and `api.example.com`) so the existing secure, HTTP-only `SameSite=Lax` cookie can be sent on same-site API calls. Configure the exact app origin in Express `CORS_ORIGINS`.
