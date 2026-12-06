const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const test = require('node:test');
const { chromium } = require('playwright-core');

const base = process.env.NOVA_BROWSER_URL;

test('desktop and mobile readers can discover, save, and revisit coverage', {
  skip: base ? false : 'Set NOVA_BROWSER_URL to the isolated browser test server',
  timeout: 55_000,
}, async t => {
  const origin = new URL(base).origin;
  assert.match(new URL(origin).hostname, /^(localhost|127\.0\.0\.1)$/, 'Use a local fixture server');
  const browser = await chromium.launch({
    executablePath: process.env.NOVA_CHROMIUM || '/usr/bin/chromium',
  });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1360, height: 860 } });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(7000);

  const fixture = await page.request.get(origin + '/api/news/feed?category=nigeria');
  const feed = await fixture.json();
  const article = feed.articles.find(row => row.source.startsWith('QA Publisher'));
  assert(article, 'Run the API integration test to populate the disposable fixture database');

  await page.goto(origin + '/');
  await page.getByRole('heading', { name: 'Today’s news' }).waitFor();
  await page.getByRole('link', { name: article.title, exact: true }).first().waitFor();

  await page.goto(origin + '/register');
  const email = randomBytes(8).toString('hex') + '@mail.invalid';
  const password = 'Browser-journey-26!';
  await page.getByLabel('First Name').fill('Nova');
  await page.getByLabel('Last Name').fill('Reader');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create Account' }).click();
  await page.waitForURL(origin + '/');

  await page.goto(origin + '/search');
  await page.getByRole('textbox', { name: 'Search keywords' }).fill('railway');
  await page.getByRole('combobox', { name: 'Category' }).selectOption('nigeria');
  await page.getByRole('button', { name: 'Search coverage' }).click();
  await page.getByRole('heading', { name: /results for/i }).waitFor();
  await page.getByRole('link', { name: article.title, exact: true }).first().click();
  await page.getByRole('heading', { name: article.title }).waitFor();
  await page.getByRole('button', { name: 'Save article', exact: true }).click();
  await page.getByRole('button', { name: 'Saved', exact: true }).waitFor();
  await page.getByRole('link', { name: 'Explore this story' }).click();
  await page.getByRole('heading', { name: 'Coverage timeline' }).waitFor();
  assert.equal(await page.locator('.news-timeline li').count(), 2);

  await page.goto(origin + '/dashboard/bookmarks');
  await page.getByRole('heading', { name: 'Saved articles' }).waitFor();
  await page.getByRole('link', { name: article.title, exact: true }).waitFor();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL(origin + '/');

  await page.goto(origin + '/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await page.waitForURL(origin + '/');
  await page.goto(origin + '/dashboard/reading-history');
  await page.getByRole('link', { name: article.title, exact: true }).first().waitFor();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + '/category/nigeria');
  await page.getByRole('heading', { name: 'Nigeria', exact: true }).waitFor();
  await page.getByRole('link', { name: article.title, exact: true }).waitFor();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile layout must fit the viewport');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('navigation', { name: 'More navigation' }).getByRole('link', { name: 'Ask Nova' }).click();
  await page.getByLabel('Your question').fill('What happened with the Lagos railway?');
  await page.getByRole('button', { name: 'Find reporting' }).click();
  await page.getByRole('heading', { name: 'Relevant publisher excerpts' }).waitFor();
  assert(await page.getByRole('link', { name: 'Source coverage' }).count() > 0);
  assert.deepEqual(errors, []);
});
