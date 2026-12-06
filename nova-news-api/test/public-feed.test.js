'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createPublicNewsHandler, loadPublicNews } = require('../news/public-feed');

const published_at = new Date().toISOString();
const nigeria = {
  id: 'lagos', slug: 'lagos', title: 'Lagos rail update', source: 'Punch Nigeria',
  source_url: 'https://punchng.com/rail-update/', category: 'nigeria', categories: ['nigeria', 'politics'], country: 'NG',
  state: 'national', topics: ['lagos', 'rail'], excerpt: '', published_at,
};
const world = {
  id: 'summit', slug: 'summit', title: 'Leaders meet at climate summit', source: 'BBC News',
  source_url: 'https://www.bbc.co.uk/news/articles/summit', category: 'world',
  state: 'national', topics: ['climate', 'summit'], excerpt: '', published_at,
};

async function invoke(handler, query, method = 'GET') {
  const response = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(status) { this.statusCode = status; return this; },
    json(body) { this.body = body; },
  };
  await handler({ method, query }, response);
  return response;
}

test('the public deployment serves attributed headlines, search, topics, and article detail without a database', async () => {
  let loads = 0;
  const handler = createPublicNewsHandler(async () => {
    loads += 1;
    return { articles: [nigeria, world], providers: [{ provider: 'current-bench', healthy: true }] };
  });
  const [feed, selected] = await Promise.all([
    invoke(handler, { resource: 'feed', limit: '1' }),
    invoke(handler, { resource: 'feed', category: 'world', q: 'climate' }),
  ]);
  assert.equal(feed.statusCode, 200);
  assert.equal(feed.body.nextPage, 2);
  assert.equal(feed.body.articles[0].source, 'Punch Nigeria');
  assert.match(feed.headers['Cache-Control'], /s-maxage=300/);
  assert.deepEqual(selected.body.articles, [world]);
  assert.deepEqual((await invoke(handler, { resource: 'feed', category: 'politics' })).body.articles, [nigeria]);
  assert.deepEqual((await invoke(handler, { resource: 'topics' })).body.sources, ['BBC News', 'Punch Nigeria']);
  assert.equal((await invoke(handler, { resource: 'article', slug: 'lagos' })).body.article.source_url, nigeria.source_url);
  assert.equal((await invoke(handler, { resource: 'article', slug: 'nonexistent' })).statusCode, 404);
  assert.equal((await invoke(handler, { resource: 'status' })).body.providers[0].healthy, true);
  assert.equal((await invoke(handler, { resource: 'feed', country: 'ng' })).statusCode, 400);
  assert.equal((await invoke(handler, { resource: 'feed' }, 'POST')).statusCode, 405);
  assert.deepEqual((await invoke(handler, { resource: 'feed', mode: 'breaking' })).body.articles, []);
  assert.equal(loads, 1);
});

test('a headline found in multiple sources keeps each category without duplicating the article', async () => {
  const item = {
    title: nigeria.title, url: nigeria.source_url, source: nigeria.source, publishedAt: published_at,
    category: 'nigeria', categories: ['politics'],
  };
  const snapshot = await loadPublicNews([
    { id: 'national', collect: async () => [item] },
    { id: 'business', collect: async () => [{ ...item, url: item.url + '?utm_source=feed', category: 'business' }] },
  ]);
  assert.equal(snapshot.articles.length, 1);
  assert.deepEqual(snapshot.articles[0].categories, ['nigeria', 'politics', 'business']);
  const handler = createPublicNewsHandler(async () => snapshot);
  for (const category of snapshot.articles[0].categories) {
    const response = await invoke(handler, { resource: 'feed', category });
    assert.equal(response.body.articles[0].slug, snapshot.articles[0].slug);
  }
});

test('provider outages return an explicit error instead of a successful empty feed', async () => {
  const handler = createPublicNewsHandler(async () => { throw new Error('Upstream fetch failed'); });
  const response = await invoke(handler, { resource: 'feed' });
  assert.equal(response.statusCode, 503);
  assert.equal(response.headers['Cache-Control'], 'no-store');
});
