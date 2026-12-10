# API reference

Base URL: `https://<api-host>/api/v1` (local: `http://localhost:5000/api/v1`). JSON success/error envelopes are described in [API conventions](api-conventions.md). Authenticated Express calls accept `Authorization: Bearer <JWT>`; login/register also set an HTTP-only cookie. The FastAPI service is private and should only be called by Express with `X-Service-API-Key`.

## Health and metadata

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Backend liveness |
| `GET` | `/api/v1/health` | Public | Backend and database status |
| `GET` | `/api/v1/health/system` | Public | Express, MongoDB, AI service, Cloudinary status |
| `GET` | `/api/v1` | Public | API version and route roots |

## Authentication and users

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public, rate-limited | Register as buyer or owner |
| `POST` | `/auth/login` | Public, rate-limited | Issue JWT and cookie |
| `POST` | `/auth/logout` | Authenticated | Revoke current JWT and clear cookie |
| `GET` | `/auth/me` | Authenticated | Current identity |
| `GET` | `/users/me` | Authenticated | Profile |
| `PATCH` | `/users/me` | Authenticated | Update own profile/preferences |
| `PATCH` | `/users/me/password` | Authenticated | Change password and invalidate prior session |
| `GET` | `/users?page=&limit=&role=&search=` | Admin | Search/paginate users |
| `GET` | `/users/:id` | Admin | User details |
| `PATCH` | `/users/:id/status` | Admin | Activate or suspend account (`{ "isActive": false }`) |
| `PATCH` | `/users/:id/role` | Admin | Change role (`buyer`, `owner`, `admin`) |

## Listings and discovery

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/listings` | Public | Search approved/active listings. Filters include `listingType`, `category`, `city`/`location`, price, bedrooms, bathrooms, area, amenities/features, parking, featured, sort, page, and limit. |
| `GET` | `/listings/featured` | Public | Featured listings (falls back to popular approved listings if none are featured) |
| `GET` | `/listings/recent` | Public | Newest approved listings |
| `GET` | `/listings/locations` | Public | Popular city aggregates |
| `GET` | `/listings/categories` | Public | Property-type counts |
| `GET` | `/listings/taxonomies?kind=` | Public | Active catalog for forms/search |
| `GET` | `/listings/:id` | Public for approved listings; owner/admin for private listings | Listing details |
| `GET` | `/listings/:id/similar` | Public | Similar approved listings |
| `GET` | `/listings/my?status=&listingType=` | Owner/admin | Own listings |
| `POST` | `/listings/upload-images` | Owner/admin, rate-limited | Upload JPEG/PNG/WebP images to Cloudinary (max 10 per request, 5 MB each); the resulting public IDs are bound to the uploading account |
| `DELETE` | `/listings/upload-images/:assetId` | Uploading owner/admin, rate-limited | Delete an unassigned image upload owned by the current account |
| `POST` | `/listings` | Owner/admin | Create listing; owner submissions start pending |
| `PATCH` | `/listings/:id` | Owner of listing/admin | Update validated fields and create a version snapshot |
| `DELETE` | `/listings/:id` | Owner of listing/admin | Delete listing and related Cloudinary assets |

Listing creation expects title, description, sale/rent type, price, location address/city, `[longitude, latitude]` coordinates, and optional details, amenities, and HTTPS image URLs. Cloudinary public IDs must belong to the authenticated owner. Unknown update fields are rejected. A failed Cloudinary deletion is queued for retry; run `npm run cleanup:cloudinary` from `backend/` after Cloudinary access is restored.

## Buyer/owner interactions

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/favourites` | Authenticated | Current user's saved properties |
| `POST` | `/favourites` | Authenticated | Save property (`listingId`) |
| `DELETE` | `/favourites/:listingId` | Authenticated | Remove saved property |
| `GET` | `/saved-searches` | Authenticated | Current user's saved searches |
| `POST` | `/saved-searches` | Authenticated | Save a named filter set |
| `DELETE` | `/saved-searches/:id` | Authenticated | Remove saved search |
| `POST` | `/inquiries` | Authenticated buyer | Send owner inquiry |
| `GET` | `/inquiries/sent` | Authenticated | Sent conversations |
| `GET` | `/inquiries/received` | Owner/admin | Received conversations |
| `POST` | `/inquiries/:id/reply` | Authenticated conversation participant | Add a reply |
| `PATCH` | `/inquiries/:id/status` | Authenticated conversation participant | Update conversation status |
| `POST` | `/contact` | Public, rate-limited | Submit a contact message |

## Administrator

All endpoints below require an active admin JWT.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/admin/stats` | User/listing counts, engagement, popular cities, recent activity |
| `GET` | `/admin/listings` | Paginated moderation queue; accepts status, moderation status, listing type, search, AI review flag |
| `PATCH` | `/admin/listings/:id/moderation` | Approve, reject, flag, restore, remove; a reason is required |
| `GET` | `/admin/moderation-records` | Moderation history |
| `GET` | `/admin/taxonomies?kind=` | Catalog administration |
| `POST` | `/admin/taxonomies` | Create property type, amenity, or neighborhood tag |
| `PATCH` | `/admin/taxonomies/:id` | Update catalog item |
| `DELETE` | `/admin/taxonomies/:id` | Archive catalog item |

## AI orchestration (Express)

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/ai/search` | Public, AI rate-limited | Extract reviewable structured search criteria; response indicates conventional fallback when unavailable |
| `POST` | `/ai/semantic-search` | Public, AI rate-limited | Apply approved listing hard filters, then semantic/hybrid ranking; falls back to conventional filters if FastAPI is unavailable |
| `POST` | `/ai/description` | Owner/admin | Generate editable draft using owner-supplied details |
| `POST` | `/ai/explain` | Public | Explain match using criteria and stored approved listing data |
| `POST` | `/ai/price-estimate` | Buyer/owner/admin | Estimate an approved listing by `listingId` |
| `POST` | `/ai/price-estimate/draft` | Owner/admin | Estimate owner-supplied draft data |

FastAPI route shapes are `POST /api/v1/ai/{search,description,explain}` and `POST /api/v1/ml/{semantic-search,price-estimate,evaluate-ranking,assess-listing,train-price-model}`. The private service's health check is `GET /api/v1/health`. AI request bodies are validated with Pydantic; LLM-generated search criteria are schema-validated before use. Every non-health endpoint enforces the service key; do not expose the private AI endpoint directly to browsers.
