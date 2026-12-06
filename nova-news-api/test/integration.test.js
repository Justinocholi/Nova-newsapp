'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const test = require('node:test');

const database = process.env.TEST_DATABASE_URL;

test('API journeys preserve account, collection, story, and cache behavior', {
  skip: database ? false : 'Set TEST_DATABASE_URL to a disposable nova_test_* database',
  timeout: 30_000,
}, async t => {
  assert.match(new URL(database).pathname, /^\/nova_test_[a-z0-9_]+$/, 'Use a dedicated test database');
  Object.assign(process.env, {
    DATABASE_URL: database,
    NODE_ENV: 'test',
    JWT_SECRET: randomBytes(32).toString('hex'),
    JWT_REFRESH_SECRET: randomBytes(32).toString('hex'),
    PORT: '0',
    FRONTEND_URL: 'http://localhost:8080',
  });
  delete process.env.OPENAI_API_KEY;
  const output = spawnSync(process.execPath, ['db/migrate.js'], { encoding: 'utf8' });
  assert.equal(output.status, 0, output.stderr);
  const pool = require('../db/pool');
  const { collectAll } = require('../news/collector');
  const { dev3ToolsNews, newsData } = require('../news/providers');
  const { server } = require('../server');
  if (!server.listening) await once(server, 'listening');
  t.after(async () => {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await pool.end();
  });
  const base = 'http://localhost:' + server.address().port;

  async function call(path, { body, token, cookie, method = body ? 'POST' : 'GET', status = 200 } = {}) {
    const headers = {};
    if (body) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    if (cookie) headers.Cookie = cookie;
    const response = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const data = response.headers.get('content-type')?.includes('json') ? await response.json() : await response.text();
    assert.equal(response.status, status, typeof data === 'string' ? data : JSON.stringify(data));
    return { data, headers: response.headers };
  }

  const password = 'Integration-Test-2026!';
  const email = randomBytes(6).toString('hex') + '@mail.invalid';
  const user = await call('/api/auth/register', {
    body: { email, password, first_name: 'Nova', last_name: 'Reader' }, status: 201,
  });
  const cookie = user.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly/);
  assert.equal(user.data.user.role, 'user');
  const login = await call('/api/auth/login', { body: { email, password } });
  const refreshed = await call('/api/auth/refresh-token', { method: 'POST', cookie: login.headers.get('set-cookie').split(';')[0] });
  const token = refreshed.data.accessToken;
  assert.equal((await call('/api/users/profile', { token })).data.user.email, email);
  await call('/api/news-account/preferences', {
    method: 'PUT', token, body: { categories: ['nigeria'], topics: ['railway'], breaking_alerts: true },
  });
  await call('/api/admin/articles', { token, status: 403 });

  const second = await call('/api/auth/register', {
    body: { email: 'another-' + email, password, first_name: 'Other', last_name: 'Reader' }, status: 201,
  });
  assert.deepEqual((await call('/api/news-account/preferences', { token: second.data.accessToken })).data.categories, []);
  const { rows: [permissions] } = await pool.query("SELECT pg_has_role(current_user, 'pg_read_all_data', 'MEMBER') AS permitted");
  if (permissions.permitted) {
    await pool.withTransaction(async client => {
      await client.query('SET LOCAL ROLE pg_read_all_data');
      assert.equal((await client.query('SELECT user_id FROM news_preferences')).rowCount, 0);
      await client.query("SELECT set_config('nova.user_id', $1, true)", [user.data.user.id]);
      assert.deepEqual((await client.query('SELECT user_id FROM news_preferences')).rows.map(row => row.user_id), [user.data.user.id]);
    });
  }

  const publishedAt = new Date(Date.now() - 60_000).toISOString();
  const fixture = {
    title: 'Lagos railway expansion opens new stations', source: 'QA Publisher A',
    url: 'https://publisher-a.org/railway', category: 'nigeria', state: 'lagos', country: 'NG', categories: ['politics'], publishedAt,
    excerpt: 'The Lagos railway expansion will add three new stations.',
  };
  const adapters = [
    { id: 'fixture-rss', collect: async () => [fixture, { ...fixture, url: fixture.url + '?utm_source=test' }] },
    newsData('unit-test-key', 'ng', async () => Response.json({
      status: 'success',
      results: [{
        source_name: 'QA Publisher B', link: 'https://publisher-b.org/railway',
        title: 'Lagos railway expansion opens stations', description: 'The Lagos railway expansion will begin service on Monday.',
        category: ['top'], pubDate: publishedAt,
      }, {
        title: 'Abuja education ministry opens school', category: ['education'], source_name: 'QA Publisher B',
        link: 'https://publisher-b.org/school', description: 'The education ministry is enrolling new students.', pubDate: publishedAt,
      }],
    })),
    dev3ToolsNews('us', 'general', true, async () => Response.json({
      status: 'ok', articles: [{
        title: 'Historical global headline', url: 'https://publisher-c.org/archive',
        source: { name: 'QA Publisher C' }, publishedAt: '2022-04-21T12:05:07Z',
      }],
    })),
  ];
  const errors = [];
  const options = { wait: async () => {}, log: event => { if (event.error) errors.push(event.error); } };
  const first = await collectAll(adapters, options);
  assert(first.every(result => result.healthy), errors.join('; '));
  assert.equal(first.find(result => result.provider === 'newsdata').count, 2);
  const archive = (await call('/api/news/feed?country=US&category=world')).data.articles;
  assert.equal(archive.length, 1);
  assert.equal(archive[0].published_at, '2022-04-21T12:05:07.000Z');
  await collectAll(adapters, options);
  const failed = await collectAll([{ id: 'fixture-rss', collect: async () => { throw new Error('fixture outage'); } }], options);
  assert.equal(failed[0].healthy, false);

  const feed = await call('/api/news/feed?q=railway&state=lagos&category=nigeria&country=NG&mode=breaking');
  assert.equal(feed.data.articles.length, 1);
  assert.equal(feed.data.articles[0].publisher_count, 2);
  assert.match(feed.headers.get('cache-control'), /stale-if-error/);
  const article = feed.data.articles[0];
  const story = (await call('/api/news/stories/' + article.story_id)).data;
  assert.equal(story.articles.length, 2);
  assert.equal(story.perspectives.length, 2);
  assert.equal((await call('/api/news/feed?category=education')).data.articles.length, 1);
  assert.equal((await call('/api/news/feed?category=politics')).data.articles.length, 1);
  assert.equal((await call('/api/news/feed?source=QA%20Publisher%20A')).data.articles.length, 1);
  assert.equal((await call('/api/news/feed?from=2026-02-31', { status: 400 })).data.error, 'Invalid discovery filters.');
  assert.equal((await call('/api/news/status')).data.providers.find(provider => provider.provider === 'fixture-rss').healthy, false);

  await call('/api/articles/' + article.id + '/save', { method: 'POST', token });
  assert.deepEqual((await call('/api/users/bookmark-ids', { token })).data.ids, [article.id]);
  assert.deepEqual((await call('/api/users/bookmark-ids', { token: second.data.accessToken })).data.ids, []);
  assert.equal((await call('/api/users/bookmarks', { token })).data.bookmarks[0].id, article.id);
  assert.equal((await call('/api/news-account/recommendations', { token })).data.articles[0].story_id, article.story_id);
  const detail = (await call('/api/articles/' + article.slug, { token })).data.article;
  assert.equal(detail.id, article.id);
  assert(detail.source_url);
  assert((await call('/api/news/summary/' + article.slug, { method: 'POST' })).data.points.length);
  for (let attempt = 0; attempt < 10; attempt++) {
    const history = (await call('/api/users/reading-history', { token })).data.readingHistory;
    if (history.length) { assert.equal(history[0].id, article.id); break; }
    assert.notEqual(attempt, 9, 'Reading history must record the viewed article');
    await wait(50);
  }
  assert.equal((await call('/api/news-account/alerts', { token })).data.alerts.length, 1);
  await call('/api/news-account/alerts/read', { method: 'POST', token });
  assert((await call('/api/news-account/alerts', { token })).data.alerts[0].read_at);
  assert.deepEqual((await call('/api/news-account/alerts', { token: second.data.accessToken })).data.alerts, []);
  const answer = (await call('/api/news/ask', { body: { question: 'What happened with the Lagos railway?' } })).data;
  assert(answer.items.some(item => item.source.startsWith('QA Publisher')));
  assert.match((await call('/sitemap.xml')).data, new RegExp('/articles/' + article.slug));

  const logout = await call('/api/auth/logout', { method: 'POST', cookie: cookie.split(';')[0] });
  assert.match(logout.headers.get('set-cookie'), /Expires=/);
  await call('/api/auth/refresh-token', { method: 'POST', cookie: cookie.split(';')[0], status: 401 });
  await call('/api/auth/refresh-token', { method: 'POST', status: 401 });
});
