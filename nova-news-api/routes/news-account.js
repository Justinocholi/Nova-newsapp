'use strict';

const express = require('express');
const pool = require('../db/pool');
const { authenticate } = require('../middleware/auth');
const { CATEGORIES } = require('../news/model');
const { safeSources } = require('./news');

const router = express.Router();
router.use(authenticate, (_, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

function owned(handler) {
  return (req, res, next) => pool.withTransaction(async client => {
    await client.query("SELECT set_config('nova.user_id', $1, true)", [req.user.id]);
    return handler(req, client);
  }).then(({ body, status = 200 }) => res.status(status).json(body)).catch(next);
}

const defaults = { categories: [], topics: [], breaking_alerts: false };

router.get('/preferences', owned(async (req, client) => {
  const { rows: [row] } = await client.query(
    'SELECT categories, topics, breaking_alerts FROM news_preferences WHERE user_id = $1', [req.user.id]
  );
  return { body: row ?? defaults };
}));

router.put('/preferences', owned(async (req, client) => {
  const { categories, topics, breaking_alerts: alerts } = req.body || {};
  if (!Array.isArray(categories) || categories.length > CATEGORIES.length ||
      categories.some(value => !CATEGORIES.includes(value)) ||
      !Array.isArray(topics) || topics.length > 20 ||
      topics.some(value => typeof value !== 'string' || !/^[\p{L}\p{N}]{1,48}$/u.test(value)) ||
      typeof alerts !== 'boolean') {
    return { status: 400, body: { error: 'Invalid news preferences. Follow up to 20 single-word topics.' } };
  }
  const { rows: [row] } = await client.query(`
    INSERT INTO news_preferences (user_id, categories, topics, breaking_alerts) VALUES ($1, $2, $3, $4)
    ON CONFLICT (user_id) DO UPDATE SET categories = excluded.categories, topics = excluded.topics,
      breaking_alerts = excluded.breaking_alerts RETURNING categories, topics, breaking_alerts
  `, [req.user.id, [...new Set(categories)], [...new Set(topics.map(value => value.toLowerCase()))], alerts]);
  return { body: row };
}));

router.get('/recommendations', owned(async (req, client) => {
  const { rows } = await client.query(`
    WITH profile AS (
      SELECT COALESCE(p.categories, '{}') AS categories, COALESCE(p.topics, '{}') AS topics,
        ARRAY(SELECT a.category FROM reading_history rh JOIN articles a ON a.id = rh.article_id
          WHERE rh.user_id = $1 ORDER BY rh.read_at DESC LIMIT 20) AS history
      FROM users u LEFT JOIN news_preferences p ON p.user_id = u.id WHERE u.id = $1
    ), candidates AS (
      SELECT a.id, a.title, a.slug, a.excerpt, a.source, a.source_url, a.image_url, a.category,
        a.state, a.published_at, a.story_id, a.view_count, a.is_breaking, a.is_premium,
        row_number() OVER (PARTITION BY coalesce(a.story_id, a.id) ORDER BY a.published_at DESC, a.id) AS position,
        CASE WHEN a.category = ANY(p.categories) OR a.news_categories && p.categories THEN 3 ELSE 0 END
        + CASE WHEN a.topics && p.topics THEN 3 ELSE 0 END
        + CASE WHEN a.category = ANY(p.history) THEN 1 ELSE 0 END AS score
      FROM articles a CROSS JOIN profile p WHERE ${safeSources}
        AND a.published_at >= now() - interval '14 days'
        AND NOT EXISTS (SELECT 1 FROM reading_history rh WHERE rh.user_id = $1 AND rh.article_id = a.id)
    )
    SELECT * FROM candidates WHERE position = 1 AND score > 0 ORDER BY score DESC, published_at DESC, id LIMIT 12
  `, [req.user.id]);
  return { body: { articles: rows } };
}));

router.get('/alerts', owned(async (req, client) => {
  const { rows } = await client.query(`
    SELECT a.story_id, a.created_at, a.read_at, s.headline
    FROM news_alerts a JOIN news_stories s ON s.id = a.story_id
    WHERE a.user_id = $1 ORDER BY a.created_at DESC LIMIT 50
  `, [req.user.id]);
  return { body: { alerts: rows } };
}));

router.post('/alerts/read', owned(async (req, client) => {
  await client.query('UPDATE news_alerts SET read_at = now() WHERE user_id = $1 AND read_at IS NULL', [req.user.id]);
  return { body: { ok: true } };
}));

module.exports = router;
