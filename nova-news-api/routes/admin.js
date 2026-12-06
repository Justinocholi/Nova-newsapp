'use strict';

const express  = require('express');
const { CATEGORIES, canonicalUrl } = require('../news/model');
const pool     = require('../db/pool');
const { authenticate }  = require('../middleware/auth');
const adminAuth         = require('../middleware/adminAuth');
const slugifyLib        = require('slugify');

const router = express.Router();

// All admin routes require both authentication AND admin role
router.use(authenticate);
router.use(adminAuth);

// ─── Slug generation helper ──────────────────────────────────────────────────

/**
 * Generates a URL-safe slug from a title.
 * Appends a short random suffix to ensure uniqueness within the articles table.
 */
function generateSlug(title) {
  const base = slugifyLib(title, {
    lower:  true,
    strict: true,
    trim:   true,
  });
  // Short random suffix from timestamp base-36
  const suffix = Date.now().toString(36);
  return `${base}-${suffix}`;
}

// ─── POST /api/admin/articles ─────────────────────────────────────────────────

router.post('/articles', async (req, res) => {
  try {
    const {
      title, content, excerpt, image_url, category, state,
      is_premium, is_breaking, published_at, source, source_url,
    } = req.body;

    // Validate required fields
    if (!title || typeof title !== 'string' || title.trim().length < 3) {
      return res.status(400).json({ error: 'Title is required and must be at least 3 characters.' });
    }
    if (!content || typeof content !== 'string' || content.trim().length < 10) {
      return res.status(400).json({ error: 'Content is required and must be at least 10 characters.' });
    }

    if ((source_url && !canonicalUrl(source_url)) || (image_url && !canonicalUrl(image_url)) ||
        (source != null && (typeof source !== 'string' || source.length > 255))) {
      return res.status(400).json({ error: 'Use valid public HTTPS source and image links.' });
    }

    const validCategories = CATEGORIES;
    const validStates     = ['lagos', 'kano', 'abuja', 'rivers', 'national'];

    if (!category || !validCategories.includes(category)) {
      return res.status(400).json({ error: `Invalid category. Must be one of: ${validCategories.join(', ')}` });
    }
    if (!state || !validStates.includes(state)) {
      return res.status(400).json({ error: `Invalid state. Must be one of: ${validStates.join(', ')}` });
    }

    // Parse and validate published_at
    let pubDate = new Date();
    if (published_at) {
      pubDate = new Date(published_at);
      if (isNaN(pubDate.getTime())) {
        return res.status(400).json({ error: 'Invalid published_at date format.' });
      }
    }

    // Generate unique slug — retry once if collision occurs
    let slug = generateSlug(title.trim());
    const slugCheck = await pool.query('SELECT id FROM articles WHERE slug = $1', [slug]);
    if (slugCheck.rows.length > 0) {
      slug = generateSlug(title.trim()); // re-generate with new timestamp
    }

    const { rows: [article] } = await pool.query(`
      INSERT INTO articles
        (title, slug, content, excerpt, image_url, source, source_url,
         category, state, author_id, published_at, is_premium, is_breaking)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *
    `, [
      title.trim(),
      slug,
      content.trim(),
      excerpt  || null,
      image_url || null,
      source   || null,
      source_url || null,
      category,
      state,
      req.user.id,
      pubDate,
      is_premium  === true || is_premium  === 'true',
      is_breaking === true || is_breaking === 'true',
    ]);

    return res.status(201).json({ message: 'Article created successfully.', article });
  } catch (err) {
    console.error('[POST /admin/articles]', err.message);
    return res.status(500).json({ error: 'Could not create article.' });
  }
});

// ─── GET /api/admin/articles ──────────────────────────────────────────────────

