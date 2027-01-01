// Exercise the real widget, player and island without a running server or audio requests.
import assert from 'node:assert/strict';
import { mkdirSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = 'https://site.example';
const cover = origin + '/music/yizhi-hunshu.jpg';
const lyrics = '[00:00]测试行一\n[00:06]测试行二';
mkdirSync(root + 'tools/.check', { recursive: true });

async function check(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: width < 500,
    reducedMotion: 'reduce', serviceWorkers: 'block' });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || url.pathname.endsWith('.mp3')) return route.abort();
    if (url.pathname.endsWith('.lrc')) return route.fulfill({ body: lyrics, contentType: 'text/plain' });
    const file = resolve(root, decodeURIComponent(url.pathname.slice(1)));
    if (!file.startsWith(resolve(root) + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) return route.abort();
    return route.fulfill({ path: file });
  });

  await page.goto(origin + '/tabos-nav/index.html');
  const widget = page.locator('.widget-music .wm-cover').first();
  const player = page.locator('.music-player .music-cover');
  const island = page.locator('.di-collapsed');
  const strip = island.locator('.lyric-strip');
  async function checkCover(element) {
    const image = element.locator('img');
    await image.waitFor({ state: 'attached' });
    assert.equal(await image.evaluate(async img => { await img.decode(); return img.currentSrc; }), cover);
  }
  await checkCover(widget);
  await widget.screenshot({ path: root + 'tools/.check/island-widget-' + width + '.png' });
  await page.getByRole('button', { name: '打开音乐播放器' }).click();
  await checkCover(player);
  await page.evaluate(async () => {
    const { state, currentTrack, desktopTick } = await import('./src/store/state.js');
    const { nextTick } = await import('./vendor/vue.esm-browser.prod.js');
    window.testMusic = { state, currentTrack, async advance(seconds) {
      for (let i = 0; i < seconds; i++) {
        desktopTick.value += 1000;
        await nextTick();
      }
    } };
    state.music.playing = true;
  });
  const advance = seconds => page.evaluate(n => window.testMusic.advance(n), seconds);
  const activity = () => island.locator('.di-item').getAttribute('data-activity');
  await strip.getByText('测试行一', { exact: true }).waitFor({ state: 'attached' });
  await checkCover(island);
  await advance(15);
  assert.equal(await strip.textContent(), '测试行一');
  await page.evaluate(() => {
    const { state } = window.testMusic;
    state.music.currentTime = 7;
    Object.assign(state.timer, { running: true, remainSec: 90 });
  });
  await advance(20);
  assert.equal(await strip.textContent(), '测试行二');
  assert.equal(await island.locator('.di-lyric-timer').count(), 1);
  await page.evaluate(() => { window.testMusic.state.music.playing = false; });
  assert.equal(await activity(), 'timer');
  await advance(5);
  assert.notEqual(await activity(), 'timer', 'Normal rotation resumes when music pauses');
  await page.evaluate(() => {
    const { state } = window.testMusic;
    state.timer.running = false;
    state.music.playing = true;
    state.settings.desktopLyricsPosition = 'bottom';
  });
  assert.equal(await strip.count(), 0);
  assert.equal(await page.locator('.desktop-lyrics .lyric-strip').textContent(), '测试行二');
  await page.evaluate(() => { window.testMusic.state.settings.desktopLyricsPosition = 'off'; });
  assert.equal(await page.locator('.lyric-strip').count(), 0);
  await page.evaluate(() => {
    const { state, currentTrack } = window.testMusic;
    state.settings.desktopLyricsPosition = 'island';
    state.music.cursor = 1;
    currentTrack().lyrics = [];
  });
  for (const element of [widget, player]) await element.locator('svg').waitFor({ state: 'attached' });
  assert.equal(await activity(), 'music');
  await advance(5);
  assert.notEqual(await activity(), 'music', 'A song without lyrics must not block other activities');
  await page.evaluate(() => { window.testMusic.currentTrack().artwork = ['/missing-cover.jpg']; });
  for (const element of [widget, player]) await element.locator('svg').waitFor({ state: 'attached' });
  await page.evaluate(value => { window.testMusic.currentTrack().artwork = [value]; }, cover);
  for (const element of [widget, player]) await checkCover(element);
  assert.deepEqual(errors, []);
  await page.close();
  console.log('PASS dynamic lyrics priority, controls, cover changes and fallback, width ' + width);
}

const browser = await chromium.launch({ channel: 'chrome' })
  .catch(() => chromium.launch({ channel: 'msedge' })).catch(() => chromium.launch());
try {
  for (const width of [1280, 360]) await check(browser, width);
} finally {
  await browser.close();
}
