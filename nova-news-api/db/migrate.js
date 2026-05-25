'use strict';

/**
 * Migration runner — reads all *.sql files from the migrations/ folder
 * in lexicographic (numeric) order and executes them against the database.
 *
 * Usage:  node db/migrate.js
 *
 * The script is idempotent: SQL files should use IF NOT EXISTS / CREATE OR REPLACE
 * so they can be re-run safely.  A simple migrations_log table tracks which
 * files have already been applied so they are skipped on subsequent runs.
 */

require('dotenv').config();

const fs = require('fs');
const path = require('path');
const pool = require('./pool');

const MIGRATIONS_DIR = path.join(__dirname, '..', 'migrations');

async function ensureMigrationTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS migrations_log (
      id          SERIAL PRIMARY KEY,
      filename    VARCHAR(255) UNIQUE NOT NULL,
      applied_at  TIMESTAMP DEFAULT NOW()
    )
  `);
}

async function getAppliedMigrations(client) {
  const result = await client.query('SELECT filename FROM migrations_log ORDER BY filename');
  return new Set(result.rows.map((r) => r.filename));
}

async function runMigrations() {
  console.log('[migrate] Starting database migration...');

  // Read all .sql files in migrations directory, sorted numerically
  let files;
  try {
    files = fs.readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort(); // lexicographic order works because files are named 001_, 002_, etc.
  } catch (err) {
    console.error('[migrate] Could not read migrations directory:', err.message);
    process.exit(1);
  }

  if (files.length === 0) {
    console.log('[migrate] No migration files found in', MIGRATIONS_DIR);
    process.exit(0);
  }

  const client = await pool.connect();

  try {
    await ensureMigrationTable(client);
    const applied = await getAppliedMigrations(client);

    let newCount = 0;

    for (const file of files) {
      if (applied.has(file)) {
        console.log(`[migrate] Skipping (already applied): ${file}`);
        continue;
      }

      const filePath = path.join(MIGRATIONS_DIR, file);
      const sql = fs.readFileSync(filePath, 'utf8');

      console.log(`[migrate] Applying: ${file}`);

      // Run the entire migration file inside a transaction so a partial failure
      // doesn't leave the database in an inconsistent state.
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(
          'INSERT INTO migrations_log (filename) VALUES ($1)',
          [file]
        );
        await client.query('COMMIT');
        newCount++;
        console.log(`[migrate] Applied:  ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(`[migrate] FAILED to apply ${file}:`, err.message);
        throw err; // abort remaining migrations
      }
    }

    if (newCount === 0) {
      console.log('[migrate] Database is already up to date.');
    } else {
      console.log(`[migrate] Done. Applied ${newCount} migration(s).`);
    }
  } finally {
    client.release();
    await pool.end();
  }
}

runMigrations().catch((err) => {
  console.error('[migrate] Fatal error:', err.message);
  process.exit(1);
});
