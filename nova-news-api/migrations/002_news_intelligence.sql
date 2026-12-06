CREATE TABLE news_stories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  headline TEXT NOT NULL,
  category VARCHAR(50) NOT NULL,
  terms TEXT[] NOT NULL DEFAULT '{}',
  first_published_at TIMESTAMPTZ NOT NULL,
  last_published_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX news_stories_recent_idx ON news_stories (category, last_published_at DESC);

ALTER TABLE articles DROP CONSTRAINT articles_category_check;
ALTER TABLE articles ADD CONSTRAINT articles_category_check CHECK (
  category IN ('politics', 'business', 'tech', 'science', 'health', 'sports', 'entertainment', 'world', 'africa', 'nigeria', 'education', 'security')
);
ALTER TABLE articles
  ADD COLUMN canonical_source_url TEXT,
  ADD COLUMN provider TEXT,
  ADD COLUMN country CHAR(2),
  ADD COLUMN story_id UUID REFERENCES news_stories(id),
  ADD COLUMN topics TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN is_editors_pick BOOLEAN NOT NULL DEFAULT FALSE;

CREATE UNIQUE INDEX articles_canonical_source_idx ON articles (canonical_source_url);
CREATE INDEX articles_story_idx ON articles (story_id, published_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX articles_country_idx ON articles (country, published_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX articles_topics_idx ON articles USING GIN (topics);
CREATE INDEX articles_discovery_idx ON articles (published_at DESC, id)
  WHERE deleted_at IS NULL AND source_url IS NOT NULL AND source IS NOT NULL;

CREATE TABLE news_provider_status (
  provider TEXT PRIMARY KEY,
  last_attempt TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_success TIMESTAMPTZ,
  healthy BOOLEAN NOT NULL,
  article_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE news_preferences (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  categories TEXT[] NOT NULL DEFAULT '{}',
  topics TEXT[] NOT NULL DEFAULT '{}',
  breaking_alerts BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE news_alerts (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  story_id UUID NOT NULL REFERENCES news_stories(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, story_id)
);

ALTER TABLE news_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE news_preferences FORCE ROW LEVEL SECURITY;
ALTER TABLE news_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE news_alerts FORCE ROW LEVEL SECURITY;

CREATE POLICY own_news_preferences ON news_preferences
  USING (user_id::text = current_setting('nova.user_id', true));
CREATE POLICY own_news_alerts ON news_alerts
  USING (user_id::text = current_setting('nova.user_id', true));

ALTER TABLE articles ADD COLUMN news_categories TEXT[] NOT NULL DEFAULT '{}';
CREATE INDEX articles_news_categories_idx ON articles USING GIN (news_categories);

CREATE POLICY worker_news_preferences ON news_preferences FOR SELECT
  USING (current_setting('nova.worker', true) = 'on');
CREATE POLICY worker_news_alerts ON news_alerts FOR INSERT
  WITH CHECK (current_setting('nova.worker', true) = 'on');
