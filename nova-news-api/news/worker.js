'use strict';

require('dotenv').config();
const { setTimeout: sleep } = require('node:timers/promises');
const pool = require('../db/pool');
const { collectAll } = require('./collector');
const { configuredProviders, createExtractor } = require('./providers');

let stopping = false;
const stop = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => { stopping = true; stop.abort(); });
}

async function main() {
  const once = process.argv.includes('--once');
  const interval = Math.max(2 * 60_000, (Number(process.env.NEWS_REFRESH_MINUTES) || 10) * 60_000);
  const hosts = (process.env.NEWS_EXTRACT_HOSTS || '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
  const providers = configuredProviders();
  do {
    const results = await collectAll(providers, { extract: createExtractor(hosts) });
    if (once) {
      if (!results.some(result => result.healthy && result.count > 0)) process.exitCode = 1;
      break;
    }
    if (!stopping) await sleep(interval, undefined, { signal: stop.signal }).catch(error => {
      if (error.name !== 'AbortError') throw error;
    });
  } while (!stopping);
}

main().catch(error => {
  console.error(JSON.stringify({ event: 'news_worker_error', error: error.message }));
  process.exitCode = 1;
}).finally(() => pool.end());
