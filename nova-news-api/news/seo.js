'use strict';

const express = require('express');
const path = require('node:path');
const { readFile } = require('node:fs/promises');
const pool = require('../db/pool');
const { safeSources } = require('../routes/news');
const { canonicalUrl, cleanText } = require('./model');

const router = express.Router();
const xml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
})[char]);
function siteOrigin() {
  try {
    const url = new URL(process.env.PUBLIC_SITE_URL || process.env.FRONTEND_URL || '');
    return ['https:', 'http:'].includes(url.protocol) ? url.origin : null;
  } catch {
    return null;
  }
}

router.get('/sitemap.xml', async (_, res, next) => {
  try {
    const origin = siteOrigin();
    if (!origin) return res.sendStatus(503);
    const { rows } = await pool.query(`
      SELECT a.slug, a.updated_at FROM articles a WHERE ${safeSources}
      ORDER BY a.published_at DESC LIMIT 10000
    `);
    const entries = ['/', '/search', '/trending'].map(page => `<url><loc>${xml(origin + page)}</loc></url>`);
    for (const row of rows) {
      entries.push(`<url><loc>${xml(origin + '/articles/' + encodeURIComponent(row.slug))}</loc><lastmod>${row.updated_at.toISOString()}</lastmod></url>`);
    }
    res.set('Cache-Control', 'public, max-age=300').type('application/xml')
      .send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join('')}</urlset>`);
  } catch (error) {
    next(error);
  }
});

function serveFrontend(app) {
  if (!process.env.FRONTEND_DIST_DIR) return;
  const dist = path.resolve(process.env.FRONTEND_DIST_DIR);
  app.get('/articles/:slug', async (req, res, next) => {
    try {
      const origin = siteOrigin();
      const { rows: [article] } = await pool.query(`
        SELECT a.title, a.excerpt, a.source, a.image_url, a.published_at, a.slug
          FROM articles a WHERE a.slug = $1 AND ${safeSources}
      `, [req.params.slug]);
      if (!origin || !article) return next();
      const title = article.title + ' | Nova News';
      const description = cleanText(article.excerpt, 160) || 'Article coverage on Nova News.';
      const canonical = origin + '/articles/' + encodeURIComponent(article.slug);
      const image = canonicalUrl(article.image_url);
      const schema = JSON.stringify({
        '@context': 'https://schema.org', '@type': 'NewsArticle', headline: article.title, description,
        datePublished: article.published_at.toISOString(), mainEntityOfPage: canonical,
        publisher: { '@type': 'Organization', name: article.source }, ...(image ? { image } : {}),
      }).replace(/</g, '\\u003c');
      const meta = `
        <link rel="canonical" href="${xml(canonical)}">
        <meta property="og:type" content="article">
        <meta property="og:title" content="${xml(title)}">
        <meta property="og:description" content="${xml(description)}">
        <meta property="og:url" content="${xml(canonical)}">
        <meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">
        ${image ? `<meta property="og:image" content="${xml(image)}">` : ''}
        <script type="application/ld+json">${schema}</script>`;
      const html = (await readFile(path.join(dist, 'index.html'), 'utf8'))
        .replace(/<title>.*?<\/title>/, `<title>${xml(title)}</title>`)
        .replace(/<meta name="description"[^>]+>/, `<meta name="description" content="${xml(description)}">`)
        .replace('</head>', meta + '</head>');
      res.type('html').send(html);
    } catch (error) {
      next(error);
    }
  });
  app.use(express.static(dist));
  app.get(/^\/(?!api(?:\/|$)|webhooks(?:\/|$))[^.]*$/, (_, res) => res.sendFile(path.join(dist, 'index.html')));
}

module.exports = { router, serveFrontend };
