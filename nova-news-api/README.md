# Nova News API

Backend REST API for **Nova News** — a Nigerian subscription-based news platform. Built with Node.js, Express, and PostgreSQL.

---

## Prerequisites

- Node.js 20+
- PostgreSQL 16+
- npm 9+
- (Optional) Docker & Docker Compose for containerised setup
- (Optional) Stripe account for payments

---

## Quick Start

### 1. Clone & Install

```bash
cd nova-news-api
npm install
```

### 2. Environment Setup

```bash
cp .env.example .env
```

Edit `.env` and fill in your values:

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret for signing access tokens (min 32 chars) |
| `JWT_REFRESH_SECRET` | Secret for signing refresh tokens (min 32 chars) |
| `STRIPE_SECRET_KEY` | Stripe secret key (`sk_test_...`) |
| `STRIPE_PUBLISHABLE_KEY` | Stripe publishable key (`pk_test_...`) |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook endpoint secret (`whsec_...`) |
| `FLUTTERWAVE_SECRET_KEY` | Flutterwave secret key |
| `SENDGRID_API_KEY` | SendGrid API key |
| `SENDGRID_FROM_EMAIL` | From email for transactional mail |
| `FRONTEND_URL` | Your frontend URL (used for CORS & links) |
| `NODE_ENV` | `development` or `production` |
| `PORT` | API port (default: `5000`) |

### 3. Database Setup

Create the database, then run migrations:

```bash
# Create database (if it doesn't exist)
createdb nova_news

# Run all migrations
npm run migrate

# Seed sample data (50 articles, admin user, tier pricing)
npm run seed
```

Seed creates an admin account:
- **Email:** `admin@novanews.ng`
- **Password:** `Admin@123456`

### 4. Run the Server

```bash
# Development (auto-reload)
npm run dev

# Production
npm start
```

The API will be available at `http://localhost:5000`.

---

## Docker Setup

```bash
# Copy env file
cp .env.example .env

# Build and start all services (API + Postgres + Redis)
docker-compose up --build

# Run migrations inside the container
docker-compose exec api npm run migrate
docker-compose exec api npm run seed
```

---

## API Endpoint Reference

### Health

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | None | Server health check |

---

### Authentication — `/api/auth`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | None | Register new user |
| POST | `/api/auth/login` | None | Login, returns access token + sets refresh cookie |
| POST | `/api/auth/refresh-token` | Cookie | Refresh access token using httpOnly cookie |
| POST | `/api/auth/forgot-password` | None | Request password reset link |
| POST | `/api/auth/reset-password` | None | Reset password with token |
| POST | `/api/auth/logout` | None | Clear refresh token cookie |

**Rate limit:** 5 requests per 15 minutes on all `/api/auth` routes.

#### Register body
```json
{
  "email": "user@example.com",
  "password": "Secret@123",
  "first_name": "Amara",
  "last_name": "Okafor",
  "phone": "+2348012345678",
  "referral_code": "ABCD1234"
}
```

Password requirements: min 8 chars, 1 uppercase, 1 number, 1 special character.

---

### Users — `/api/users` (all require Bearer token)

| Method | Path | Description |
|---|---|---|
| GET | `/api/users/profile` | Get current user profile |
| PUT | `/api/users/profile` | Update first_name, last_name, profile_image_url, phone |
| GET | `/api/users/subscription` | Get subscription details |
| GET | `/api/users/referral-link` | Get referral link and stats |
| GET | `/api/users/referrals` | List referred users with commissions |
| POST | `/api/users/change-password` | Change password |
| GET | `/api/users/bookmarks` | Get bookmarked articles (paginated) |
| POST | `/api/users/bookmarks/:articleId` | Toggle bookmark on/off |
| DELETE | `/api/users/bookmarks/:articleId` | Remove bookmark |
| GET | `/api/users/reading-history` | Get reading history (paginated) |

---

