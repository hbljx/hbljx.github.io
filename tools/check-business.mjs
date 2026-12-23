// Usage: node tools/check-business.mjs [local site URL]. External destinations are mocked.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { indexDirectory, picksForDay } from '../navigation/business-discovery.js';

const base = (process.argv[2] || readFileSync(new URL('.serve-url', import.meta.url), 'utf8').trim()).replace(/\/$/, '');
const pixel = JSON.parse(readFileSync(new URL('../navigation/data.json', import.meta.url)));
const { groups } = JSON.parse(readFileSync(new URL('../navigation/business-sources.json', import.meta.url)));
const urlsOf = items => items.map(site => new URL(site.url).href).sort();
const pixelSites = [...pixel.quickLinks, ...pixel.groups.flatMap(group => group.items)];
const pixelUrls = urlsOf(pixelSites);
const sites = groups.flatMap(group => group.items);
const expected = urlsOf(sites);
const topicByUrl = new Map(groups.flatMap(group => group.items.map(site => [new URL(site.url).href, group.id])));
assert.equal(topicByUrl.size, sites.length, 'Every business source should have a distinct URL');
assert.equal(new Set(sites.map(site => site.id)).size, sites.length, 'Source IDs must be unique for visits and favorites');
assert.deepEqual(pixelUrls.filter(url => topicByUrl.has(url)), [], 'Pixel bookmarks and business sources must be separate');
const pixelHosts = new Set(pixelUrls.map(url => new URL(url).hostname.replace(/^www\./, '')));
const directory = indexDirectory({ groups });
const dailyTopics = directory.filter(group => !group.feature);
for (const site of directory.flatMap(group => group.items)) {
  assert(!pixelHosts.has(site.host), 'Pixel host reused in business navigation: ' + site.host);
}
// Exactly six unseen sources, one per topic. Random tie-breaking must not displace them.
const unseen = new Set(dailyTopics.slice(0, 6).map(group => group.items.at(-1).id));
const visited = Object.fromEntries(sites.filter(site => !unseen.has(site.id)).map(site => [site.id, 1]));
const selection = picksForDay(directory, visited, null, 0);
assert.deepEqual(new Set(selection.picks.map(site => site.id)), unseen, 'Prefer unvisited sources');
assert.deepEqual(dailyTopics.map((_, day) => picksForDay(directory, {}, null, day).question.id),
  dailyTopics.map(topic => topic.id), 'Each topic gets one daily question per rotation');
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
    timezoneId: 'Asia/Shanghai',
    isMobile: mobile, hasTouch: mobile, reducedMotion: mobile ? 'no-preference' : 'reduce',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: 'li-search-engine', value: 'google' },
      { name: 'li-biz-recent-v1', value: JSON.stringify([pixelSites[0].id]) },
    ] }] },
  });
  await context.route(url => url.origin !== origin, route => route.fulfill({ body: 'Mock destination', contentType: 'text/html' }));
  const page = await context.newPage();
  if (mobile) {
    // The second carousel interval crosses local midnight, while UTC stays on January 1.
    await page.clock.install({ time: new Date('2026-01-01T23:59:44+08:00') });
    await page.clock.pauseAt(new Date('2026-01-01T23:59:45+08:00'));
  }
  page.on('pageerror', error => errors.push(error.message));
  const pixelResources = [];
  const banners = new Set();
  page.on('request', request => {
    const { pathname } = new URL(request.url());
    if (/\/navigation\/data\.json$|\/assets\/scenes\/hero[^/]*\.webp|\/vendor\/three\//.test(pathname)) pixelResources.push(request.url());
    const image = pathname.match(/\/assets\/ui\/business\/(\w+)\.webp$/)?.[1];
    if (landscapes.includes(image)) banners.add(image);
  });
  // Detect obsolete reads as well as writes, even if the app catches exceptions.
  page.on('console', message => {
    if (message.text().startsWith('Retired storage key:')) errors.push(message.text());
  });
  await page.addInitScript(() => {
    window.styleEffects = [];
    document.addEventListener('animationstart', event => {
      if (event.pseudoElement === '::view-transition-new(root)') {
        window.styleEffects.push(document.documentElement.dataset.styleEffect);
      }
    });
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
  assert.equal(await page.locator('.biz-footer :is([href*="view=3d"],[data-top])').count(), 0);
  assert.equal(await page.locator('.biz-brand .biz-globe').count(), 1);
  assert.deepEqual(pixelResources, [], 'Business startup must not load pixel bookmarks or scenes');
  assert.equal(await page.locator('.biz-search :checked').inputValue(), 'baidu');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), page.viewportSize().width);
  await checkToday(page);
  return page;
}