router.get('/articles', async (req, res) => {
  try {
    const page     = Math.max(1, parseInt(req.query.page  || '1', 10));
    const limit    = Math.min(100, Math.max(1, parseInt(req.query.limit || '20', 10)));
    const offset   = (page - 1) * limit;
    const search   = req.query.search;
    const category = req.query.category;
    const state    = req.query.state;
    const is_premium  = req.query.is_premium;
    const is_breaking = req.query.is_breaking;

    const conditions = ['a.deleted_at IS NULL'];
    const params     = [];

    if (search) {
      params.push(search);
      conditions.push(`(
        to_tsvector('english', coalesce(a.title,'') || ' ' || coalesce(a.excerpt,''))
        @@ plainto_tsquery('english', $${params.length})
      )`);
    }
    if (category) {
      params.push(category);
      conditions.push(`a.category = $${params.length}`);
    }
    if (state) {
      params.push(state);
      conditions.push(`a.state = $${params.length}`);
    }
    if (is_premium !== undefined) {
      conditions.push(`a.is_premium = ${is_premium === 'true' ? 'TRUE' : 'FALSE'}`);
    }
    if (is_breaking !== undefined) {
      conditions.push(`a.is_breaking = ${is_breaking === 'true' ? 'TRUE' : 'FALSE'}`);
    }

    const whereClause = 'WHERE ' + conditions.join(' AND ');

    const { rows: [countRow] } = await pool.query(
      `SELECT COUNT(*) FROM articles a ${whereClause}`,
      params
    );

    params.push(limit);
    params.push(offset);

    const { rows: articles } = await pool.query(`
      SELECT a.id, a.title, a.slug, a.excerpt, a.image_url,
             a.category, a.state, a.is_premium, a.is_breaking,
             a.view_count, a.published_at, a.created_at, a.updated_at, a.source, a.source_url, a.is_editors_pick,
             u.first_name AS author_first_name, u.last_name AS author_last_name
      FROM articles a
      LEFT JOIN users u ON u.id = a.author_id
      ${whereClause}
      ORDER BY a.created_at DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}
    `, params);

    return res.status(200).json({
      articles,
      pagination: {
        page,
        limit,
        total:      parseInt(countRow.count, 10),
        totalPages: Math.ceil(parseInt(countRow.count, 10) / limit),
      },
    });
  } catch (err) {
    console.error('[GET /admin/articles]', err.message);
    return res.status(500).json({ error: 'Could not retrieve articles.' });
  }
});

// ─── PUT /api/admin/articles/:id ─────────────────────────────────────────────

router.get('/articles/:id', async (req, res, next) => {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(req.params.id)) {
    return res.status(400).json({ error: 'Invalid article ID.' });
  }
  try {
    const { rows: [article] } = await pool.query('SELECT * FROM articles WHERE id = $1 AND deleted_at IS NULL', [req.params.id]);
    return article ? res.json({ article }) : res.status(404).json({ error: 'Article not found.' });
  } catch (error) {
    next(error);
  }
});

router.put('/articles/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title, content, excerpt, image_url, category, state,
      is_premium, is_breaking, published_at, source, source_url,
    } = req.body;

    // Verify article exists and is not soft-deleted
    const { rows: [existing] } = await pool.query(
      'SELECT id FROM articles WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );
    if (!existing) {
      return res.status(404).json({ error: 'Article not found.' });
    }

    if ((source_url && !canonicalUrl(source_url)) || (image_url && !canonicalUrl(image_url)) ||
        (source != null && (typeof source !== 'string' || source.length > 255))) {
      return res.status(400).json({ error: 'Use valid public HTTPS source and image links.' });
    }

    const validCategories = CATEGORIES;
    const validStates     = ['lagos', 'kano', 'abuja', 'rivers', 'national'];

    if (category && !validCategories.includes(category)) {
      return res.status(400).json({ error: `Invalid category. Must be one of: ${validCategories.join(', ')}` });
    }
    if (state && !validStates.includes(state)) {
      return res.status(400).json({ error: `Invalid state. Must be one of: ${validStates.join(', ')}` });
    }

    let pubDate = undefined;
    if (published_at !== undefined) {
      pubDate = new Date(published_at);
      if (isNaN(pubDate.getTime())) {
        return res.status(400).json({ error: 'Invalid published_at date format.' });
      }
    }

    // Regenerate slug only if title changed
    let newSlug = undefined;
    if (title) {
      newSlug = generateSlug(title.trim());
    }

    const { rows: [updated] } = await pool.query(`
      UPDATE articles
      SET title        = COALESCE($1,  title),
          slug         = COALESCE($2,  slug),
          content      = COALESCE($3,  content),
          excerpt      = COALESCE($4,  excerpt),
          image_url    = COALESCE($5,  image_url),
          category     = COALESCE($6,  category),
          state        = COALESCE($7,  state),
          is_premium   = COALESCE($8,  is_premium),
          is_breaking  = COALESCE($9,  is_breaking),
          published_at = COALESCE($10, published_at),
          source       = COALESCE($11, source),
          source_url   = COALESCE($12, source_url),
          updated_at   = NOW()
      WHERE id = $13 AND deleted_at IS NULL
      RETURNING *
    `, [
      title     ? title.trim()     : null,
      newSlug   || null,
      content   ? content.trim()   : null,
      excerpt   !== undefined ? excerpt   : null,
      image_url !== undefined ? image_url : null,
      category  || null,
      state     || null,
      is_premium  !== undefined ? (is_premium  === true || is_premium  === 'true') : null,
      is_breaking !== undefined ? (is_breaking === true || is_breaking === 'true') : null,
      pubDate   || null,
      source    !== undefined ? source    : null,
      source_url !== undefined ? source_url : null,
      id,
    ]);

    return res.status(200).json({ message: 'Article updated successfully.', article: updated });
  } catch (err) {
    console.error('[PUT /admin/articles/:id]', err.message);
    return res.status(500).json({ error: 'Could not update article.' });
  }
});

