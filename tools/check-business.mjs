// Usage: node tools/check-business.mjs [local site URL]. External destinations are mocked.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const base = (process.argv[2] || readFileSync(new URL('.serve-url', import.meta.url), 'utf8').trim()).replace(/\/$/, '');
const data = JSON.parse(readFileSync(new URL('../navigation/data.json', import.meta.url)));
const sites = [...data.quickLinks, ...data.groups.flatMap(group => group.items)];
const expected = sites.map(site => new URL(site.url).href).sort();
const landscapes = ['beijing', 'taiwan', 'shenzhen', 'xinjiang', 'tibet'];
const engines = [
  ['baidu', 'https://www.baidu.com/s', 'wd'],
  ['bing', 'https://www.bing.com/search', 'q'],
  ['google', 'https://www.google.com/search', 'q'],
  ['yuanbao', 'https://so.qq.com/isearch', 'query'],
];
const origin = new URL(base).origin;
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-webgl', '--mute-audio'] });
const errors = [];

async function openPage(mobile) {
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    isMobile: mobile, hasTouch: mobile, reducedMotion: mobile ? 'no-preference' : 'reduce',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: 'li-search-engine', value: 'google' },
      { name: 'li-biz-recent-v1', value: JSON.stringify([sites[0].id]) },
    ] }] },
  });
  await context.route(url => url.origin !== origin, route => route.fulfill({ body: 'Mock destination', contentType: 'text/html' }));
  const page = await context.newPage();
  if (mobile) {
    // Exercise autoplay without waiting through several eight-second intervals.
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
    await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));
  }
  page.on('pageerror', error => errors.push(error.message));
  const pixelResources = [];
  const banners = new Set();
  page.on('request', request => {
    if (/\/assets\/scenes\/hero[^/]*\.webp|\/vendor\/three\//.test(request.url())) pixelResources.push(request.url());
    const image = new URL(request.url()).pathname.match(/\/assets\/ui\/business\/(\w+)\.webp$/)?.[1];
    if (landscapes.includes(image)) banners.add(image);
  });
  // Detect obsolete reads as well as writes, even if the app catches exceptions.
  page.on('console', message => {
    if (message.text().startsWith('Retired storage key:')) errors.push(message.text());
  });
  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem']) {
      const original = Storage.prototype[method];
      Storage.prototype[method] = function (key, ...args) {
        if (['li-search-engine', 'li-biz-recent-v1'].includes(key)) console.warn('Retired storage key:', method, key);
        return original.call(this, key, ...args);
      };
    }
  });
  await page.goto(base + '/?style=business');
  await page.locator('.biz-card').first().waitFor();
  await selectedBanner(page, 'beijing');
  assert.deepEqual([...banners], ['beijing'], 'Only the opening banner should load at startup');
  assert.deepEqual(await page.locator('.biz-hero [data-landscape]').evaluateAll(nodes => nodes.map(n => n.dataset.landscape)), landscapes);
  assert.equal(await page.locator('#business-shell a[href*="directory.html"]').count(), 0);
  assert.equal(await page.locator('#business-shell :is(a,button)').filter({ hasText: /目录(与备份)?管理/ }).count(), 0);
  assert(await page.locator('.biz-header a[href*="view=3d"]').count());
  assert.deepEqual(pixelResources, [], 'Opening the business layout should not start the pixel scene');
  assert.equal(await page.locator('.biz-search :checked').inputValue(), 'baidu');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), page.viewportSize().width);
  return page;
}

async function selectedBanner(page, name) {
  const active = page.locator('.biz-hero [data-landscape][aria-pressed="true"]');
  await page.locator('.biz-hero [data-landscape="' + name + '"][aria-pressed="true"]').waitFor({ timeout: 5000 });
  assert.equal(await active.count(), 1);
}

async function openLink(page, locator) {
  const [popup, request] = await Promise.all([
    page.context().waitForEvent('page'),
    page.context().waitForEvent('request', req => req.isNavigationRequest() && new URL(req.url()).origin !== origin),
    locator.click(),
  ]);
  await popup.waitForLoadState();
  assert.equal(await popup.evaluate(() => window.opener), null);
  assert.equal(request.method(), 'GET');
  await popup.close();
  return new URL(request.url());
}

async function switchStyle(page, style) {
  const button = page.locator(style === 'craft' ? '.biz-header [data-switch-style]' : '.site-header [data-switch-style]');
  const rect = await button.boundingBox();
  const width = page.viewportSize().width;
  assert(rect && rect.x + rect.width <= width && rect.x + rect.width > width / 2 && rect.y >= 0 && rect.y < 100,
    'Switch to ' + style + ' should be visible at top right: ' + JSON.stringify(rect));
  await button.click();
  await page.waitForSelector('html[data-site-style="' + style + '"]:not(.style-transitioning)');
  assert.equal(await page.locator('#business-shell').isVisible(), style === 'business');
  assert.equal(await page.locator('#flat-home').isVisible(), style === 'craft');
}

