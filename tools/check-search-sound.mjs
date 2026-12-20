// Verify the real MP3s through the browser's decoder without playing to speakers.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const base = process.argv[2] || readFileSync(new URL('.serve-url', import.meta.url), 'utf8').trim();
const browser = await chromium.launch({channel:'chrome', args:['--mute-audio', '--disable-webgl']});
try {
  const page = await browser.newPage({viewport:{width:1440, height:900}});
  const errors = [], files = new Set();
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => {
    if (r.url().includes('/scenes/audio/')) files.add(new URL(r.url()).pathname.split('/').pop());
  });
  await page.addInitScript(() => {
    window.clips = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function(...args) {
      const result = start.apply(this, args);
      const buffer = this.buffer;
      if (!buffer || buffer.duration < 1) return result;
      const samples = buffer.getChannelData(0), count = Math.round(buffer.sampleRate / 10);
      const power = offset => {
        let sum = 0;
        for (let i = offset; i < offset + count; i++) sum += samples[i] ** 2;
        return sum / count;
      };
      const middle = Math.max(power(count * 15),power(count * 55),power(count * 145));
      const clip = {
        scene: document.querySelector('.search-observatory').dataset.effect,
        duration: buffer.duration, edges: Math.max(power(0),power(samples.length-count)) / middle,
        ended: false,
      };
      window.clips.push(clip);
      this.addEventListener('ended', () => { clip.ended = true; });
      return result;
    };
  });
  await page.goto(base);
  await page.waitForSelector('.search-environment[data-effect-ready]');
  assert.equal(files.size, 0, 'No audio fetched before interaction');
  const bounds = () => page.locator('.site-search').boundingBox();
  const settle = async () => page.locator('.hero-copy').evaluate(async el => {
    void el.offsetWidth;
    await Promise.all(el.getAnimations().map(animation => animation.finished));
  });
  for (const [width,height] of [[390,844],[320,568],[768,1024],[1366,768],[1440,900]]) {
    await page.setViewportSize({width,height});
    await settle();
    const disc = await bounds();
    await page.locator('.mc-jukebox-turntable').click();
    await settle();
    const mini = await bounds();
    const player = await page.locator('.mc-jukebox-mini').boundingBox();
    assert(mini.y < disc.y - 35 && mini.y + mini.height < player.y, `Mini player clearance at ${width}`);
    await page.locator('.mc-jukebox-mini [data-action="to-disc"]').click();
    await settle();
    assert(Math.abs((await bounds()).y - disc.y) < 1, 'Disc position restored');
  }
  assert.equal(files.size, 0, 'Moving the player must not start scene audio');
  console.log('PASS player-linked search positions on phone, tablet and desktop');
  const sound = page.locator('.search-sound');
  const engine = id => page.locator(`.search-engines label:has(input[value="${id}"])`).click();
  for (const [engineId, scene] of [['baidu','a'],['bing','b'],['google','c'],['yuanbao','d']]) {
    await engine(engineId);
    await page.waitForFunction(id => clips.at(-1)?.scene === id && !clips.at(-1).ended, scene);
    if (scene === 'a') assert.deepEqual([...files], ['beijing.mp3'], 'First click must not fetch the old scene');
    const current = await page.evaluate(() => clips.at(-1));
    assert(Math.abs(current.duration - 30) < .1 && current.edges < .05, JSON.stringify(current));
  }
  assert.deepEqual([...files].sort(), ['beijing.mp3','castle.mp3','rain.mp3','washington.mp3']);
  const silent = () => page.waitForFunction(() => clips.every(c => c.ended));
  await sound.click();
  await silent();
  assert.equal(await sound.getAttribute('aria-pressed'),'false');
  await page.reload();
  await engine('bing');
  await page.waitForSelector('.search-observatory[data-effect="b"]');
  assert.equal(await page.evaluate(() => clips.length), 0, 'Mute retained on reload');
  await sound.click();
  await page.waitForFunction(() => clips.length === 1);
  await page.locator('.mc-jukebox-turntable').click();
  const play = page.locator('.mc-jukebox-mini [data-action="toggle"]');
  await play.click();
  await page.waitForSelector('.mc-jukebox[data-playing="true"]');
  await silent();
  await play.click();
  await page.waitForFunction(() => clips.length === 2);
  await page.evaluate(()=>window.scrollTo({top:innerHeight,behavior:'instant'}));
  await silent();
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await page.waitForFunction(() => clips.length === 3);
  await page.locator('[data-switch-style="business"]').click();
  await silent();
  assert.deepEqual(errors, []);
  console.log('PASS scene MP3s, quiet edges, interruption, mute, music and visibility');
} finally { await browser.close(); }
