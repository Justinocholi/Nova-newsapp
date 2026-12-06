'use strict';

const express = require('express');
const pool    = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Lazily initialise Stripe only if the key is set.
let stripeClient = null;
function getStripe() {
  if (!stripeClient && process.env.STRIPE_SECRET_KEY) {
    stripeClient = require('stripe')(process.env.STRIPE_SECRET_KEY);
  }
  return stripeClient;
}

// Map tier names to Stripe Price IDs (set these in your env or replace with real IDs)
const STRIPE_PRICE_IDS = {
  bronze: process.env.STRIPE_PRICE_BRONZE,
  silver: process.env.STRIPE_PRICE_SILVER,
  gold:   process.env.STRIPE_PRICE_GOLD  ,
};

// ─── GET /api/subscriptions/tiers ────────────────────────────────────────────

router.get('/tiers', async (req, res) => {
  try {
    const { rows: tiers } = await pool.query(
      'SELECT * FROM tier_pricing ORDER BY price_naira ASC'
    );
    return res.status(200).json({ tiers, checkoutAvailable: Boolean(process.env.STRIPE_SECRET_KEY && Object.values(STRIPE_PRICE_IDS).every(Boolean)) });
  } catch (err) {
    console.error('[GET /subscriptions/tiers]', err.message);
    return res.status(500).json({ error: 'Could not retrieve subscription tiers.' });
  }
});

// ─── POST /api/subscriptions/checkout ────────────────────────────────────────

router.post(['/checkout', '/upgrade'], authenticate, async (req, res) => {
  try {
    const { tier } = req.body;

    const validTiers = ['bronze', 'silver', 'gold'];
    if (!tier || !validTiers.includes(tier)) {
      return res.status(400).json({
        error: `Invalid tier. Must be one of: ${validTiers.join(', ')}`,
      });
    }

    const stripe = getStripe();
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

    if (!stripe || !STRIPE_PRICE_IDS[tier]) {
      return res.status(503).json({ error: 'Online checkout is currently unavailable.' });
    }

    // ── Real Stripe Checkout Session ─────────────────────────────────────
    // Fetch user email for pre-filling Stripe's form
    const { rows: [user] } = await pool.query(
      'SELECT email FROM users WHERE id = $1',
      [req.user.id]
    );

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'subscription',
      customer_email: user ? user.email : undefined,
      line_items: [
        {
          price:    STRIPE_PRICE_IDS[tier],
          quantity: 1,
        },
      ],
      success_url: `${frontendUrl}/dashboard/subscription?checkout=success`,
      cancel_url:  `${frontendUrl}/dashboard/subscription?checkout=cancelled`,
      metadata: {
        user_id: req.user.id,
        tier,
      },
    });

    return res.status(200).json({ checkoutUrl: session.url });
  } catch (err) {
    console.error('[POST /subscriptions/checkout]', err.message);

    // If Stripe throws (e.g. invalid price ID), fall back gracefully
    if (err.type && err.type.startsWith('Stripe')) {
      return res.status(502).json({ error: 'Payment gateway error. Please try again later.' });
    }

    return res.status(500).json({ error: 'Could not create checkout session.' });
  }
});

// ─── POST /api/subscriptions/cancel ──────────────────────────────────────────

router.post('/cancel', authenticate, async (req, res) => {
  try {
    const { rows: [subscription] } = await pool.query(`
      SELECT id, stripe_subscription_id FROM subscriptions
      WHERE user_id = $1 AND status = 'active'
      ORDER BY created_at DESC
      LIMIT 1
    `, [req.user.id]);

    if (!subscription) {
      return res.status(404).json({ error: 'No active subscription found.' });
    }

    // Cancel on Stripe if we have a subscription ID
    const stripe = getStripe();
    if (subscription.stripe_subscription_id && !stripe) {
      return res.status(503).json({ error: 'The payment gateway is not configured.' });
    }
    if (stripe && subscription.stripe_subscription_id) {
      try {
        await stripe.subscriptions.cancel(subscription.stripe_subscription_id);
      } catch (stripeErr) {
        console.error('[subscriptions/cancel] Stripe cancel error:', stripeErr.message);
        return res.status(502).json({ error: 'The payment gateway could not cancel the subscription.' });
      }
    }

    await pool.withTransaction(async (client) => {
      await client.query(`
        UPDATE subscriptions
        SET status = 'cancelled', updated_at = NOW()
        WHERE id = $1
      `, [subscription.id]);

      await client.query(`
        UPDATE users
        SET subscription_status = 'cancelled',
            tier                = 'free',
            updated_at          = NOW()
        WHERE id = $1
      `, [req.user.id]);
    });

    return res.status(200).json({ message: 'Subscription cancelled. You have been moved to the free tier.' });
  } catch (err) {
    console.error('[POST /subscriptions/cancel]', err.message);
    return res.status(500).json({ error: 'Could not cancel subscription.' });
  }
});

// ─── GET /api/subscriptions/invoices ─────────────────────────────────────────

router.get('/invoices', authenticate, async (req, res) => {
  try {
    const page   = Math.max(1, parseInt(req.query.page  || '1', 10));
    const limit  = Math.min(50, Math.max(1, parseInt(req.query.limit || '20', 10)));
    const offset = (page - 1) * limit;

    const { rows: payments } = await pool.query(`
      SELECT p.id, p.amount_naira, p.amount_usd, p.payment_method,
             p.status, p.stripe_transaction_id, p.created_at, p.updated_at,
             s.tier AS subscription_tier
      FROM payments p
      LEFT JOIN subscriptions s ON s.id = p.subscription_id
      WHERE p.user_id = $1
      ORDER BY p.created_at DESC
      LIMIT $2 OFFSET $3
    `, [req.user.id, limit, offset]);

    const { rows: [countRow] } = await pool.query(
      'SELECT COUNT(*) FROM payments WHERE user_id = $1',
      [req.user.id]
    );

    return res.status(200).json({
      invoices: payments,
      pagination: {
        page,
        limit,
        total:      parseInt(countRow.count, 10),
        totalPages: Math.ceil(parseInt(countRow.count, 10) / limit),
      },
    });
  } catch (err) {
    console.error('[GET /subscriptions/invoices]', err.message);
    return res.status(500).json({ error: 'Could not retrieve payment history.' });
  }
});

module.exports = router;