const cardUrls = page => page.locator('.biz-card a').evaluateAll(links => links.map(a => a.href).sort());
const category = (page, id) => page.locator('.biz-categories [data-category="' + id + '"]');

async function checkToday(page) {
  assert.equal(await category(page, 'today').getAttribute('aria-pressed'), 'true');
  const cards = await page.locator('.biz-card').evaluateAll(nodes =>
    nodes.map(card => ({ topic: card.dataset.topic, url: card.querySelector('a').href })));
  assert.equal(cards.length, 6);
  assert.equal(new Set(cards.map(card => card.topic)).size, 6, 'Today should cover six different topics');
  for (const { topic, url } of cards) {
    assert(topicByUrl.has(url) && topicByUrl.get(url) === topic, 'Unexpected source or topic: ' + url);
  }
  const question = await page.locator('#biz-intro [data-question] span').textContent();
  assert(dailyTopics.some(topic => topic.question === question), 'Unknown daily question: ' + question);
  return { question, cards };
}

async function checkLayout(page, mobile = false) {
  const frame = await page.locator('.biz-landscape img').last().evaluate(img => {
    const r = img.getBoundingClientRect();
    return Math.abs(r.height - r.width * img.naturalHeight / img.naturalWidth) < 1
      && getComputedStyle(img).objectFit === 'contain' && getComputedStyle(img).transform === 'none';
  });
  assert(frame, 'Panorama must keep all four edges at every breakpoint');
  const cards = page.locator('.biz-card:visible');
  assert.equal(await cards.count(), 6);
  const bounds = await cards.evaluateAll(nodes => nodes.map(card => {
    const { left, right, top, bottom } = card.getBoundingClientRect();
    return { topic: card.dataset.topic, left, right, top, bottom, overflow: card.scrollWidth > card.clientWidth };
  }));
  const { width } = page.viewportSize();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  assert.deepEqual(bounds.filter(c => c.overflow || c.left < 0 || c.right > width), [], 'Card overflows horizontally');
  if (mobile) {
    assert(bounds.every((c, i) => !i || c.top >= bounds[i - 1].bottom), 'Mobile cards must stack in one column');
  }
  const tooSmall = await page.evaluate(() => [
    '.biz-brand', '#biz-title', '[data-calendar] span', '.biz-search label span', '#biz-query', '.biz-box button',
    '#biz-filter', '.biz-categories .biz-category-main', '[data-question] span',
    '.biz-card .biz-byline', '.biz-card strong', '.biz-card small',
  ].flatMap(selector => {
    const visible = [...document.querySelectorAll(selector)].filter(el => el.getClientRects().length);
    if (!visible.length) return [selector + ' is missing'];
    const min = Math.min(...visible.map(el => parseFloat(getComputedStyle(el).fontSize)));
    return min < 16 ? [selector + ' is ' + min + 'px'] : [];
  }));
  assert.deepEqual(tooSmall, [], 'Primary business text must be at least 16px at width ' + width);

  const calendar = page.locator('[data-calendar]');
  const periods = page.locator('#biz-periods');
  const engines = page.locator('.biz-search fieldset');
  const time = await calendar.boundingBox();
  assert((await engines.boundingBox()).y - time.y - time.height >= 32, 'Leave space below the date');
  await calendar.click();
  assert.equal(await periods.getByRole('progressbar').count(), 3);
  const panel = await periods.boundingBox();
  assert(panel.x >= 0 && panel.x + panel.width <= width, 'Countdown fits the viewport');
  assert(panel.y + panel.height <= (await engines.boundingBox()).y, 'Countdown must not cover search');
  await page.keyboard.press('Escape');
  assert(await periods.isHidden());
  const globe = await page.locator('.biz-horizon').boundingBox();
  assert(Math.abs(globe.x + globe.width / 2 - width / 2) < 1, 'Center the footer globe');
}

