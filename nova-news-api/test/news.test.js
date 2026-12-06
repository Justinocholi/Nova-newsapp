'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { collectAll, selectStory } = require('../news/collector');
const { canonicalUrl, normalize, terms } = require('../news/model');
const { answerQuestion, extractTakeaways, summarizeArticle } = require('../news/intelligence');
const { configuredProviders, createExtractor, currentBench, dev3ToolsNews, download, parseFeed, publisherMetadata, robotsAllow, duckDuckGo, newsData, oxylabs } = require('../news/providers');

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

test('official publisher feeds work without credentials and an explicit RSS list replaces them', () => {
  const publicFeeds = configuredProviders({ NEWS_GOOGLE_ENABLED: 'false', NEWS_DDG_ENABLED: 'false' })
    .filter(provider => provider.id.startsWith('rss-'));
  assert(publicFeeds.some(provider => provider.id === 'rss-nodejs-blog'));
  assert(publicFeeds.some(provider => provider.id === 'rss-go-blog'));
  for (const category of ['africa', 'business', 'education', 'entertainment', 'health', 'politics', 'science', 'sports']) {
    assert(publicFeeds.some(provider => provider.id === 'rss-bbc-' + category));
  }
  assert(publicFeeds.some(provider => provider.id === 'rss-un-peace-security'));
  const replaced = configuredProviders({
    NEWS_GOOGLE_ENABLED: 'false', NEWS_DDG_ENABLED: 'false', DEV3TOOLS_NEWS_ENABLED: 'false',
    NEWS_RSS_FEEDS_JSON: '[]', NEWS_CURRENT_BENCH_ENABLED: 'false',
  });
  assert.deepEqual(replaced, []);
  const [release] = parseFeed(`<feed><title>Example project</title><entry>
    <title>v1.2.3</title><link rel="alternate" href="https://publisher.org/release"/>
    <published>${raw.publishedAt}</published>
  </entry></feed>`, { category: 'tech', titlePrefix: 'Project ' });
  assert.equal(release.title, 'Project v1.2.3');
  assert.equal(release.category, 'tech');
  assert.equal(release.source, 'Example project');
  assert.equal(release.publishedAt, raw.publishedAt);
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

test('NewsData.io is the first configured provider and normalizes attributed Nigeria headlines', async () => {
  assert.equal(configuredProviders({ NEWSDATA_API_KEY: 'unit-test-key' })[0].id, 'newsdata');
  assert(!configuredProviders({}).some(provider => provider.id === 'newsdata'));
  assert.throws(() => configuredProviders({ NEWSDATA_API_KEY: 'unit-test-key', NEWSDATA_COUNTRY: 'Nigeria' }), /two-letter/);

  const provider = newsData('unit-test-key', 'NG', async (url, options) => {
    assert.equal(url.origin, 'https://newsdata.io');
    assert.equal(url.pathname, '/api/1/latest');
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      apikey: 'unit-test-key', country: 'ng', language: 'en', timezone: 'UTC',
    });
    assert.equal(options.redirect, 'error');
    return Response.json({
      status: 'success',
      results: [{
        title: raw.title, link: raw.url, source_name: raw.source, description: raw.excerpt,
        image_url: 'https://publisher.org/railway.jpg', pubDate: '2026-06-08 10:00:00', category: ['top', 'technology'],
      }],
      nextPage: 'unused-cursor',
    });
  });
  const [item] = await provider.collect();
  const article = normalize(item, provider.id, now);
  assert.equal(article.source, raw.source);
  assert.equal(article.sourceUrl, 'https://publisher.org/story?utm_source=feed&edition=1');
  assert.equal(article.publishedAt.toISOString(), raw.publishedAt.replace('Z', '.000Z'));
  assert.equal(article.category, 'tech');
  assert.equal(article.country, 'NG');
  assert.equal(article.imageUrl, 'https://publisher.org/railway.jpg');
});

test('NewsData.io accepts empty pages and reports errors without exposing provider response data', async () => {
  const empty = newsData('unit-test-key', 'ng', async () => Response.json({ status: 'success', results: [] }));
  assert.deepEqual(await empty.collect(), []);
  const rejected = newsData('unit-test-key', 'ng', async () => Response.json({
    status: 'error', results: { message: 'sensitive upstream details' },
  }));
  await assert.rejects(rejected.collect(), { message: 'NewsData.io returned an unsuccessful or invalid response' });
  const limited = newsData('unit-test-key', 'ng', async () => new Response('sensitive upstream details', { status: 429 }));
  await assert.rejects(limited.collect(), { message: 'Provider HTTP 429' });
});

