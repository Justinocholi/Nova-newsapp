'use strict';

const express = require('express');
const bcrypt  = require('bcryptjs');
const pool    = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// All user routes require authentication
router.use(authenticate);

// ─── GET /api/users/profile ──────────────────────────────────────────────────

router.get('/profile', async (req, res) => {
  try {
    const { rows: [user] } = await pool.query(`
      SELECT id, email, phone, first_name, last_name, profile_image_url,
             role, tier, subscription_status, subscription_end_date,
             referral_code, referral_earnings_this_month,
             referral_earnings_lifetime, total_referrals, created_at, updated_at
      FROM users
      WHERE id = $1 AND deleted_at IS NULL
    `, [req.user.id]);

    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    return res.status(200).json({ user });
  } catch (err) {
    console.error('[GET /users/profile]', err.message);
    return res.status(500).json({ error: 'Could not retrieve profile.' });
  }
});

// ─── PUT /api/users/profile ──────────────────────────────────────────────────

router.put('/profile', async (req, res) => {
  try {
    const { first_name, last_name, profile_image_url, phone } = req.body;

    // At least one updatable field must be provided
    if (first_name === undefined && last_name === undefined &&
        profile_image_url === undefined && phone === undefined) {
      return res.status(400).json({ error: 'No updatable fields provided.' });
    }

    // Validate phone format loosely if provided
    if (phone !== undefined && phone !== null) {
      const phoneStr = String(phone).trim();
      if (!/^\+?[0-9\s\-()]{7,20}$/.test(phoneStr)) {
        return res.status(400).json({ error: 'Invalid phone number format.' });
      }
    }

    const { rows: [updated] } = await pool.query(`
      UPDATE users
      SET first_name        = COALESCE($1, first_name),
          last_name         = COALESCE($2, last_name),
          profile_image_url = COALESCE($3, profile_image_url),
          phone             = COALESCE($4, phone),
          updated_at        = NOW()
      WHERE id = $5 AND deleted_at IS NULL
      RETURNING id, email, phone, first_name, last_name, profile_image_url,
                role, tier, subscription_status, referral_code, updated_at
    `, [
      first_name        !== undefined ? first_name        : null,
      last_name         !== undefined ? last_name         : null,
      profile_image_url !== undefined ? profile_image_url : null,
      phone             !== undefined ? phone             : null,
      req.user.id,
    ]);

    if (!updated) {
      return res.status(404).json({ error: 'User not found.' });
    }

    return res.status(200).json({ message: 'Profile updated successfully.', user: updated });
  } catch (err) {
    console.error('[PUT /users/profile]', err.message);
    return res.status(500).json({ error: 'Could not update profile.' });
  }
});

// ─── GET /api/users/subscription ─────────────────────────────────────────────

router.get('/subscription', async (req, res) => {
  try {
    // Return the most recent active subscription, or latest if none active
    const { rows: [subscription] } = await pool.query(`
      SELECT s.id, s.user_id, s.tier, s.status, s.start_date, s.end_date,
             s.payment_method, s.stripe_subscription_id, s.renewal_date,
             s.auto_renew, s.created_at,
             tp.name AS tier_name, tp.price_naira, tp.price_usd, tp.features
      FROM subscriptions s
      JOIN tier_pricing tp ON tp.tier = s.tier
      WHERE s.user_id = $1
      ORDER BY
        CASE WHEN s.status = 'active' THEN 0 ELSE 1 END,
        s.created_at DESC
      LIMIT 1
    `, [req.user.id]);

    if (!subscription) {
      // Return free tier info even if no subscription record exists
      const { rows: [freeTier] } = await pool.query(
        "SELECT * FROM tier_pricing WHERE tier = 'free'"
      );
      return res.status(200).json({
        subscription: null,
        currentTier:  'free',
        tierDetails:  freeTier || null,
      });
    }

    return res.status(200).json({ subscription });
  } catch (err) {
    console.error('[GET /users/subscription]', err.message);
    return res.status(500).json({ error: 'Could not retrieve subscription.' });
  }
});

// ─── GET /api/users/referral-link ────────────────────────────────────────────

