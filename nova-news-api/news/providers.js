'use strict';

const { XMLParser } = require('fast-xml-parser');
const { CATEGORIES, canonicalUrl, cleanText, webUrl } = require('./model');

const parser = new XMLParser({
  ignoreAttributes: false, processEntities: false,
  parseTagValue: false, parseAttributeValue: false,
});
const USER_AGENT = 'NovaNewsBot/2.0';
const array = value => value == null ? [] : Array.isArray(value) ? value : [value];
const text = value => typeof value === 'string' ? value : value?.['#text'];
const xmlUrl = value => typeof value === 'string' ? value.replace(/&amp;/gi, '&') : undefined;

async function download(input, hosts, options = {}, fetcher = fetch) {
  const url = webUrl(input);
  if (!url || !hosts.includes(url.hostname)) throw new Error('Destination is outside this provider’s allowlist');
  const response = await fetcher(url, {
    ...options,
    headers: { 'User-Agent': USER_AGENT, ...options.headers },
    redirect: 'error', signal: AbortSignal.timeout(8000),
  });
  if (response.status === 404 && options.allowMissing) {
    await response.body?.cancel();
    return '';
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`Provider HTTP ${response.status}`);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > 2_000_000) throw new Error('Provider response exceeded 2 MB');
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString('utf8');
}

function parseFeed(xml, settings = {}) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('Unsupported feed declaration');
  const doc = parser.parse(xml);
  const channel = doc.rss?.channel || doc.feed;
  if (!channel) throw new Error('Unsupported feed format');
  return array(channel.item ?? channel.entry).slice(0, 80).map(entry => ({
    title: text(entry.title),
    url: xmlUrl(text(entry.link) || array(entry.link).find(link => !link['@_rel'] || link['@_rel'] === 'alternate')?.['@_href']),
    source: text(entry.source) || text(channel.title),
    excerpt: text(entry.description ?? entry.summary),
    imageUrl: array(entry['media:thumbnail'] ?? entry['media:content'])[0]?.['@_url'],
    publishedAt: entry.pubDate ?? entry.published ?? entry.updated,
    ...settings,
  }));
}

function publisherMetadata(html) {
  const values = {};
  for (const match of html.matchAll(/<meta\s+[^>]+>/gi)) {
    const attrs = Object.fromEntries([...match[0].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)]
      .map(([, name, double, single]) => [name.toLowerCase(), double ?? single]));
    const key = attrs.property || attrs.name;
    if (key && attrs.content && values[key] === undefined) values[key] = attrs.content;
  }
  return {
    excerpt: cleanText(values['og:description'] || values.description, 420),
    imageUrl: canonicalUrl(values['og:image']),
  };
}

function robotsAllow(robots, pathname) {
  // Conservatively honor any deny rule in a group that can apply to this crawler.
  let agents = [];
  let hadRule = false;
  for (const line of robots.split(/\r?\n/)) {
    const [, key, value] = line.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/) || [];
    if (!key) continue;
    if (key.toLowerCase() === 'user-agent') {
      if (hadRule) agents = [];
      agents.push(value.toLowerCase());
      hadRule = false;
    } else {
      hadRule = true;
      if (key.toLowerCase() !== 'disallow' || !value ||
          !agents.some(agent => agent === '*' || USER_AGENT.toLowerCase().startsWith(agent))) continue;
      const end = value.endsWith('$');
      const path = end ? value.slice(0, -1) : value;
      const pattern = path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
      if (new RegExp('^' + pattern + (end ? '$' : '')).test(pathname)) return false;
    }
  }
  return true;
}

function createExtractor(hosts, fetcher = fetch) {
  const robots = new Map();
  return async article => {
    const url = webUrl(article.url);
    if (!url || !hosts.includes(url.hostname)) return article;
    if (!robots.has(url.origin)) {
      robots.set(url.origin, download(new URL('/robots.txt', url), hosts, { allowMissing: true }, fetcher));
    }
    try {
      if (!robotsAllow(await robots.get(url.origin), url.pathname + url.search)) return article;
      const metadata = publisherMetadata(await download(url, hosts, {}, fetcher));
      return { ...article, excerpt: article.excerpt || metadata.excerpt, imageUrl: article.imageUrl || metadata.imageUrl };
    } catch {
      return article;
    }
  };
}

function rss(id, url, settings, fetcher) {
  const host = webUrl(url)?.hostname;
  if (!host) throw new Error(`Invalid HTTPS feed URL for ${id}`);
  return { id, async collect() { return parseFeed(await download(url, [host], {}, fetcher), settings); } };
}

