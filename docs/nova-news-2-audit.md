# Nova News 2.0 audit and implementation plan

## Baseline

The repository starts at d07a4bc. React 18, Vite 5, React Router, TanStack Query, Tailwind, and shadcn components provide the browser app. The separate Express API uses PostgreSQL, bcrypt, access JWTs and a refresh cookie. PostgreSQL stores users, articles, bookmarks, reading history, subscriptions, payments, referrals, and tier pricing. GitHub Actions builds and lints the frontend, checks API syntax, and checks its Docker build on main.

| Area | Current behavior |
| --- | --- |
| Discovery | Home, region, search, and article routes use an in-memory fixture. The API separately offers feed, search, trending, and article detail over PostgreSQL. The local health and seeded article feed checks pass. |
| Accounts | Login and registration currently create browser-only identities; an email containing “admin” receives the demo admin UI. Express already implements password verification and admin authorization. Its refresh endpoint reads req.cookies but the application never populates it. |
| Personalisation | Bookmarks are pre-filled, in-memory state; reading history and dashboard recommendations are fixtures. The API already has user-scoped bookmark and history routes. Profile changes are local simulation. |
| Commercial and editorial | Pricing, simulated checkout, billing, referrals, and admin views have UI routes. Several display sample rows or alter local state. The API has workflows for these, but the payment providers and password-reset delivery require separate configuration and validation. |
| Supabase | The generated types cover a gallery (profiles, likes, comments, cart items, admin users). Only the unused ImageGallery/ImageCard chain references the client. No checked-in SQL or RLS policies establish a Nova News Supabase schema or user migration. |
| Shared UI | Header, footer, ArticleCard/ArticleFeed, layouts, and shadcn primitives are reusable. Public pages duplicate browse and filtering rules and import fixtures directly. All pages are eagerly imported; the baseline build emits a 1.09 MB primary JavaScript chunk. |
| Data quality | There is no collection job, provider freshness state, grouping, attribution enforcement for external links, or production search/filter catalog. The seed is for development. Articles are restricted to five categories and Nigerian regions. |
| Security | The public frontend trusts demo sessions and simulates taking payment data. PostgreSQL routes authorize private data at the API. Hosted database TLS verification needs review before a production deployment. Existing tracked frontend environment settings should be reviewed and moved to deployment configuration. |

## Reference repositories

- **Open News** (fc98ac0). Its RSS, Google News and DuckDuckGo engines separate discovery from extraction. Its processing modules keep exact URL deduplication separate from related-story grouping. Adopt that pipeline and keep source attribution through every stage. Nova can use the existing Node runtime because the collector and its primary store already share it.
- **Google News Scraper by Oxylabs** (0037d63). This example fetches a Google News topic, manages consent, and parses results into an article model for CSV. Nova will use the contract as a reference for an optional HTTP provider and keep the paid Oxylabs API isolated behind credentials. The free adapters must stand on their own.
- **OSIRIS** (d00e091). Its scheduler, cache-first serving helper, durable snapshots, and stale-status headers show how to serve persisted results during provider outages. In Nova, PostgreSQL is the durable store and response caching starts with short public cache headers. Add Redis if real deployment traffic demonstrates a need for shared hot caching or distributed limits.

## Implementation sequence and risks

1. Add a forward-only migration to the existing schema and a separate collector process. Normalize URLs and metadata, retain publisher links, reject unsafe discovery URLs, and mark only source-backed news as live. Test provider failures, repeated ingest, and grouping before connecting the UI.
2. Read the persisted catalog through Express. Connect the existing React routes to production APIs and keep attribution, recovery states, pagination, and mobile layout visible. Public view requests never call the collectors.
3. Connect the browser to Express sessions and user-scoped saved articles and history. Keep existing PostgreSQL identities and keys. Verify that another account cannot read or mutate a user’s private records. A Supabase migration would require evidence of the deployment state, schema and identity mapping.
4. Add story-level summaries, perspectives, trending topics, Ask Nova, preferences, recommendations and deduplicated in-app alerts. Establish context and citations before enabling an optional language-model provider. Durable behavior and source disclosure are required regardless of model availability.
5. Validate the public and authenticated journeys, metadata and sitemap, deployment steps, secret handling, provider reachability, and remaining external dependencies.

Publisher extraction is opt-in per host and must respect terms and robots rules. External metadata is plain text, capped in size, and treated as untrusted content by the intelligence layer. Headline similarity can group unrelated stories; use a short time window, category and overlapping distinctive terms. An aggregator link can differ from the original publisher URL, so keep both where the source provides them and label discovery links accurately. Account migrations must preserve existing users and leave the unrelated hosted Supabase project alone.

## Implementation record

| Area | Main changes |
| --- | --- |
| Persistence | `002_news_intelligence.sql` adds provider freshness, story membership, source deduplication, categories, country, interests, and alerts. `003_refresh_sessions.sql` adds revocable refresh sessions. Both build on the existing schema. |
| Collection | `nova-news-api/news/{providers,model,collector,worker}.js` implement the provider adapters, bounded extraction, canonicalization, story matching, and collection schedule. |
| APIs | `routes/news.js`, `routes/news-account.js`, `news/intelligence.js`, and `news/seo.js` provide discovery, source comparisons, private account features, article summaries, and metadata. The existing article, auth, user, admin, and billing routes were connected to the updated frontend. |
| Newsroom | `src/pages/{Index,Search,ByState,Article,Story,AskNova}.tsx`, `src/lib/news.ts`, shared news components, and `src/news.css` implement live data routes, recovery states, attribution and responsive layouts. |
| Accounts | The auth and bookmark contexts and dashboard pages use the existing server identities and stored records. Fixture-driven administration and checkout were replaced with API-backed controls. |
| Validation | `nova-news-api/test` covers worker and API paths. `tests/news-browser.test.cjs` exercises the built frontend with desktop and mobile Chromium. CI now runs the backend suite against PostgreSQL. |