router.get('/referral-link', async (req, res) => {
  try {
    const { rows: [user] } = await pool.query(`
      SELECT referral_code, referral_earnings_this_month,
             referral_earnings_lifetime, total_referrals
      FROM users
      WHERE id = $1 AND deleted_at IS NULL
    `, [req.user.id]);

    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const frontendUrl   = process.env.FRONTEND_URL || 'http://localhost:3000';
    const referralLink  = `${frontendUrl}/register?ref=${user.referral_code}`;

    return res.status(200).json({
      referralLink,
      referralCode:              user.referral_code,
      stats: {
        totalReferrals:            user.total_referrals,
        earningsThisMonth:         Number(user.referral_earnings_this_month),
        earningsLifetime:          Number(user.referral_earnings_lifetime),
      },
    });
  } catch (err) {
    console.error('[GET /users/referral-link]', err.message);
    return res.status(500).json({ error: 'Could not retrieve referral link.' });
  }
});

// ─── GET /api/users/referrals ─────────────────────────────────────────────────

router.get('/referrals', async (req, res) => {
  try {
    const page  = Math.max(1, parseInt(req.query.page  || '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit || '20', 10)));
    const offset = (page - 1) * limit;

    const { rows } = await pool.query(`
      SELECT r.id, r.referral_tier, r.status, r.commission_amount, r.created_at,
             u.email        AS referred_email,
             u.first_name   AS referred_first_name,
             u.last_name    AS referred_last_name,
             u.tier         AS referred_tier,
             u.created_at   AS referred_joined_at
      FROM referrals r
      JOIN users u ON u.id = r.referred_user_id
      WHERE r.referrer_id = $1
      ORDER BY r.created_at DESC
      LIMIT $2 OFFSET $3
    `, [req.user.id, limit, offset]);

    const { rows: [countRow] } = await pool.query(
      'SELECT COUNT(*) FROM referrals WHERE referrer_id = $1',
      [req.user.id]
    );

    return res.status(200).json({
      referrals: rows,
      pagination: {
        page,
        limit,
        total:      parseInt(countRow.count, 10),
        totalPages: Math.ceil(parseInt(countRow.count, 10) / limit),
      },
    });
  } catch (err) {
    console.error('[GET /users/referrals]', err.message);
    return res.status(500).json({ error: 'Could not retrieve referrals.' });
  }
});

// ─── POST /api/users/change-password ─────────────────────────────────────────

router.post('/change-password', async (req, res) => {
  try {
    const { old_password, new_password } = req.body;

    if (!old_password || !new_password) {
      return res.status(400).json({ error: 'Both old_password and new_password are required.' });
    }

    // Validate new password strength
    if (new_password.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }
    if (!/[A-Z]/.test(new_password)) {
      return res.status(400).json({ error: 'New password must contain at least one uppercase letter.' });
    }
    if (!/[0-9]/.test(new_password)) {
      return res.status(400).json({ error: 'New password must contain at least one number.' });
    }
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(new_password)) {
      return res.status(400).json({ error: 'New password must contain at least one special character.' });
    }

    const { rows: [user] } = await pool.query(
      'SELECT id, password_hash FROM users WHERE id = $1 AND deleted_at IS NULL',
      [req.user.id]
    );

    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const passwordMatch = await bcrypt.compare(old_password, user.password_hash);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    const newHash = await bcrypt.hash(new_password, 12);

    await pool.withTransaction(async client => {
      await client.query('UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2', [newHash, req.user.id]);
      await client.query('DELETE FROM auth_sessions WHERE user_id = $1', [req.user.id]);
    });

    return res.status(200).json({ message: 'Password changed successfully.' });
  } catch (err) {
    console.error('[POST /users/change-password]', err.message);
    return res.status(500).json({ error: 'Could not change password.' });
  }
});

// ─── GET /api/users/bookmarks ─────────────────────────────────────────────────

router.get('/bookmark-ids', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT article_id FROM bookmarks WHERE user_id = $1', [req.user.id]
    );
    res.set('Cache-Control', 'no-store').json({ ids: rows.map(row => row.article_id) });
  } catch (error) {
    next(error);
  }
});

