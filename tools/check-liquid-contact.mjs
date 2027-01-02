// Exercise the same Worker and SQL as the public wall without publishing messages.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import worker, { MessageWall } from '../backend/wall/worker.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'tools/.check');
mkdirSync(output, { recursive: true });
const site = 'https://site.example';
const url = 'https://wall.example/messages';
const db = new DatabaseSync(':memory:');
const store = new MessageWall({ storage: { sql: {
  exec: (sql, ...args) => db.prepare(sql).all(...args)
} } });
const env = {
  SITE: site,
  WALL: { get: () => store, idFromName: name => name },
  WALL_LIMIT: { limit: async () => ({ success: true }) }
};
function submit(text, origin = site) {
  const body = JSON.stringify({ text });
  return worker.fetch(new Request(url, {
    method: 'POST', body, headers: { Origin: origin, 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(body)) }
  }), env);
}
assert.equal((await submit('   ')).status, 400);
assert.equal((await submit('a'.repeat(201))).status, 400);
assert.equal((await submit('test', 'https://elsewhere.example')).status, 403);

const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' })).catch(() => chromium.launch());
const errors = [];
async function visit(width, shared) {
  const phone = width <= 760;
  const page = await browser.newPage({
    viewport: { width, height: phone ? 844 : 900 }, hasTouch: phone, isMobile: phone,
    reducedMotion: 'reduce', colorScheme: phone ? 'dark' : 'light'
  });
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', async route => {
    const req = route.request(), target = new URL(req.url());
    if (target.href === url) {
      const body = req.postData();
      const response = await worker.fetch(new Request(url, {
        method: req.method(), headers: { ...req.headers(), 'Content-Length': String(Buffer.byteLength(body || '')) }, body
      }), env);
      return route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() });
    }
    if (target.origin !== site) return route.abort();
    const path = resolve(root, decodeURIComponent(target.pathname.slice(1) || 'index.html'));
    if (!path.startsWith(resolve(root) + sep) || !statSync(path, { throwIfNoEntry: false })?.isFile()) return route.abort();
    if (target.pathname === '/home.config.js') {
      const code = readFileSync(path, 'utf8').replace(/wallEndpoint: '[^']*'/, "wallEndpoint: '" + (shared ? url : '') + "'");
      return route.fulfill({ contentType: 'text/javascript', body: code });
    }
    return route.fulfill({ path });
  });
  await page.goto(site + '/?style=liquid');
  await page.locator('#liquid-boot').waitFor({ state: 'detached' });
  const frame = page.frameLocator('.liquid-frame');
  await frame.locator('.classic-page:not([inert])').first().waitFor();
  await frame.locator('#app').evaluate(async (_, slot) => {
    const { state } = await import('./src/store/state.js');
    state.settings.customWallpaperUrl = '../assets/wallpapers/scenery-' + slot + '.webp';
  }, phone ? 6 : 5);
  const shot = name => page.screenshot({ path: resolve(output, 'li-contact-' + name + '.png'), animations: 'disabled' });
  const move = async () => {
    await frame.locator('.home-wallpaper-screen:not([inert]), .classic-page:not([inert])').first().evaluate(el => {
      el.scrollTop = el.scrollHeight;
      for (let i = 0; i < (el.matches('.classic-page') ? 2 : 1); i++) {
        el.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true }));
      }
    });
    await page.waitForTimeout(430);
  };
  for (let n = 0; n < 3; n++) await move();
  assert.equal(await frame.locator('.home-wallpaper-screen:not([inert]) > *').count(), 0);
  await move();
  const screen = frame.locator('.follow-screen:not([inert])');
  await screen.locator('.contact-grid').waitFor();
  await screen.locator('img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
  assert.equal(await screen.locator('.follow-card').count(), 4);
  assert.equal(await screen.locator('[data-look]').count(), 3);
  assert.equal(await screen.locator('.contact-email a').getAttribute('href'), 'mailto:adminofo@gmail.com');
  assert((await screen.locator('.my-card').textContent()).includes('北京'));
  assert.equal(await screen.locator('.wall-status').innerText(), shared ? '公开留言' : '仅本机可见');
  assert(await screen.evaluate(el => el.scrollWidth <= el.clientWidth && [...el.querySelectorAll('.contact-panel')].every(card => card.scrollWidth <= card.clientWidth + 1)));
  if (!phone) assert(await screen.evaluate(el => el.scrollHeight <= el.clientHeight + 1));
  return { page, frame, screen, shot, input: screen.getByRole('textbox', { name: '留言内容' }) };
}

