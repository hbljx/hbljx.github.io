// Smoke-test the exact Pages artifact, including project-relative URLs. No server needed.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import config from '../home.config.js';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
for (const path of ['work', 'legacy', 'tools', 'plugin', 'docs', 'backend', '.dev.vars', '_headers', '.git', 'node_modules']) {
  assert(!existsSync(resolve(root, path)), 'Unexpected file in dist: ' + path);
}
for (const [feed, count] of Object.entries(config.wallpaper.gallerySize)) {
  for (let slot = 1; slot <= count; slot++) {
    const file = resolve(root, `assets/wallpapers/${feed}-${slot}.webp`);
    assert.equal(readFileSync(file).toString('ascii', 8, 12), 'WEBP', file);
  }
}
for (const track of JSON.parse(readFileSync(resolve(root, 'navigation/music-playlist.json'))).tracks) {
  for (const path of [track.src, track.lrc, track.cover].filter(Boolean)) assert(existsSync(resolve(root, path)), path);
}

const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ channel: 'chrome', args })
  .catch(() => chromium.launch({ channel: 'msedge', args }))
  .catch(() => chromium.launch({ args }));
try {
  for (const [mode, path, width] of [
    ['home', '/', 1280], ['home', '/project/', 390],
    ['craft', '/?style=craft', 1280], ['business', '/project/?style=business', 1280],
    ['liquid', '/project/?style=liquid', 1280],
    ['standalone', '/project/tabos-nav/index.html', 390],
    ['profile', '/project/about.html', 390], ['directory', '/project/directory.html?zone=blog', 390],
    ['3D', '/project/?view=3d', 390],
  ]) {
    const base = 'http://127.0.0.1' + (path.startsWith('/project/') ? '/project/' : '/');
    const phone = (mode === 'home' || mode === 'standalone') && width === 390;
    const page = await browser.newPage({ viewport: { width, height: 844 }, javaScriptEnabled: mode !== 'profile',
      isMobile: phone, hasTouch: phone });
    const liquid = mode === 'home' || mode === 'liquid' || mode === 'standalone';
    const boot = page.locator('#liquid-boot');
    const bootRequest = mode === 'standalone' ? 'tabos-nav/tabos.bundle.css' : 'tabos-nav/index.html';
    // August 2026 needs six rows of dates, with the 31st on the last row.
    if (mode === 'liquid') await page.clock.install({ time: new Date(2026, 7, 31, 12) });
    const errors = [], scripts = [];
    let bytes = 0;
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const url = route.request().url();
      if (liquid && !url.startsWith('http://127.0.0.1')) return route.abort();
      const name = url.startsWith(base) && decodeURIComponent(url.slice(base.length).split('?')[0] || 'index.html');
      // The document that owns the screen must show it before the desktop can initialize.
      if (liquid && name === bootRequest) {
        await boot.locator('svg').waitFor({ timeout: 5000 }).catch(() => errors.push('Missing liquid startup logo'));
      }
      if (mode === 'business' && name === 'navigation/data.json') errors.push('Unexpected pixel directory request ' + url);
      if (liquid && name === 'navigation/business-sources.json') {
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
    if (liquid) await boot.waitFor({ state: 'detached', timeout: 15000 });
    else assert(!await boot.isVisible(), 'Only the liquid desktop has a startup screen');
    if (mode === 'standalone') {
      await page.locator('.classic-grid .desk-tile').first().waitFor();
    } else if (mode === '3D') {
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
    } else if (mode === 'home') {
      const frame = page.frameLocator('html[data-site-style="liquid"] iframe.liquid-frame');
      assert.equal(await frame.locator('#liquid-boot').count(), 0, 'The embedded desktop must not replay startup');
      const desktop = frame.locator('.classic-grid .desk-tile').first();
      await desktop.waitFor();
      await frame.locator(phone ? '.mobile-desktop-toggle' : '[data-dock-app="home"]').click();
      await frame.locator('.favorites a.app-icon-box').first().waitFor();
      await page.evaluate(() => localStorage.setItem('li-site-style', 'craft'));
      await page.reload();
      await desktop.waitFor();
    } else if (mode === 'liquid') {
      const frame = page.frameLocator('#liquid-shell iframe.liquid-frame');
      await frame.locator('.tabos-root .desktop-workspace').waitFor();
      assert.equal((await frame.locator('.menubar-app-name').textContent()).trim(), 'Li+ 导航');
      const panels = frame.locator('.classic-page[data-pane="widgets"]');
      const apps = frame.locator('.classic-page[data-pane="apps"]');
      const switchHomePane = async (fromPane, toPane, deltaY) => {
        await page.waitForTimeout(420);
        await fromPane.evaluate(async (el, dy) => {
          el.scrollTop = dy > 0 ? el.scrollHeight : 0;
          const fire = () => el.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, bubbles: true, cancelable: true }));
          fire();
          await Promise.resolve();
          fire();
        }, deltaY);
        await frame.locator(`.classic-page[data-pane="${toPane}"]:not(.is-away)`).waitFor();
      };
      const showApps = () => switchHomePane(panels, 'apps', 120);
      const showPanels = () => switchHomePane(apps, 'widgets', -120);
      await panels.waitFor();
      assert.equal(await frame.locator('.home-pager').count(), 0);
      assert.equal(await panels.locator('.desk-tile:not([data-widget])').count(), 0);
      assert.equal(await apps.locator('[data-widget]').count(), 0);
      assert(await apps.isHidden());
      const spacing = await panels.evaluate(pane => {
        const bounds = selector => document.querySelector(selector).getBoundingClientRect();
        const tiles = [...pane.querySelectorAll('.desk-tile')].map(tile => tile.getBoundingClientRect());
        return {
          rows: new Set(tiles.map(tile => tile.top)).size,
          top: bounds('.hero-clock-time').top - bounds('.di-shell').bottom,
          bottom: bounds('.dock-bar').top - Math.max(...tiles.map(tile => tile.bottom))
        };
      });
      assert.equal(spacing.rows, 2);
      assert(spacing.top >= 24 && spacing.bottom >= 20 && spacing.bottom <= 50,
        'Keep the clock clear of the island and the last row close to the Dock: ' + JSON.stringify(spacing));
      // Test the parent page's shortcut before the first click inside the iframe.
      await page.keyboard.press('Control+k');
      const search = frame.getByRole('combobox', { name: '搜索应用、网站或输入网址' });
      assert(await search.evaluate(input => input === document.activeElement));
      await search.press('Escape');
      const desktopClock = frame.locator('.hero-clock-time');
      assert.match((await desktopClock.innerText()).trim(), /^12:\d{2}$/);
      assert.match(await frame.locator('.hero-clock-lunar').innerText(), /^8月31日 星期一 \S+月\S+$/);
      await frame.locator('.hero-clock-lunar').click();
      const display = frame.getByRole('dialog', { name: '显示与网格' });
      await display.getByRole('button', { name: '12 小时制' }).click();
      await display.getByRole('button', { name: '圆体', exact: true }).click();
      assert.match((await desktopClock.innerText()).trim(), /^下午12:\d{2}$/);
      await frame.locator('[data-clock-style="rounded"] .hero-clock-time').waitFor();
      await display.getByRole('button', { name: '24 小时制' }).click();
      await display.getByRole('button', { name: '系统', exact: true }).click();
      await display.getByRole('button', { name: '完成' }).click();
      const fullscreen = frame.locator('.menubar-fullscreen');
      await fullscreen.click();
      await frame.locator('.menubar-fullscreen[aria-pressed="true"]').waitFor();
      await page.keyboard.press('Escape');
      await frame.locator('.menubar-fullscreen[aria-pressed="false"]').waitFor();
      const engine = frame.locator('.search-engine-toggle');
      for (const name of ['百度', '谷歌', '必应']) {
        await engine.click();
        await frame.getByRole('group', { name: '搜索引擎' }).getByRole('button', { name }).click();
        assert.equal(await engine.innerText(), name);
      }
      await search.fill('苹果');
      await frame.locator('.search-suggestion').first().waitFor();
      await search.press('ArrowDown');
      const completion = await frame.getByRole('option', { selected: true }).locator('.search-title').innerText();
      await search.press('Tab');
      assert.equal(await search.inputValue(), completion);
      await search.press('Escape');
      await frame.locator('[data-dock-app="home"]').click();
      const sidebar = frame.getByRole('navigation', { name: '工作区', exact: true });
      const selectedWorkspace = sidebar.locator('button[aria-current="page"]');
      const workspaces = ['AI 工具', '办公协作', '设计素材', '开发社区', '软件网络', '阅读影音', '生活理财', '公益慈善'];
      const checkGlassSearch = async () => {
        assert(await frame.locator('.nav-frame:not([inert]) .nav-toolbar h1').evaluate(el =>
          getComputedStyle(el).clipPath === 'inset(50%)'), 'Keep page names out of the search toolbar');
        const toolbar = await frame.locator('.nav-frame:not([inert]) .nav-toolbar').boundingBox();
        const field = await frame.locator('.hero-search-pill').boundingBox();
        assert(Math.abs(toolbar.x + toolbar.width / 2 - field.x - field.width / 2) < 1,
          'Center the glass search field in the content pane');
        if (await frame.locator('.glass-page:not([inert])').count()) {
          assert(await frame.locator('.hero-clock-wrap').isHidden());
          const panel = await frame.locator('.nav-frame:not([inert])').boundingBox();
          const island = await frame.locator('.di-shell').boundingBox();
          assert(panel.y - island.y - island.height >= 16, 'Keep the glass panel clear of the island');
          const icon = await frame.locator('.glass-page .directory-icon').first().boundingBox();
          assert(Math.abs(field.y - toolbar.y - icon.height) < 1, 'Leave one site icon above search');
        } else {
          assert(await desktopClock.isVisible(), 'Keep the clock on the favorites homepage');
        }
      };
      await selectedWorkspace.filter({ hasText: '首页' }).waitFor();
      await checkGlassSearch();
      const favorites = frame.locator('.favorites a.app-icon-box');
      await favorites.first().waitFor();
      assert(await favorites.count() > 0, 'Show saved sites on the navigation homepage');
      const checkHomeCalendar = async () => {
        const card = frame.locator('.home-widgets .widget-calendar');
        assert.equal(await card.locator('.wcal-grid span:last-child').textContent(), '31');
        // The card clips overflow, so even a visible element can be cut off.
        assert(await card.evaluate(el => {
          const bounds = el.getBoundingClientRect();
          return ['.wcal-toggle', '.wcal-grid span:last-child'].every(selector => {
            const box = el.querySelector(selector).getBoundingClientRect();
            return box.width > 0 && box.height > 0 && box.top >= bounds.top && box.bottom <= bounds.bottom
              && box.left >= bounds.left && box.right <= bounds.right;
          });
        }), 'Keep the todo button and final date inside the home calendar');
      };
      await page.setViewportSize({ width, height: 720 });
      await checkHomeCalendar();
      await page.setViewportSize({ width, height: 844 });
      const dockBar = frame.locator('.dock-bar');
      assert.deepEqual(await dockBar.locator('[data-dock-app]').evaluateAll(items =>
        items.map(item => item.dataset.dockApp)), ['home', 'settings']);
      assert.deepEqual(await dockBar.locator('[data-bookmark-id]').evaluateAll(items =>
        items.map(item => item.dataset.bookmarkId)), ['m-linuxdo', 'm-v2ex', 'm-tophub', 'm-448']);
      const wallpaper = frame.locator('.wallpaper-layer[style*="blob:"]');
      await wallpaper.waitFor();
      await search.fill('时');
      await search.press('ArrowDown');
      assert.equal(await frame.getByRole('option', { selected: true }).locator('.search-title').textContent(), '时间倒计时');
      await search.press('Escape');
      assert.equal(await search.inputValue(), '');
      await search.fill('商店');
      await search.press('Enter');
      const store = frame.locator('.app-window[data-app="store"]');
      const icons = store.locator('.store-icon img');
      await icons.first().waitFor();
      assert.equal(await icons.count(), await store.locator('.store-entry').count());
      assert(await icons.count() > 0);
      await icons.evaluateAll(images => Promise.all(images.map(image => image.decode())));
      assert(await icons.evaluateAll((images, folder) => images.every(image =>
        image.src.startsWith(folder) && image.src.endsWith('.png')), base + 'navigation/icons/'));
      await store.locator('.tl-close').click();
      const first = await wallpaper.getAttribute('style');
      await page.mouse.click(35, 110, { button: 'right' });
      await frame.getByRole('button', { name: '换一张随机壁纸' }).click();
      await frame.getByText('壁纸已更新', { exact: true }).waitFor();
      assert.notEqual(await wallpaper.getAttribute('style'), first);
      await frame.locator('.workspace-tabs .desktop-toggle').click();
      await panels.waitFor();
      await showApps();
      await frame.locator('.desk-tile[title="联系人"] .app-icon-box').click();
      await frame.locator('.contacts-app').getByText('暂无联系人').waitFor();
      await frame.locator('.app-window[data-app="contacts"] .tl-close').click();
      assert.equal(await frame.locator('.menubar-right [data-switch-style], .menubar-right [data-world-link], .icon-badge').count(), 0);
      const labels = await frame.locator('.tile-caption').allTextContents();
      assert(labels.includes('备忘录') && labels.includes('计算器') && labels.includes('YouTube') && labels.includes('时间倒计时'));
      assert(!labels.includes('软件资讯'));
      const clockIndex = labels.indexOf('时钟');
      assert.deepEqual(labels.slice(clockIndex, clockIndex + 3), ['时钟', '下一个假期', '倒计时']);
      assert.equal(labels[labels.indexOf('YouTube') + 1], '像素导航');
      const pixelShortcut = frame.locator('.desk-tile[title="像素导航"] .app-icon-box');
      await pixelShortcut.locator('img[src$=".png"]').evaluate(img => img.decode());
      assert.deepEqual(await dockBar.locator('.dock-bookmark .dock-tooltip').allTextContents(),
        ['LinuxDo', 'V2EX', '今日热榜', '448刷步数']);
      assert.equal(await frame.getByRole('link', { name: 'YouTube' }).getAttribute('href'), 'https://www.youtube.com/');
      await showPanels();
      assert(!labels.some(label => ['游戏', '排行榜', '影视TV', '钱包'].includes(label)));
      const countdownTitles = ['本周倒计时', '本月倒计时', '今年倒计时'];
      await frame.locator('.widget-events .date-widget-row').last().click();
      const events = frame.locator('.app-window[data-app="events"]');
      assert.equal(await events.locator('.win-traffic-lights .tl-btn').count(), 3);
      assert.equal(await events.getByLabel('事件名称 2').inputValue(), '线下高级面审');
      await events.locator('.event-preview img').evaluate(img => img.decode());
      await events.getByRole('button', { name: '取消' }).click();
      assert.deepEqual(await frame.locator('.widget-countdown .wcd-title').allTextContents(), countdownTitles);
      assert.deepEqual(await panels.locator('.widget-stocks .wst-name').allTextContents(),
        ['纳斯达克 100', '标普 500']);
      const landscapes = panels.locator('.widget-landscape');
      assert.equal(await landscapes.count(), 2);
      await landscapes.evaluateAll(images => Promise.all(images.map(img => img.decode())));
      const ringColors = parent => parent.locator('circle[stroke-dasharray]').evaluateAll(
        rings => rings.map(ring => getComputedStyle(ring).stroke));
      const widgetColors = await ringColors(frame.locator('.wcd-rings'));
      assert.equal(widgetColors.length, 3);
      assert.equal(new Set(widgetColors).size, 3, 'Give each countdown period a distinct color');
      const calendar = frame.locator('.widget-calendar');
      assert(await calendar.evaluate(el => {
        const day = el.querySelector('.wcal-grid span:last-child');
        return el.querySelector('.wcal-left .wcal-ym') && el.clientWidth >= 340 && el.clientWidth <= 420 && el.clientHeight < 210
          && day.clientHeight >= 18 && parseFloat(getComputedStyle(day).fontSize) >= 14;
      }), 'Leave space for six rows of legible dates on the full desktop');
      assert.equal(await calendar.locator('[aria-current="date"]').textContent(), await calendar.locator('.wcal-day').textContent());
      await calendar.getByTitle('新建待办').click();
      await calendar.getByRole('textbox', { name: '待办内容' }).waitFor();
      await calendar.getByRole('button', { name: '月历' }).click();
      await calendar.locator('.wcal-grid').waitFor();
      await frame.locator('.widget-countdown').click();
      const countdownWin = frame.locator('.app-window.is-active[data-app="countdown"]');
      await countdownWin.locator('.cd-card-title').first().waitFor();
      assert.deepEqual(await countdownWin.locator('.cd-card-title').allTextContents(), countdownTitles);
      assert.deepEqual(await ringColors(countdownWin.locator('.cd-ring-wrap')), widgetColors);
      for (const [name, period, count] of [['本周', 'week', 7], ['本月', 'month'], ['今年', 'year', 12]]) {
        await countdownWin.getByRole('button', { name, exact: true }).click();
        const grid = countdownWin.locator('.cd-' + period + '-grid');
        assert.equal(await grid.locator('[aria-current="date"]').count(), 1);
        const cells = await grid.locator('.cd-scale-cell').count();
        if (period === 'month') assert(cells >= 28 && cells <= 31);
        else assert.equal(cells, count);
      }
      await countdownWin.getByRole('button', { name: '已用时间' }).click();
      await countdownWin.getByText('今年已过', { exact: true }).waitFor();
      assert.match(await countdownWin.getByRole('timer').innerText(), /^242 天 \d\d:\d\d:\d\d$/);
      await countdownWin.locator('.tl-close').click();
      const grid = await frame.locator('.workspace-viewport').boundingBox();
      const dock = await dockBar.boundingBox();
      assert(grid.y + grid.height + 12 <= dock.y, 'Keep the desktop clear of the dock');
      const { tracks } = JSON.parse(readFileSync(resolve(root, 'navigation/music-playlist.json')));
      await frame.locator('.wm-title').filter({ hasText: tracks[0].title }).waitFor();
      await frame.locator('.widget-music').getByRole('slider', { name: '播放进度' }).waitFor();
      await showApps();
      await frame.locator('.desk-tile[title="锁屏"] .app-icon-box').click();
      const clock = frame.locator('dialog[open] time.lock-time');
      assert.match(await clock.getAttribute('datetime'), /^\d{2}:\d{2}:\d{2}$/);
      assert.equal(await clock.locator('.flip-card').count(), 3);
      assert(await wallpaper.isVisible() && await frame.locator('.desktop-workspace').isHidden());
      const lockedImage = await wallpaper.getAttribute('style');
      await page.clock.fastForward(config.wallpaper.intervalMinutes * 60000 + 1000);
      await page.waitForFunction(before => {
        const layer = document.querySelector('iframe.liquid-frame').contentDocument.querySelector('.wallpaper-layer');
        return layer.style.backgroundImage.includes('blob:') && layer.getAttribute('style') !== before;
      }, lockedImage, { timeout: 10000 });
      const rotatedImage = await wallpaper.getAttribute('style');
      assert.notEqual(rotatedImage, lockedImage);
      await frame.getByRole('button', { name: '解锁进入' }).click();
      assert.equal(await wallpaper.getAttribute('style'), rotatedImage);
      await apps.getByRole('button', { name: '设置', exact: true }).click();
      const settings = frame.locator('.app-window.is-active[data-app="settings"]');
      await settings.locator('.app-sidebar').getByText('践行').waitFor();
      await settings.locator('.app-main-pane').getByRole('heading', { name: '显示与亮度' }).waitFor();
      const tint = settings.getByRole('slider', { name: '液态玻璃色调' });
      if (await tint.isEnabled()) {
        const original = await tint.inputValue();
        await tint.fill('84');
        assert.equal(await frame.locator('html').evaluate(el => el.style.getPropertyValue('--glass-tint')), '0.84');
        await tint.fill(original);
      }
      await settings.getByRole('button', { name: '关于本机', exact: true }).click();
      await settings.locator('.app-main-pane').getByText('Mac OS', { exact: true }).waitFor();
      assert.equal(await settings.locator('.win-traffic-lights .tl-btn').count(), 3);
      const about = settings.locator('.about-device');
      await about.getByRole('button', { name: '全部展开' }).click();
      const hardware = about.locator('[data-info="hardware"]');
      assert.equal(await hardware.getByText('可用逻辑处理器').evaluate(label => label.nextElementSibling.textContent),
        await page.evaluate(() => String(navigator.hardwareConcurrency)));
      const agent = about.getByText('用户代理（User Agent）');
      assert(await agent.evaluate(label => label.nextElementSibling.textContent === navigator.userAgent));
      assert.equal(await about.locator('[data-info="location"] dl').count(), 0, 'Expanding details must not reveal a location');
      await about.getByRole('button', { name: '全部收起' }).click();
      const infoSearch = about.getByRole('searchbox');
      await infoSearch.fill('内存');
      await hardware.getByText('设备内存（估算）').waitFor();
      await infoSearch.press('Escape');
      assert.equal(await about.locator('.about-details').count(), 0);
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
      await dockBar.locator('[data-dock-app="settings"]').click();
      await settings.getByRole('button', { name: '恢复默认桌面图标布局' }).click();
      const confirm = frame.getByRole('alertdialog');
      await confirm.waitFor();
      assert(await confirm.getByRole('button', { name: '取消' }).evaluate(button => button === document.activeElement));
      await page.keyboard.press('Escape');
      await settings.locator('.tl-close').click();
      await dockBar.locator('[data-dock-app="home"]').click();
      await favorites.first().waitFor();
      const swipe = async (from, to, expected) => {
        const y = Math.round((await frame.locator('.desktop-workspace').boundingBox()).y + 4);
        await page.mouse.move(from, y);
        await page.mouse.down();
        await page.mouse.move(to, y, { steps: 5 });
        const incoming = frame.locator('.workspace-page:not(.is-away)').nth(1);
        const preview = await incoming.boundingBox();
        await page.mouse.up();
        await selectedWorkspace.filter({ hasText: expected }).waitFor();
        await frame.getByRole('heading', { name: expected, exact: true, level: 1 }).waitFor();
        await incoming.waitFor({ state: 'detached' });
        const settled = await frame.locator('.workspace-page:not([inert])').boundingBox();
        assert.equal(preview.width, settled.width, 'Keep the preview at its final width throughout a swipe');
        assert.equal(preview.height, settled.height, 'Keep the preview at its final height throughout a swipe');
      };
      await frame.locator('.desktop-toggle').click();
      const desktopWidth = (await panels.boundingBox()).width;
      assert(await sidebar.isHidden());
      const field = await frame.locator('.hero-search-container').boundingBox();
      const actions = await frame.locator('.toolbar-actions').boundingBox();
      assert(Math.abs(actions.y - field.y) < 4 && actions.x - field.x - field.width <= 16);
      const contentBox = await frame.locator('.workspace-viewport').boundingBox();
      const fixedControls = frame.locator('.top-menubar, .di-shell, .hero-clock-time, .hero-clock-lunar, .hero-search-container, .toolbar-actions, .dock-bar');
      const homePositions = () => fixedControls.evaluateAll(controls => controls.map(el => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return [x, y, width, height, getComputedStyle(el).visibility];
      }));
      const firstPositions = await homePositions();
      assert.equal(firstPositions.length, 7);
      assert(firstPositions.every(([, , w, h, visibility]) => w && h && visibility === 'visible'));
      const dots = frame.locator('.home-screen-dots');
      assert.equal(await dots.evaluate(el => getComputedStyle(el).opacity), '0');
      assert(await panels.evaluate(el => {
        el.scrollTop = 0;
        const wheel = deltaY => el.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));
        if (!wheel(-120) || (el.scrollHeight > el.clientHeight && !wheel(120))) return false;
        el.scrollTop = el.scrollHeight;
        return true;
      }), 'Keep native scrolling within the desktop grid and at its top edge');
      await page.mouse.move(width / 2, 550);
      // Deliver a pair in one browser turn. A slow software compositor may
      // otherwise pause longer than the gesture timeout between two round trips.
      const continueAtBottom = async pane => assert(await pane.evaluate(async el => {
        el.scrollTop = el.scrollHeight;
        const down = () => el.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true }));
        down();
        await Promise.resolve();
        if (el.inert || el.closest('.on-wallpaper-screen')) return false;
        down();
        return true;
      }), 'One notch at the bottom must not change the active screen');
      await page.waitForTimeout(420);
      await continueAtBottom(panels);
      await apps.waitFor();
      await page.waitForTimeout(420);
      assert(await apps.evaluate(el => !el.classList.contains('is-away')));
      assert.equal(await dots.locator('i').count(), 4);
      await dots.locator('i.is-current:first-child').waitFor();
      await continueAtBottom(apps);
      for (const [delta, n] of [[0, 1], [120, 2], [120, 3], [-120, 2], [-120, 1]]) {
        if (delta) await page.mouse.wheel(0, delta);
        await dots.locator('i.is-current:nth-child(' + (n + 1) + ')').waitFor();
        const screen = frame.locator('.home-wallpaper-screen:not([inert])');
        await screen.evaluate(el => Promise.all(el.parentElement.getAnimations().map(a => a.finished)));
        assert.deepEqual(await screen.boundingBox(), contentBox);
        assert(await wallpaper.isVisible());
        assert.deepEqual(await homePositions(), firstPositions, 'Keep the desktop controls fixed across home screens');
        assert(await panels.isHidden() && await apps.isHidden());
        if (n === 3) {
          await search.focus();
          assert.equal(await screen.locator('.follow-card').count(), 4, 'Search must not reset the last screen');
          await search.press('Escape');
        }
      }
      await page.mouse.wheel(0, -120);
      await apps.waitFor();
      await dots.locator('i.is-current:first-child').waitFor();
      await showPanels();
      await dots.waitFor({ state: 'hidden' });
      assert.equal(await dots.locator('i.is-current').count(), 0);
      await frame.getByRole('button', { name: '返回常用网站' }).click();
      await favorites.first().waitFor();
      assert.equal(await dots.count(), 0, 'Wallpaper paging belongs to the full desktop only');
      const wheelRoute = [...workspaces.map(name => [name, 100]), [workspaces.at(-2), -100]];
      const wheelY = (await frame.locator('.desktop-workspace').boundingBox()).y + 4;
      await page.mouse.move(640, wheelY);
      for (const [name, delta] of wheelRoute) {
        await page.mouse.wheel(0, delta);
        const glass = frame.locator('.nav-frame:not([inert]) .glass-page:not([inert])');
        await glass.getByRole('region', { name, exact: true }).waitFor();
        assert((await glass.boundingBox()).width < desktopWidth);
        assert(await sidebar.isVisible());
      }
      await frame.locator('.desktop-toggle').click();
      await swipe(1050, 750, workspaces[0]);
      await checkGlassSearch();
      await frame.locator('.nav-preferences').click();
      const layout = gridDialog.getByRole('group', { name: '子页面布局' });
      assert.equal(await layout.getByRole('button', { name: '玻璃面板' }).getAttribute('aria-pressed'), 'true');
      await layout.getByRole('button', { name: '与首页同宽' }).click();
      assert.equal((await frame.locator('.workspace-page').boundingBox()).width, desktopWidth);
      await gridDialog.getByRole('button', { name: '完成' }).click();
      await dockBar.locator('[data-dock-app="home"]').click();
      await favorites.first().waitFor();
      await page.mouse.move(640, wheelY);
      const categories = frame.getByRole('navigation', { name: '切换分类' });
      for (const [name, delta] of wheelRoute) {
        await page.mouse.wheel(0, delta);
        const wide = frame.locator('.nav-frame:not([inert]) .wide-page:not([inert])');
        await wide.getByRole('region', { name, exact: true }).waitFor();
        assert.equal(await categories.locator('[aria-current="page"]').innerText(), name);
        assert.equal((await wide.boundingBox()).width, desktopWidth);
        assert(await wide.locator('.directory-section-title').count() >= 2);
        assert(await wide.locator('.desk-grid').evaluateAll(grids => grids.every(grid => {
          const style = getComputedStyle(grid);
          if (!(parseFloat(style.columnGap) >= 16 && parseFloat(style.rowGap) >= 18)) return false;
          // A small grid gap alone cannot prevent stretched columns in sparse groups.
          const icons = [...grid.querySelectorAll('.directory-icon')].map(icon => icon.getBoundingClientRect());
          return icons.every((box, i) => !i || box.top !== icons[i - 1].top || box.left - icons[i - 1].right <= 36);
        })), 'Keep wide directory icons compact with room between rows and columns');
        assert(await sidebar.isHidden());
      }
      await page.mouse.wheel(100, 0);
      await frame.locator('.wide-page:not([inert])').getByRole('region', { name: workspaces.at(-1) }).waitFor();
      await categories.getByRole('button', { name: workspaces[0] }).click();
      await frame.locator('.wide-page').getByRole('region', { name: workspaces[0] }).waitFor();
      await page.setViewportSize({ width: 390, height: 844 });
      await selectedWorkspace.filter({ hasText: 'AI' }).waitFor();
      assert(await categories.isHidden());
      assert(await frame.locator('.wide-page .desk-grid').first().evaluate(grid =>
        getComputedStyle(grid).gridTemplateColumns.split(' ').length === 4 && grid.scrollWidth <= grid.clientWidth),
        'Fit four columns within a phone group');
      await page.setViewportSize({ width, height: 844 });
      await categories.waitFor();
      await frame.getByRole('button', { name: '显示', exact: true }).click();
      await frame.locator('.menubar-dropdown').getByText('显示与网格…').click();
      assert.equal(await layout.getByRole('button', { name: '与首页同宽' }).getAttribute('aria-pressed'), 'true');
      await layout.getByRole('button', { name: '玻璃面板' }).click();
      assert((await frame.locator('.workspace-page').boundingBox()).width < desktopWidth);
      await gridDialog.getByRole('button', { name: '完成' }).click();
      await dockBar.locator('[data-dock-app="home"]').click();
      await favorites.first().waitFor();
      await swipe(1050, 750, workspaces[0]);
      await swipe(750, 1050, '首页');
      const pixel = JSON.parse(readFileSync(resolve(root, 'navigation/data.json')));
      const shared = [...pixel.quickLinks, ...pixel.groups.flatMap(group => group.items)]
        .filter(site => site.id !== 'site-1srv3xf')
        .concat({ name: 'SLUM', url: 'https://open-slum.org/' });
      const sharedLinks = [];
      for (const name of workspaces) {
        await sidebar.getByRole('button', { name, exact: true }).click();
        await frame.getByRole('heading', { name, exact: true, level: 1 }).waitFor();
        await frame.locator('.tile-caption').first().waitFor();
        sharedLinks.push(...await frame.locator('.desk-tile a.app-icon-box').evaluateAll(links =>
          links.map(link => [link.getAttribute('aria-label'), link.href])));
      }
      assert.deepEqual(sharedLinks.sort(), shared.map(site => [site.name, new URL(site.url).href]).sort());
      await page.setViewportSize({ width, height: 600 });
      await checkGlassSearch();
      assert(await frame.locator('.workspace-tabs').evaluate(tabs => tabs.scrollHeight <= tabs.clientHeight),
        'Keep the last category and layout settings visible on shorter screens');
      // Check the compact layout in the same embedded desktop and retain its saved bookmarks.
      await page.setViewportSize({ width: 390, height: 844 });
      await sidebar.getByRole('button', { name: '首页', exact: true }).click();
      await favorites.first().waitFor();
      await checkHomeCalendar();
      const tabBox = await sidebar.boundingBox();
      assert(tabBox.y > 700 && tabBox.height >= 44, 'Keep phone tabs at the bottom with usable hit areas');
      assert.equal(await sidebar.locator('button').count(), workspaces.length + 1);
      assert(await sidebar.evaluate(nav => nav.scrollWidth <= nav.clientWidth), 'Fit all tabs on a phone');
      await checkGlassSearch();
      await frame.getByRole('button', { name: '打开完整桌面' }).click();
      await search.focus();
      const fullWidth = (await search.boundingBox()).width;
      assert(fullWidth > 240, 'Expand focused search to full width on phones');
      await search.press('Escape');
      await frame.getByRole('button', { name: '返回常用网站' }).click();
      await search.fill('设置');
      await frame.getByRole('listbox', { name: '搜索结果' }).waitFor();
      assert(await sidebar.isHidden(), 'Hide the tab bar while searching');
      await search.press('Enter');
      await settings.getByRole('button', { name: '返回，关闭设置' }).click();
      await sidebar.waitFor();
      await frame.getByRole('button', { name: '打开完整桌面' }).click();
      await showApps();
      await pixelShortcut.click();
      await page.locator('html[data-site-style="craft"]:not(.style-transitioning) #flat-home').waitFor();
      assert.equal(new URL(page.url()).searchParams.get('style'), 'craft');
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
