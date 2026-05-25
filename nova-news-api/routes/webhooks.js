'use strict';

const express = require('express');
const crypto  = require('crypto');
const pool    = require('../db/pool');

const router = express.Router();

// ─── POST /webhooks/stripe/events ─────────────────────────────────────────────

/**
 * Stripe sends webhooks with a Stripe-Signature header that allows us to verify
 * the payload has not been tampered with. The raw (unparsed) request body is
 * required for signature verification — it is mounted with express.raw() in server.js.
 */
router.post('/stripe/events', async (req, res) => {
  const sig           = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  if (webhookSecret) {
    // ── Verify Stripe signature ─────────────────────────────────────────────
    let stripe;
    try {
      stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    } catch (err) {
      console.error('[webhook/stripe] Stripe module error:', err.message);
      return res.status(500).json({ error: 'Stripe not configured.' });
    }

    try {
      event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err) {
      console.error('[webhook/stripe] Signature verification failed:', err.message);
      return res.status(400).json({ error: `Webhook signature verification failed: ${err.message}` });
    }
  } else {
    // ── Development / test mode — parse body directly ───────────────────────
    console.warn('[webhook/stripe] STRIPE_WEBHOOK_SECRET not set — skipping signature verification.');
    try {
      event = JSON.parse(req.body.toString());
    } catch (err) {
      return res.status(400).json({ error: 'Invalid JSON payload.' });
    }
  }

  console.log('[webhook/stripe] Received event:', event.type);

  try {
    switch (event.type) {

      // ── Subscription created ───────────────────────────────────────────
      case 'customer.subscription.created': {
        const subscription = event.data.object;
        await handleStripeSubscriptionUpsert(subscription, 'active');
        break;
      }

      // ── Subscription updated (e.g. tier change, renewal) ──────────────
      case 'customer.subscription.updated': {
        const subscription = event.data.object;
        const status = stripeStatusToInternal(subscription.status);
        await handleStripeSubscriptionUpsert(subscription, status);
        break;
      }

      // ── Subscription deleted / cancelled ──────────────────────────────
      case 'customer.subscription.deleted': {
        const subscription = event.data.object;
        await handleStripeSubscriptionCancelled(subscription);
        break;
      }

      // ── Payment succeeded ─────────────────────────────────────────────
      case 'invoice.payment_succeeded': {
        const invoice = event.data.object;
        await handleStripePaymentSucceeded(invoice);
        break;
      }

      // ── Payment failed ────────────────────────────────────────────────
      case 'invoice.payment_failed': {
        const invoice = event.data.object;
        await handleStripePaymentFailed(invoice);
        break;
      }

      default:
        console.log('[webhook/stripe] Unhandled event type:', event.type);
    }
  } catch (err) {
    console.error('[webhook/stripe] Error handling event:', event.type, err.message);
    // Return 200 to acknowledge receipt even on processing error to prevent Stripe retries
    // that would spam the log. Log the error and investigate manually.
    return res.status(200).json({ received: true, error: 'Processing error logged.' });
  }

  return res.status(200).json({ received: true });
});

// ─── Stripe event handlers ────────────────────────────────────────────────────

/**
 * Maps Stripe subscription statuses to internal status values.
 */
function stripeStatusToInternal(stripeStatus) {
  const map = {
    active:             'active',
    past_due:           'past_due',
    canceled:           'cancelled',
    incomplete:         'inactive',
    incomplete_expired: 'inactive',
    trialing:           'active',
    unpaid:             'past_due',
  };
  return map[stripeStatus] || 'inactive';
}

/**
 * Determines the Nova News tier from a Stripe subscription object.
 * Matches by looking for the price ID in our known mapping.
 */
function getTierFromStripeSubscription(subscription) {
  const STRIPE_PRICE_IDS = {
    [process.env.STRIPE_PRICE_BRONZE || 'price_bronze_monthly']: 'bronze',
    [process.env.STRIPE_PRICE_SILVER || 'price_silver_monthly']: 'silver',
    [process.env.STRIPE_PRICE_GOLD   || 'price_gold_monthly']:   'gold',
  };

  if (subscription.items && subscription.items.data && subscription.items.data.length > 0) {
    const priceId = subscription.items.data[0].price.id;
    return STRIPE_PRICE_IDS[priceId] || 'bronze'; // default to bronze if unknown
  }
  return 'bronze';
}

