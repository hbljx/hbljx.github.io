// Offline regression for shared workspace icons. Run with node tools/check-liquid-icons.mjs.
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const site = 'https://site.example';
const bookmark = 'https://bookmark.example';
const browser = await chromium.launch({ channel: 'chrome' })
  .catch(() => chromium.launch({ channel: 'msedge' })).catch(() => chromium.launch());

async function checkWorkspaceUpgrade(page) {
  const expectedPages = await page.evaluate(async () => {
    const { kvGet, kvSet } = await import('./src/store/db.js');
    const { pages, siteIds } = await kvGet('pages_v4');
    const links = pages.flatMap(p => p.items).filter(item => siteIds.includes(item.id));
    const oldLink = (title, sectionId, pageId = 'personal') =>
      ({ ...links.find(item => item.title === title), pageId, sectionId });
    // All other known sites were deleted. 豆包 was moved across pages, GitHub within its page.
    await kvSet('pages_v4', { desktopRevision: 3, siteIds, pages: [
      pages[0],
      { id: 'personal', name: '自用', items: [oldLink('ChatGPT', 'chat'),
        { id: 'bm-123', kind: 'link', title: '自建书签', url: 'https://example.com/' }] },
      { id: 'dev', name: '开发', items: [oldLink('GitHub', 'forums', 'dev')] },
      { id: 'design', name: '设计', items: [oldLink('豆包', 'chat')] },
      { id: 'media', name: '影音', items: [] }
    ] });
    await kvSet('trash', [{ ...oldLink('QQ邮箱', 'mail'), originPageId: 'personal', originIndex: 1 }]);
    return pages.map(p => [p.id, p.name]);
  });

  for (const restored of [false, true]) {
    await page.reload();
    await page.locator('#liquid-boot').waitFor({ state: 'detached' });
    const { live, saved, trash } = await page.evaluate(async () => {
      const { state } = await import('./src/store/state.js');
      const { kvGet } = await import('./src/store/db.js');
      const summary = pages => ({
        names: pages.map(p => [p.id, p.name]),
        links: pages.slice(1).flatMap(p => p.items.map(item => p.id + '/' + item.title)).sort(),
        githubSection: pages.find(p => p.id === 'dev').items.find(item => item.title === 'GitHub')?.sectionId
      });
      return { live: summary(state.pages), saved: summary((await kvGet('pages_v4')).pages),
        trash: state.trash.map(item => item.title) };
    });
    assert.deepEqual(live.names, expectedPages);
    assert.deepEqual(live.links, ['ai/ChatGPT', 'design/豆包', 'dev/GitHub', 'personal/自建书签',
      ...(restored ? ['office/QQ邮箱'] : [])].sort());
    assert.equal(live.githubSection, 'forums');
    assert.deepEqual(saved, live);
    assert.deepEqual(trash, restored ? [] : ['QQ邮箱']);
    if (!restored) await page.evaluate(async () => {
      const { state, restoreFromTrash } = await import('./src/store/state.js');
      await restoreFromTrash(state.trash[0]);
    });
  }
}

