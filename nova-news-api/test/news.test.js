'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { collectAll, selectStory } = require('../news/collector');
const { canonicalUrl, normalize, terms } = require('../news/model');
const { answerQuestion, extractTakeaways, summarizeArticle } = require('../news/intelligence');
const { createExtractor, download, parseFeed, publisherMetadata, robotsAllow, duckDuckGo, oxylabs } = require('../news/providers');

const now = new Date('2026-06-08T12:00:00Z');
const raw = {
  title: 'Lagos railway expansion opens new stations',
  url: 'https://publisher.org/story?utm_source=feed&edition=1#body',
  source: 'The Publisher',
  publishedAt: '2026-06-08T10:00:00Z',
  excerpt: 'The railway agency announced the opening of three stations. Trains will start running on Monday.',
};

test('normalizes source metadata and rejects unsafe or malformed links and timestamps', () => {
  const article = normalize(raw, 'rss-test', now);
  assert.equal(article.canonicalSourceUrl, 'https://publisher.org/story?edition=1');
  assert.equal(article.sourceUrl, 'https://publisher.org/story?utm_source=feed&edition=1');
  assert.equal(article.slug, normalize({ ...raw, url: article.sourceUrl }, 'google', now).slug);
  for (const url of ['file:///etc/passwd', 'http://publisher.org/', 'https://127.1/', 'https://public.org@localhost/', 'https://dev.internal/']) {
    assert.equal(canonicalUrl(url), null);
  }
  assert.equal(normalize({ ...raw, publishedAt: 'tomorrow' }, 'rss', now), null);
  assert.equal(normalize({ ...raw, publishedAt: '2029-01-01' }, 'rss', now), null);
});

test('groups similar recent headlines while keeping unrelated headlines apart', () => {
  const article = normalize(raw, 'rss-test', now);
  const relevant = { category: article.category, terms: terms('Lagos railway expansion opens stations'), id: 1 };
  const unrelated = { category: article.category, terms: terms('Lagos school board opens sports meeting'), id: 2 };
  assert.equal(selectStory(article, [unrelated, relevant]).id, 1);
  assert.equal(selectStory(article, [unrelated]), null);
});

test('RSS extraction retains attribution and safely normalizes publisher metadata', () => {
  const [article] = parseFeed(`<rss><channel><title>Wire</title><item>
    <title>Railway &amp; transit</title><link>${raw.url.replace('&', '&amp;')}</link>
    <source url="https://publisher.org/">The Publisher</source>
    <description><![CDATA[<p>Three new stations</p>]]></description><pubDate>${raw.publishedAt}</pubDate>
    </item></channel></rss>`, { category: 'nigeria' });
  const normalized = normalize(article, 'rss', now);
  assert.equal(normalized.title, 'Railway & transit');
  assert.equal(normalized.source, 'The Publisher');
  assert.equal(normalized.excerpt, 'Three new stations');
  assert.deepEqual(publisherMetadata('<meta content="A &amp; B" property="og:description"><meta property="og:image" content="https://publisher.org/a.png">'),
    { excerpt: 'A & B', imageUrl: 'https://publisher.org/a.png' });
  assert.throws(() => parseFeed('<!DOCTYPE rss><rss/>'), /Unsupported/);
});

test('publisher extraction obeys robots and rejects redirects and unlisted hosts', async () => {
  const requests = [];
  const fetcher = async (url, options) => {
    assert.equal(options.redirect, 'error');
    requests.push(url.pathname);
    return new Response('User-agent: *\nDisallow: /private');
  };
  assert.equal(robotsAllow('User-agent: *\nDisallow: /news*secret$', '/news/secret'), false);
  const extract = createExtractor(['publisher.org'], fetcher);
  const disallowed = { ...raw, url: 'https://publisher.org/private/news' };
  assert.equal(await extract(disallowed), disallowed);
  await assert.rejects(download('https://unlisted.org/x', ['publisher.org'], {}, fetcher), /allowlist/);
  assert.deepEqual(requests, ['/robots.txt']);
});

test('search adapters use configured contracts without requiring paid credentials', async () => {
  const ddg = duckDuckGo('railway', async url => new Response(url.pathname === '/'
    ? 'window.vqd="4-12345"'
    : JSON.stringify({ results: [{ title: raw.title, url: raw.url, date: 1780912800 }] })));
  assert.equal((await ddg.collect())[0].url, raw.url);
  const paid = oxylabs('test-user', 'test-password', 'railway', async (url, request) => {
    assert.equal(url.hostname, 'realtime.oxylabs.io');
    assert.equal(JSON.parse(request.body).source, 'google_search');
    assert.match(request.headers.Authorization, /^Basic /);
    return Response.json({ results: [{ content: { results: { news: [{ title: raw.title, url: raw.url, date: raw.publishedAt }] } } }] });
  });
  assert.equal((await paid.collect())[0].title, raw.title);
});

test('provider failure retries and preserves independently collected articles', async () => {
  const stored = [];
  let attempts = 0;
  const results = await collectAll([
    { id: 'offline', collect: async () => { attempts += 1; throw new Error('unavailable'); } },
    { id: 'rss', collect: async () => [raw] },
  ], { persist: async row => stored.push(row), status: async () => {}, wait: async () => {}, log: () => {} });
  assert.equal(attempts, 2);
  assert.deepEqual(results.map(row => row.healthy), [false, true]);
  assert.equal(stored.length, 1);
});

test('Ask Nova keeps publisher citations when the model is unavailable and discloses missing evidence', async () => {
  assert.equal(extractTakeaways(raw.excerpt).length, 2);
  const articles = [{ ...raw, source_url: raw.url, slug: 'lagos-railway' }];
  const answer = await answerQuestion('railway stations', articles, async () => { throw new Error('offline'); });
  assert.equal(answer.mode, 'source-excerpts');
  assert.equal(answer.items[0].url, raw.url);
  assert.match(answer.notice, /cannot independently verify/);
  const missing = await answerQuestion('forestry', articles, async () => null);
  assert.equal(missing.items.length, 0);
  assert.match(missing.notice, /enough evidence/);
});

test('article summaries use extractive model output or a deterministic fallback', async () => {
  const content = 'First sentence provides verified program context. Second sentence explains the railway timetable. Third sentence lists the station locations. Fourth sentence describes the source of funding.';
  const editorial = { title: 'Public editorial article', content };
  const assisted = await summarizeArticle(editorial, async (_, evidence) => [evidence[3], evidence[0]]);
  assert.equal(assisted.mode, 'model-assisted');
  assert.match(assisted.points[0], /^Fourth/);
  const fallback = await summarizeArticle(editorial, async () => { throw new Error('offline'); });
  assert.equal(fallback.mode, 'source-excerpts');
  assert.equal(fallback.points.length, 3);
  const external = await summarizeArticle({ ...editorial, provider: 'rss', excerpt: raw.excerpt });
  assert.equal(external.points.length, 2);
});