try {
  const page = await openPage(false);
  const urls = selector => page.locator(selector).evaluateAll(links => links.map(a => a.href).sort());
  for (const selector of ['.biz-card a', '.room-card a']) assert.deepEqual(await urls(selector), expected);
  for (const name of landscapes.slice(1)) {
    await page.locator('.biz-hero [data-landscape="' + name + '"]').click();
    await selectedBanner(page, name);
  }
  assert.equal(await page.locator('.biz-search [name=engine]').count(), engines.length);
  const keyword = '商务导航 C++ & 资源?';
  for (const [id, action, key] of engines) {
    await page.locator('.biz-search label:has(input[value="' + id + '"])').click();
    await page.fill('#biz-query', '  ' + keyword + '  ');
    const url = await openLink(page, page.locator('.biz-search button[type=submit]'));
    assert.equal(url.origin + url.pathname, action);
    assert.deepEqual([...url.searchParams], [[key, keyword]]);
    assert.equal(await page.inputValue('#biz-query'), '');
  }
  await switchStyle(page, 'craft');
  assert.equal(await page.locator('.site-search :checked').inputValue(), 'yuanbao');
  await page.locator('.site-search label:has(input[value=bing])').click();
  await switchStyle(page, 'business');
  assert.equal(await page.locator('.biz-search :checked').inputValue(), 'bing');
  assert.equal(await page.evaluate(() => localStorage.getItem('li-site-style')), 'business');
  await page.locator('.biz-tools [data-theme]').click();
  assert.equal(await page.getAttribute('html', 'data-biz-theme'), 'dark');

  const pins = page.locator('#biz-pins a');
  assert(await pins.count() > 0);
  const target = await pins.first().getAttribute('href');
  assert.equal((await openLink(page, pins.first())).href, target);
  await page.keyboard.press('Control+k');
  await page.fill('#biz-cmdk input', '目录管理');
  assert.equal(await page.locator('#biz-cmdk :is(a,button)').filter({ hasText: '目录管理' }).count(), 0);
  assert.equal(await page.locator('#biz-cmdk a[href*="directory.html"]').count(), 0);
  await page.fill('#biz-cmdk input', new URL(target).hostname);
  assert((await urls('#biz-cmdk a')).includes(target));
  await page.keyboard.press('Escape');
  await page.locator('#biz-cmdk').waitFor({ state: 'hidden' });

  // A new favorite must appear even if the shortcut row is already full.
  const add = page.locator('.biz-card:has([data-star][aria-pressed=false])').first();
  const addedUrl = await add.locator('a').getAttribute('href');
  await add.locator('[data-star]').click();
  assert.equal(await pins.first().getAttribute('href'), addedUrl);

  await page.fill('#biz-filter', 'no-matching-website-12345');
  assert.equal(await page.locator('.biz-card').count(), 0);
  await page.locator('.biz-categories [data-category=finance]').click();
  assert.equal(await page.inputValue('#biz-filter'), '');
  assert.equal(await page.locator('.biz-card').count(), data.groups.find(g => g.id === 'bookmarks-f2').items.length);
  const subcategories = page.locator('.biz-categories .biz-subcategories [data-category]');
  assert(await subcategories.count() > await page.locator('.biz-categories .biz-category-main').count());
  const subId = await subcategories.first().getAttribute('data-category');
  await subcategories.first().click();
  const subUrls = await urls('.biz-card a');
  assert(subUrls.length > 0 && subUrls.length < expected.length);
  for (const layout of ['compact', 'ledger', 'standard']) {
    await page.locator('button[data-density="' + layout + '"]').click();
    assert.equal(await page.getAttribute('#biz-groups', 'data-layout'), layout);
  }

  await page.locator('.biz-header nav [data-category=starred]').click();
  const stars = page.locator('.biz-card [data-star][aria-pressed=true]');
  assert((await urls('.biz-card a')).includes(addedUrl));
  for (let n = await stars.count(); n > 0; n--) await stars.first().click();
  assert.equal(await pins.count(), 0);
  await page.reload();
  await page.locator('.biz-card').first().waitFor();
  assert.equal(await pins.count(), 0);
  assert.equal(await page.getAttribute('html', 'data-biz-theme'), 'dark');
  await page.locator('.biz-tools [data-theme]').click();
  assert.equal(await page.getAttribute('html', 'data-biz-theme'), 'light');
  assert.equal(await page.locator('.biz-search :checked').inputValue(), 'baidu');
  const first = page.locator('.biz-card').first();
  await first.locator('[data-star]').click();
  assert.equal(await pins.first().getAttribute('href'), await first.locator('a').getAttribute('href'));
  await page.context().close();

  const phone = await openPage(true);
  await phone.clock.runFor(8300);
  await selectedBanner(phone, 'taiwan');
  await phone.locator('.biz-hero [data-playback]').click();
  await phone.clock.runFor(8300);
  await selectedBanner(phone, 'taiwan');
  await phone.locator('.biz-hero [data-playback]').click();
  await phone.clock.runFor(8300);
  await selectedBanner(phone, 'shenzhen');
  await phone.clock.resume();
  await phone.locator('.biz-categories [data-catalog]').click();
  await phone.locator('#biz-catalog [data-category="' + subId + '"]').click();
  await phone.locator('#biz-catalog').waitFor({ state: 'hidden' });
  assert.deepEqual(await phone.locator('.biz-card a').evaluateAll(links => links.map(a => a.href).sort()), subUrls);
  await switchStyle(phone, 'craft');
  await switchStyle(phone, 'business');
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth), phone.viewportSize().width);
  assert.deepEqual(errors, []);
  console.log('PASS business navigation:', expected.length, 'links, carousel, categories, four engines, privacy, favorites, layouts and mobile switching');
} finally {
  await browser.close();
}