// Hold the texture back so the loading frame can be checked even on localhost.
async function checkGlobeStartup() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await page.route(url => url.origin !== origin, route => route.abort());
  let release;
  const delay = new Promise(resolve => { release = resolve; });
  await page.route('**/land.webp', route => delay.then(() => route.continue()));
  const poster = page.waitForResponse('**/globe.webp');
  await page.goto(base + '/?style=business', { waitUntil: 'domcontentloaded' });
  await page.locator('.biz-card').first().waitFor();
  assert((await poster).ok(), 'Globe poster must be available');
  const sky = page.locator('.biz-sky');
  const canvas = sky.locator('canvas');
  await sky.scrollIntoViewIfNeeded();
  assert.equal(await canvas.getAttribute('data-ready'), null);
  // The old enlarged logo had a black fill across the middle of the globe.
  const frame = sharp(await sky.screenshot());
  const { width, height } = await frame.metadata();
  const blue = await frame.extract({ left: Math.floor(width / 2) - 60, top: Math.floor(height / 2) - 40,
    width: 120, height: 80 }).extractChannel('blue').raw().toBuffer();
  assert(Math.min(...blue) > 40 && Math.max(...blue) > 180, 'Loading globe should be blue and detailed');

  await sky.evaluate(el => window.scrollBy(0, el.getBoundingClientRect().top - innerHeight - 100));
  release();
  await sky.locator('canvas[data-ready]').waitFor({ timeout: 5000 });
  assert((await sky.boundingBox()).y > page.viewportSize().height, 'Paint the first frame before scrolling into view');
  await page.close();
}

async function checkFooter(page) {
  const footer = page.locator('.biz-footer');
  await footer.scrollIntoViewIfNeeded();
  await footer.locator('canvas[data-ready]').waitFor({ timeout: 5000 });
  // Offscreen rendering can pause. Accept any painted frame, including reduced motion.
  await page.waitForFunction(() => {
    const canvas = document.querySelector('.biz-footer canvas.biz-horizon[aria-hidden="true"]');
    if (!canvas?.width || !canvas.height) return false;
    const frame = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    const pixels = new Uint32Array(frame.data.buffer);
    return pixels.some(color => color !== pixels[0]);
  }, null, { polling: 100, timeout: 5000 });
  assert(await footer.locator('.biz-record').filter({ hasText: '鲁ICP备18009664号' }).isVisible());
  const mobile = page.viewportSize().width < 600;
  const path = new URL('.check/business-footer-' + (mobile ? 'phone' : 'desktop') + '.png', import.meta.url);
  await footer.screenshot({ path: fileURLToPath(path) });
  const cities = footer.locator('.biz-city');
  assert.equal(await cities.count(), 4);
  const city = cities.filter({ hasText: '纽约' });
  if (mobile) await city.tap();
  else await city.click();
  assert.equal(await city.getAttribute('aria-pressed'), 'true');
  assert.match(await city.locator('time').innerText(), /^\d\d:\d\d$/);
  await footer.getByRole('button', { name: '恢复地球自转' }).click();
  assert.equal(await city.getAttribute('aria-pressed'), 'false');
  await footer.getByRole('button', { name: '暂停地球自转' }).click();
  assert(await footer.getByRole('button', { name: '恢复地球自转' }).isVisible());
  const about = footer.locator('details summary').filter({ hasText: '关于 Li+' });
  const open = footer.locator('details[open]');
  assert.equal(await open.count(), 0);
  await about.click();
  assert(await open.isVisible());
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), page.viewportSize().width);
  await about.click();
  assert.equal(await open.count(), 0);
  await page.locator('#business-shell [data-top]').click();
  await page.waitForFunction(() => window.scrollY === 0);
}

