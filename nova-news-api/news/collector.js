'use strict';

const { setTimeout: sleep } = require('node:timers/promises');
const pool = require('../db/pool');
const { normalize, similarity } = require('./model');

function selectStory(article, candidates) {
  let match = null;
  let best = 0;
  for (const candidate of candidates) {
    const score = similarity(article.topics, candidate.terms);
    const threshold = candidate.category === article.category ? 0.59 : 0.72;
    if (score >= threshold && score > best) {
      best = score;
      match = candidate;
    }
  }
  return match;
}

async function storeArticle(article) {
  await pool.withTransaction(async client => {
    // Serialize story assignment across any collector instances.
    await client.query('SELECT pg_advisory_xact_lock(861220)');
    const { rows: [existing] } = await client.query(
      'SELECT id FROM articles WHERE canonical_source_url = $1', [article.canonicalSourceUrl]
    );
    if (existing) {
      await client.query(
        `UPDATE articles SET
          news_categories = CASE WHEN $2 = ANY(news_categories) THEN news_categories ELSE array_append(news_categories, $2) END,
          state = CASE WHEN state = 'national' THEN $3 ELSE state END,
          country = coalesce(country, $4::char(2))
        WHERE id = $1 AND (NOT ($2 = ANY(news_categories)) OR (state = 'national' AND $3 <> 'national') OR (country IS NULL AND $4::char(2) IS NOT NULL))`,
        [existing.id, article.category, article.state, article.country]
      );
      return;
    }

    const { rows: candidates } = await client.query(`
      SELECT id, category, terms FROM news_stories
      WHERE first_published_at BETWEEN $1::timestamptz - interval '48 hours' AND $1::timestamptz + interval '48 hours'
        AND terms && $2::text[]
      ORDER BY last_published_at DESC LIMIT 150
    `, [article.publishedAt, article.topics]);

    let story = selectStory(article, candidates);
    if (!story) {
      const result = await client.query(`
        INSERT INTO news_stories (headline, category, terms, first_published_at, last_published_at)
        VALUES ($1, $2, $3, $4, $4) RETURNING id
      `, [article.title, article.category, article.topics, article.publishedAt]);
      story = result.rows[0];
    }

    await client.query(`
      INSERT INTO articles (
        title, slug, content, excerpt, image_url, source, source_url, canonical_source_url,
        category, provider, country, story_id, topics, published_at, news_categories, state
      ) VALUES ($1, $2, '', $3, $12, $4, $5, $14, $6, $7, $8, $9, $10, $11, ARRAY[$6::varchar]::text[], $13)
    `, [
      article.title, article.slug, article.excerpt, article.source, article.sourceUrl,
      article.category, article.provider, article.country, story.id, article.topics,
      article.publishedAt, article.imageUrl, article.state, article.canonicalSourceUrl,
    ]);
    await client.query(`
      UPDATE news_stories SET first_published_at = least(first_published_at, $2),
        last_published_at = greatest(last_published_at, $2) WHERE id = $1
    `, [story.id, article.publishedAt]);
    await flagBreaking(client, story.id);
  });
}

async function flagBreaking(client, storyId) {
  const { rows: [story] } = await client.query(`
    SELECT s.id, s.category, s.terms
    FROM news_stories s JOIN articles a ON a.story_id = s.id AND a.deleted_at IS NULL
    WHERE s.id = $1 AND s.first_published_at >= now() - interval '6 hours'
    GROUP BY s.id HAVING count(DISTINCT lower(a.source)) >= $2
  `, [storyId, Math.max(2, Math.min(10, Number(process.env.NEWS_BREAKING_MIN_SOURCES) || 2))]);
  if (!story) return;
  await client.query('UPDATE articles SET is_breaking = true WHERE story_id = $1 AND NOT is_breaking', [storyId]);
  await client.query("SELECT set_config('nova.worker', 'on', true)");
  await client.query(`
    INSERT INTO news_alerts (user_id, story_id)
    SELECT p.user_id, $1 FROM news_preferences p JOIN users u ON u.id = p.user_id
    WHERE u.deleted_at IS NULL AND p.breaking_alerts AND ($2 = ANY(p.categories) OR p.topics && $3::text[])
    ON CONFLICT DO NOTHING
  `, [storyId, story.category, story.terms]);
}

async function collectProvider(provider, persist, extract, wait) {
  let raw;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      raw = await provider.collect();
      break;
    } catch (error) {
      if (attempt > 0) throw error;
      await wait(800);
    }
  }
  const now = new Date();
  let count = 0;
  for (const item of raw) {
    const candidate = normalize(item, provider.id, now);
    if (!candidate) continue;
    const article = normalize(await extract(item), provider.id, now) || candidate;
    await persist(article);
    count += 1;
  }
  if (raw.length && !count) throw new Error('Provider returned articles without usable metadata');
  return count;
}

async function recordStatus(id, healthy, count) {
  await pool.query(`
    INSERT INTO news_provider_status (provider, healthy, article_count, last_success)
      VALUES ($1, $2, $3, CASE WHEN $2 THEN now() END)
    ON CONFLICT (provider) DO UPDATE SET
      last_attempt = now(), healthy = excluded.healthy,
      article_count = CASE WHEN excluded.healthy THEN excluded.article_count ELSE news_provider_status.article_count END,
      last_success = coalesce(excluded.last_success, news_provider_status.last_success)
  `, [id, healthy, count]);
}

async function collectAll(providers, {
  persist = storeArticle, extract = async item => item, status = recordStatus,
  wait = sleep, log = event => console.log(JSON.stringify(event)),
} = {}) {
  const results = [];
  for (const provider of providers) {
    let count = 0;
    let healthy = false;
    try {
      count = await collectProvider(provider, persist, extract, wait);
      healthy = true;
    } catch (error) {
      log({ event: 'provider_error', provider: provider.id, error: error.message });
    }
    await status(provider.id, healthy, count);
    results.push({ provider: provider.id, healthy, count });
    log({ event: 'provider_collection', provider: provider.id, healthy, count });
  }
  return results;
}

module.exports = { collectAll, selectStory, storeArticle };
