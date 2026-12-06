# Nova News

Nova News is a React newsroom backed by Express and PostgreSQL. A separate background worker collects publisher metadata. The web API reads previously collected coverage from PostgreSQL, including when providers are offline.

[Repository audit and implementation plan](docs/nova-news-2-audit.md) · [API reference](nova-news-api/README.md)

## Local development

Use Node.js 20.12+ and PostgreSQL 16. Node.js 24 supports native environment-proxy handling in managed environments.

```sh
npm ci
npm --prefix nova-news-api ci
cp nova-news-api/.env.example nova-news-api/.env
```

Create a local PostgreSQL database. Set `DATABASE_URL`, `JWT_SECRET`, and `JWT_REFRESH_SECRET` in the ignored backend environment file. Generate two distinct random secrets with `openssl rand -hex 32`. Use `FRONTEND_URL=http://localhost:8080` and `PORT=5000` for the commands below.

```sh
npm --prefix nova-news-api run migrate
npm --prefix nova-news-api run dev
```

In two other terminals, run these commands.

```sh
npm run dev -- --host 0.0.0.0 --port 8080 --strictPort
npm --prefix nova-news-api run news:worker
```

Vite forwards `/api` and `/sitemap.xml` to the local API. Set `NOVA_API_TARGET` to change the development proxy target. `VITE_API_URL` can override the browser API base when necessary. The worker includes public Nigeria, World, and Technology feeds that require no API key. A one-off collection is available with `npm --prefix nova-news-api run news:collect`. It exits nonzero when no provider produces usable articles.

The existing `npm run seed` script is available for legacy API development. It creates a default admin and artificial articles. Skip it on shared or production databases. The public newsroom requires publisher attribution and a source URL, so those seed articles stay out of discovery.

## Deploy

1. Use a durable PostgreSQL deployment, back up the database, and apply `npm --prefix nova-news-api run migrate` before upgrading the running API. Migrations add discovery, preferences, alerts and session tables while retaining the existing user and article IDs. Users with older refresh cookies may need to sign in again.
2. Build the frontend with `npm run build`. Run `npm --prefix nova-news-api start` with the API environment configured. Set `FRONTEND_DIST_DIR` to the absolute path to `dist` to serve both together, including article-specific metadata for crawlers. For separate static hosting, route `/api/*`, `/articles/*`, and `/sitemap.xml` to the API origin for the same behavior, and serve the remaining SPA routes with an `index.html` fallback.
3. Serve HTTPS. Use one public origin for the site and API so the secure, SameSite refresh cookie works natively. Set `FRONTEND_URL` and `PUBLIC_SITE_URL` to the public site origin. If the API is reachable only through controlled reverse proxies, set `TRUST_PROXY_HOPS` to their exact count to apply per-client limits correctly.
4. Run one instance of `npm --prefix nova-news-api run news:worker` under a process supervisor, or schedule `news:collect` externally. Do an initial collection before directing users to discovery. Inspect `/api/news/status`, `/api/news/feed`, and `/sitemap.xml` after the first run.
5. Configure hosting egress for the providers you enable and the external cover images you want to load. Start with the free discovery adapters and any publisher RSS feeds you are authorized to use. Optional integrations can be enabled individually.

The backend Dockerfile can build and run the API image. If the build environment intercepts TLS with a trusted private CA, pass that CA using `docker build --secret id=proxy_ca,src=/path/to/ca.pem -t nova-news-api nova-news-api`. Mount or include the built frontend if that image serves the app. Compose can supply a local PostgreSQL 16 server. The existing Compose Redis service is unnecessary for Nova News 2.0. The public feed uses persisted results and short cache headers with stale revalidation. Configure an HTTP cache or CDN to honor them if your deployment requires shared caching. Authenticated endpoints and intelligence requests should not be cached publicly.

### Vercel public newsroom

The root Vercel deployment includes a same-origin public news function. It reads current headlines from the keyless news providers across all twelve categories and supports browsing, search, and article links without a database. Vercel installs the backend's production dependencies for the shared providers. For a separate Express deployment, set `VITE_API_URL` to its reachable HTTPS API base including `/api`. Account features and analytics require that backend.

After a Vercel deployment, verify that `/api/news/feed?category=nigeria` and `/api/news/feed?category=world` return JSON with attributed articles. The public preview uses its own provider cache and does not read the development database.

## Supabase and user data

The news application uses the existing Express-authenticated PostgreSQL accounts. The checked-in Supabase client and schema types correspond to an unrelated gallery and supply no news schema or policies. You can host the Express database on Supabase PostgreSQL by supplying its server-side PostgreSQL URI and applying the Express migrations. Keep application tables private to the server role. Do not grant Supabase browser roles direct access to those tables. Preferences and alerts use PostgreSQL RLS with transaction-local user context. The worker runs under trusted server-side credentials and sets a transaction-local flag for generating alerts.

## Verify

```sh
npm run lint
npx --no-install tsc --noEmit -p tsconfig.app.json
npm run build
npm --prefix nova-news-api test
```

The API integration test requires `TEST_DATABASE_URL` pointing to a fresh, disposable database named `nova_test_*`. It migrates that database and writes isolated test data. To run the Chromium journey, serve the built app on a local API connected to the same fixture database, then run `NOVA_BROWSER_URL=http://localhost:5051 NOVA_CHROMIUM=/usr/bin/chromium npm run test:browser`. Playwright uses the supplied Chromium executable. The browser test registers its own user and blocks requests outside the local test origin.

See the [API reference](nova-news-api/README.md) for environment variables, provider setup, and troubleshooting.