function duckDuckGo(query, fetcher) {
  return {
    id: 'duckduckgo',
    async collect() {
      const hostname = 'duckduckgo.com';
      const page = new URL('https://' + hostname + '/');
      page.searchParams.set('q', query);
      const html = await download(page, [hostname], {}, fetcher);
      const token = html.match(/vqd\s*[:=]\s*['"]?([\d-]+)/)?.[1] || html.match(/vqd=([\d-]+)/)?.[1];
      if (!token) throw new Error('DuckDuckGo returned no search token');
      const url = new URL('https://' + hostname + '/news.js');
      url.search = new URLSearchParams({ q: query, vqd: token, l: 'wt-wt', o: 'json', noamp: '1' });
      const response = JSON.parse(await download(url, [hostname], {}, fetcher));
      if (!Array.isArray(response.results)) throw new Error('DuckDuckGo returned an unexpected news schema');
      return response.results.slice(0, 60).map(item => ({
        title: item.title, url: item.url, source: item.source, excerpt: item.excerpt || item.body,
        publishedAt: typeof item.date === 'number' ? item.date * 1000 : item.date, imageUrl: item.image,
        category: 'nigeria', country: 'NG',
      }));
    },
  };
}

function newsData(apiKey, country = 'ng', fetcher) {
  const url = new URL('https://newsdata.io/api/1/latest');
  const countryCode = country.trim().toLowerCase();
  if (!/^[a-z]{2}$/.test(countryCode)) throw new Error('NEWSDATA_COUNTRY must be a two-letter country code');
  url.search = new URLSearchParams({ apikey: apiKey, country: countryCode, language: 'en', timezone: 'UTC' });
  return {
    id: 'newsdata',
    async collect() {
      const body = await download(url, [url.hostname], {}, fetcher);
      let response;
      try {
        response = JSON.parse(body);
      } catch {
        throw new Error('NewsData.io returned invalid JSON');
      }
      if (response?.status !== 'success' || !Array.isArray(response.results)) {
        throw new Error('NewsData.io returned an unsuccessful or invalid response');
      }
      return response.results.slice(0, 80).map(item => {
        const category = array(item?.category)
          .map(value => value === 'technology' ? 'tech' : value)
          .find(value => CATEGORIES.includes(value));
        const date = item?.pubDate;
        // The API returns a UTC wall-clock timestamp when timezone=UTC.
        const publishedAt = typeof date === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(date)
          ? date.replace(' ', 'T') + 'Z' : date;
        return {
          title: item?.title, url: item?.link, source: item?.source_name, excerpt: item?.description,
          imageUrl: item?.image_url, publishedAt, country: countryCode.toUpperCase(),
          category: category || (countryCode === 'ng' ? 'nigeria' : 'world'),
        };
      });
    },
  };
}

const DEV3TOOLS_COUNTRIES = ['au', 'fr', 'gb', 'in', 'ru', 'us'];
const DEV3TOOLS_CATEGORIES = {
  general: 'world', business: 'business', entertainment: 'entertainment',
  health: 'health', science: 'science', sports: 'sports', technology: 'tech',
};

function dev3ToolsNews(country, category, includeArchive, fetcher) {
  if (!DEV3TOOLS_COUNTRIES.includes(country)) throw new Error('Unsupported DEV3TOOLS_NEWS_COUNTRY');
  if (!Object.hasOwn(DEV3TOOLS_CATEGORIES, category)) throw new Error('Unsupported DEV3TOOLS_NEWS_CATEGORIES entry');
  const host = 'raw.githubusercontent.com';
  const url = `https://${host}/dev3tools/NewsAPI/HEAD/top-headlines/category/${category}/${country}.json`;
  return {
    id: `dev3tools-newsapi-${country}-${category}`,
    async collect() {
      const body = await download(url, [host], {}, fetcher);
      let response;
      try {
        response = JSON.parse(body);
      } catch {
        throw new Error('dev3tools/NewsAPI returned invalid JSON');
      }
      if (response?.status !== 'ok' || !Array.isArray(response.articles)) {
        throw new Error('dev3tools/NewsAPI returned an unsuccessful or invalid response');
      }

      const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const articles = response.articles.filter(item => typeof item?.publishedAt === 'string' &&
        (includeArchive || Date.parse(item.publishedAt) >= cutoff));
      if (!includeArchive && response.articles.length && !articles.length) {
        throw new Error('dev3tools/NewsAPI snapshot has no articles published in the last seven days');
      }
      return articles.slice(0, 80).map(item => ({
        title: item.title, url: item.url, source: item.source?.name, excerpt: item.description,
        imageUrl: item.urlToImage, publishedAt: item.publishedAt, country: country.toUpperCase(),
        category: DEV3TOOLS_CATEGORIES[category],
      }));
    },
  };
}

function oxylabs(username, password, query, fetcher) {
  return {
    id: 'oxylabs',
    async collect() {
      const body = JSON.stringify({ source: 'google_search', query, parse: true, context: [{ key: 'tbm', value: 'nws' }] });
      const response = JSON.parse(await download('https://realtime.oxylabs.io/v1/queries', ['realtime.oxylabs.io'], {
        method: 'POST', body,
        headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(username + ':' + password).toString('base64') },
      }, fetcher));
      const results = response.results?.flatMap(result => {
        const content = result.content?.results;
        return array(content?.news?.items ?? content?.news ?? content?.organic);
      }) ?? [];
      if (!results.length) throw new Error('Oxylabs returned no parsed news results');
      return results.slice(0, 60).map(item => ({
        title: item.title, url: item.url, source: item.source,
        excerpt: item.desc ?? item.description, publishedAt: item.published_at ?? item.date,
        category: 'nigeria', country: 'NG',
      }));
    },
  };
}

function configuredProviders(env = process.env) {
  const providers = [];
  if (env.NEWSDATA_API_KEY?.trim()) {
    providers.push(newsData(env.NEWSDATA_API_KEY.trim(), env.NEWSDATA_COUNTRY || 'ng'));
  }
  if (env.DEV3TOOLS_NEWS_ENABLED !== 'false') {
    const country = (env.DEV3TOOLS_NEWS_COUNTRY || 'us').trim().toLowerCase();
    const categories = [...new Set((env.DEV3TOOLS_NEWS_CATEGORIES || 'general').split(',')
      .map(category => category.trim().toLowerCase()))];
    for (const category of categories) {
      providers.push(dev3ToolsNews(country, category, env.DEV3TOOLS_NEWS_INCLUDE_ARCHIVE === 'true'));
    }
  }
  const query = env.NEWS_DISCOVERY_QUERY || 'Nigeria current affairs';
  if (env.NEWS_GOOGLE_ENABLED !== 'false') {
    const searches = [
      { query, category: 'nigeria', country: 'NG' },
      { query: 'Africa news', category: 'africa' },
      ...['lagos', 'abuja', 'kano', 'rivers'].map(state => ({ query: state + ' Nigeria news', category: 'nigeria', country: 'NG', state })),
      ...Object.entries({
        politics: 'politics', business: 'business markets', tech: 'technology', science: 'science',
        health: 'public health', sports: 'sports', entertainment: 'entertainment',
        world: 'world news', education: 'education', security: 'security news',
      }).map(([category, phrase]) => ({ query: phrase, category })),
    ];
    for (const entry of searches) {
      const url = new URL('https://news.google.com/rss/search');
      url.search = new URLSearchParams({ q: entry.query + ' when:2d', hl: 'en-NG', gl: 'NG', ceid: 'NG:en' });
      providers.push(rss('google-news-' + (entry.state || entry.category), url, { category: entry.category, country: entry.country, state: entry.state }));
    }
  }
  if (env.NEWS_DDG_ENABLED !== 'false') providers.push(duckDuckGo(query));
  const feeds = env.NEWS_RSS_FEEDS_JSON
    ? JSON.parse(env.NEWS_RSS_FEEDS_JSON)
    : [];
  for (const { id, url, category, country, state } of feeds) {
    if (!/^[a-z\d-]{1,40}$/.test(id)) throw new Error('Invalid RSS provider ID');
    providers.push(rss('rss-' + id, url, { category, country, state }));
  }
  if (env.OXYLABS_USERNAME && env.OXYLABS_PASSWORD) {
    providers.push(oxylabs(env.OXYLABS_USERNAME, env.OXYLABS_PASSWORD, query));
  }
  if (new Set(providers.map(provider => provider.id)).size !== providers.length) throw new Error('Duplicate provider ID');
  return providers;
}

module.exports = { configuredProviders, createExtractor, dev3ToolsNews, download, duckDuckGo, newsData, oxylabs, parseFeed, publisherMetadata, robotsAllow, rss };