// ─── DELETE /api/admin/articles/:id (soft delete) ────────────────────────────

router.put('/articles/:id/editors-pick', async (req, res, next) => {
  const { selected } = req.body || {};
  if (typeof selected !== 'boolean' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(req.params.id)) {
    return res.status(400).json({ error: 'Invalid editor selection.' });
  }
  try {
    const { rows: [article] } = await pool.query(
      'UPDATE articles SET is_editors_pick = $2 WHERE id = $1 AND deleted_at IS NULL RETURNING id, is_editors_pick',
      [req.params.id, selected]
    );
    return article ? res.json({ article }) : res.status(404).json({ error: 'Article not found.' });
  } catch (error) {
    next(error);
  }
});

router.delete('/articles/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(`
      UPDATE articles
      SET deleted_at = NOW(), updated_at = NOW()
      WHERE id = $1 AND deleted_at IS NULL
      RETURNING id, title
    `, [id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Article not found.' });
    }

    return res.status(200).json({
      message: 'Article deleted successfully.',
      article: result.rows[0],
    });
  } catch (err) {
    console.error('[DELETE /admin/articles/:id]', err.message);
    return res.status(500).json({ error: 'Could not delete article.' });
  }
});

// ─── GET /api/admin/analytics/users ──────────────────────────────────────────

router.get('/analytics/users', async (req, res) => {
  try {
    // Total users (not soft-deleted)
    const { rows: [totalsRow] } = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE deleted_at IS NULL)                                    AS total_users,
        COUNT(*) FILTER (WHERE deleted_at IS NULL AND tier != 'free')                 AS paid_users,
        COUNT(*) FILTER (WHERE deleted_at IS NULL AND created_at >= NOW() - INTERVAL '24 hours') AS new_users_today,
        COUNT(*) FILTER (WHERE deleted_at IS NULL AND subscription_status = 'cancelled') AS cancelled_users
      FROM users
    `);

    const totalUsers    = parseInt(totalsRow.total_users,    10);
    const paidUsers     = parseInt(totalsRow.paid_users,     10);
    const newUsersToday = parseInt(totalsRow.new_users_today, 10);
    const cancelledUsers= parseInt(totalsRow.cancelled_users,10);

    // Churn rate = cancelled / total (simple; production would use cohort analysis)
    const churnRate = totalUsers > 0
      ? ((cancelledUsers / totalUsers) * 100).toFixed(2)
      : '0.00';

    return res.status(200).json({
      analytics: {
        totalUsers,
        paidUsers,
        freeUsers:    totalUsers - paidUsers,
        newUsersToday,
        cancelledUsers,
        churnRate:    `${churnRate}%`,
      },
    });
  } catch (err) {
    console.error('[GET /admin/analytics/users]', err.message);
    return res.status(500).json({ error: 'Could not retrieve user analytics.' });
  }
});

// ─── GET /api/admin/analytics/revenue ────────────────────────────────────────

