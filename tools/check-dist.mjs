// Smoke-test the exact Pages artifact, including project-relative URLs. No server needed.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
for (const path of ['work', 'legacy', 'tools', 'plugin', 'docs', '_headers', '.git', 'node_modules']) {
  assert(!existsSync(resolve(root, path)), 'Unexpected file in dist: ' + path);
}
for (const track of JSON.parse(readFileSync(resolve(root, 'navigation/music-playlist.json'))).tracks) {
  for (const path of [track.src, track.lrc].filter(Boolean)) assert(existsSync(resolve(root, path)), path);
}

const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ channel: 'chrome', args })
  .catch(() => chromium.launch({ channel: 'msedge', args }))
  .catch(() => chromium.launch({ args }));
try {
  for (const [mode, path, width] of [
    ['home', '/', 1280], ['business', '/project/?style=business', 1280],
    ['liquid', '/project/?style=liquid', 1280],
    ['profile', '/project/about.html', 390], ['directory', '/project/directory.html?zone=blog', 390],
    ['3D', '/project/?view=3d', 390],
  ]) {
    const base = 'http://127.0.0.1' + (path.startsWith('/project/') ? '/project/' : '/');
    const page = await browser.newPage({ viewport: { width, height: 844 }, javaScriptEnabled: mode !== 'profile' });
    const errors = [], scripts = [];
    let bytes = 0;
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const url = route.request().url();
      if (mode === 'liquid' && !url.startsWith('http://127.0.0.1')) return route.abort();
      const name = url.startsWith(base) && decodeURIComponent(url.slice(base.length).split('?')[0] || 'index.html');
      if (mode === 'business' && name === 'navigation/data.json') errors.push('Unexpected pixel directory request ' + url);
      if (mode === 'liquid' && name === 'navigation/business-sources.json') {
        errors.push('Unexpected business directory request ' + url);
      }
      const file = name && resolve(root, name);
      if (!file || !file.startsWith(resolve(root) + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
        errors.push('Unexpected request ' + url);
        return route.fulfill({ status: 404 });
      }
      const body = readFileSync(file);
      const size = /\.(html|js|css|json|svg|lrc)$/.test(name) ? gzipSync(body).length : body.length;
      if (process.env.REPORT_SIZES) console.log(mode, size, name);
      bytes += size;
      if (name.endsWith('.js')) scripts.push(name);
      return route.fulfill({ path: file });
    });
    await page.goto('http://127.0.0.1' + path);
    if (mode === '3D') {
      await page.waitForFunction(() => window.__homeStartupError ||
        (window.__home?.player && !document.documentElement.classList.contains('world-booting')),
        null, { timeout: 90000 });
      assert.equal(await page.evaluate(() => window.__homeStartupError?.message), undefined);
      assert(bytes < 520_000, '3D exceeds 520 KB at ' + bytes + ' bytes');
    } else if (mode === 'profile') {
      await page.waitForSelector('#about-us .about-notes');
    } else if (mode === 'business') {
      const cards = page.locator('#business-shell .biz-card:visible');
      await cards.first().waitFor();
      assert.equal(await cards.count(), 6, 'The Pages project subpath must load six business cards');
    } else if (mode === 'liquid') {
      const frame = page.frameLocator('#liquid-shell iframe.liquid-frame');
      await frame.locator('.tabos-root .desktop-workspace').waitFor();
      assert.equal(await frame.locator('.menubar-right [data-switch-style], .menubar-right [data-world-link], .icon-badge').count(), 0);
      const labels = await frame.locator('.tile-caption').allTextContents();
      assert(labels.includes('软件资讯') && labels.includes('YouTube') && labels.includes('时间倒计时'));
      assert(!labels.some(label => ['游戏', '排行榜', '影视TV', '钱包'].includes(label)));
      const countdownTitles = ['本周倒计时', '本月倒计时', '今年倒计时'];
      assert.deepEqual(await frame.locator('.widget-countdown .wcd-title').allTextContents(), countdownTitles);
      assert.equal(await frame.locator('.wcd-rings circle[stroke-dasharray]').count(), 3);
      const calendar = frame.locator('.widget-calendar');
      assert.equal(await calendar.locator('[aria-current="date"]').textContent(), await calendar.locator('.wcal-day').textContent());
      await calendar.getByTitle('新建待办').click();
      await calendar.getByRole('textbox', { name: '待办内容' }).waitFor();
      await calendar.getByRole('button', { name: '月历' }).click();
      await calendar.locator('.wcal-grid').waitFor();
      await frame.locator('.widget-countdown').click();
      const countdownWin = frame.locator('.app-window.is-active[data-app="countdown"]');
      await countdownWin.waitFor();
      assert.deepEqual(await countdownWin.locator('.cd-card-title').allTextContents(), countdownTitles);
      await countdownWin.locator('.tl-close').click();
      assert.equal(await frame.getByRole('link', { name: 'YouTube' }).getAttribute('href'), 'https://www.youtube.com/');
      const grid = await frame.locator('.desk-grid').boundingBox();
      const dock = await frame.locator('.dock-bar').boundingBox();
      assert(grid.y + grid.height + 12 <= dock.y, 'Keep the desktop clear of the dock');
      const { tracks } = JSON.parse(readFileSync(resolve(root, 'navigation/music-playlist.json')));
      await frame.locator('.wm-title').filter({ hasText: tracks[0].title }).waitFor();
      await frame.locator('.widget-music').getByRole('slider', { name: '播放进度' }).waitFor();
      await frame.locator('.desk-tile[title="锁屏"] .app-icon-box').click();
      const clock = frame.locator('dialog[open] time.lock-time');
      assert.match(await clock.getAttribute('datetime'), /^\d{2}:\d{2}:\d{2}$/);
      assert.equal(await clock.locator('.flip-card').count(), 3);
      await frame.getByRole('button', { name: '解锁进入' }).click();
      await frame.getByRole('button', { name: '设置', exact: true }).click();
      await frame.locator('.settings-layout .app-sidebar').getByText('践行').waitFor();
      await frame.locator('.settings-layout .app-main-pane').getByText('Mac OS', { exact: true }).waitFor();
      const settings = frame.locator('.app-window.is-active[data-app="settings"]');
      assert.equal(await settings.locator('.win-traffic-lights button').count(), 3);
      await settings.locator('.tl-max').click();
      await frame.locator('.app-window.is-maximized').waitFor();
      await frame.getByRole('button', { name: '显示', exact: true }).click();
      await frame.locator('.menubar-dropdown').getByText('显示与网格…').click();
      const gridDialog = frame.getByRole('dialog', { name: '显示与网格' });
      await gridDialog.waitFor();
      assert(await gridDialog.evaluate(dialog => dialog.matches(':modal') && dialog.contains(document.activeElement)));
      await page.keyboard.press('Escape');
      await gridDialog.waitFor({ state: 'detached' });
      await settings.locator('.tl-max').click();
      await settings.locator('.tl-min').click();
      await frame.locator('.app-window').waitFor({ state: 'hidden' });
      await frame.getByRole('button', { name: '在程序坞打开设置' }).click();
      await settings.getByRole('button', { name: '恢复默认桌面图标布局' }).click();
      const confirm = frame.getByRole('alertdialog');
      await confirm.waitFor();
      assert(await confirm.getByRole('button', { name: '取消' }).evaluate(button => button === document.activeElement));
      await page.keyboard.press('Escape');
      await settings.locator('.tl-close').click();
      const swipe = async (from, to, expected) => {
        await page.mouse.move(from, 115);
        await page.mouse.down();
        await page.mouse.move(to, 115, { steps: 5 });
        await page.mouse.up();
        await frame.locator('.di-idle-page').filter({ hasText: expected }).waitFor();
      };
      await swipe(1050, 750, '自用');
      await swipe(750, 1050, '主页面');
      const pixel = JSON.parse(readFileSync(resolve(root, 'navigation/data.json')));
      const shared = [...pixel.quickLinks, ...pixel.groups.flatMap(group => group.items)];
      const sharedLinks = [];
      for (const name of ['自用', '开发', '设计', '影音']) {
        await frame.locator('.di-collapsed').click();
        await frame.locator('.di-pages-dropdown .menu-item').filter({ hasText: name }).click();
        await frame.locator('.tile-caption').first().waitFor();
        sharedLinks.push(...await frame.locator('.desk-tile a.app-icon-box').evaluateAll(links =>
          links.map(link => [link.getAttribute('aria-label'), link.href])));
      }
      assert.deepEqual(sharedLinks.sort(), shared.map(site => [site.name, new URL(site.url).href]).sort());
      assert(!scripts.some(name => name.startsWith('navigation/main-') || name.includes('world-entry')), 'Liquid loaded the 3D world');
    } else if (mode === 'directory') {
      await page.waitForSelector('body[data-ready="true"] .site-card');
    } else {
      await page.waitForSelector('.room-card');
      assert.equal(await page.locator('#flat-home #about-us').count(), 1);
      assert.equal(await page.locator('#flat-home .home-footer').count(), 1);
      await page.waitForSelector('.search-environment[data-effect-ready]');
      assert(!scripts.some(name => name.includes('/main-')), 'Homepage loaded the 3D world');
    }
    if (mode !== 'profile') assert(scripts.length && scripts.every(name => /-[A-Z0-9]{8}\.js$/.test(name)), scripts.join(', '));
    assert.deepEqual(errors, []);
    console.log(`${mode}: ${scripts.length} scripts, ${bytes} bytes (gzip estimate)`);
    await page.close();
  }
} finally {
  await browser.close();
}
