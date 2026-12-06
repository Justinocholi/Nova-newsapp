# Nova News API

Express serves discovery, story timelines, account data and optional intelligence. PostgreSQL 16 is the durable store. Run `npm ci`, supply an ignored `.env`, apply `npm run migrate`, then use `npm run dev` or `npm start`. See the [root README](../README.md) for deployment and tests.

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL URI. Use trusted TLS in production and configure the database CA as required by your host. |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | Distinct random signing keys. Use 32 random bytes or more each. |
| `NODE_ENV`, `PORT` | Runtime mode and API port. Defaults to development behavior and port 5000. |
| `FRONTEND_URL`, `PUBLIC_SITE_URL` | Frontend origin for CORS and account links, and the public origin used in canonical URLs and the sitemap. |
| `FRONTEND_DIST_DIR` | Absolute path to the built Vite frontend when Express serves it. |
| `TRUST_PROXY_HOPS` | Number of trusted reverse proxies in front of Express. Omit for direct access. |
| `NEWS_GOOGLE_ENABLED`, `NEWS_DDG_ENABLED` | Set either to `false` to disable the adapter. Google News uses RSS search. DuckDuckGo uses its news results endpoint and may change upstream. |
| `NEWSDATA_API_KEY`, `NEWSDATA_COUNTRY` | NewsData.io API key and two-letter country filter. Defaults to `ng` (Nigeria). Register the key to enable the adapter. |
| `DEV3TOOLS_NEWS_ENABLED`, `DEV3TOOLS_NEWS_COUNTRY`, `DEV3TOOLS_NEWS_CATEGORIES`, `DEV3TOOLS_NEWS_INCLUDE_ARCHIVE` | Public dev3tools/NewsAPI snapshot configuration. Defaults to US general headlines with a seven-day freshness window. |
| `NEWS_DISCOVERY_QUERY` | Query for Nigeria headlines and the DuckDuckGo and Oxylabs adapters. Defaults to “Nigeria current affairs”. |
| `NEWS_CURRENT_BENCH_ENABLED` | Keyless headlines and topic tags from the public Current Bench snapshot. Set to `false` to disable it. |
| `NEWS_RSS_FEEDS_JSON` | Optional JSON list of feed objects with `id`, `url`, `category`, and optional `country` or `state`. Overrides the built-in feeds when set. Use `[]` to disable direct RSS entirely. |
| `NEWS_EXTRACT_HOSTS` | Comma-separated exact publisher domains you have permission to access for metadata enrichment. Disabled by default. |
| `NEWS_REFRESH_MINUTES` | Worker interval. Default 10, minimum 2. |
| `NEWS_BREAKING_MIN_SOURCES` | Number of distinct credited publishers needed for a breaking story within six hours. Default 2, range 2–10. |
| `OXYLABS_USERNAME`, `OXYLABS_PASSWORD` | Optional paid Web Scraper API credentials. Both are required to register the adapter. |
| `OPENAI_API_KEY`, `NEWS_AI_MODEL` | Optional OpenAI credentials and Chat Completions model ID. Without them, summaries and Ask Nova use extractive source text. |
| `SENDGRID_API_KEY`, `SENDGRID_FROM_EMAIL` | Optional password recovery email configuration. Configure a verified sender. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_BRONZE`, `STRIPE_PRICE_SILVER`, `STRIPE_PRICE_GOLD` | Optional hosted Checkout and webhook configuration. Set these together and verify the Stripe test-mode flow before enabling subscriptions. |
| `FLUTTERWAVE_SECRET_KEY` | Existing optional Flutterwave webhook configuration. |

### NewsData.io

The linked [Free News API comparison](https://github.com/free-news-api/news-api) lists NewsData.io. Nova uses its `/api/1/latest` endpoint as the first provider when `NEWSDATA_API_KEY` is present. The worker requests one page of English-language coverage each cycle and stores the headline, publisher, link, excerpt, and image metadata through the existing deduplication pipeline. Other configured providers continue to run. Set `NEWS_GOOGLE_ENABLED=false` and `NEWS_DDG_ENABLED=false` to disable those adapters if desired.

Keep the key in the worker’s secret configuration and allow HTTPS egress to `newsdata.io`. Set `NEWS_REFRESH_MINUTES` according to your plan’s request allowance. For example, a two-hour interval makes about 12 regular requests a day, plus retries and manual runs. After configuring the worker, run `npm run news:collect` and check the `newsdata` entry in `/api/news/status`. [NewsData.io documentation](https://newsdata.io/documentation)

### dev3tools/NewsAPI

The worker reads the repository's published JSON snapshots from `raw.githubusercontent.com` without an API key. The default feed is `us` / `general`. Supported country codes are `au`, `fr`, `gb`, `in`, `ru`, and `us`. Set `DEV3TOOLS_NEWS_CATEGORIES` to a comma-separated list of `general`, `business`, `entertainment`, `health`, `science`, `sports`, and `technology` as needed. Nigeria coverage is available through NewsData.io.

The published snapshots checked during integration date to 2022. By default, the worker rejects snapshots with no articles published within the last seven days and reports the condition in its logs. Use `DEV3TOOLS_NEWS_INCLUDE_ARCHIVE=true` to import historical articles with their original dates, or `DEV3TOOLS_NEWS_ENABLED=false` to disable the provider. [dev3tools/NewsAPI](https://github.com/dev3tools/NewsAPI)

### Public RSS and Atom feeds

The worker includes keyless technology coverage from the Node.js and Go blogs and the Kubernetes, Rust, and Docker Compose release feeds. The feeds use HTTPS on `nodejs.org`, `go.dev`, and `github.com`. Original publication dates and publisher links appear in the Technology and Latest views. Category desks also use BBC News, BBC Sport, The Guardian, and UN News public feeds. These topic feeds supply headlines and links. Nova also reads the public Current Bench discovery snapshot for Nigeria, World, and other categorized headlines. It keeps the original publisher, headline, publication date, and direct article link, and rejects stale snapshots. [Current Bench](https://github.com/Adura2410/Current-bench-)

Set `NEWS_RSS_FEEDS_JSON` to replace the built-in list. Include any built-in feeds you want to keep in your replacement list. Optional `titlePrefix` can identify a project whose feed uses bare version numbers as titles.

Example feed configuration:

```json
[
  {"id":"bbc-africa","url":"https://feeds.bbci.co.uk/news/world/africa/rss.xml","category":"africa"}
]
```

Only configure trusted HTTPS feeds and authorized extraction hosts. The collector refuses off-list and redirecting requests, checks opted-in publisher robots rules conservatively, extracts a short plain-text description and image metadata, and retains original attribution. It does not crawl or store full external articles. The Google News RSS adapter credits the named publisher and retains a Google News discovery link when RSS does not provide the publisher article URL.

## Discovery and intelligence

| Method and path | Result |
| --- | --- |
| `GET /health` | API process health. |
| `GET /api/news/feed` | Story-deduplicated page. Modes are `latest`, `top`, `trending`, `breaking`, and `editors`. Filters include `q`, `category`, `country` (ISO alpha-2), `state`, `source`, `topic`, `from`, `to`, `page`, and `limit`. Dates use YYYY-MM-DD. |
| `GET /api/news/topics` | Recent topics and publisher and country filters. |
| `GET /api/news/status` | Per-provider attempt, success, and health timestamps. |
| `GET /api/news/stories/:id` | Publisher coverage, source excerpts, timeline, and related articles. |
| `POST /api/news/ask` | Accepts `{ "question": "..." }`. Returns attributed excerpts and an evidence notice. |
| `POST /api/news/summary/:slug` | Short extractive summary of public editorial text or an external publisher excerpt. |
| `GET /api/articles/:slug` | Article detail and takeaways. Authenticated reads are recorded in reading history. |
| `GET /sitemap.xml` | Public attributed article URLs. |

The model, when configured, can select indexed excerpts from the retrieved evidence. The server validates the selected indices and returns source text and references. When the provider fails, the API uses local extraction. It does not present publisher claims as independently verified facts.

## Accounts and administration

- `POST /api/auth/register`, `login`, `refresh-token`, `logout`, `forgot-password`, and `reset-password` manage accounts and sessions. The refresh cookie is HTTP-only and revoked server-side on logout. Password changes revoke refresh sessions.
- `/api/users/profile`, `subscription`, `referral-link`, `referrals`, `bookmarks`, `bookmark-ids`, and `reading-history` require a Bearer token. Save an article idempotently using `POST /api/articles/:id/save` or remove it with `DELETE /api/users/bookmarks/:id`.
- `GET/PUT /api/news-account/preferences`, `GET /api/news-account/recommendations`, `GET /api/news-account/alerts`, and `POST /api/news-account/alerts/read` are scoped to the authenticated user. There is one in-app notification per user and developing story. There is no external push delivery.
- `/api/admin/articles`, `/api/admin/users`, and `/api/admin/analytics/*` require an admin account. `PUT /api/admin/articles/:id/editors-pick` accepts `{ "selected": true }`.
- `GET /api/subscriptions/tiers` exposes plan availability. `POST /api/subscriptions/checkout` and `/upgrade` create hosted Stripe Checkout sessions when configured. `POST /api/subscriptions/cancel` cancels, and `GET /api/subscriptions/invoices` reads payment history.

## Operations and troubleshooting

- An empty newsroom usually means collection has not completed. Run `npm run news:collect` and check the structured per-provider logs, `/api/news/status`, and deployment outbound access. Neither the UI nor the API pulls providers synchronously.
- An unhealthy provider leaves previously collected PostgreSQL rows available. When all sources fail, the homepage reports the outage. HTTP caches can also serve public responses during temporary API errors.
- If an RSS or discovery source changes its format, capture a permitted sample, update that adapter's contract tests, and leave unrelated adapters running. Timeouts and bounded retries isolate slow sources.
- If discovery receives 500 responses after deploy, confirm `npm run migrate` has applied every migration before restarting the API and worker.
- If refresh cookies are missing, verify HTTPS and the same-origin deployment. With an older cookie, sign in again to create a revocable session.
- If email, AI, or checkout is unavailable, verify that the specific service's credentials and egress are configured without echoing the values. The unconfigured service does not block core news reading.
