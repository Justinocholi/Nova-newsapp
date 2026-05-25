'use strict';

require('dotenv').config();

const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  console.warn('[DB] WARNING: DATABASE_URL is not set. Using default fallback.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/nova_news',
  max: 10,                  // maximum number of clients in the pool
  idleTimeoutMillis: 30000, // close idle clients after 30 seconds
  connectionTimeoutMillis: 5000, // return an error after 5 seconds if connection cannot be made
  ssl: process.env.NODE_ENV === 'production'
    ? { rejectUnauthorized: false } // needed for managed Postgres (e.g. Render, Railway)
    : false,
});

// Log unexpected pool-level errors so they don't crash the process silently
pool.on('error', (err) => {
  console.error('[DB] Unexpected pool error:', err.message);
});

// Helper: run a query and return rows directly
pool.query.bind(pool);

// Helper for transactions — passes a client to the callback
pool.withTransaction = async (callback) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

module.exports = pool;
