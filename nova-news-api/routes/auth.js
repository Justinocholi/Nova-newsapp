'use strict';

const express = require('express');
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const crypto  = require('crypto');
const { parse } = require('cookie');
const pool    = require('../db/pool');

const router = express.Router();

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Generates a short, unique referral code (8 alphanumeric chars, uppercase).
 * Uniqueness is also enforced at the DB level via UNIQUE constraint.
 */
function generateReferralCode() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

/**
 * Validates password strength:
 *  - Min 8 characters
 *  - At least 1 uppercase letter
 *  - At least 1 number
 *  - At least 1 special character
 *
 * Returns an error message string, or null if valid.
 */
function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must contain at least one uppercase letter.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must contain at least one number.';
  }
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    return 'Password must contain at least one special character.';
  }
  return null;
}

/** Creates a short-lived (15 min) access token. */
function signAccessToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, tier: user.tier, role: user.role, subscription_status: user.subscription_status },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  );
}

/** Creates a long-lived (7 day) refresh token. */
async function issueRefreshToken(user) {
  const id = crypto.randomUUID();
  const token = jwt.sign({ id: user.id }, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d', jwtid: id });
  await pool.query("INSERT INTO auth_sessions (id, user_id, expires_at) VALUES ($1, $2, now() + interval '7 days')", [id, user.id]);
  return token;
}

/** Sends the refresh token as an httpOnly cookie. */
function setRefreshCookie(res, token) {
  res.cookie('refreshToken', token, {
    path: '/api/auth',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
  });
}

// ─── POST /api/auth/register ─────────────────────────────────────────────────

router.post('/register', async (req, res) => {
  try {
    const { email, password, first_name, last_name, phone, referral_code: usedReferralCode } = req.body || {};
    if ([first_name, last_name, phone, usedReferralCode].some(value => value != null && (typeof value !== 'string' || value.length > 100))) {
      return res.status(400).json({ error: 'Invalid registration details.' });
    }

    // — Input validation —
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Email is required.' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Invalid email address.' });
    }

    const pwdError = validatePassword(password);
    if (pwdError) return res.status(400).json({ error: pwdError });

    // — Check for duplicate email —
    const existing = await pool.query(
      'SELECT id FROM users WHERE email = $1 AND deleted_at IS NULL',
      [normalizedEmail]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'An account with that email already exists.' });
    }

    // — Hash password —
    const password_hash = await bcrypt.hash(password, 12);

    // — Generate referral code (retry once on collision) —
    let referralCode = generateReferralCode();
    const codeCheck = await pool.query(
      'SELECT id FROM users WHERE referral_code = $1',
      [referralCode]
    );
    if (codeCheck.rows.length > 0) {
      referralCode = generateReferralCode() + crypto.randomBytes(1).toString('hex').toUpperCase();
    }

    // — Insert user —
    const { rows: [newUser] } = await pool.query(`
      INSERT INTO users
        (email, phone, password_hash, first_name, last_name, role, tier,
         subscription_status, referral_code)
      VALUES ($1, $2, $3, $4, $5, 'user', 'free', 'inactive', $6)
      RETURNING id, email, first_name, last_name, role, tier, subscription_status, referral_code, created_at
    `, [
      normalizedEmail,
      phone || null,
      password_hash,
      first_name || null,
      last_name  || null,
      referralCode,
    ]);

    // — Handle referral tracking —
    if (usedReferralCode) {
      const { rows: [referrer] } = await pool.query(
        'SELECT id FROM users WHERE referral_code = $1 AND deleted_at IS NULL',
        [usedReferralCode.trim().toUpperCase()]
      );
      if (referrer) {
        // Create referral record (pending until referred user subscribes)
        await pool.query(`
          INSERT INTO referrals (referrer_id, referred_user_id, status, commission_amount)
          VALUES ($1, $2, 'pending', 0)
          ON CONFLICT (referrer_id, referred_user_id) DO NOTHING
        `, [referrer.id, newUser.id]);

        // Increment referrer's total_referrals counter
        await pool.query(
          'UPDATE users SET total_referrals = total_referrals + 1, updated_at = NOW() WHERE id = $1',
          [referrer.id]
        );
      }
    }

    // — Issue tokens —
    const accessToken  = signAccessToken(newUser);
    const refreshToken = await issueRefreshToken(newUser);
    setRefreshCookie(res, refreshToken);

    return res.status(201).json({
      message: 'Registration successful.',
      accessToken,
      user: {
        id:                  newUser.id,
        email:               newUser.email,
        first_name:          newUser.first_name,
        last_name:           newUser.last_name,
        role:                newUser.role,
        tier:                newUser.tier,
        subscription_status: newUser.subscription_status,
        referral_code:       newUser.referral_code,
        created_at:          newUser.created_at,
      },
    });
  } catch (err) {
    console.error('[POST /auth/register]', err.message);
    return res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

// ─── POST /api/auth/login ────────────────────────────────────────────────────

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Fetch user — include password_hash for comparison
    const { rows: [user] } = await pool.query(
      `SELECT id, email, password_hash, first_name, last_name, role, tier,
              subscription_status, subscription_end_date, referral_code
       FROM users
       WHERE email = $1 AND deleted_at IS NULL`,
      [normalizedEmail]
    );

    if (!user) {
      // Use vague message to prevent email enumeration
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const accessToken  = signAccessToken(user);
    const refreshToken = await issueRefreshToken(user);
    setRefreshCookie(res, refreshToken);

    return res.status(200).json({
      accessToken,
      user: {
        id:                   user.id,
        email:                user.email,
        first_name:           user.first_name,
        last_name:            user.last_name,
        role:                 user.role,
        tier:                 user.tier,
        subscription_status:  user.subscription_status,
        subscription_end_date: user.subscription_end_date,
        referral_code:        user.referral_code,
      },
    });
  } catch (err) {
    console.error('[POST /auth/login]', err.message);
    return res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

// ─── POST /api/auth/refresh-token ────────────────────────────────────────────

router.post('/refresh-token', async (req, res) => {
  try {
    const token = parse(req.headers.cookie || '').refreshToken;

    if (!token) {
      return res.status(401).json({ error: 'No refresh token found. Please log in again.' });
    }

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    } catch (err) {
      return res.status(401).json({ error: 'Refresh token is invalid or expired. Please log in again.' });
    }

    if (!payload.jti) return res.status(401).json({ error: 'Sign in again to renew your session.' });
    const { rows: [user] } = await pool.query(`
      SELECT u.id, u.email, u.tier, u.role, u.subscription_status FROM users u
      JOIN auth_sessions s ON s.user_id = u.id
      WHERE u.id = $1 AND u.deleted_at IS NULL AND s.id = $2 AND s.expires_at > now()
    `, [payload.id, payload.jti]);

    if (!user) {
      return res.status(401).json({ error: 'User not found. Please log in again.' });
    }

    const newAccessToken = signAccessToken(user);

    return res.status(200).json({ accessToken: newAccessToken });
  } catch (err) {
    console.error('[POST /auth/refresh-token]', err.message);
    return res.status(500).json({ error: 'Could not refresh token.' });
  }
});

// ─── POST /api/auth/forgot-password ──────────────────────────────────────────

router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!process.env.SENDGRID_API_KEY || !process.env.SENDGRID_FROM_EMAIL || !process.env.FRONTEND_URL) {
      return res.status(503).json({ error: 'Password reset email is currently unavailable.' });
    }

    if (typeof email !== 'string' || !email || email.length > 254) {
      return res.status(400).json({ error: 'Email is required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const { rows: [user] } = await pool.query(
      'SELECT id, email, first_name FROM users WHERE email = $1 AND deleted_at IS NULL',
      [normalizedEmail]
    );

    // Always respond with the same message to prevent email enumeration
    const successMessage = 'If that email is registered, a password reset link has been sent.';

    if (!user) {
      return res.status(200).json({ message: successMessage });
    }

    // Generate a secure random token (32 bytes = 64 hex chars)
    const resetToken   = crypto.randomBytes(32).toString('hex');
    const resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now

    // Store hashed token in DB (store hash, send plaintext to user)
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    await pool.query(`
      UPDATE users
      SET password_reset_token   = $1,
          password_reset_expires = $2,
          updated_at             = NOW()
      WHERE id = $3
    `, [hashedToken, resetExpires, user.id]);

    // Construct the reset link
    const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;

    const delivery = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Bearer ' + process.env.SENDGRID_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: user.email }] }],
        from: { email: process.env.SENDGRID_FROM_EMAIL },
        subject: 'Reset your Nova News password',
        content: [{ type: 'text/plain', value: 'Reset your password using this link within one hour: ' + resetLink }],
      }),
    }).catch(() => null);
    if (!delivery?.ok) {
      console.error('[password-reset] Email delivery failed', delivery?.status || 'network');
      await delivery?.body?.cancel();
    }

    return res.status(200).json({ message: successMessage });
  } catch (err) {
    console.error('[POST /auth/forgot-password]', err.message);
    return res.status(500).json({ error: 'Could not process password reset request.' });
  }
});

