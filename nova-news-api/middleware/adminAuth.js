'use strict';

/**
 * Admin authorization middleware.
 * Must be used AFTER the authenticate middleware (which sets req.user).
 * Returns 403 Forbidden if the user does not have the 'admin' role.
 */
function adminAuth(req, res, next) {
  if (!req.user) {
    // Should not normally reach here if authenticate runs first,
    // but handle defensively.
    return res.status(401).json({ error: 'Authentication required.' });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden. Admin access required.' });
  }

  next();
}

module.exports = adminAuth;