async function checkReader(page) {
  const reader = page.locator('dialog#biz-reader');
  const hrefs = locator => locator.locator('a').evaluateAll(links => links.map(a => a.href));
  const close = async () => {
    await page.keyboard.press('Escape');
    await reader.waitFor({ state: 'hidden' });
  };
  const [first, second] = await hrefs(page.locator('.biz-card'));
  await page.locator('.biz-card button[data-preview]').first().click();
  await reader.waitFor();
  assert.deepEqual(await hrefs(reader), [first]);
  const domain = reader.locator('a span');
  assert.equal(await domain.innerText(), new URL(first).hostname.replace(/^www\./, ''));
  assert(await domain.evaluate(node => parseFloat(getComputedStyle(node).fontSize) >= 16));
  await reader.locator('button[data-step="1"]').click();
  assert.deepEqual(await hrefs(reader), [second]);
  await reader.locator('button[data-step="-1"]').click();
  assert.deepEqual(await hrefs(reader), [first]);
  await close();

  await page.locator('.biz-header nav [data-feature]').click();
  await page.locator('button[data-compare]').click();
  const pair = reader.locator('.biz-pair');
  const slots = [0, 1].map(i => pair.locator('select[data-slot="' + i + '"]'));
  await slots[0].waitFor();
  const options = await Promise.all(slots.map(slot => slot.inputValue()));
  const links = await hrefs(pair);
  assert.equal(links.length, 2);
  assert.notEqual(links[0], links[1], 'Compare two different original sources');
  const featureUrls = urlsOf(groups.find(group => group.feature).items);
  assert(links.every(url => featureUrls.includes(url)), 'Comparison must use the featured sources');
  for (const [i, slot] of slots.entries()) {
    await slot.selectOption(options[1 - i]);
    options.reverse();
    links.reverse();
    assert.deepEqual(await Promise.all(slots.map(select => select.inputValue())), options);
    assert.deepEqual(await hrefs(pair), links, 'Choosing the same perspective must swap the source links');
  }
  await close();
}

async function selectedBanner(page, name) {
  const active = page.locator('.biz-hero [data-landscape][aria-pressed="true"]');
  await page.locator('.biz-hero [data-landscape="' + name + '"][aria-pressed="true"]').waitFor({ timeout: 5000 });
  assert.equal(await active.count(), 1);
}

// Reuse the desktop test's real style switch and reloads, with autoplay disabled.
async function checkHeroLayout(page, history) {
  const hero = page.locator('.biz-hero');
  const opening = { panorama: 'beijing', split: 'shenzhen', dock: 'xinjiang' };
  const layout = await hero.getAttribute('data-hero-layout');
  assert(Object.hasOwn(opening, layout), 'Unknown hero layout: ' + layout);
  assert.notEqual(layout, history.at(-1), 'Consecutive business visits must differ');
  history.push(layout);
  if (history.length === 3) assert.deepEqual(new Set(history), new Set(Object.keys(opening)));

  const counter = hero.locator('.biz-slide-count');
  const pad = n => String(n).padStart(2, '0');
  async function checkSlide(index) {
    await hero.locator('.biz-landscape img[src$="/' + landscapes[index] + '.webp"]').waitFor({ timeout: 5000 });
    if (layout !== 'panorama') assert.equal(await counter.innerText(), `${pad(index + 1)} / ${pad(landscapes.length)}`);
    assert.equal(await hero.getAttribute('data-hero-layout'), layout, 'Carousel changed the layout');
  }
  const index = landscapes.indexOf(opening[layout]);
  await checkSlide(index);
  assert.equal(await counter.isVisible(), layout !== 'panorama');
  assert.equal(await hero.locator('.biz-now').isVisible(), layout !== 'dock');
  assert.equal(await hero.locator('[data-landscape]:visible').count(), layout === 'panorama' ? landscapes.length : 0);
  assert(await hero.locator('[data-playback]').isVisible());
  await hero.locator('[data-prev]').click();
  await checkSlide((index + landscapes.length - 1) % landscapes.length);
  await hero.locator('[data-next]').click();
  await checkSlide(index);

  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 720 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, layout + ' overflows on mobile');
  assert.equal(await hero.locator('.biz-search label:visible').count(), engines.length);
  assert(await hero.locator('#biz-query').isVisible() && await hero.locator('.biz-box button').isVisible());
  await page.setViewportSize(viewport);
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
  const button = page.locator(style === 'craft'
    ? '.biz-header [data-switch-style="craft"]'
    : '.site-header [data-switch-style="business"]');
  const rect = await button.boundingBox();
  const width = page.viewportSize().width;
  assert(rect && rect.x + rect.width <= width && rect.x + rect.width > width / 2 && rect.y >= 0 && rect.y < 100,
    'Switch to ' + style + ' should be visible at top right: ' + JSON.stringify(rect));
  await button.click();
  await page.waitForSelector('html[data-site-style="' + style + '"]:not(.style-transitioning):not([data-style-effect])');
  const reverse = style === 'craft'
    ? '.site-header [data-switch-style="business"]:visible'
    : '.biz-header [data-switch-style="craft"]:visible';
  assert.deepEqual(await page.locator(reverse).boundingBox(), rect,
    'The reverse switch should occupy the same click target at width ' + width);
  assert.equal(await page.locator('#business-shell').isVisible(), style === 'business');
  assert.equal(await page.locator('#flat-home').isVisible(), style === 'craft');
}

