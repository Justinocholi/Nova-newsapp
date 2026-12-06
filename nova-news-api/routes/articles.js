'use strict';

const express = require('express');
const pool    = require('../db/pool');
const { CATEGORIES } = require('../news/model');
const { extractTakeaways } = require('../news/intelligence');
const { authenticate, optionalAuthenticate } = require('../middleware/auth');

const router = express.Router();

// Tier access hierarchy — higher tiers include all lower-tier permissions
const PAID_TIERS = ['bronze', 'silver', 'gold'];

/** Returns true if the user has an active paid subscription. */
function isPaidUser(user) {
  if (!user) return false;
  return PAID_TIERS.includes(user.tier) && user.subscription_status === 'active';
}

/**
 * Truncates premium article content to the first 500 characters for
 * non-subscribers so they get a teaser before hitting the paywall.
 */
function applyContentGate(article, user) {
  if (!article.is_premium) return article; // free articles — no gating
  if (isPaidUser(user)) return article;     // paid user — full access

  return {
    ...article,
    content:      article.content ? article.content.substring(0, 500) + '...' : '',
    is_truncated: true,
    paywall_message: 'Subscribe to a paid plan to read the full article.',
  };
}

// ─── GET /api/articles/feed ───────────────────────────────────────────────────

router.get('/feed', optionalAuthenticate, async (req, res) => {
  try {
    const page     = Math.max(1, parseInt(req.query.page  || '1', 10));
    const limit    = Math.min(50, Math.max(1, parseInt(req.query.limit || '20', 10)));
    const offset   = (page - 1) * limit;
    const category = req.query.category;
    const state    = req.query.state;

    const validCategories = CATEGORIES;
    const validStates     = ['lagos', 'kano', 'abuja', 'rivers', 'national'];

    if (category && !validCategories.includes(category)) {
      return res.status(400).json({ error: `Invalid category. Must be one of: ${validCategories.join(', ')}` });
    }
    if (state && !validStates.includes(state)) {
      return res.status(400).json({ error: `Invalid state. Must be one of: ${validStates.join(', ')}` });
    }

    // Free users only see non-premium articles
    const userIsPaid = isPaidUser(req.user);

    const conditions = ['a.deleted_at IS NULL'];
    const params     = [];

    if (!userIsPaid) {
      conditions.push('a.is_premium = FALSE');
    }
    if (category) {
      params.push(category);
      conditions.push(`a.category = $${params.length}`);
    }
    if (state) {
      params.push(state);
      conditions.push(`a.state = $${params.length}`);
    }

    const whereClause = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

    // Count query for pagination
    const countResult = await pool.query(
      `SELECT COUNT(*) FROM articles a ${whereClause}`,
      params
    );

    params.push(limit);
    params.push(offset);

    const { rows: articles } = await pool.query(`
      SELECT a.id, a.title, a.slug, a.excerpt, a.image_url,
             a.category, a.state, a.is_premium, a.is_breaking,
             a.view_count, a.published_at, a.source
      FROM articles a
      ${whereClause}
      ORDER BY a.is_breaking DESC, a.published_at DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}
    `, params);

    const total = parseInt(countResult.rows[0].count, 10);

    return res.status(200).json({
      articles,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      filters: { category: category || null, state: state || null },
    });
  } catch (err) {
    console.error('[GET /articles/feed]', err.message);
    return res.status(500).json({ error: 'Could not retrieve article feed.' });
  }
});

// ─── GET /api/articles/trending ──────────────────────────────────────────────

router.get('/trending', optionalAuthenticate, async (req, res) => {
  try {
    const userIsPaid = isPaidUser(req.user);

    // Trending = view_count > 100 in last 24 hours, or top 10 by view_count overall
    const { rows: articles } = await pool.query(`
      SELECT a.id, a.title, a.slug, a.excerpt, a.image_url,
             a.category, a.state, a.is_premium, a.is_breaking,
             a.view_count, a.published_at, a.source
      FROM articles a
      WHERE a.deleted_at IS NULL
        AND (
          (a.view_count > 100 AND a.published_at >= NOW() - INTERVAL '24 hours')
          OR a.view_count >= (
            SELECT COALESCE(MIN(view_count), 0)
            FROM (
              SELECT view_count FROM articles
              WHERE deleted_at IS NULL
              ORDER BY view_count DESC
              LIMIT 10
            ) top10
          )
        )
        AND ($1 = TRUE OR a.is_premium = FALSE)
      ORDER BY
        CASE WHEN a.published_at >= NOW() - INTERVAL '24 hours' AND a.view_count > 100 THEN 0 ELSE 1 END,
        a.view_count DESC
      LIMIT 10
    `, [userIsPaid]);

    return res.status(200).json({ articles });
  } catch (err) {
    console.error('[GET /articles/trending]', err.message);
    return res.status(500).json({ error: 'Could not retrieve trending articles.' });
  }
});

