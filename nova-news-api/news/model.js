'use strict';

const { createHash } = require('node:crypto');
const { isIP } = require('node:net');
const slugify = require('slugify');

const CATEGORIES = ['politics', 'business', 'tech', 'science', 'health', 'sports', 'entertainment', 'world', 'africa', 'nigeria', 'education', 'security'];
const STATES = ['national', 'lagos', 'abuja', 'kano', 'rivers'];
const COMMON = new Set('about after again also among announces breaking could first from have into latest more news over report reports says said than that their there these they this those today under update were what when where which while will with would'.split(' '));
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function cleanText(input, limit = 650) {
  if (typeof input !== 'string') return '';
  const decode = (_, entity) => {
    if (entity[0] !== '#') return ENTITIES[entity] ?? ' ';
    const hexadecimal = entity[1]?.toLowerCase() === 'x';
    const point = parseInt(entity.slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10);
    return point > 31 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
      ? String.fromCodePoint(point) : ' ';
  };
  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, decode)
    .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\/\s*\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, limit);
}

function webUrl(input) {
  try {
    const url = new URL(input);
    if (url.protocol !== 'https:' || url.port || url.username || url.password ||
        !url.hostname.includes('.') || isIP(url.hostname) ||
        /\.(localhost|local|internal|lan|test|invalid|example|onion)\.?$/i.test(url.hostname) ||
        url.hostname.endsWith('.')) return null;
    url.hash = '';
    return url;
  } catch {
    return null;
  }
}

function canonicalUrl(input) {
  const url = webUrl(input);
  if (!url || url.href.length > 2048) return null;
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.+|fbclid|gclid|igshid|mc_cid|mc_eid)$/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  if (url.pathname !== '/') url.pathname = url.pathname.replace(/\/$/, '');
  return url.href;
}

function terms(text) {
  return [...new Set((text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? [])
    .filter(word => !COMMON.has(word)))].slice(0, 32);
}

function similarity(left, right) {
  const set = new Set(right);
  const shared = left.filter(word => set.has(word)).length;
  return shared >= 3 ? shared / new Set([...left, ...right]).size : 0;
}

function normalize(raw, provider, now = new Date()) {
  const title = cleanText(raw.title, 260);
  const sourceUrl = webUrl(raw.url)?.href;
  const canonicalSourceUrl = canonicalUrl(raw.url);
  const publishedAt = new Date(raw.publishedAt);
  if (!title || !canonicalSourceUrl || !raw.publishedAt || !Number.isFinite(publishedAt.getTime()) ||
      publishedAt > new Date(now.getTime() + 3600_000)) return null;
  const category = CATEGORIES.includes(raw.category) ? raw.category : 'world';
  const newsCategories = [...new Set([category, ...(Array.isArray(raw.categories)
    ? raw.categories.filter(value => CATEGORIES.includes(value)) : [])])];
  const source = cleanText(raw.source, 140) || new URL(sourceUrl).hostname;
  const excerpt = cleanText(raw.excerpt, 420);
  const country = /^[A-Z]{2}$/.test(raw.country) ? raw.country : null;
  const hash = createHash('sha256').update(canonicalSourceUrl).digest('hex').slice(0, 18);
  return {
    title, source, sourceUrl, canonicalSourceUrl, excerpt, publishedAt, category, newsCategories, country, provider,
    state: STATES.includes(raw.state) ? raw.state : 'national',
    imageUrl: canonicalUrl(raw.imageUrl), topics: terms(title).slice(0, 10),
    slug: `${slugify(title, { lower: true, strict: true }).slice(0, 145) || 'article'}-${hash}`,
  };
}

module.exports = { CATEGORIES, canonicalUrl, cleanText, normalize, similarity, terms, webUrl };