try {
  await checkGlobeStartup();
  const page = await openPage(false);
  const heroHistory = [];
  await checkHeroLayout(page, heroHistory);
  for (const width of [320, 375, 590, 680, 820, 961, 1024, 1152, 1241, 1280]) {
    await page.setViewportSize({ width, height: 720 });
    await checkLayout(page, width <= 720);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await checkFooter(page);
  const initial = await cardUrls(page);
  await page.locator('button[data-shuffle]').click();
  await checkToday(page);
  assert.notDeepEqual(await cardUrls(page), initial, 'Shuffle should show a different set of sources');
  await page.locator('[data-undo]').click();
  assert.deepEqual(await cardUrls(page), initial, 'Restore the previous group');
  await page.locator('button[data-question]').first().click();
  const topicId = await page.locator('.biz-categories [data-category][aria-pressed="true"]').getAttribute('data-category');
  const topic = groups.find(group => group.id === topicId);
  assert(topic, 'The featured question should open a topic');
  assert.deepEqual(await cardUrls(page), urlsOf(topic.items));
  await checkReader(page);
  await category(page, 'today').click();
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
  assert.equal(await page.getAttribute('.biz-hero', 'data-hero-layout'), heroHistory.at(-1), 'Search changed the layout');
  await switchStyle(page, 'craft');
  {
    const worldBox = await page.locator('.site-header .world-link').boundingBox();
    const liquidBox = await page.locator('.site-header [data-switch-style="liquid"]').boundingBox();
    const bizBox = await page.locator('.site-header [data-switch-style="business"]').boundingBox();
    assert(worldBox && liquidBox && bizBox, 'All three right-side craft header controls should be visible');
    assert(worldBox.x + worldBox.width <= liquidBox.x + 1 && liquidBox.x + liquidBox.width <= bizBox.x + 1,
      'Liquid style button must sit between Enter 3D World and Business Style');
    await page.locator('.site-header [data-switch-style="liquid"]').click();
    await page.waitForSelector('html[data-site-style="liquid"]:not(.style-transitioning)');
    assert.equal(await page.locator('#liquid-shell').isVisible(), true);
    const liquidFrame = page.frameLocator('#liquid-shell iframe.liquid-frame');
    await liquidFrame.locator('.tabos-root .desktop-workspace').waitFor();
    await liquidFrame.getByTitle('Mac OS 系统菜单').click();
    await liquidFrame.getByText('切换为像素风格', { exact: true }).click();
    await page.waitForSelector('html[data-site-style="craft"]:not(.style-transitioning)');
  }
  await page.locator('.room-card a').first().waitFor({ state: 'attached' });
  assert.deepEqual(await page.locator('.room-card a').evaluateAll(links => links.map(a => a.href).sort()), pixelUrls);
  assert.equal(await page.locator('.site-search :checked').inputValue(), 'yuanbao');
  await page.locator('.site-search label:has(input[value=bing])').click();
  await switchStyle(page, 'business');
  assert.deepEqual(await page.evaluate(() => window.styleEffects), [], 'Reduced motion should skip the transitions');
  await checkHeroLayout(page, heroHistory);
  assert.equal(await page.locator('.biz-search :checked').inputValue(), 'bing');
  assert.equal(await page.evaluate(() => localStorage.getItem('li-site-style')), 'business');
  await page.locator('.biz-tools [data-theme]').click();
  assert.equal(await page.getAttribute('html', 'data-biz-theme'), 'dark');
  assert.equal(await page.getAttribute('.biz-hero', 'data-hero-layout'), heroHistory.at(-1), 'Theme changed the layout');

  assert.equal(await page.locator('.biz-shelf, #biz-pins').count(), 0);
  assert.equal(await page.locator('#business-shell .biz-subcategories').count(), 0);
  const categories = await page.locator('.biz-categories [data-category]').evaluateAll(nodes => nodes.map(n => n.dataset.category));
  assert.deepEqual(categories.filter(id => !['today', 'all', 'starred'].includes(id)).sort(), groups.map(g => g.id).sort());
  const favorites = page.locator('.biz-header nav [data-category=starred]');
  const stars = page.locator('.biz-card [data-star][aria-pressed=true]');
  await favorites.click();
  assert.equal(await page.locator('.biz-card').count(), 0, 'New visitors should have no favorites');
  await category(page, 'all').click();
  assert.deepEqual(await cardUrls(page), expected);
  assert.equal(await stars.count(), 0);

  const sample = groups[0].items[0];
  const target = new URL(sample.url).href;
  const sampleCard = page.locator('.biz-card:has([data-star="' + sample.id + '"])');
  assert.equal((await openLink(page, sampleCard.locator('a'))).href, target);
  const visits = await page.evaluate(() => JSON.parse(localStorage.getItem('li-observe-visits-v1')));
  assert(visits?.[sample.id] > 0, 'Opening a source should record a visit for that source');
  assert.equal(await stars.count(), 0, 'Opening a source should not add a favorite');
  await page.keyboard.press('Control+k');
  await page.fill('#biz-cmdk input', '目录管理');
  assert.equal(await page.locator('#biz-cmdk :is(a,button)').filter({ hasText: '目录管理' }).count(), 0);
  assert.equal(await page.locator('#biz-cmdk a[href*="directory.html"]').count(), 0);
  const alias = sample.aliases.find(value => ![sample.name, sample.description, sample.prompt].join(' ').includes(value))
    || sample.aliases[0];
  for (const query of [sample.name, alias, sample.prompt, new URL(target).hostname.replace(/^www\./, '')]) {
    await page.fill('#biz-cmdk input', query);
    const results = await page.locator('#biz-cmdk a').evaluateAll(links => links.map(a => a.href));
    assert(results.includes(target), 'Missing source in site search for ' + query);
  }
  await page.keyboard.press('Escape');
  await page.locator('#biz-cmdk').waitFor({ state: 'hidden' });

  await sampleCard.locator('[data-star]').click();
  assert.equal(await stars.count(), 1);
  for (const group of groups) {
    await category(page, group.id).click();
    assert.deepEqual(await cardUrls(page), urlsOf(group.items), 'Wrong sources for ' + group.title);
  }
  // The last topic excludes the sample from the first one. Expanding should retain the query.
  await page.fill('#biz-filter', sample.name);
  assert.equal(await page.locator('.biz-card').count(), 0);
  await page.locator('[data-expand-search]').click();
  assert.equal(await page.inputValue('#biz-filter'), sample.name);
  assert.equal(await category(page, 'all').getAttribute('aria-pressed'), 'true');
  assert((await cardUrls(page)).includes(target));
  for (const query of [alias, sample.prompt]) {
    await page.fill('#biz-filter', query);
    assert((await cardUrls(page)).includes(target), 'Missing source in filter for ' + query);
  }
  await page.fill('#biz-filter', 'no-matching-website-12345');
  assert.equal(await page.locator('.biz-card').count(), 0);
  await page.locator('[data-clear]').click();
  assert.equal(await page.inputValue('#biz-filter'), '');
  assert.deepEqual(await cardUrls(page), expected);
  for (const layout of ['compact', 'ledger', 'standard']) {
    await page.locator('button[data-density="' + layout + '"]').click();
    assert.equal(await page.getAttribute('#biz-groups', 'data-layout'), layout);
  }

  await favorites.click();
  assert.deepEqual(await cardUrls(page), [target]);
  await page.reload();
  await page.locator('.biz-card').first().waitFor();
  await checkHeroLayout(page, heroHistory);
  await favorites.click();
  assert.deepEqual(await cardUrls(page), [target], 'Favorites should survive a reload');
  await stars.click();
  assert.equal(await page.locator('.biz-card').count(), 0);
  await page.reload();
  await page.locator('.biz-card').first().waitFor();
  await checkHeroLayout(page, heroHistory);
  await category(page, 'all').click();
  assert.equal(await stars.count(), 0, 'Removed favorites should stay removed');
  assert.equal(await page.getAttribute('html', 'data-biz-theme'), 'dark');
  await page.locator('.biz-tools [data-theme]').click();
  assert.equal(await page.getAttribute('html', 'data-biz-theme'), 'light');
  assert.equal(await page.locator('.biz-search :checked').inputValue(), 'baidu');
  const first = page.locator('.biz-card').first();
  await first.locator('[data-star]').click();
  assert.equal(await stars.count(), 1);
  await page.context().close();

  const phone = await openPage(true);
  await checkLayout(phone, true);
  const days = phone.locator('#biz-periods strong');
  assert.deepEqual(await days.allTextContents(), ['4', '31', '365']);
  const evening = await checkToday(phone);
  await phone.clock.runFor(8300);
  await selectedBanner(phone, 'taiwan');
  await phone.locator('.biz-hero [data-playback]').click();
  await phone.clock.runFor(8300);
  await selectedBanner(phone, 'taiwan');
  const midnight = await checkToday(phone);
  assert.deepEqual(await days.allTextContents(), ['3', '30', '364']);
  assert.notEqual(midnight.question, evening.question, 'Daily question must change at local midnight');
  assert.notDeepEqual(midnight.cards, evening.cards, 'Refresh the six picks on an open tab at midnight');
  await phone.locator('.biz-hero [data-playback]').click();
  await phone.clock.runFor(8300);
  await selectedBanner(phone, 'shenzhen');
  await phone.clock.resume();
  await phone.reload();
  await phone.locator('.biz-card').first().waitFor();
  assert.deepEqual(await checkToday(phone), midnight, 'Reload must preserve the daily question and ordered cards');
  await checkFooter(phone);
  await phone.locator('.biz-categories [data-catalog]').click();
  await phone.locator('#biz-catalog [data-category="' + topic.id + '"]').click();
  await phone.locator('#biz-catalog').waitFor({ state: 'hidden' });
  assert.deepEqual(await cardUrls(phone), urlsOf(topic.items));
  // Observe actual incoming animations across both directions and the cycle boundary.
  for (let i = 0; i < 6; i++) await switchStyle(phone, i % 2 ? 'business' : 'craft');
  const effects = await phone.evaluate(() => window.styleEffects);
  assert.equal(effects.length, 6, 'Each switch should animate once');
  for (const start of [0, 1]) {
    assert.deepEqual(effects.slice(start, start + 5).sort(), ['blinds', 'fold', 'iris', 'pixels', 'ribbon']);
  }
  // Click again at the same point as soon as the incoming page is active.
  const rect = await phone.locator('.biz-header [data-switch-style="craft"]').boundingBox();
  await phone.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  for (const style of ['craft', 'business']) {
    await phone.mouse.down();
    await phone.mouse.up();
    await phone.waitForSelector(`html[data-site-style="${style}"]`);
  }
  await phone.waitForSelector('html:not(.style-transitioning)');
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth), phone.viewportSize().width);
  assert.deepEqual(errors, []);
  console.log('PASS business navigation:', expected.length, 'sources in', groups.length, 'topics,', pixelUrls.length,
    'pixel links, daily picks, reader, comparison, carousel, search, four engines, visits, favorites, layouts and five style transitions');
} finally {
  await browser.close();
}