router.get('/bookmarks', async (req, res) => {
  try {
    const page   = Math.max(1, parseInt(req.query.page  || '1', 10));
    const limit  = Math.min(50, Math.max(1, parseInt(req.query.limit || '20', 10)));
    const offset = (page - 1) * limit;

    const { rows } = await pool.query(`
      SELECT b.id AS bookmark_id, b.created_at AS bookmarked_at,
             a.id, a.title, a.slug, a.excerpt, a.image_url, a.source, a.source_url, a.story_id,
             a.category, a.state, a.is_premium, a.is_breaking,
             a.view_count, a.published_at
      FROM bookmarks b
      JOIN articles a ON a.id = b.article_id
      WHERE b.user_id = $1 AND a.deleted_at IS NULL
      ORDER BY b.created_at DESC
      LIMIT $2 OFFSET $3
    `, [req.user.id, limit, offset]);

    const { rows: [countRow] } = await pool.query(
      'SELECT COUNT(*) FROM bookmarks WHERE user_id = $1',
      [req.user.id]
    );

    return res.status(200).json({
      bookmarks: rows,
      pagination: {
        page,
        limit,
        total:      parseInt(countRow.count, 10),
        totalPages: Math.ceil(parseInt(countRow.count, 10) / limit),
      },
    });
  } catch (err) {
    console.error('[GET /users/bookmarks]', err.message);
    return res.status(500).json({ error: 'Could not retrieve bookmarks.' });
  }
});

// ─── POST /api/users/bookmarks/:articleId (toggle) ────────────────────────────

router.post('/bookmarks/:articleId', async (req, res) => {
  try {
    const { articleId } = req.params;

    // Verify article exists
    const { rows: [article] } = await pool.query(
      'SELECT id FROM articles WHERE id = $1 AND deleted_at IS NULL',
      [articleId]
    );
    if (!article) {
      return res.status(404).json({ error: 'Article not found.' });
    }

    // Check if bookmark already exists
    const { rows: [existing] } = await pool.query(
      'SELECT id FROM bookmarks WHERE user_id = $1 AND article_id = $2',
      [req.user.id, articleId]
    );

    if (existing) {
      // Toggle off — remove bookmark
      await pool.query(
        'DELETE FROM bookmarks WHERE user_id = $1 AND article_id = $2',
        [req.user.id, articleId]
      );
      return res.status(200).json({ message: 'Bookmark removed.', bookmarked: false });
    } else {
      // Toggle on — add bookmark
      await pool.query(
        'INSERT INTO bookmarks (user_id, article_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [req.user.id, articleId]
      );
      return res.status(201).json({ message: 'Article bookmarked.', bookmarked: true });
    }
  } catch (err) {
    console.error('[POST /users/bookmarks/:articleId]', err.message);
    return res.status(500).json({ error: 'Could not toggle bookmark.' });
  }
});

// ─── DELETE /api/users/bookmarks/:articleId ───────────────────────────────────

router.delete('/bookmarks/:articleId', async (req, res) => {
  try {
    const { articleId } = req.params;

    const result = await pool.query(
      'DELETE FROM bookmarks WHERE user_id = $1 AND article_id = $2 RETURNING id',
      [req.user.id, articleId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Bookmark not found.' });
    }

    return res.status(200).json({ message: 'Bookmark removed successfully.' });
  } catch (err) {
    console.error('[DELETE /users/bookmarks/:articleId]', err.message);
    return res.status(500).json({ error: 'Could not remove bookmark.' });
  }
});

// ─── GET /api/users/reading-history ──────────────────────────────────────────

router.get('/reading-history', async (req, res) => {
  try {
    const page   = Math.max(1, parseInt(req.query.page  || '1', 10));
    const limit  = Math.min(50, Math.max(1, parseInt(req.query.limit || '20', 10)));
    const offset = (page - 1) * limit;

    const { rows } = await pool.query(`
      SELECT rh.id AS history_id, rh.read_at, rh.read_duration_seconds,
             a.id, a.title, a.slug, a.excerpt, a.image_url, a.source, a.source_url, a.story_id,
             a.category, a.state, a.is_premium, a.published_at
      FROM reading_history rh
      JOIN articles a ON a.id = rh.article_id
      WHERE rh.user_id = $1 AND a.deleted_at IS NULL
      ORDER BY rh.read_at DESC
      LIMIT $2 OFFSET $3
    `, [req.user.id, limit, offset]);

    const { rows: [countRow] } = await pool.query(
      'SELECT COUNT(*) FROM reading_history WHERE user_id = $1',
      [req.user.id]
    );

    return res.status(200).json({
      readingHistory: rows,
      pagination: {
        page,
        limit,
        total:      parseInt(countRow.count, 10),
        totalPages: Math.ceil(parseInt(countRow.count, 10) / limit),
      },
    });
  } catch (err) {
    console.error('[GET /users/reading-history]', err.message);
    return res.status(500).json({ error: 'Could not retrieve reading history.' });
  }
});

module.exports = router;
