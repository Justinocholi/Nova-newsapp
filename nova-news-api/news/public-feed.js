'use strict';

const { configuredProviders } = require('./providers');
const { CATEGORIES, normalize } = require('./model');

const MODES = ['latest', 'top', 'trending', 'breaking', 'editors'];
const STATES = ['national', 'lagos', 'abuja', 'kano', 'rivers'];
const DAY = 86_400_000;
const CACHE_TIME = 5 * 60_000;

async function loadPublicNews(providers = configuredProviders({
  NEWS_GOOGLE_ENABLED: 'false', NEWS_DDG_ENABLED: 'false', DEV3TOOLS_NEWS_ENABLED: 'false',
})) {
  const now = new Date();
  const results = await Promise.allSettled(providers.map(provider => provider.collect()));
  const articles = new Map();
  const status = results.map((result, index) => {
    const provider = providers[index].id;
    const rows = result.status === 'fulfilled' ? result.value : [];
    let healthy = false;
    for (const raw of rows) {
      const article = normalize(raw, provider, now);
      if (!article || article.publishedAt.getTime() < now.getTime() - 14 * DAY) continue;
      healthy = true;
      const existing = articles.get(article.canonicalSourceUrl);
      if (existing) {
        existing.categories = [...new Set([...existing.categories, ...article.newsCategories])];
        continue;
      }
      articles.set(article.canonicalSourceUrl, {
        id: article.slug, slug: article.slug, title: article.title, excerpt: article.excerpt,
        image_url: article.imageUrl, source: article.source, source_url: article.sourceUrl,
        category: article.category, categories: article.newsCategories, state: article.state, country: article.country,
        published_at: article.publishedAt.toISOString(), topics: article.topics,
      });
    }
    return { provider, healthy, last_success: healthy ? now.toISOString() : null, last_attempt: now.toISOString() };
  });

  if (!articles.size) throw new Error('No current headlines returned by public providers');
  return { articles: [...articles.values()].sort((a, b) => b.published_at.localeCompare(a.published_at)), providers: status };
}

function feedPage(articles, query) {
  const { q = '', topic = '', category = '', state = '', country = '', source = '',
    from = '', to = '', mode = 'latest', page = '1', limit = '18' } = query;
  const validDate = date => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))
    && new Date(date).toISOString().slice(0, 10) === date;
  if ([q, topic, category, state, country, source, from, to, mode, page, limit].some(value => typeof value !== 'string') ||
      q.length > 160 || topic.length > 48 || source.length > 140 || !MODES.includes(mode) ||
      (category && !CATEGORIES.includes(category)) || (state && !STATES.includes(state)) ||
      (country && !/^[A-Z]{2}$/.test(country)) || (from && !validDate(from)) || (to && !validDate(to)) ||
      (from && to && from > to) || !/^[1-9]\d{0,2}$/.test(page) || !/^[1-9]\d?$/.test(limit) || Number(limit) > 50) {
    return null;
  }

  // This public service has no editorial selections, alerts, or viewing metrics.
  if (['breaking', 'editors'].includes(mode)) return { articles: [], nextPage: null };
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const results = articles.filter(article =>
    (!category || article.category === category || article.categories?.includes(category)) &&
    (!state || article.state === state) &&
    (!country || article.country === country) &&
    (!source || article.source.toLowerCase() === source.toLowerCase()) &&
    (!topic || article.topics.includes(topic.toLowerCase())) &&
    (!from || article.published_at.slice(0, 10) >= from) &&
    (!to || article.published_at.slice(0, 10) <= to) &&
    (!words.length || words.every(word => (article.title + ' ' + article.excerpt).toLowerCase().includes(word)))
  );

  const start = (Number(page) - 1) * Number(limit);
  const end = start + Number(limit);
  return { articles: results.slice(start, end), nextPage: end < results.length ? Number(page) + 1 : null };
}

function topicsFor(articles) {
  const topics = new Map();
  for (const article of articles) {
    for (const topic of article.topics) topics.set(topic, (topics.get(topic) || 0) + 1);
  }
  return {
    topics: [...topics].sort((a, b) => b[1] - a[1]).slice(0, 16).map(([topic, count]) => ({ topic, count })),
    sources: [...new Set(articles.map(article => article.source))].sort(),
    countries: [...new Set(articles.map(article => article.country).filter(Boolean))].sort(),
  };
}

function createPublicNewsHandler(load = loadPublicNews) {
  let snapshot;
  let fetchedAt = 0;
  let pending;

  function read() {
    if (snapshot && Date.now() - fetchedAt < CACHE_TIME) return Promise.resolve(snapshot);
    pending ??= load().then(result => {
      snapshot = result;
      fetchedAt = Date.now();
      return snapshot;
    }).catch(error => {
      if (snapshot && Date.now() - fetchedAt < DAY) return snapshot;
      throw error;
    }).finally(() => { pending = undefined; });
    return pending;
  }

  return async function publicNews(req, res) {
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      return res.status(405).json({ error: 'Method not allowed.' });
    }
    const { resource, slug } = req.query;
    if (!['feed', 'topics', 'status', 'article'].includes(resource)) {
      return res.status(404).json({ error: 'News endpoint not found.' });
    }

    try {
      const { articles, providers } = await read();
      let body;
      if (resource === 'feed') {
        body = feedPage(articles, req.query);
        if (!body) return res.status(400).json({ error: 'Invalid discovery filters.' });
      } else if (resource === 'topics') {
        body = topicsFor(articles);
      } else if (resource === 'status') {
        body = { providers };
      } else {
        const article = articles.find(item => item.slug === slug);
        if (!article) return res.status(404).json({ error: 'Article not found.' });
        body = { article };
      }
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600, stale-if-error=86400');
      return res.status(200).json(body);
    } catch {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(503).json({ error: 'Public news sources are temporarily unavailable.' });
    }
  };
}

module.exports = { createPublicNewsHandler, loadPublicNews };
