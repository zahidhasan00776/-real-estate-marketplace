# Database schema

MongoDB collections are defined by Mongoose schemas in `backend/src/models`. Mongoose creates indexes from these declarations; make sure the production MongoDB user can create indexes during initial model startup or pre-create the documented indexes.

| Collection / model | Main data | Relationships and constraints |
| --- | --- | --- |
| `User` | Name, unique lowercase email, bcrypt password hash, role, contact/profile fields, preferences, active/verified flags, login timestamps | Roles are `buyer`, `owner`, `admin`. Password is excluded from queries/JSON unless explicitly selected. |
| `PropertyListing` | Title/slug, description, owner, sale/rent, property category, BDT price, property details, amenities, address, GeoJSON point, images, moderation state, AI review flags/versions | Owner references `User`; public search only returns approved and active records. Geo coordinates are `[longitude, latitude]`; 2dsphere, text, and filter indexes are declared. AI review fields are removed from ordinary JSON output. |
| `Favourite` | Buyer and listing references | Unique buyer/listing pair. |
| `SavedSearch` | Buyer, user label, serialized search filters | Scoped to the owning buyer. |
| `Inquiry` | Listing, sender, recipient, subject, messages, status, visit date, last-message timestamp | Each message contains sender, body, sent/read times. Access is scoped to sender/recipient. |
| `ListingVersion` | Listing, version number, editor, source, change summary, listing snapshot | Records owner/admin listing edits. |
| `ModerationRecord` | Target type/model/id, moderator, action, reason, notes, prior/new status, AI flags | Records listing moderation, user changes, and catalog changes; AI flags do not mutate moderation state. |
| `PropertyTaxonomy` | Type, amenity, neighborhood tag or feature name/slug, description, sort order, active state | Unique `(kind, slug)` index; archiving preserves references. |
| `RevokedToken` | JWT ID, user, expiry | TTL index removes expired revocation records. |
| `ContactMessage` | Name, email, subject, message | Public submissions are validated and rate-limited. |
| `PropertyImageAsset` | Cloudinary URL/public ID, uploader, optional attached listing | Image public IDs can only be attached by the account that uploaded them; unattached uploads are eligible for cleanup after 24 hours. |
| `AssetCleanupTask` | Cloudinary public IDs, listing, reason, attempts, status, last safe error code | Durable retry queue for failed Cloudinary deletes; retried with `npm run cleanup:cloudinary`. |

Money is represented as a numeric `price.amount` in `BDT` plus a negotiability flag. Property area is stored in square feet. Geographic fields include address text plus GeoJSON coordinates. Image records store an HTTPS URL and optional Cloudinary public ID.

## Access boundaries

- Public listing APIs expose approved/active listings and a restricted owner projection (`name`, agency) only. Emails, phone numbers, password fields, and internal AI review metadata are not included in public listing payloads.
- Owners can read/change their own listings and inquiries; administrators can moderate across owners.
- Buyer favourites/searches and inquiry threads are scoped to the authenticated user.
- Admin dashboard, user directory, moderation history, taxonomy management, and review queues require the admin role.
