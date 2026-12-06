'use strict';

const jwt = require('jsonwebtoken');

/**
 * Verifies the JWT Bearer token in the Authorization header.
 * On success, attaches req.user = { id, email, tier, role } and calls next().
 * On failure, responds with 401.
 */
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided. Authorization header must be: Bearer <token>' });
  }

  const token = authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Malformed authorization header' });
  }

  try {
    // Access tokens expire in 15 minutes (enforced by the sign step in auth.js)
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    // Attach only the fields routes need — never expose the full payload
    req.user = {
      id:    payload.id,
      email: payload.email,
      tier:  payload.tier,
      role:  payload.role,
      subscription_status: payload.subscription_status,
    };

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token has expired. Please refresh your session.' });
    }
    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid token.' });
    }
    // Unexpected JWT error
    console.error('[auth] JWT verification error:', err.message);
    return res.status(401).json({ error: 'Authentication failed.' });
  }
}

/**
 * Optional authentication middleware.
 * If a valid token is present it populates req.user; otherwise it simply calls next()
 * without returning an error. Useful for routes that serve different content
 * to authenticated vs. anonymous users (e.g. the article feed).
 */
function optionalAuthenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }

  const token = authHeader.split(' ')[1];

  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      id:    payload.id,
      email: payload.email,
      tier:  payload.tier,
      role:  payload.role,
      subscription_status: payload.subscription_status,
    };
  } catch {
    // Token present but invalid/expired — treat as unauthenticated
    req.user = null;
  }

  next();
}

module.exports = { authenticate, optionalAuthenticate };