// ─── GET /api/articles/by-state/:state ───────────────────────────────────────

router.get('/by-state/:state', optionalAuthenticate, async (req, res) => {
  try {
    const { state } = req.params;
    const validStates = ['lagos', 'kano', 'abuja', 'rivers', 'national'];

    if (!validStates.includes(state.toLowerCase())) {
      return res.status(400).json({ error: `Invalid state. Must be one of: ${validStates.join(', ')}` });
    }

    const page     = Math.max(1, parseInt(req.query.page  || '1', 10));
    const limit    = Math.min(50, Math.max(1, parseInt(req.query.limit || '20', 10)));
    const offset   = (page - 1) * limit;
    const userIsPaid = isPaidUser(req.user);

    const { rows: articles } = await pool.query(`
      SELECT a.id, a.title, a.slug, a.excerpt, a.image_url,
             a.category, a.state, a.is_premium, a.is_breaking,
             a.view_count, a.published_at, a.source
      FROM articles a
      WHERE a.state = $1
        AND a.deleted_at IS NULL
        AND ($2 = TRUE OR a.is_premium = FALSE)
      ORDER BY a.is_breaking DESC, a.published_at DESC
      LIMIT $3 OFFSET $4
    `, [state.toLowerCase(), userIsPaid, limit, offset]);

    const { rows: [countRow] } = await pool.query(`
      SELECT COUNT(*) FROM articles
      WHERE state = $1 AND deleted_at IS NULL AND ($2 = TRUE OR is_premium = FALSE)
    `, [state.toLowerCase(), userIsPaid]);

    return res.status(200).json({
      articles,
      state,
      pagination: {
        page,
        limit,
        total:      parseInt(countRow.count, 10),
        totalPages: Math.ceil(parseInt(countRow.count, 10) / limit),
      },
    });
  } catch (err) {
    console.error('[GET /articles/by-state/:state]', err.message);
    return res.status(500).json({ error: 'Could not retrieve articles by state.' });
  }
});

// ─── GET /api/articles/search ─────────────────────────────────────────────────

router.get('/search', optionalAuthenticate, async (req, res) => {
  try {
    const { q, category, date_from, date_to } = req.query;

    if (!q || q.trim().length < 2) {
      return res.status(400).json({ error: 'Search query must be at least 2 characters.' });
    }

    const page     = Math.max(1, parseInt(req.query.page  || '1', 10));
    const limit    = Math.min(50, Math.max(1, parseInt(req.query.limit || '20', 10)));
    const offset   = (page - 1) * limit;
    const userIsPaid = isPaidUser(req.user);

    const conditions = ['a.deleted_at IS NULL'];
    const params     = [];

    // Full-text search using PostgreSQL ts_rank for relevance scoring
    // to_tsquery expects tokens — we convert the raw query to a safe tsquery
    params.push(q.trim());
    conditions.push(`
      to_tsvector('english',
        coalesce(a.title, '') || ' ' ||
        coalesce(a.excerpt, '') || ' ' ||
        coalesce(a.content, '')
      ) @@ plainto_tsquery('english', $${params.length})
    `);

    if (!userIsPaid) {
      conditions.push('a.is_premium = FALSE');
    }

    const validCategories = CATEGORIES;
    if (category) {
      if (!validCategories.includes(category)) {
        return res.status(400).json({ error: `Invalid category. Must be one of: ${validCategories.join(', ')}` });
      }
      params.push(category);
      conditions.push(`a.category = $${params.length}`);
    }

    if (date_from) {
      const df = new Date(date_from);
      if (isNaN(df.getTime())) {
        return res.status(400).json({ error: 'Invalid date_from format. Use ISO 8601 (YYYY-MM-DD).' });
      }
      params.push(df.toISOString());
      conditions.push(`a.published_at >= $${params.length}`);
    }

    if (date_to) {
      const dt = new Date(date_to);
      if (isNaN(dt.getTime())) {
        return res.status(400).json({ error: 'Invalid date_to format. Use ISO 8601 (YYYY-MM-DD).' });
      }
      // Include the entire date_to day
      dt.setHours(23, 59, 59, 999);
      params.push(dt.toISOString());
      conditions.push(`a.published_at <= $${params.length}`);
    }

    const whereClause = 'WHERE ' + conditions.join(' AND ');

    // Count
    const { rows: [countRow] } = await pool.query(
      `SELECT COUNT(*) FROM articles a ${whereClause}`,
      params
    );

    params.push(limit);
    params.push(offset);

    const { rows: articles } = await pool.query(`
      SELECT a.id, a.title, a.slug, a.excerpt, a.image_url,
             a.category, a.state, a.is_premium, a.is_breaking,
             a.view_count, a.published_at, a.source,
             ts_rank(
               to_tsvector('english',
                 coalesce(a.title, '') || ' ' ||
                 coalesce(a.excerpt, '') || ' ' ||
                 coalesce(a.content, '')
               ),
               plainto_tsquery('english', $1)
             ) AS relevance_score
      FROM articles a
      ${whereClause}
      ORDER BY relevance_score DESC, a.published_at DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}
    `, params);

    return res.status(200).json({
      articles,
      query: q.trim(),
      pagination: {
        page,
        limit,
        total:      parseInt(countRow.count, 10),
        totalPages: Math.ceil(parseInt(countRow.count, 10) / limit),
      },
    });
  } catch (err) {
    console.error('[GET /articles/search]', err.message);
    return res.status(500).json({ error: 'Search failed. Please try again.' });
  }
});