async function handleStripeSubscriptionUpsert(stripeSubscription, internalStatus) {
  // Find user by Stripe customer ID stored in metadata
  const userId = stripeSubscription.metadata && stripeSubscription.metadata.user_id;

  if (!userId) {
    console.warn('[webhook/stripe] No user_id in subscription metadata:', stripeSubscription.id);
    return;
  }

  const tier      = getTierFromStripeSubscription(stripeSubscription);
  const endDate   = stripeSubscription.current_period_end
    ? new Date(stripeSubscription.current_period_end * 1000)
    : null;
  const startDate = stripeSubscription.current_period_start
    ? new Date(stripeSubscription.current_period_start * 1000)
    : new Date();

  await pool.withTransaction(async (client) => {
    // Upsert into subscriptions table using stripe_subscription_id as lookup key
    const { rows: [existing] } = await client.query(
      'SELECT id FROM subscriptions WHERE stripe_subscription_id = $1',
      [stripeSubscription.id]
    );

    if (existing) {
      await client.query(`
        UPDATE subscriptions
        SET status = $1, end_date = $2, renewal_date = $2, updated_at = NOW()
        WHERE stripe_subscription_id = $3
      `, [internalStatus, endDate, stripeSubscription.id]);
    } else {
      await client.query(`
        INSERT INTO subscriptions
          (user_id, tier, status, start_date, end_date, payment_method,
           stripe_subscription_id, renewal_date, auto_renew)
        VALUES ($1, $2, $3, $4, $5, 'stripe', $6, $5, TRUE)
        ON CONFLICT DO NOTHING
      `, [userId, tier, internalStatus, startDate, endDate, stripeSubscription.id]);
    }

    // Keep users table in sync
    await client.query(`
      UPDATE users
      SET tier                  = $1,
          subscription_status   = $2,
          subscription_end_date = $3,
          updated_at            = NOW()
      WHERE id = $4
    `, [
      internalStatus === 'active' ? tier : 'free',
      internalStatus,
      endDate,
      userId,
    ]);
  });

  console.log(`[webhook/stripe] Subscription upserted for user ${userId} → tier: ${tier}, status: ${internalStatus}`);
}

async function handleStripeSubscriptionCancelled(stripeSubscription) {
  const userId = stripeSubscription.metadata && stripeSubscription.metadata.user_id;

  if (!userId) {
    console.warn('[webhook/stripe] No user_id in cancelled subscription metadata:', stripeSubscription.id);
    return;
  }

  await pool.withTransaction(async (client) => {
    await client.query(`
      UPDATE subscriptions
      SET status = 'cancelled', updated_at = NOW()
      WHERE stripe_subscription_id = $1
    `, [stripeSubscription.id]);

    await client.query(`
      UPDATE users
      SET tier                = 'free',
          subscription_status = 'cancelled',
          updated_at          = NOW()
      WHERE id = $1
    `, [userId]);
  });

  console.log(`[webhook/stripe] Subscription cancelled for user ${userId}`);
}

async function handleStripePaymentSucceeded(invoice) {
  const userId = invoice.metadata && invoice.metadata.user_id;
  if (!userId) return; // skip if no user context

  const amountNaira = 0; // Stripe amounts in USD/smallest unit; Naira calculated separately
  const amountUsd   = invoice.amount_paid / 100; // convert from cents

  // Find related subscription
  const { rows: [sub] } = await pool.query(
    'SELECT id FROM subscriptions WHERE stripe_subscription_id = $1',
    [invoice.subscription]
  );

  await pool.query(`
    INSERT INTO payments
      (user_id, subscription_id, amount_naira, amount_usd, payment_method,
       status, stripe_transaction_id)
    VALUES ($1, $2, $3, $4, 'stripe', 'completed', $5)
  `, [
    userId,
    sub ? sub.id : null,
    amountNaira,
    amountUsd,
    invoice.payment_intent || invoice.id,
  ]);

  console.log(`[webhook/stripe] Payment succeeded for user ${userId}: $${amountUsd}`);
}

async function handleStripePaymentFailed(invoice) {
  const userId = invoice.metadata && invoice.metadata.user_id;
  if (!userId) return;

  // Update user subscription status to past_due
  await pool.query(`
    UPDATE users
    SET subscription_status = 'past_due', updated_at = NOW()
    WHERE id = $1
  `, [userId]);

  await pool.query(`
    UPDATE subscriptions
    SET status = 'past_due', updated_at = NOW()
    WHERE stripe_subscription_id = $1
  `, [invoice.subscription]);

  console.log(`[webhook/stripe] Payment failed for user ${userId} — status set to past_due`);
}

// ─── POST /webhooks/flutterwave/events ───────────────────────────────────────

/**
 * Flutterwave sends a verif-hash header which should match the HMAC-SHA256
 * of the raw payload using FLUTTERWAVE_SECRET_KEY as the signing key.
 */