try {
  for (const width of [1320, 390]) {
    const mobile = width < 760;
    const page = await browser.newPage({
      viewport: { width, height: 880 }, isMobile: mobile, hasTouch: mobile,
      serviceWorkers: 'block', reducedMotion: 'reduce'
    });
    page.setDefaultTimeout(12000);
    const errors = [], requests = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === site) {
        const path = resolve(root, decodeURIComponent(url.pathname.slice(1)));
        if (!path.startsWith(resolve(root) + sep) || !statSync(path, { throwIfNoEntry: false })?.isFile()) return route.abort();
        return route.fulfill({ path });
      }
      requests.push(url.href);
      if (url.origin !== bookmark) return route.abort();
      const headers = { 'Access-Control-Allow-Origin': site };
      if (url.pathname === '/') return route.fulfill({
        contentType: 'text/html', headers, body: '<link rel="apple-touch-icon" href="/public/logo.png">'
      });
      if (url.pathname === '/public/logo.png') {
        return route.fulfill({ headers, path: resolve(root, 'navigation/icons/site-1rg9kkr.png') });
      }
      return route.abort();
    });

    await page.goto(site + '/tabos-nav/index.html');
    await page.locator('#liquid-boot').waitFor({ state: 'detached' });
    await page.evaluate(async () => { (await import('./src/store/state.js')).state.homePane = 'apps'; });
    await page.locator('.classic-grid .app-icon-box[aria-label="YouTube"]').waitFor();

    const { pages, links } = await page.evaluate(async () => {
      const { state } = await import('./src/store/state.js');
      const { resolveIconSvg } = await import('./src/data/icons.js');
      const { STORE_CATALOG } = await import('./src/data/defaults.js');
      const links = state.pages.flatMap(page => page.items.flatMap(item =>
        item.kind === 'link' ? [item] : item.children || [])).concat(STORE_CATALOG);
      const rows = await Promise.all(links.map(async item => {
        const box = document.createElement('div');
        box.innerHTML = resolveIconSvg(item);
        const img = box.querySelector('img');
        if (!img || box.querySelector('text')) throw Error('Missing website icon for ' + item.title);
        await img.decode();
        return [new URL(item.url).hostname, img.src];
      }));
      const pages = state.pages.filter(page => page.id !== 'home').map(page => [page.id, page.items.length]);
      return { pages, links: rows };
    });
    assert(links.length > 130);
    assert(links.every(([, src]) => src.startsWith(site + '/navigation/icons/')));
    for (const [domain, file] of [['github.com', 'site-38puz2'], ['linux.do', 'site-5sphno'], ['zh.wikipedia.org', 'workspace-wikipedia']]) {
      const matches = links.filter(([host]) => host === domain);
      assert(matches.length >= 2 && matches.every(([, src]) => src.endsWith('/' + file + '.png')), domain);
    }

    await page.locator('.classic-grid .app-icon-box[aria-label="浏览器"]').click();
    const favorites = page.locator('.safari-favorites .site-icon img');
    await favorites.first().waitFor();
    assert.equal(await favorites.count(), 8);
    assert(await favorites.evaluateAll(async imgs => {
      await Promise.all(imgs.map(img => img.decode()));
      return imgs.every(img => new URL(img.src).origin === location.origin && img.naturalWidth > 0);
    }));
    await page.locator('[data-app="browser"] ' + (mobile ? '.win-back' : '.tl-close')).click();

    for (const [id, count] of pages) {
      await page.evaluate(async id => { (await import('./src/store/state.js')).state.currentPageId = id; }, id);
      const grid = page.locator('.workspace-page .directory-icon img');
      await grid.first().waitFor();
      assert.equal(await grid.count(), count);
      assert(await grid.evaluateAll(async images => {
        await Promise.all(images.map(img => img.decode()));
        return images.every(img => img.clientHeight > 0 && Math.abs(img.clientWidth - img.clientHeight) < 2 &&
          getComputedStyle(img.nextElementSibling).display === 'none');
      }));
    }

    await page.evaluate(async () => {
      const { state, openAddModal } = await import('./src/store/state.js');
      const current = state.pages.find(p => p.id === state.currentPageId);
      current.items.unshift(
        { id: 'legacy-1', kind: 'link', title: '旧图标', url: 'https://github.com/profile', glyph: 'git',
          forceTextIcon: true, iconSource: 'search', iconUrl: 'https://cdn.example/wrong.png' },
        { id: 'legacy-2', kind: 'link', title: '无图标', url: 'https://missing.example/secret', iconSource: 'text' }
      );
      openAddModal('bookmark');
    });
    const dialog = page.locator('dialog:has(.bookmark-form)');
    await dialog.getByLabel('名称').fill('测试书签');
    await dialog.getByLabel('网址').fill(bookmark + '/secret?key=hidden');
    await dialog.getByText('已获取网站图标').waitFor();
    assert.equal(await dialog.getByText('文字图标').count(), 0);
    assert.equal(await dialog.locator('.dialog-emblem-img img').getAttribute('src'), bookmark + '/public/logo.png');
    await dialog.locator('button[type=submit]').click();
    await page.locator('a[aria-label="测试书签"] img[src*="public/logo.png"]').waitFor({ state: 'attached' });
    assert.match(await page.locator('a[aria-label="旧图标"] img').first().getAttribute('src'), /site-38puz2/);
    await page.locator('a[aria-label="无图标"] .site-icon svg').first().waitFor();
    assert(!requests.some(url => /secret|cdn\.example|favicon\.im|itunes|duckduckgo|s2\/favicons/.test(url)));
    if (!mobile) await checkWorkspaceUpgrade(page);
    assert.deepEqual(errors, []);
    console.log(width + 'px: ' + links.length + ' local icons, 8 favorites, site discovery and non-text fallback passed.');
    await page.close();
  }
} finally {
  await browser.close();
}
