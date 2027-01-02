// Exercise both players with a real media decoder and no external network.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const site = new URL(process.argv[2] || readFileSync(new URL('.serve-url', import.meta.url), 'utf8').trim());
const output = fileURLToPath(new URL('.check/', import.meta.url));
mkdirSync(output, { recursive: true });
const track = {
  id: 'aBC42', title: '测试曲A', user: { name: '测试人' }, duration: 12,
  is_available: true, is_streamable: true, is_stream_gated: false,
  access: { stream: true }, permalink: '/testuser/example'
};
const stream = 'https://api.audius.co/v1/tracks/' + track.id + '/stream';
const headers = { 'Access-Control-Allow-Origin': '*' };
// 8 kHz mono, 16-bit PCM silence.
const wav = Buffer.alloc(44 + 16000 * track.duration);
wav.write('RIFF');
wav.writeUInt32LE(wav.length - 8, 4);
wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(8000, 24);
wav.writeUInt32LE(16000, 28);
wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);
wav.write('data', 36);
wav.writeUInt32LE(wav.length - 44, 40);

async function checkDesktop(page, width, requests) {
  await page.goto(new URL('tabos-nav/index.html', site).href);
  await page.locator('[data-pane="widgets"] .classic-grid').waitFor();
  const app = page.locator('.music-app');
  const widget = page.locator('.widget-music');
  await widget.getByRole('button', { name: '降低音量', exact: true }).click();
  assert.equal(await app.isVisible(), false, 'Widget volume must not open the player');
  await page.getByRole('button', { name: '打开音乐播放器' }).click();
  const rows = app.locator('.music-track:visible');
  await rows.first().waitFor();
  const initial = await rows.count();
  const open = app.getByRole('button', { name: '在线找歌' });
  const catalog = app.locator('.music-catalog');
  const result = catalog.locator('.catalog-results .track-select');
  const player = app.locator('.music-player');
  const volume = player.getByRole('slider', { name: '音乐音量', exact: true });
  const quieter = player.getByRole('button', { name: '降低音量', exact: true });
  const louder = player.getByRole('button', { name: '增加音量', exact: true });
  assert.equal(await volume.inputValue(), '75');
  assert(await player.locator('.music-controls').evaluate(el => el.scrollWidth <= el.clientWidth + 1),
    'Playback and volume controls must fit the window');
  const lyrics = page.locator('.di-collapsed .lyric-strip');
  const setLyrics = async name => {
    await player.getByRole('button', { name: '桌面歌词' }).click();
    await page.getByRole('menuitemradio', { name, exact: true }).click();
  };
  assert.equal(await lyrics.isVisible(), false);
  await open.click();
  await catalog.getByRole('button', { name: 'Audius' }).click();
  assert.equal(await catalog.getByRole('button', { name: 'Audius' }).getAttribute('aria-pressed'), 'true');
  const input = catalog.getByRole('searchbox');
  await input.fill('钢琴');
  if (width < 500) await catalog.getByRole('button', { name: '搜索' }).click();
  else await input.press('Enter');
  await result.waitFor();
  assert.deepEqual(requests.queries, ['钢琴']);
  assert.equal(requests.streams, 0, 'Search must not request audio');
  assert(await catalog.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await result.click();
  await page.waitForFunction(src => playerAudio.currentSrc === src && !playerAudio.paused && playerAudio.currentTime > 0.5, stream);
  assert.equal(await player.locator('.media-title').textContent(), track.title);
  assert.equal(await player.getByRole('link', { name: /在 Audius 打开/ }).getAttribute('href'), 'https://audius.co' + track.permalink);
  await lyrics.waitFor();
  await app.screenshot({ path: output + 'music-online-liquid-' + width + '.png' });
  assert.equal(await page.evaluate(() => playerAudio.volume), 0.75);
  await volume.press('Home');
  assert(await quieter.isDisabled());
  assert.equal(await page.evaluate(() => playerAudio.volume), 0);
  await louder.click();
  assert.equal(await page.evaluate(() => playerAudio.volume), 0.05);
  await volume.press('End');
  await volume.press('ArrowLeft');
  await louder.click();
  assert(await louder.isDisabled());
  assert(await widget.getByRole('button', { name: '增加音量', exact: true }).isDisabled());
  assert.equal(await page.evaluate(() => playerAudio.volume), 1);
  await quieter.click();
  assert.equal(await page.evaluate(() => playerAudio.volume), 0.95);
  await setLyrics('关闭桌面歌词');
  await result.click();
  await page.waitForFunction(() => playerAudio.paused);
  assert.equal(await lyrics.isVisible(), false);
  const paused = await page.evaluate(() => playerAudio.currentTime);
  await player.getByRole('button', { name: '播放', exact: true }).click();
  await page.waitForFunction(time => !playerAudio.paused && playerAudio.currentTime > time, paused);
  assert.equal(await lyrics.isVisible(), false, 'Resume must preserve the lyrics preference');
  await setLyrics('顶部灵动岛');
  await lyrics.waitFor();
  await app.getByRole('button', { name: /唱片机/ }).click();
  assert.equal(await rows.count(), initial);
  assert.equal(await rows.filter({ hasText: track.title }).count(), 0);
  await rows.first().locator('.track-select').click();
  await page.waitForFunction(() => playerAudio.currentSrc.startsWith(location.origin + '/') &&
    !playerAudio.paused && playerAudio.currentTime > 0);
  assert.equal(await page.evaluate(() => playerAudio.volume), 0.95, 'Changing tracks must keep the volume');
  await open.click();
  await result.click();
  await page.waitForFunction(src => playerAudio.currentSrc === src && !playerAudio.paused && playerAudio.currentTime > 0, stream);
  await app.getByRole('button', { name: '全部歌曲' }).click();
  assert.equal(await rows.count(), initial + 1);
  assert.equal(await rows.filter({ hasText: track.title }).count(), 1);
  await setLyrics('关闭桌面歌词');
  await page.evaluate(() => { playerAudio.currentTime = playerAudio.duration - 0.2; });
  await page.waitForFunction(src => playerAudio.currentSrc !== src && !playerAudio.paused && playerAudio.currentTime > 0, stream);
  assert.equal(await lyrics.isVisible(), false, 'Automatic advance must respect manually closed lyrics');
}

const args = ['--mute-audio'];
const browser = await chromium.launch({ channel: 'chrome', args })
  .catch(() => chromium.launch({ channel: 'msedge', args })).catch(() => chromium.launch({ args }));
try {
  for (const [width, height] of [[1280, 800], [360, 740]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 500, reducedMotion: 'reduce' });
    const errors = [];
    const requests = { queries: [], streams: 0 };
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      window.Audio = new Proxy(Audio, {
        construct(target, args) { return window.playerAudio = new target(...args); }
      });
    });
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === site.origin) return route.continue();
      if (url.origin !== 'https://api.audius.co') return route.abort();
      if (url.pathname === '/v1/tracks/search') {
        requests.queries.push(url.searchParams.get('query'));
        return route.fulfill({ headers, json: { data: [track, { ...track, id: 'other', is_stream_gated: true }] } });
      }
      if (url.href === stream) {
        requests.streams++;
        return route.fulfill({ headers, contentType: 'audio/wav', body: wav });
      }
      errors.push('Unexpected Audius request ' + url.pathname);
      return route.abort();
    });

    await checkDesktop(page, width, requests);
    assert.deepEqual(errors, []);
    console.log('PASS liquid desktop search, playback controls and queue filters, width ' + width);
    requests.queries.length = 0;
    requests.streams = 0;
    await page.goto(new URL('?style=craft', site).href);
    await page.locator('.mc-jukebox-turntable').click();
    await page.locator('.mc-jukebox-mini [data-action="toggle"]').click();
    await page.waitForFunction(() => !playerAudio.paused && playerAudio.currentTime > 0);
    const local = await page.evaluate(() => playerAudio.currentSrc);
    assert.equal(new URL(local).origin, site.origin);
    await page.locator('.mc-mini-lead').click();
    const slots = page.locator('.mc-playlist-box .mc-track-slot');
    const initial = await slots.count();
    const open = page.locator('.mc-library-nav [data-action="search"]');
    const sheet = page.locator('.mc-sheet');
    const input = sheet.getByRole('searchbox');
    const result = sheet.locator('.mc-search-play');
    await open.click();
    assert(await page.locator('.mc-library-nav').evaluate(el => el.scrollWidth <= el.clientWidth + 1),
      'Search button must fit the library navigation');
    await input.pressSequentially('punk mix');
    assert.equal(await input.inputValue(), 'punk mix');
    assert(await page.evaluate(src => playerAudio.currentSrc === src && !playerAudio.paused && !playerAudio.muted, local));
    await input.press('Enter');
    await result.waitFor();
    assert.deepEqual(requests.queries, ['punk mix']);
    assert.equal(requests.streams, 0, 'Search must not request audio');
    assert.equal(await slots.count(), initial);
    assert(await sheet.evaluate(el => {
      const rect = el.getBoundingClientRect();
      const body = el.querySelector('.mc-sheet-body');
      return rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight &&
        body.scrollWidth <= body.clientWidth + 1;
    }), 'Search dialog must fit the viewport');
    await page.screenshot({ path: output + 'music-online-pixel-' + width + '.png' });

    await result.click();
    await sheet.waitFor({ state: 'hidden' });
    await page.waitForFunction(src => playerAudio.currentSrc === src && !playerAudio.paused && playerAudio.currentTime > 0, stream);
    assert(requests.streams > 0);
    assert.equal(await page.evaluate(() => playerAudio.crossOrigin), 'anonymous', 'Web Audio needs CORS for remote streams');
    assert.equal(await page.locator('.mc-track-slot[aria-selected=true] strong').textContent(), track.title);
    await open.click();
    await result.click();
    await sheet.waitFor({ state: 'hidden' });
    assert.equal(await slots.count(), initial + 1, 'Repeated playback must reuse the same queue entry');
    await slots.first().click();
    await page.waitForFunction(src => playerAudio.currentSrc === src && !playerAudio.paused && playerAudio.currentTime > 0, local);
    assert.deepEqual(errors, []);
    await page.close();
    console.log('PASS pixel jukebox search, local/online playback and deduplication, width ' + width);
  }
} finally {
  await browser.close();
}