router.get('/analytics/revenue', async (req, res) => {
  try {
    // MRR — sum of completed payments in the current calendar month
    const { rows: [revenueRow] } = await pool.query(`
      SELECT
        COALESCE(SUM(amount_naira) FILTER (
          WHERE status = 'completed'
            AND date_trunc('month', created_at) = date_trunc('month', NOW())
        ), 0) AS mrr_naira,
        COALESCE(SUM(amount_usd) FILTER (
          WHERE status = 'completed'
            AND date_trunc('month', created_at) = date_trunc('month', NOW())
        ), 0) AS mrr_usd,
        COALESCE(SUM(amount_naira) FILTER (WHERE status = 'completed'), 0) AS total_revenue_naira,
        COUNT(*) FILTER (WHERE status = 'completed') AS total_payments
      FROM payments
    `);

    const mrrNaira       = parseFloat(revenueRow.mrr_naira);
    const mrrUsd         = parseFloat(revenueRow.mrr_usd);
    const arrNaira       = mrrNaira * 12;
    const arrUsd         = mrrUsd   * 12;
    const totalPayments  = parseInt(revenueRow.total_payments, 10);

    // Paid users for ARPU calculation
    const { rows: [usersRow] } = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE deleted_at IS NULL)               AS total_users,
        COUNT(*) FILTER (WHERE deleted_at IS NULL AND tier != 'free') AS paid_users
      FROM users
    `);
    const paidUsers  = parseInt(usersRow.paid_users,  10);
    const totalUsers = parseInt(usersRow.total_users, 10);

    // Conversion rate = paid / total users
    const conversionRate = totalUsers > 0
      ? ((paidUsers / totalUsers) * 100).toFixed(2)
      : '0.00';

    // ARPU (Average Revenue Per User, monthly) = MRR / total users
    const arpu = totalUsers > 0
      ? (mrrNaira / totalUsers).toFixed(2)
      : '0.00';

    return res.status(200).json({
      analytics: {
        mrr:            { naira: mrrNaira,   usd: mrrUsd   },
        arr:            { naira: arrNaira,   usd: arrUsd   },
        totalRevenue:   { naira: parseFloat(revenueRow.total_revenue_naira) },
        totalPayments,
        conversionRate: `${conversionRate}%`,
        arpu:           { naira: parseFloat(arpu) },
        paidUsers,
        totalUsers,
      },
    });
  } catch (err) {
    console.error('[GET /admin/analytics/revenue]', err.message);
    return res.status(500).json({ error: 'Could not retrieve revenue analytics.' });
  }
});

// ─── GET /api/admin/users ─────────────────────────────────────────────────────

router.get('/users', async (req, res) => {
  try {
    const page   = Math.max(1, parseInt(req.query.page  || '1', 10));
    const limit  = Math.min(100, Math.max(1, parseInt(req.query.limit || '20', 10)));
    const offset = (page - 1) * limit;
    const tier   = req.query.tier;
    const status = req.query.status;
    const search = req.query.search;

    const conditions = ['u.deleted_at IS NULL'];
    const params     = [];

    if (tier) {
      params.push(tier);
      conditions.push(`u.tier = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`u.subscription_status = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(u.email ILIKE $${params.length} OR u.first_name ILIKE $${params.length} OR u.last_name ILIKE $${params.length})`);
    }

    const whereClause = 'WHERE ' + conditions.join(' AND ');

    const { rows: [countRow] } = await pool.query(
      `SELECT COUNT(*) FROM users u ${whereClause}`,
      params
    );

    params.push(limit);
    params.push(offset);

    const { rows: users } = await pool.query(`
      SELECT u.id, u.email, u.phone, u.first_name, u.last_name,
             u.role, u.tier, u.subscription_status, u.subscription_end_date,
             u.total_referrals, u.referral_earnings_lifetime, u.created_at
      FROM users u
      ${whereClause}
      ORDER BY u.created_at DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}
    `, params);

    return res.status(200).json({
      users,
      pagination: {
        page,
        limit,
        total:      parseInt(countRow.count, 10),
        totalPages: Math.ceil(parseInt(countRow.count, 10) / limit),
      },
    });
  } catch (err) {
    console.error('[GET /admin/users]', err.message);
    return res.status(500).json({ error: 'Could not retrieve users.' });
  }
});

// ─── PUT /api/admin/users/:id/tier ───────────────────────────────────────────

router.put('/users/:id/tier', async (req, res) => {
  try {
    const { id }  = req.params;
    const { tier } = req.body;

    const validTiers = ['free', 'bronze', 'silver', 'gold'];
    if (!tier || !validTiers.includes(tier)) {
      return res.status(400).json({ error: `Invalid tier. Must be one of: ${validTiers.join(', ')}` });
    }

    const subscriptionStatus = tier === 'free' ? 'inactive' : 'active';

    const { rows: [updated] } = await pool.query(`
      UPDATE users
      SET tier                = $1,
          subscription_status = $2,
          updated_at          = NOW()
      WHERE id = $3 AND deleted_at IS NULL
      RETURNING id, email, tier, subscription_status, updated_at
    `, [tier, subscriptionStatus, id]);

    if (!updated) {
      return res.status(404).json({ error: 'User not found.' });
    }

    return res.status(200).json({
      message: `User tier updated to ${tier}.`,
      user: updated,
    });
  } catch (err) {
    console.error('[PUT /admin/users/:id/tier]', err.message);
    return res.status(500).json({ error: 'Could not update user tier.' });
  }
});

module.exports = router;