router.post('/flutterwave/events', express.json(), async (req, res) => {
  try {
    const flwSecretKey = process.env.FLUTTERWAVE_SECRET_KEY;

    if (flwSecretKey) {
      // ── Verify Flutterwave webhook signature ──────────────────────────────
      const receivedHash = req.headers['verif-hash'];
      if (!receivedHash) {
        return res.status(400).json({ error: 'Missing Flutterwave verification hash.' });
      }

      const expectedHash = crypto
        .createHmac('sha256', flwSecretKey)
        .update(JSON.stringify(req.body))
        .digest('hex');

      if (receivedHash !== expectedHash) {
        console.warn('[webhook/flutterwave] Hash mismatch — possible spoofed webhook.');
        return res.status(401).json({ error: 'Invalid webhook signature.' });
      }
    } else {
      console.warn('[webhook/flutterwave] FLUTTERWAVE_SECRET_KEY not set — skipping signature verification.');
    }

    const { event, data } = req.body;

    if (!event || !data) {
      return res.status(400).json({ error: 'Invalid webhook payload.' });
    }

    console.log('[webhook/flutterwave] Received event:', event);

    switch (event) {
      case 'charge.completed': {
        await handleFlutterwaveChargeCompleted(data);
        break;
      }

      case 'subscription.cancelled': {
        await handleFlutterwaveSubscriptionCancelled(data);
        break;
      }

      default:
        console.log('[webhook/flutterwave] Unhandled event:', event);
    }

    return res.status(200).json({ status: 'success' });
  } catch (err) {
    console.error('[webhook/flutterwave] Error:', err.message);
    return res.status(500).json({ error: 'Webhook processing failed.' });
  }
});

// ─── Flutterwave event handlers ───────────────────────────────────────────────

async function handleFlutterwaveChargeCompleted(data) {
  const { status, amount, currency, customer, meta, tx_ref, id: flwTransactionId } = data;

  if (status !== 'successful') {
    console.log('[webhook/flutterwave] Charge not successful — status:', status);
    return;
  }

  // meta.user_id and meta.tier must be set when initiating the Flutterwave payment
  const userId = meta && meta.user_id;
  const tier   = meta && meta.tier;

  if (!userId || !tier) {
    console.warn('[webhook/flutterwave] Missing user_id or tier in payment meta:', tx_ref);
    return;
  }

  const amountNaira = currency === 'NGN' ? amount : 0;
  const amountUsd   = currency === 'USD' ? amount : 0;

  await pool.withTransaction(async (client) => {
    // Cancel existing active subscriptions
    await client.query(`
      UPDATE subscriptions SET status = 'cancelled', updated_at = NOW()
      WHERE user_id = $1 AND status = 'active'
    `, [userId]);

    // Create subscription
    const startDate = new Date();
    const endDate   = new Date(startDate);
    endDate.setDate(endDate.getDate() + 30);

    const { rows: [sub] } = await client.query(`
      INSERT INTO subscriptions
        (user_id, tier, status, start_date, end_date, payment_method, renewal_date, auto_renew)
      VALUES ($1, $2, 'active', $3, $4, 'flutterwave', $4, TRUE)
      RETURNING id
    `, [userId, tier, startDate, endDate]);

    // Record payment
    await client.query(`
      INSERT INTO payments
        (user_id, subscription_id, amount_naira, amount_usd, payment_method,
         status, stripe_transaction_id)
      VALUES ($1, $2, $3, $4, 'flutterwave', 'completed', $5)
    `, [userId, sub.id, amountNaira, amountUsd, String(flwTransactionId)]);

    // Update user
    await client.query(`
      UPDATE users
      SET tier                  = $1,
          subscription_status   = 'active',
          subscription_end_date = $2,
          updated_at            = NOW()
      WHERE id = $3
    `, [tier, endDate, userId]);
  });

  console.log(`[webhook/flutterwave] Payment completed for user ${userId} → tier: ${tier}`);
}

async function handleFlutterwaveSubscriptionCancelled(data) {
  const userId = data.meta && data.meta.user_id;
  if (!userId) {
    console.warn('[webhook/flutterwave] No user_id in subscription cancelled event');
    return;
  }

  await pool.withTransaction(async (client) => {
    await client.query(`
      UPDATE subscriptions SET status = 'cancelled', updated_at = NOW()
      WHERE user_id = $1 AND status = 'active'
    `, [userId]);

    await client.query(`
      UPDATE users
      SET tier = 'free', subscription_status = 'cancelled', updated_at = NOW()
      WHERE id = $1
    `, [userId]);
  });

  console.log(`[webhook/flutterwave] Subscription cancelled for user ${userId}`);
}

module.exports = router;
