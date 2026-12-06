'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const pool = require('../db/pool');
const { CATEGORIES, canonicalUrl, terms } = require('../news/model');
const { answerQuestion, extractTakeaways, summarizeArticle } = require('../news/intelligence');

const router = express.Router();
const safeSources = "a.deleted_at IS NULL AND NOT a.is_premium AND a.source IS NOT NULL AND a.source_url LIKE 'https://%'";
const columns = `a.id, a.title, a.slug, a.excerpt, a.image_url, a.source, a.source_url,
  a.category, a.state, a.country, a.published_at, a.view_count, a.is_breaking,
  a.is_premium, a.is_editors_pick, a.story_id, a.topics`;
const MODES = ['latest', 'top', 'trending', 'breaking', 'editors'];
const STATES = ['national', 'lagos', 'abuja', 'kano', 'rivers'];

const publicCache = res => res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=120, stale-if-error=86400');
const forward = handler => (req, res, next) => Promise.resolve(handler(req, res)).catch(next);
const fails = (res, message) => res.status(400).json({ error: message });
const validDate = date => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
};

router.get('/feed', forward(async (req, res) => {
  const { q = '', topic = '', category = '', country = '', state = '', source = '',
    from = '', to = '', mode = 'latest', page = '1', limit = '18' } = req.query;
  if ([q, topic, category, country, state, source, from, to, mode, page, limit].some(value => typeof value !== 'string') ||
      q.length > 160 || source.length > 140 || topic.length > 48 ||
      (category && !CATEGORIES.includes(category)) || (state && !STATES.includes(state)) ||
      (country && !/^[A-Z]{2}$/.test(country)) || !MODES.includes(mode) ||
      (from && !validDate(from)) || (to && !validDate(to)) || (from && to && from > to) ||
      !/^[1-9]\d{0,2}$/.test(page) || !/^[1-9]\d?$/.test(limit) || Number(limit) > 50) {
    return fails(res, 'Invalid discovery filters.');
  }

  const filters = [safeSources];
  const values = [];
  const bind = value => '$' + values.push(value);
  const textVector = "to_tsvector('english', coalesce(a.title, '') || ' ' || coalesce(a.excerpt, '') || ' ' || coalesce(a.content, ''))";
  const search = q.trim() ? `websearch_to_tsquery('english', ${bind(q.trim())})` : null;
  if (search) filters.push(`${textVector} @@ ${search}`);
  if (topic) filters.push(`a.topics @> ARRAY[${bind(topic.toLowerCase())}]::text[]`);
  if (category) {
    const parameter = bind(category);
    filters.push(`(a.category = ${parameter} OR a.news_categories @> ARRAY[${parameter}::varchar]::text[])`);
  }
  if (country) filters.push(`a.country = ${bind(country)}`);
  if (state) filters.push(`a.state = ${bind(state)}`);
  if (source) filters.push(`lower(a.source) = lower(${bind(source)})`);
  if (from) filters.push(`a.published_at >= ${bind(from)}::date`);
  if (to) filters.push(`a.published_at < ${bind(to)}::date + interval '1 day'`);
  if (mode === 'breaking') filters.push("a.is_breaking AND a.published_at >= now() - interval '12 hours'");
  if (mode === 'editors') filters.push('a.is_editors_pick');
  if (mode === 'top' || mode === 'trending') filters.push("a.published_at >= now() - interval '7 days'");
  const offset = (Number(page) - 1) * Number(limit);
  const primaryOrder = search ? 'relevance DESC, ' : mode === 'top' ? 'publisher_count DESC, is_breaking DESC, '
    : mode === 'trending' ? 'view_count DESC, publisher_count DESC, ' : '';
  const { rows } = await pool.query(`
    WITH matches AS (
      SELECT ${columns},
        ${search ? `ts_rank(${textVector}, ${search})` : '0'} AS relevance,
        count(*) OVER (PARTITION BY coalesce(a.story_id, a.id))::integer AS coverage_count,
        row_number() OVER (PARTITION BY coalesce(a.story_id, a.id) ORDER BY
          ${search ? `ts_rank(${textVector}, ${search}) DESC, ` : ''}(a.provider = 'google-news-' || a.category) NULLS FIRST, a.published_at DESC, a.id) AS position
      FROM articles a WHERE ${filters.join(' AND ')}
    ), ranked AS (
      SELECT m.*, COALESCE((
        SELECT count(DISTINCT lower(a.source))::integer FROM articles a WHERE a.story_id = m.story_id AND ${safeSources}
      ), 0) AS publisher_count
      FROM matches m WHERE position = 1
    )
    SELECT * FROM ranked
    ORDER BY ${primaryOrder}published_at DESC, id LIMIT ${bind(Number(limit) + 1)} OFFSET ${bind(offset)}
  `, values);
  publicCache(res);
  res.json({ articles: rows.slice(0, Number(limit)), nextPage: rows.length > Number(limit) ? Number(page) + 1 : null });
}));