// ─── POST /api/auth/reset-password ───────────────────────────────────────────

router.post('/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body || {};

    if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token) || !password) {
      return res.status(400).json({ error: 'Token and new password are required.' });
    }

    const pwdError = validatePassword(password);
    if (pwdError) return res.status(400).json({ error: pwdError });

    // Hash the incoming token to compare with the stored hash
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const password_hash = await bcrypt.hash(password, 12);
    const changed = await pool.withTransaction(async client => {
      const { rows: [user] } = await client.query(`
        UPDATE users SET password_hash = $1, password_reset_token = NULL, password_reset_expires = NULL, updated_at = now()
        WHERE password_reset_token = $2 AND password_reset_expires > now() AND deleted_at IS NULL
        RETURNING id
      `, [password_hash, hashedToken]);
      if (!user) return false;
      await client.query('DELETE FROM auth_sessions WHERE user_id = $1', [user.id]);
      return true;
    });
    if (!changed) return res.status(400).json({ error: 'Password reset token is invalid or has expired.' });

    return res.status(200).json({ message: 'Password has been reset successfully. Please log in.' });
  } catch (err) {
    console.error('[POST /auth/reset-password]', err.message);
    return res.status(500).json({ error: 'Could not reset password. Please try again.' });
  }
});

// ─── POST /api/auth/logout ────────────────────────────────────────────────────

router.post('/logout', async (req, res, next) => {
  const token = parse(req.headers.cookie || '').refreshToken;
  let payload;
  if (token) {
    try {
      payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    } catch {
      // The client should still clear an expired or invalid cookie.
    }
  }
  try {
    if (payload?.jti) await pool.query('DELETE FROM auth_sessions WHERE id = $1 AND user_id = $2', [payload.jti, payload.id]);
    const options = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' };
    res.clearCookie('refreshToken', { ...options, path: '/api/auth' });
    res.clearCookie('refreshToken', { ...options, path: '/' });
    return res.status(200).json({ message: 'Logged out successfully.' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
