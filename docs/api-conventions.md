# API Conventions

## Unified JSON Response Envelope

Both the **Express Backend** and **FastAPI AI Service** return consistent JSON structures so clients and inter-service callers can handle responses and errors uniformly.

Express health and application APIs are rooted at `/api/v1`; FastAPI's service health and AI/ML endpoints use the same `/api/v1` prefix. Frontend requests go only to Express. FastAPI operational routes require the server-side `X-Service-API-Key`; the public health route does not.

### Success Response

```json
{
  "success": true,
  "message": "Request processed successfully",
  "data": {},
  "meta": null,
  "timestamp": "2026-12-07T17:00:00.000Z"
}
```

### Error Response

```json
{
  "success": false,
  "message": "Human-readable error summary",
  "data": null,
  "error": {
    "code": "VALIDATION_ERROR",
    "details": []
  },
  "timestamp": "2026-12-07T17:00:00.000Z"
}
```

## Authentication & User Endpoints (Backend `/api/v1`)

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public (Rate-limited) | Register `buyer` or `owner` account |
| `POST` | `/api/v1/auth/login` | Public (Rate-limited) | Authenticate & issue JWT + HTTP-only cookie |
| `POST` | `/api/v1/auth/logout` | Authenticated | Revoke active JWT in MongoDB & clear cookie |
| `GET` | `/api/v1/auth/me` | Authenticated | Get currently authenticated user |
| `GET` | `/api/v1/users/me` | Authenticated | Get current user profile |
| `PATCH` | `/api/v1/users/me` | Authenticated | Update current user profile |
| `PATCH` | `/api/v1/users/me/password` | Authenticated | Change password & invalidate prior token |
| `GET` | `/api/v1/users` | Admin only | List users with pagination/search |
| `PATCH` | `/api/v1/users/:id/status` | Admin only | Activate or suspend user account |
| `PATCH` | `/api/v1/users/:id/role` | Admin only | Change user role |
| `POST` | `/api/v1/listings/upload-images` | Owner / Admin | Upload up to 10 property images to Cloudinary |
| `POST` | `/api/v1/listings` | Owner / Admin | Create property listing (`pending` for owners) |
| `GET` | `/api/v1/listings` | Public | Browse/search approved & active listings with filters |
| `GET` | `/api/v1/listings/my` | Owner / Admin | List caller's own property listings |
| `GET` | `/api/v1/listings/:id/similar` | Public | Retrieve similar approved & active listings |
| `GET` | `/api/v1/listings/:id` | Public (approved+active) / Owner / Admin | Get listing details |
| `PATCH` | `/api/v1/listings/:id` | Listing Owner / Admin | Update listing & append version snapshot |
| `DELETE` | `/api/v1/listings/:id` | Listing Owner / Admin | Delete listing & Cloudinary assets |

## Health Check Endpoints

| Service | Endpoint | Purpose |
| --- | --- | --- |
| Backend | `GET /health` | Lightweight liveness check |
| Backend | `GET /api/v1/health` | Backend + MongoDB readiness check |
| Backend | `GET /api/v1/health/system` | End-to-end check including MongoDB & AI Service |
| AI Service | `GET /health` | Lightweight liveness check |
| AI Service | `GET /api/v1/health` | AI capabilities & model configuration status |
