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
    window.__timeShift = 0;
    const rawNow = performance.now.bind(performance);
    performance.now = () => rawNow() + window.__timeShift;
    window.clips = [];
    window.gains = [];
    const createGain = BaseAudioContext.prototype.createGain;
    BaseAudioContext.prototype.createGain = function(...args) {
      const node = createGain.apply(this, args);
      const events = [];
      for (const method of ['setValueAtTime', 'linearRampToValueAtTime', 'cancelScheduledValues']) {
        const orig = node.gain[method].bind(node.gain);
        node.gain[method] = (...mArgs) => {
          events.push({ method, args: mArgs, at: this.currentTime });
          return orig(...mArgs);
        };
      }
      window.gains.push({ param: node.gain, events, context: this });
      return node;
    };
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
        loop: this.loop, ended: false,
      };
      window.clips.push(clip);
      this.addEventListener('ended', () => { clip.ended = true; });
      return result;
    };
  });
  await page.goto(new URL('?style=craft', base).href);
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
    const statusBox = await page.locator('.search-energy-status').boundingBox();
    assert(statusBox.height <= 28, `Single-row status bar at ${width}: ${statusBox.height}`);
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
  const volDown = page.locator('.search-sound-step[data-step="-1"]');
  const volUp = page.locator('.search-sound-step[data-step="1"]');
  const volLevel = page.locator('.search-sound-level');
  assert.equal(await volLevel.textContent(), '50%');

  const engine = id => page.locator(`.search-engines label:has(input[value="${id}"])`).click();
  for (const [engineId, scene] of [['baidu','a'],['bing','b'],['google','c'],['yuanbao','d']]) {
    await engine(engineId);
    await page.waitForFunction(id => clips.at(-1)?.scene === id && !clips.at(-1).ended, scene);
    if (scene === 'a') assert.deepEqual([...files], ['beijing.mp3'], 'First click must not fetch the old scene');
    const current = await page.evaluate(() => clips.at(-1));
    assert(Math.abs(current.duration - 30) < .1 && current.edges < .05 && current.loop === true, JSON.stringify(current));
  }
  assert.deepEqual([...files].sort(), ['beijing.mp3','castle.mp3','rain.mp3','washington.mp3']);

  // Verify gradual fade-in (0 -> rising -> steady target volume maintained).
  const gStart = await page.evaluate(() => gains.at(-1).param.value);
  assert(gStart < .15, `Expected low initial fade-in gain, got ${gStart}`);
  await page.waitForTimeout(1800);
  const gMidIn = await page.evaluate(() => gains.at(-1).param.value);
  assert(gMidIn > gStart + .08 && gMidIn < .38, `Expected rising fade-in gain, got ${gMidIn}`);
  await page.waitForTimeout(2500);
  const gSteady1 = await page.evaluate(() => gains.at(-1).param.value);
  await page.waitForTimeout(600);
  const gSteady2 = await page.evaluate(() => gains.at(-1).param.value);
  assert(Math.abs(gSteady1 - .42) < .02 && Math.abs(gSteady2 - gSteady1) < .004,
    `Expected steady gain ~0.42, got ${gSteady1} then ${gSteady2}`);

  // Verify volume increase (+) and decrease (-) controls while holding steady.
  await volUp.click();
  await volUp.click();
  assert.equal(await volLevel.textContent(), '70%');
  await page.waitForTimeout(220);
  const g70 = await page.evaluate(() => gains.at(-1).param.value);
  assert(Math.abs(g70 - .7 * .84) < .025, `Expected 70% gain ~0.588, got ${g70}`);

  await volDown.click();
  await volDown.click();
  await volDown.click();
  assert.equal(await volLevel.textContent(), '40%');
  assert.equal(await sound.getAttribute('data-low'), '');
  await page.waitForTimeout(220);
  const g40 = await page.evaluate(() => gains.at(-1).param.value);
  assert(Math.abs(g40 - .4 * .84) < .025, `Expected 40% gain ~0.336, got ${g40}`);

  // Verify pre-switch fade-out several seconds before advancing to the next scene.
  const fadeGainIndex = await page.evaluate(() => gains.length - 1);
  await page.evaluate(() => { window.__timeShift += 20400; });
  await page.locator('#home-query').fill('测试');
  await page.waitForFunction(idx => gains[idx].events.some(e => e.method === 'linearRampToValueAtTime' && e.args[0] === 0), fadeGainIndex);
  await page.waitForTimeout(1400);
  const gMidOut = await page.evaluate(idx => gains[idx].param.value, fadeGainIndex);
  assert(gMidOut < g40 - .05 && gMidOut > .02, `Expected pre-switch fading gain below ${g40}, got ${gMidOut}`);
  await page.evaluate(() => { window.__timeShift += 3500; });
  await page.locator('#home-query').fill('');
  await page.waitForFunction(() => clips.at(-1)?.scene === 'a' && !clips.at(-1).ended);
  const gNextStart = await page.evaluate(() => gains.at(-1).param.value);
  assert(gNextStart < .12, `Next scene should start quiet and fade in, got ${gNextStart}`);
  console.log('PASS gradual fade-in, steady hold, volume +/- controls and pre-switch fade-out');

  const silent = () => page.waitForFunction(() => clips.every(c => c.ended));
  // Stepping volume down to 0% turns ambient sound off and disables '-'.
  for (let i = 0; i < 4; i++) await volDown.click();
  assert.equal(await volLevel.textContent(), '0%');
  assert.equal(await sound.getAttribute('aria-pressed'), 'false');
  assert.equal(await volDown.isDisabled(), true);
  await silent();
  // Clicking the ambient button restores default 50% volume and turns it back on.
  await sound.click();
  assert.equal(await volLevel.textContent(), '50%');
  assert.equal(await sound.getAttribute('aria-pressed'), 'true');
  await page.waitForFunction(() => !clips.at(-1)?.ended);

  await sound.click();
  await silent();
  assert.equal(await sound.getAttribute('aria-pressed'),'false');
  await page.reload();
  assert.equal(await volLevel.textContent(), '50%');
  await engine('bing');
  await page.waitForSelector('.search-observatory[data-effect="b"]');
  assert.equal(await page.evaluate(() => clips.length), 0, 'Mute retained on reload');
  await sound.click();
  await page.waitForFunction(() => clips.length === 1);
  const clipsAfterUnmute = 1;
  await page.locator('.mc-jukebox-turntable').click();
  const play = page.locator('.mc-jukebox-mini [data-action="toggle"]');
  await play.click();
  await page.waitForSelector('.mc-jukebox[data-playing="true"]');
  await silent();
  await play.click();
  await page.waitForFunction(n => clips.length === n + 1, clipsAfterUnmute);
  await page.evaluate(()=>window.scrollTo({top:innerHeight,behavior:'instant'}));
  await silent();
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await page.waitForFunction(n => clips.length === n + 2, clipsAfterUnmute);
  await page.locator('[data-switch-style="business"]').click();
  await silent();
  assert.deepEqual(errors, []);
  console.log('PASS scene MP3s, quiet edges, interruption, mute, music and visibility');
} finally { await browser.close(); }