test('dev3tools/NewsAPI uses the public repository and discards old articles from mixed snapshots', async () => {
  const latest = new Date(Date.now() - 60_000).toISOString();
  const recent = {
    source: { name: raw.source }, title: raw.title, url: raw.url,
    description: raw.excerpt, urlToImage: 'https://publisher.org/railway.jpg', publishedAt: latest,
    content: 'Article text Nova should not import',
  };
  const provider = dev3ToolsNews('gb', 'technology', false, async (url, options) => {
    assert.equal(url.href, 'https://raw.githubusercontent.com/dev3tools/NewsAPI/HEAD/top-headlines/category/technology/gb.json');
    assert.equal(options.headers.Authorization, undefined);
    return Response.json({ status: 'ok', articles: [{ ...recent, publishedAt: '2022-04-21T12:05:07Z' }, recent] });
  });
  const items = await provider.collect();
  assert.equal(items.length, 1);
  const article = normalize(items[0], provider.id);
  assert.equal(article.source, raw.source);
  assert.equal(article.category, 'tech');
  assert.equal(article.country, 'GB');
  assert.equal(article.publishedAt.toISOString(), latest);
  assert.equal(article.imageUrl, 'https://publisher.org/railway.jpg');
  assert.equal(items[0].content, undefined);
});

test('dev3tools/NewsAPI flags stale feeds unless archive imports are explicitly enabled', async () => {
  const publishedAt = '2022-04-21T12:05:07Z';
  const fetcher = async () => Response.json({ status: 'ok', articles: [{ title: raw.title, url: raw.url, publishedAt }] });
  await assert.rejects(dev3ToolsNews('us', 'general', false, fetcher).collect(), /last seven days/);
  const [archived] = await dev3ToolsNews('us', 'general', true, fetcher).collect();
  assert.equal(archived.publishedAt, publishedAt);
  assert.equal(archived.category, 'world');
  assert(configuredProviders({}).some(provider => provider.id === 'dev3tools-newsapi-us-general'));
  assert(!configuredProviders({ DEV3TOOLS_NEWS_ENABLED: 'false' }).some(provider => provider.id.startsWith('dev3tools')));
  assert.throws(() => configuredProviders({ DEV3TOOLS_NEWS_COUNTRY: 'ng' }), /Unsupported DEV3TOOLS_NEWS_COUNTRY/);
  assert.throws(() => configuredProviders({ DEV3TOOLS_NEWS_CATEGORIES: '../general' }), /Unsupported DEV3TOOLS_NEWS_CATEGORIES/);
  assert.deepEqual(
    configuredProviders({ DEV3TOOLS_NEWS_COUNTRY: 'GB', DEV3TOOLS_NEWS_CATEGORIES: 'general, science, general' })
      .filter(provider => provider.id.startsWith('dev3tools')).map(provider => provider.id),
    ['dev3tools-newsapi-gb-general', 'dev3tools-newsapi-gb-science'],
  );
});

test('public discovery snapshot imports only fresh direct headlines and preserves original attribution', async () => {
  const published = new Date(Date.now() - 60_000).toISOString();
  const nigeria = { title: raw.title, url: 'https://punchng.com/nigeria-story/', published, category: 'Nigeria', categories: ['Nigeria', 'Politics'], summary: 'Do not import copied excerpts.' };
  const world = { title: 'World story', url: 'https://www.bbc.co.uk/news/articles/story', published, category: 'World' };
  const snapshot = {
    generated_at: published,
    articles: [nigeria, world, { ...world, url: 'https://news.google.com/rss/articles/token' },
      { ...world, published: '2020-01-01T00:00:00Z' }, { ...nigeria, category: 'Unknown' }],
  };
  const provider = currentBench(async url => {
    assert.equal(url.href, 'https://raw.githubusercontent.com/Adura2410/Current-bench-/main/data/news.json');
    return Response.json(snapshot);
  });
  assert.deepEqual(await provider.collect(), [
    { title: nigeria.title, url: nigeria.url, publishedAt: published, category: 'nigeria', source: 'Punch Nigeria', country: 'NG', categories: ['nigeria', 'politics'] },
    { title: world.title, url: world.url, publishedAt: published, category: 'world', source: 'BBC News', categories: [] },
  ]);
  const stale = currentBench(async () => Response.json({ ...snapshot, generated_at: '2020-01-01T00:00:00Z' }));
  await assert.rejects(stale.collect(), /no recent snapshot/);
  assert(configuredProviders({}).some(provider => provider.id === 'current-bench'));
  assert(!configuredProviders({ NEWS_CURRENT_BENCH_ENABLED: 'false' }).some(provider => provider.id === 'current-bench'));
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
