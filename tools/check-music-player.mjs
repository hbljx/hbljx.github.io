// Test real media requests and playback against the local preview or built site.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const url = process.argv[2] || readFileSync(new URL('.serve-url', import.meta.url), 'utf8').trim();
const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'];
const browser = await chromium.launch({ channel: 'chrome', args })
  .catch(() => chromium.launch({ channel: 'msedge', args }))
  .catch(() => chromium.launch({ args }));

try {
  for (const saveData of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [], metadata = [], media = new Set();
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
      const path = new URL(request.url()).pathname;
      if (/\/(?:music-playlist\.json|[^/]+\.lrc)$/.test(path)) metadata.push(path);
      else if (request.resourceType() === 'media' || path.includes('/music/')) media.add(path);
    });
    await page.addInitScript(saveData => {
      Object.defineProperty(navigator, 'connection', { value: { effectiveType: '4g', saveData } });
      // The player uses a detached Audio element. Keep a reference to the native decoder.
      window.Audio = new Proxy(Audio, {
        construct(target, args) { return window.playerAudio = new target(...args); },
      });
    }, saveData);

    const disc = page.locator('.mc-jukebox-turntable');
    const mini = page.locator('.mc-jukebox-mini');
    const play = mini.locator('[data-action="toggle"]');
    const buffer = page.locator('.mc-buffer');
    const progress = buffer.getByRole('progressbar');
    let release;
    if (saveData) {
      await page.setViewportSize({ width: 375, height: 740 });
      const gate = new Promise(resolve => { release = resolve; });
      await page.route('**/music/*.mp3', async route => {
        await gate;
        await route.continue();
      });
    }
    await page.goto(new URL('?style=craft', url).href);
    await disc.waitFor();
    await page.waitForLoadState('networkidle');
    assert.deepEqual(metadata, [], 'Closed player requested lyrics or playlist');
    assert.equal(media.size, 0, 'Closed player requested audio');
    await disc.click();
    await play.waitFor();
    if (saveData) {
      assert.equal(media.size, 0, 'Data saver must wait for Play');
    } else {
      await page.waitForFunction(() => window.playerAudio?.readyState >= 1);
      assert.equal(media.size, 1, 'Only the current track should be preloaded');
    }
    assert(await page.evaluate(() => !window.playerAudio || (playerAudio.paused && !playerAudio.played.length)));
    assert(await buffer.isHidden(), 'Preloading should be silent');
    await play.click();
    if (saveData) {
      try {
        await progress.waitFor();
        assert.match(await buffer.innerText(), /音乐加载中/);
        assert.equal(await progress.getAttribute('aria-valuenow'), null, 'No bytes have arrived yet');
        assert.equal(await play.getAttribute('aria-label'), '暂停音乐');
        await play.click();
        assert(await buffer.isHidden(), 'Pause should cancel the loading indicator');
        await play.click();
        await mini.locator('[data-action="lyrics"]').click();
        await page.locator('.mc-jukebox-panel .mc-buffer').waitFor();
        assert.match(await buffer.innerText(), /自动播放/);
      } finally {
        release();
      }
    }
    await page.waitForFunction(() => !playerAudio.paused && playerAudio.currentTime > 0);
    await buffer.waitFor({ state: 'hidden' });
    const first = await page.evaluate(() => playerAudio.currentSrc);
    assert.deepEqual([...media], [new URL(first).pathname]);

    if (saveData) {
      // A network stall need not interrupt playback. A decoder wait does.
      await page.waitForFunction(() => playerAudio.readyState >= playerAudio.HAVE_FUTURE_DATA);
      await page.evaluate(() => playerAudio.dispatchEvent(new Event('stalled')));
      assert(await buffer.isHidden());
      await page.evaluate(() => playerAudio.dispatchEvent(new Event('waiting')));
      assert.match(await buffer.innerText(), /正在缓冲/);
      assert.equal(await page.locator('.mc-track-slot[aria-selected=true] .mc-slot-badge').textContent(), '缓冲中');
      await page.evaluate(() => playerAudio.dispatchEvent(new Event('playing')));
      assert(await buffer.isHidden(), 'Playback must restore the normal display');
    } else {
      await mini.locator('[data-action="next"]').click();
      await page.waitForFunction(src => playerAudio.currentSrc !== src &&
        !playerAudio.paused && playerAudio.currentTime > 0, first);
      const second = await page.evaluate(() => playerAudio.currentSrc);
      await mini.locator('[data-action="lyrics"]').click();
      await page.locator('.mc-wing-line:enabled:not(.mc-intro)').first().waitFor();
      const toggle = page.locator('.mc-jukebox-panel [data-action="toggle"]');
      await toggle.click();
      await toggle.press('l'); // Seek forward five seconds while paused.
      await page.waitForFunction(() => playerAudio.paused && !playerAudio.seeking && playerAudio.currentTime >= 5);
      const saved = await page.evaluate(() => playerAudio.currentTime);
      await page.reload();
      await disc.click();
      await play.click();
      await page.waitForFunction(() => !playerAudio.paused && !playerAudio.seeking && playerAudio.played.length);
      assert.equal(await page.evaluate(() => playerAudio.currentSrc), second);
      assert(Math.abs(await page.evaluate(() => playerAudio.currentTime) - saved) < 2, 'Resume position changed');
    }
    assert.deepEqual(errors, []);
    console.log(saveData ? 'PASS mobile data saver, loading, cancellation and buffering' : 'PASS preload, playback, next, lyrics and resume');
    await page.close();
  }
} finally {
  await browser.close();
}
