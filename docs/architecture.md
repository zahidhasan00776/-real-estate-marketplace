# System Architecture

## Overview

The **Real Estate Marketplace** is structured as a three-tier monorepo separating presentation, core domain APIs, and AI/ML workloads:

```
┌───────────────────────────┐
│   Frontend (React/Vite)   │  Port 5173
│  Tailwind, Leaflet, Axios │
└─────────────┬─────────────┘
              │ HTTP/JSON (REST)
              ▼
┌───────────────────────────┐        ┌──────────────────────────┐
│  Backend (Node / Express) │◄──────►│  MongoDB Atlas (Mongoose)│
│  JWT, Cloudinary, Routing │        └──────────────────────────┘
└─────────────┬─────────────┘
              │ HTTP/JSON (Internal Service Client)
              ▼
┌───────────────────────────┐
│   AI Service (FastAPI)    │  Port 8000
│  Mistral/LangChain, MiniLM│
│  scikit-learn / pandas    │
└───────────────────────────┘
```

## Service Responsibilities

1. **Frontend (`/frontend`)**
   - User interface built with React 18, Vite, Tailwind CSS, React Router, and Lucide icons.
   - Interactive geospatial discovery powered by Leaflet and OpenStreetMap tiles.
   - Communicates exclusively with the Express Backend via a centralized Axios client.

2. **Backend (`/backend`)**
   - Core REST API built with Express.js and Mongoose ODM.
   - Owns authentication (JWT + bcrypt), listing persistence, Cloudinary image management, request validation, CORS policy, and centralized error handling.
   - Proxies/orchestrates AI requests to the FastAPI AI Service through `aiClient.js`.

3. **AI Service (`/ai-service`)**
   - Isolated Python FastAPI microservice with Pydantic validation.
   - **LLM Layer**: Mistral API via `langchain-mistralai` for conversational search and property Q&A.
   - **Semantic Embeddings**: `sentence-transformers` (`all-MiniLM-L6-v2`) for semantic listing search and similarity matching.
   - **ML Valuation**: `pandas`, `NumPy`, and `scikit-learn` for price prediction and market analytics.

## Trust boundaries and runtime behavior

- The browser knows only `VITE_API_BASE_URL`; it does not receive Mistral, Cloudinary, MongoDB, or AI-service credentials.
- Express validates and authorizes requests before using Mongoose or calling FastAPI. Production startup fails if MongoDB, JWT, exact CORS origins, Cloudinary, or the AI shared key is missing.
- FastAPI is a private Render service in the deployment template. It additionally requires `X-Service-API-Key` for every non-health route and uses constant-time key comparison. Production startup requires both service authentication and Mistral configuration.
- FastAPI validates input with Pydantic. Mistral output for search criteria is schema-checked before Express uses it. AI failure returns controlled errors or conventional listing-search fallback; no unvalidated model result becomes a database filter.
- The embedding model loads lazily on its first semantic search or duplicate check. The AI health route reports degraded while the embedding model is not loaded. Valuation data/model artifacts can live on a persistent disk; synthetic model metrics are development-only.
- Public listing responses use a limited owner projection and omit internal AI review metadata. Admin endpoints require an active JWT with the administrator role.

## Deployment topology

`render.yaml` places the Express API and private AI service in Singapore and links the private service hostname and generated shared key to Express. The AI price artifact and Hugging Face cache use the configured persistent disk path. Vercel serves the SPA from `frontend/` and uses an explicit `/api/v1` base URL. MongoDB Atlas and Cloudinary credentials are supplied at runtime through provider environment settings; none are stored in this repository.