router.get('/topics', forward(async (_, res) => {
  const [{ rows }, { rows: sources }, { rows: countries }] = await Promise.all([
    pool.query(`
      SELECT topic, count(DISTINCT coalesce(a.story_id, a.id))::integer AS count
        FROM articles a CROSS JOIN LATERAL unnest(a.topics) AS topic
       WHERE ${safeSources} AND a.published_at >= now() - interval '7 days'
       GROUP BY topic ORDER BY count DESC, topic LIMIT 16
    `),
    pool.query(`SELECT DISTINCT a.source FROM articles a WHERE ${safeSources} ORDER BY a.source LIMIT 160`),
    pool.query(`SELECT DISTINCT a.country FROM articles a WHERE ${safeSources} AND a.country IS NOT NULL ORDER BY a.country`),
  ]);
  publicCache(res);
  res.json({ topics: rows, sources: sources.map(row => row.source), countries: countries.map(row => row.country) });
}));

router.get('/status', forward(async (_, res) => {
  const { rows } = await pool.query('SELECT provider, healthy, last_success, last_attempt FROM news_provider_status ORDER BY provider');
  publicCache(res);
  res.json({ providers: rows });
}));

router.get('/stories/:id', forward(async (req, res) => {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(req.params.id)) return fails(res, 'Invalid story ID.');
  const { rows: [story] } = await pool.query('SELECT id, headline, category, terms FROM news_stories WHERE id = $1', [req.params.id]);
  if (!story) return res.status(404).json({ error: 'Story not found.' });
  const { rows } = await pool.query(`
    SELECT ${columns} FROM articles a WHERE a.story_id = $1 AND ${safeSources}
      ORDER BY a.published_at ASC, a.id LIMIT 60
  `, [story.id]);
  if (!rows.length) return res.status(404).json({ error: 'Story not found.' });
  const { rows: related } = await pool.query(`
    SELECT DISTINCT ON (coalesce(a.story_id, a.id)) ${columns} FROM articles a
    WHERE a.story_id IS DISTINCT FROM $1 AND ${safeSources} AND a.topics && $2::text[]
      AND a.published_at >= now() - interval '14 days'
    ORDER BY coalesce(a.story_id, a.id), a.published_at DESC LIMIT 8
  `, [story.id, story.terms]);
  publicCache(res);
  res.json({
    story, articles: rows, related,
    perspectives: rows.filter(row => row.excerpt).map(row => ({
      title: row.title, source: row.source, url: row.source_url,
      takeaways: extractTakeaways(row.excerpt), publishedAt: row.published_at,
    })),
  });
}));

const limitIntelligence = rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false });

router.post('/summary/:slug', limitIntelligence, forward(async (req, res) => {
  if (req.params.slug.length > 512) return fails(res, 'Invalid article slug.');
  const { rows: [article] } = await pool.query(`
    SELECT a.title, a.excerpt, a.content, a.provider FROM articles a WHERE ${safeSources} AND a.slug = $1
  `, [req.params.slug]);
  if (!article) return res.status(404).json({ error: 'Public article unavailable.' });
  res.set('Cache-Control', 'no-store').json(await summarizeArticle(article));
}));

router.post('/ask', limitIntelligence, forward(async (req, res) => {
  const { question } = req.body || {};
  if (typeof question !== 'string' || question.trim().length < 5 || question.length > 300) {
    return fails(res, 'Enter a question between 5 and 300 characters.');
  }
  const keywords = terms(question).slice(0, 12).join(' | ');
  const { rows } = keywords ? await pool.query(`
    SELECT a.title, a.slug, a.source, a.source_url, a.excerpt FROM articles a
     WHERE ${safeSources} AND a.excerpt IS NOT NULL
       AND to_tsvector('english', coalesce(a.title, '') || ' ' || coalesce(a.excerpt, '') || ' ' || coalesce(a.content, '')) @@ to_tsquery('english', $1)
     ORDER BY ts_rank(to_tsvector('english', coalesce(a.title, '') || ' ' || coalesce(a.excerpt, '') || ' ' || coalesce(a.content, '')), to_tsquery('english', $1)) DESC,
       a.published_at DESC LIMIT 8
  `, [keywords]) : { rows: [] };
  const eligible = rows.filter(row => canonicalUrl(row.source_url));
  res.set('Cache-Control', 'no-store').json(await answerQuestion(question, eligible));
}));

module.exports = { router, safeSources };
