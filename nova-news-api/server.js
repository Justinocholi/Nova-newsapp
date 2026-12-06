'use strict';

require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

// Route imports
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const articleRoutes = require('./routes/articles');
const subscriptionRoutes = require('./routes/subscriptions');
const adminRoutes = require('./routes/admin');
const webhookRoutes = require('./routes/webhooks');
const { router: newsRoutes } = require('./routes/news');
const newsAccountRoutes = require('./routes/news-account');
const { router: seoRoutes, serveFrontend } = require('./news/seo');

const app = express();
const PORT = process.env.PORT || 5000;
const proxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);
if (Number.isInteger(proxyHops) && proxyHops > 0) app.set('trust proxy', proxyHops);

// ─── Security Middleware ────────────────────────────────────────────────────

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
}));

// CORS — allow configured frontend origin and localhost in dev
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:3000',
  'http://localhost:5173',
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (e.g. mobile apps, curl, Postman)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true, // needed for httpOnly refresh-token cookie
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ─── Rate Limiting ──────────────────────────────────────────────────────────

// Global limiter: 100 requests per minute per IP
const globalLimiter = rateLimit({
  windowMs: 60 * 1000,        // 1 minute
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again.' },
});

// Strict limiter for login: 5 attempts per 15 minutes per IP
// This simulates a "lockout after 5 failed logins for 15 minutes" policy.
// The route handler also checks for consecutive failures if needed.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,   // 15 minutes
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many failed login attempts. Account locked for 15 minutes.',
  },
  skipSuccessfulRequests: true, // only count failed (non-2xx) responses
});

app.use(globalLimiter);

// ─── Body Parsers ───────────────────────────────────────────────────────────

// Stripe webhooks need the raw body for signature verification
// so we parse them BEFORE express.json() using a custom check.
app.use('/webhooks/stripe', express.raw({ type: 'application/json' }));

// All other routes get normal JSON parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ─── Health Check ───────────────────────────────────────────────────────────

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Nova News API',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  });
});

// ─── API Routes ─────────────────────────────────────────────────────────────

app.use(['/api/auth/login', '/api/auth/register', '/api/auth/forgot-password', '/api/auth/reset-password'], loginLimiter);
app.use('/api/auth', (_, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/articles', articleRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/admin', adminRoutes);
app.use('/webhooks', webhookRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/news-account', newsAccountRoutes);
app.use(seoRoutes);
serveFrontend(app);

// ─── 404 Handler ────────────────────────────────────────────────────────────

app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

// ─── Global Error Handler ───────────────────────────────────────────────────

// Express recognises error handlers by their 4-argument signature.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  // Log the full error server-side but never expose stack traces to the client
  console.error('[ERROR]', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    timestamp: new Date().toISOString(),
  });

  // Handle known error types
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'CORS policy violation' });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON in request body' });
  }

  // Generic internal server error — do NOT expose err.message to the client
  const statusCode = err.statusCode || err.status || 500;
  res.status(statusCode).json({
    error: statusCode === 500 ? 'An internal server error occurred' : err.message,
  });
});

// ─── Start Server ───────────────────────────────────────────────────────────

const server = app.listen(Number(PORT), () => {
  console.log(`Nova News API running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
});

module.exports = app;
module.exports.server = server;