### Articles — `/api/articles`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/articles/feed` | Optional | Paginated feed. Free users: non-premium only |
| GET | `/api/articles/trending` | Optional | Top articles by view count |
| GET | `/api/articles/by-state/:state` | Optional | Articles filtered by state |
| GET | `/api/articles/search` | Optional | Full-text search |
| GET | `/api/articles/:slug` | Optional | Get article (premium truncated for free users) |
| POST | `/api/articles/:id/save` | Required | Bookmark article |

**Valid states:** `lagos`, `kano`, `abuja`, `rivers`, `national`
**Valid categories:** `politics`, `tech`, `sports`, `business`, `entertainment`

#### Feed query params
- `page` (default: 1)
- `limit` (default: 20, max: 50)
- `category`
- `state`

#### Search query params
- `q` — search query (required, min 2 chars)
- `category`
- `date_from` — ISO 8601 date
- `date_to` — ISO 8601 date
- `page`, `limit`

---

### Subscriptions — `/api/subscriptions`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/subscriptions/tiers` | None | List all subscription tiers with pricing |
| POST | `/api/subscriptions/checkout` | Required | Create Stripe Checkout session |
| POST | `/api/subscriptions/upgrade` | Required | Upgrade/change subscription tier |
| POST | `/api/subscriptions/cancel` | Required | Cancel subscription |
| GET | `/api/subscriptions/invoices` | Required | Payment history |

#### Tiers & Pricing (NGN/month)

| Tier | Price |
|---|---|
| Free | ₦0 |
| Bronze | ₦299 |
| Silver | ₦699 |
| Gold | ₦1,499 |

---

### Admin — `/api/admin` (requires admin role)

| Method | Path | Description |
|---|---|---|
| POST | `/api/admin/articles` | Create article |
| GET | `/api/admin/articles` | List all articles (with filters) |
| PUT | `/api/admin/articles/:id` | Update article |
| DELETE | `/api/admin/articles/:id` | Soft delete article |
| GET | `/api/admin/analytics/users` | User analytics |
| GET | `/api/admin/analytics/revenue` | Revenue analytics (MRR, ARR, ARPU) |
| GET | `/api/admin/users` | List users with filters |
| PUT | `/api/admin/users/:id/tier` | Manually change user tier |

---

### Webhooks — `/webhooks`

| Method | Path | Description |
|---|---|---|
| POST | `/webhooks/stripe/events` | Stripe webhook endpoint |
| POST | `/webhooks/flutterwave/events` | Flutterwave webhook endpoint |

Configure your Stripe webhook to point to `https://your-domain.com/webhooks/stripe/events` and listen for:
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.payment_succeeded`
- `invoice.payment_failed`

---

## Response Formats

### Success
```json
{
  "message": "Operation successful.",
  "data": {}
}
```

### Error
```json
{
  "error": "Human-readable error message."
}
```

### Paginated list
```json
{
  "items": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8
  }
}
```

---

## Database Schema

Key tables:

- **users** — accounts, tiers, referrals, subscription status
- **subscriptions** — subscription records linked to users
- **tier_pricing** — plan definitions and prices
- **articles** — news content with category/state/premium flags
- **bookmarks** — user-article saves
- **reading_history** — article read events
- **referrals** — referral tracking and commissions
- **payments** — payment records from Stripe/Flutterwave

---

## Security Features

- Helmet.js HTTP security headers
- CORS restricted to configured `FRONTEND_URL`
- JWT access tokens (15 min expiry) + httpOnly refresh tokens (7 days)
- Global rate limiting: 100 req/min per IP
- Login rate limiting: 5 attempts per 15 min (lockout on failure)
- bcrypt password hashing (12 rounds)
- Stripe webhook signature verification
- Flutterwave HMAC-SHA256 signature verification
- SQL injection prevention via parameterised queries
- Soft deletes for users and articles
- No internal error details exposed to clients
