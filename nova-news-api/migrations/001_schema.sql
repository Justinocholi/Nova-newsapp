-- ============================================================
-- Nova News — Complete Database Schema
-- Migration: 001_schema.sql
-- ============================================================

-- Enable uuid generation (PostgreSQL 13+ ships pgcrypto by default on most hosts)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── USERS ──────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS users (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email                       VARCHAR(255) UNIQUE NOT NULL,
  phone                       VARCHAR(20),
  password_hash               TEXT NOT NULL,
  first_name                  VARCHAR(100),
  last_name                   VARCHAR(100),
  profile_image_url           TEXT,
  role                        VARCHAR(20) NOT NULL DEFAULT 'user'
                                CHECK (role IN ('user', 'admin')),
  tier                        VARCHAR(20) NOT NULL DEFAULT 'free'
                                CHECK (tier IN ('free', 'bronze', 'silver', 'gold')),
  subscription_status         VARCHAR(20) NOT NULL DEFAULT 'inactive'
                                CHECK (subscription_status IN ('active', 'inactive', 'cancelled', 'past_due')),
  subscription_end_date       TIMESTAMP,
  referral_code               VARCHAR(20) UNIQUE NOT NULL,
  referral_earnings_this_month NUMERIC(12, 2) NOT NULL DEFAULT 0,
  referral_earnings_lifetime   NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_referrals             INT NOT NULL DEFAULT 0,
  -- Password reset
  password_reset_token        TEXT,
  password_reset_expires      TIMESTAMP,
  -- Soft delete
  deleted_at                  TIMESTAMP,
  created_at                  TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email        ON users (email);
CREATE INDEX IF NOT EXISTS idx_users_referral_code ON users (referral_code);
CREATE INDEX IF NOT EXISTS idx_users_tier          ON users (tier);
CREATE INDEX IF NOT EXISTS idx_users_deleted_at    ON users (deleted_at);

-- ─── SUBSCRIPTIONS ──────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS subscriptions (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tier                   VARCHAR(20) NOT NULL CHECK (tier IN ('free', 'bronze', 'silver', 'gold')),
  status                 VARCHAR(20) NOT NULL DEFAULT 'active'
                           CHECK (status IN ('active', 'inactive', 'cancelled', 'past_due')),
  start_date             TIMESTAMP NOT NULL DEFAULT NOW(),
  end_date               TIMESTAMP,
  payment_method         VARCHAR(50),   -- 'stripe', 'flutterwave', 'manual'
  stripe_subscription_id TEXT,
  renewal_date           TIMESTAMP,
  auto_renew             BOOLEAN NOT NULL DEFAULT TRUE,
  created_at             TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions (user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status  ON subscriptions (status);

-- ─── TIER PRICING ───────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS tier_pricing (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tier           VARCHAR(20) UNIQUE NOT NULL CHECK (tier IN ('free', 'bronze', 'silver', 'gold')),
  name           VARCHAR(100) NOT NULL,
  price_naira    NUMERIC(12, 2) NOT NULL DEFAULT 0,
  price_usd      NUMERIC(10, 2) NOT NULL DEFAULT 0,
  billing_period VARCHAR(20) NOT NULL DEFAULT 'monthly', -- 'monthly', 'yearly', 'free'
  features       JSONB NOT NULL DEFAULT '[]',
  created_at     TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Seed tier pricing data
INSERT INTO tier_pricing (tier, name, price_naira, price_usd, billing_period, features)
VALUES
  (
    'free',
    'Free',
    0,
    0,
    'free',
    '["Access to free articles", "Breaking news alerts", "5 articles per day", "Basic search"]'::jsonb
  ),
  (
    'bronze',
    'Bronze',
    299,
    0.19,
    'monthly',
    '["All Free features", "30 premium articles per month", "State-specific news", "Ad-free experience", "Email newsletter"]'::jsonb
  ),
  (
    'silver',
    'Silver',
    699,
    0.44,
    'monthly',
    '["All Bronze features", "Unlimited premium articles", "Download articles offline", "Priority customer support", "Exclusive investigative reports", "Weekly digest email"]'::jsonb
  ),
  (
    'gold',
    'Gold',
    1499,
    0.95,
    'monthly',
    '["All Silver features", "Early access to breaking news", "Exclusive analyst commentary", "1-on-1 journalist Q&A access", "Ad-free across all devices", "Family sharing (up to 4 accounts)", "Monthly print digest (Lagos & Abuja)"]'::jsonb
  )
ON CONFLICT (tier) DO UPDATE
  SET name           = EXCLUDED.name,
      price_naira    = EXCLUDED.price_naira,
      price_usd      = EXCLUDED.price_usd,
      billing_period = EXCLUDED.billing_period,
      features       = EXCLUDED.features,
      updated_at     = NOW();

-- ─── ARTICLES ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS articles (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title        TEXT NOT NULL,
  slug         VARCHAR(512) UNIQUE NOT NULL,
  content      TEXT NOT NULL,
  excerpt      TEXT,
  image_url    TEXT,
  source       VARCHAR(255),
  source_url   TEXT,
  category     VARCHAR(50) NOT NULL
                 CHECK (category IN ('politics', 'tech', 'sports', 'business', 'entertainment')),
  state        VARCHAR(50) NOT NULL DEFAULT 'national'
                 CHECK (state IN ('lagos', 'kano', 'abuja', 'rivers', 'national')),
  author_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  published_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMP NOT NULL DEFAULT NOW(),
  view_count   INT NOT NULL DEFAULT 0,
  is_premium   BOOLEAN NOT NULL DEFAULT FALSE,
  is_breaking  BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at   TIMESTAMP,
  created_at   TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Index for common query patterns
CREATE INDEX IF NOT EXISTS idx_articles_published_at  ON articles (published_at DESC);
CREATE INDEX IF NOT EXISTS idx_articles_category      ON articles (category);
CREATE INDEX IF NOT EXISTS idx_articles_state         ON articles (state);
CREATE INDEX IF NOT EXISTS idx_articles_is_premium    ON articles (is_premium);
CREATE INDEX IF NOT EXISTS idx_articles_is_breaking   ON articles (is_breaking);
CREATE INDEX IF NOT EXISTS idx_articles_deleted_at    ON articles (deleted_at);
CREATE INDEX IF NOT EXISTS idx_articles_view_count    ON articles (view_count DESC);

-- Full-text search index on title, excerpt, and content
CREATE INDEX IF NOT EXISTS idx_articles_fts ON articles
  USING GIN (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(excerpt, '') || ' ' || coalesce(content, '')));

-- ─── REFERRALS ──────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS referrals (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referred_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referral_tier    VARCHAR(20),          -- tier the referred user subscribed to
  status           VARCHAR(20) NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'confirmed', 'paid', 'cancelled')),
  commission_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  created_at       TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (referrer_id, referred_user_id)
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer_id ON referrals (referrer_id);
CREATE INDEX IF NOT EXISTS idx_referrals_status      ON referrals (status);

-- ─── PAYMENTS ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS payments (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subscription_id       UUID REFERENCES subscriptions(id) ON DELETE SET NULL,
  amount_naira          NUMERIC(12, 2) NOT NULL DEFAULT 0,
  amount_usd            NUMERIC(10, 2) NOT NULL DEFAULT 0,
  payment_method        VARCHAR(50),  -- 'stripe', 'flutterwave'
  status                VARCHAR(20) NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending', 'completed', 'failed', 'refunded')),
  stripe_transaction_id TEXT,
  created_at            TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_user_id ON payments (user_id);
CREATE INDEX IF NOT EXISTS idx_payments_status  ON payments (status);

-- ─── BOOKMARKS ──────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS bookmarks (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  article_id UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, article_id)
);

CREATE INDEX IF NOT EXISTS idx_bookmarks_user_id    ON bookmarks (user_id);
CREATE INDEX IF NOT EXISTS idx_bookmarks_article_id ON bookmarks (article_id);

-- ─── READING HISTORY ────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS reading_history (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  article_id            UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  read_at               TIMESTAMP NOT NULL DEFAULT NOW(),
  read_duration_seconds INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_reading_history_user_id    ON reading_history (user_id);
CREATE INDEX IF NOT EXISTS idx_reading_history_article_id ON reading_history (article_id);
CREATE INDEX IF NOT EXISTS idx_reading_history_read_at    ON reading_history (read_at DESC);