try {
  const local = await visit(1440, false);
  await local.page.waitForTimeout(1500);
  await local.shot('desktop');
  const download = local.page.waitForEvent('download');
  await local.screen.locator('.contact-save').click();
  const card = await download;
  assert.equal(card.suggestedFilename(), '李践行.vcf');
  assert.match(readFileSync(await card.path(), 'utf8'), /FN:李践行[\s\S]+北京[\s\S]+EMAIL:adminofo@gmail.com/);
  for (const code of await local.screen.locator('.follow-card').all()) {
    await code.click();
    await local.frame.locator('.follow-preview[open] .follow-code img').waitFor();
    assert(await local.frame.locator('.follow-preview a[download]').getAttribute('href'));
    await local.page.keyboard.press('Escape');
    await local.frame.locator('.follow-preview').waitFor({ state: 'detached' });
  }
  await local.screen.locator('.wall-wish button').click();
  assert((await local.input.inputValue()).includes('🌱'));
  await local.input.press('Enter');
  await local.screen.locator('p.outgoing').waitFor();
  assert.equal(new URL(await local.screen.locator('.wall-email').getAttribute('href')).searchParams.get('body'), '愿你每天都有新发现 🌱');
  assert.equal(await local.frame.locator('#app').evaluate(() => JSON.parse(localStorage.getItem('li-wall-local-v1')).length), 1);
  await local.input.fill('   ');
  assert(await local.screen.locator('.wall-send').isDisabled());
  await local.input.fill('祝福'.repeat(100));
  await local.input.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
  assert.equal(await local.screen.locator('p.outgoing').count(), 1);
  await local.input.press('Enter');
  await local.screen.locator('p.outgoing').nth(1).waitFor();
  assert(await local.screen.locator('.wall-log').evaluate(log => log.scrollTop > 0));
  assert(await local.screen.evaluate(el => el.scrollHeight <= el.clientHeight + 1));
  await local.screen.locator('[data-look="liquid"]').click();
  await local.frame.locator('.classic-page[data-pane="widgets"]:not([inert])').waitFor();
  await local.page.close();
  console.log('Local messages, QR dialogs, wallpaper and desktop passed');

  const phone = await visit(390, false);
  await phone.page.waitForTimeout(1500);
  await phone.shot('mobile');
  await phone.screen.evaluate(el => el.scrollTop = el.scrollHeight);
  await phone.shot('mobile-end');
  await phone.screen.locator('.follow-card').last().tap();
  await phone.frame.locator('.follow-preview[open] .follow-close').tap();
  await phone.page.close();
  const a = await visit(390, true);
  await a.input.fill('祝小岛越来越好 ');
  await a.screen.locator('.wall-smile').click();
  await a.screen.getByRole('button', { name: '🎉' }).click();
  await a.screen.locator('.wall-send').click();
  await a.screen.locator('p.outgoing').filter({ hasText: '祝小岛越来越好 🎉' }).waitFor();
  const b = await visit(1366, true);
  await b.screen.locator('p:not(.outgoing)').filter({ hasText: '祝小岛越来越好 🎉' }).waitFor();
  await b.input.fill('<b>留言</b>');
  await b.input.press('Enter');
  await b.screen.locator('p.outgoing').filter({ hasText: '<b>留言</b>' }).waitFor();
  assert.equal(await b.screen.locator('.wall-log b').count(), 0);
  await a.screen.locator('.wall-refresh').click();
  await a.screen.locator('p:not(.outgoing)').filter({ hasText: '<b>留言</b>' }).waitFor();
  await b.page.route(url, r => r.abort());
  await b.input.fill('暂存的草稿');
  await b.input.press('Enter');
  await b.screen.locator('.wall-status').filter({ hasText: '未确认发送' }).waitFor();
  assert.equal(await b.input.inputValue(), '暂存的草稿');
  for (const [tab, mode] of [[a, 'craft'], [b, 'business']]) {
    await tab.screen.locator('[data-look="' + mode + '"]').click();
    await tab.page.locator('html[data-site-style="' + mode + '"]:not(.style-transitioning)').waitFor();
    await tab.page.close();
  }
  assert.deepEqual(errors, []);
  console.log('Two visitor sessions, emoji, safe text, failed delivery and both site switches passed');
} finally {
  await browser.close();
  db.close();
}
