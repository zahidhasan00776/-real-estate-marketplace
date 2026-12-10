# MongoDB Atlas and Cloudinary setup

The Express API loads `backend/.env` through `backend/src/config/env.js`. Keep real values in that ignored file or in the hosting provider's secret store. Do not paste credentials into source files, screenshots, tickets, or terminal commands that print the URI.

## MongoDB Atlas

Set `MONGODB_URI` to the Atlas driver's `mongodb+srv://` connection string. Replace the username, password, and cluster host with the values Atlas provides. URL-encode reserved characters in the database password. Use a least-privilege database user and choose the intended database name in the URI path. If the URI omits a database path, the backend uses `MONGODB_DATABASE` or defaults to `real_estate_marketplace`. Express validates that a URI is present and exits before opening a port if Mongoose cannot connect. Connection errors log only the error class and code.

If Node's default SRV resolver fails, the backend retries Atlas SRV resolution with `MONGODB_DNS_FALLBACK_SERVERS` (default `1.1.1.1,8.8.8.8`). The Windows `nodemon.json` also enables Node's system certificate store, which may be needed when the machine's trusted CA store differs from Node's bundled CA set. TLS certificate verification remains enabled.

From PowerShell, extract only the hostname (not username/password) from the backend environment file and query its SRV and address records:

```powershell
Set-Location backend
$atlasHost = node -e 'require("dotenv").config(); try { console.log(new URL(process.env.MONGODB_URI).hostname) } catch { process.exit(2) }'
nslookup -type=SRV "_mongodb._tcp.$atlasHost"
nslookup $atlasHost
Resolve-DnsName "_mongodb._tcp.$atlasHost" -Type SRV
Resolve-DnsName "_mongodb._tcp.$atlasHost" -Type SRV -Server 1.1.1.1
Resolve-DnsName "_mongodb._tcp.$atlasHost" -Type SRV -Server 8.8.8.8
node -e 'require("dotenv").config(); const dns=require("dns"); const h=new URL(process.env.MONGODB_URI).hostname; console.log("Resolvers:",dns.getServers()); dns.resolveSrv("_mongodb._tcp."+h,(e,r)=>console.log(e?{code:e.code}:{count:r.length,records:r.map(x=>({host:x.name,port:x.port}))}));'
```

If the default resolver fails but a public resolver succeeds, check the active Windows adapter's DNS settings in **Settings → Network & internet → (Wi-Fi or Ethernet) → DNS server assignment**. You can temporarily compare with Cloudflare `1.1.1.1` / `1.0.0.1` or Google `8.8.8.8` / `8.8.4.4`; coordinate persistent network changes with the network administrator. After a DNS configuration change, run `ipconfig /flushdns` and repeat the SRV lookup. Do not flush the cache when there is no valid Atlas host to test.

If DNS resolves but Mongoose cannot connect, check Atlas cluster state, Atlas **Network Access** allowlist, outbound TCP 27017, database-user authentication database/permissions, and special-character encoding in the password. A successful DNS lookup alone does not prove Atlas permits the client.

Run the full database read/write/delete and DNS checks with:

```powershell
Set-Location backend
npm run verify:integrations
```

The script creates a uniquely named temporary record in `_integration_checks` and deletes it in a `finally` cleanup. Run it against a development database, not production.

## Cloudinary

Configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` only in `backend/.env` or the hosting provider's secret store. Express applies secure, automatic quality/format transformations and uploads to `real-estate-marketplace/properties`. It accepts JPEG, PNG, and WebP, at most 10 files per request and 5 MiB per file. The API validates both the declared MIME type and the file signature.

The upload route requires an owner/admin JWT. Each uploaded public ID is recorded for that account; listing create/update rejects unowned uploaded IDs. Remove an unused upload with `DELETE /api/v1/listings/upload-images/:assetId`. When Cloudinary deletion fails during listing changes or deletion, failed public IDs are stored in `AssetCleanupTask` before the associated listing/image records are changed. Retry tasks with `npm run cleanup:cloudinary` after service connectivity returns. That command also removes unattached uploads older than 24 hours.

The integration verifier calls Cloudinary's ping API, uploads one image, uploads multiple images, confirms an invalid image is rejected, and deletes the test assets. It logs statuses only; it does not log API keys or signatures.