// ─── GET /api/articles/:slug ──────────────────────────────────────────────────

router.get('/:slug', optionalAuthenticate, async (req, res) => {
  try {
    const { slug } = req.params;

    const { rows: [article] } = await pool.query(`
      SELECT a.id, a.title, a.slug, a.content, a.excerpt, a.image_url,
             a.source, a.source_url, a.category, a.state,
             a.is_premium, a.is_breaking, a.view_count,
             a.published_at, a.updated_at, a.story_id, a.topics, a.country, a.provider,
             u.first_name AS author_first_name,
             u.last_name  AS author_last_name
      FROM articles a
      LEFT JOIN users u ON u.id = a.author_id
      WHERE a.slug = $1 AND a.deleted_at IS NULL
    `, [slug]);

    if (!article) {
      return res.status(404).json({ error: 'Article not found.' });
    }

    // Increment view count asynchronously — don't block the response
    pool.query(
      'UPDATE articles SET view_count = view_count + 1 WHERE id = $1',
      [article.id]
    ).catch((e) => console.error('[view_count increment]', e.message));

    // Record reading history if user is logged in
    if (req.user) {
      pool.query(
        `INSERT INTO reading_history (user_id, article_id)
         VALUES ($1, $2)`,
        [req.user.id, article.id]
      ).catch((e) => console.error('[reading_history insert]', e.message));
    }

    // Apply content gating for premium articles
    const gatedArticle = applyContentGate(article, req.user);

    res.set('Cache-Control', 'private, no-store');
    return res.status(200).json({ article: {
      ...gatedArticle, takeaways: extractTakeaways(gatedArticle.excerpt || gatedArticle.content),
    } });
  } catch (err) {
    console.error('[GET /articles/:slug]', err.message);
    return res.status(500).json({ error: 'Could not retrieve article.' });
  }
});

// ─── POST /api/articles/:id/save ─────────────────────────────────────────────

router.post('/:id/save', authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    // Verify article exists
    const { rows: [article] } = await pool.query(
      'SELECT id FROM articles WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );
    if (!article) {
      return res.status(404).json({ error: 'Article not found.' });
    }

    // Upsert bookmark
    await pool.query(
      'INSERT INTO bookmarks (user_id, article_id) VALUES ($1, $2) ON CONFLICT (user_id, article_id) DO NOTHING',
      [req.user.id, id]
    );

    return res.status(200).json({ message: 'Article saved to bookmarks.', bookmarked: true });
  } catch (err) {
    console.error('[POST /articles/:id/save]', err.message);
    return res.status(500).json({ error: 'Could not save article.' });
  }
});

module.exports = router;
