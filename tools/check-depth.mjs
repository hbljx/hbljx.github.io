// Run against a local preview with node tools/check-depth.mjs [URL].
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { worldPage } from './world-page.mjs';

const url = process.argv[2] || readFileSync(new URL('./.serve-url', import.meta.url), 'utf8').trim();
const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ channel: 'chrome', args }).catch(() => chromium.launch({ args }));
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 400 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => {
    if (msg.type() === 'error' && /shader|webgl/i.test(msg.text())) errors.push(msg.text());
  });
  await page.addInitScript(() => localStorage.setItem('li-home-guide-seen', '1'));
  await page.goto(worldPage(url), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__home || window.__homeStartupError, null, { timeout: 90000 });

  const geometry = await page.evaluate(async () => {
    if (window.__homeStartupError) throw Error(window.__homeStartupError.message);
    const { Matrix4 } = await import('three');
    const { separateFaces } = await import('@engine/world/separate-faces.js');
    const box = (x, y, size) => ({ matrix: new Matrix4().makeScale(size, size, size).setPosition(x, y, 0) });
    const base = box(0, 0, 2), inset = box(.3, .5, 1), trim = box(.3, .75, .5);
    const contacts = separateFaces([base, box(2, 0, 2), box(0, 2, 2)], .001);
    const rot = new Matrix4().makeRotationZ(.42);
    for (const part of [base, inset, trim]) part.matrix.premultiply(rot);
    const adjusted = separateFaces([base, inset, trim], .001);
    const bounds = matrix => {
      const e = matrix.clone().premultiply(rot.clone().invert()).elements;
      return [-1, 1].map(sign => Math.round((e[13] + sign * e[5] / 2) * 1000) + 0);
    };
    return {
      contacts: contacts.size, trim: adjusted.has(trim), original: bounds(base.matrix),
      base: bounds(adjusted.get(base)), inset: bounds(adjusted.get(inset)),
    };
  });
  assert.deepEqual(geometry, { contacts: 0, trim: false, original: [-1000, 1000], base: [-1000, 998], inset: [0, 999] });

  // Changing just the far clip plane perturbs depth quantization without
  // moving any projected surface. Keep time, weather and poses fixed within
  // each pair. A large colour change indicates competing visible fragments.
  const results = await page.evaluate(async () => {
    const THREE = await import('three');
    const { createSeason } = await import('./navigation/seasons/index.js');
    const { createRainShop } = await import('./navigation/search-effect-rain.js');
    const scenes = await Promise.all(['beijing', 'washington', 'castle'].map(async name =>
      [name, (await import('./navigation/seasons/' + name + '.js')).buildScene]));

    function compare(name, renderer, camera, render, nearLimit, farLimit) {
      const gl = renderer.getContext();
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      function capture(far) {
        camera.far = far;
        camera.updateProjectionMatrix();
        render();
        const pixels = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('WebGL readback failed');
        return pixels;
      }
      const a = capture(nearLimit), repeat = capture(nearLimit), b = capture(farLimit);
      let changed = 0, range = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (a[i] !== repeat[i] || a[i+1] !== repeat[i+1] || a[i+2] !== repeat[i+2]) {
          throw Error(name + ' changed between identical renders');
        }
        if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i+1] - b[i+1]), Math.abs(a[i+2] - b[i+2])) > 24) changed++;
        range = Math.max(range, Math.abs(a[i+1] - a[1]));
      }
      return { name, changed, range, pixels: w * h };
    }
    // A few onBeforeRender callbacks read the clock directly (grass, birds).
    // Pin their animation time for this disposable browser page as well.
    performance.now = () => 1000;
    const h = window.__home, { stage, world } = h;
    const { camera, renderer } = stage;
    h.rig.skipIntro();
    h.setTimeMode('day');
    h.setWeatherMode('clear');
    stage.settle();
    stage.setPixelRatio(1);
    world.setHidden('roof', false);
    world.setHidden('thirdRoomRoof', false);
    world.aircraftFleet.update(false);
    stage.render();
    stage.render(); // finish a pending shadow bake before measuring
    const views = [
      ['house', [22, 48, 80], [1, 9, -5]],
      ['roof', [-36, 22, -47], [6, 11, -6]],
      ['entrance', [7, 3, 22], [.5, 2, 15]],
      ['kitchen', [14, 3, 12], [19, 1, 6]],
      ['stairs', [1, 4, 11], [-5, 3, 1]],
      ['bedroom', [-8, 8, -6], [-12, 7, -13]],
      ['garage', [17, 2, -11], [22, 1, -17]],
      ['basement', [16, -7, -18], [-12, -12, 11]],
      ['bridge', [15, 27, 66], [24, 15, 110]],
      ['mountain', [48, 36, 135], [24, 14, 184]],
      ['carrier', [140, 65, 160], [103, 15, 98]],
      ['deck', [90, 21, 119], [103, 16, 90]],
      ['submarine', [-82, 32, 148], [-55, 12, 98]],
      ['harbour', [15, 24, 95], [-55, 12, 98]],
      ['apron', [30, 14, -13], [25, 12, -5]],
      ['pool', [-13, 3, 21], [-1, 0, 27]],
      ['hillside', [3, 29, 138], [24, 14, 184]],
      ['landing', [36, 32, 128], [24, 14, 184]],
      ['tunnel', [33, 2, 151], [51, 1, 158]],
      ['facade', [28, 8, 26], [-11, 6, 16]],
    ];
    const samples = views.map(([name, eye, target]) => {
      camera.position.fromArray(eye);
      camera.lookAt(...target);
      return compare(name, renderer, camera, stage.render, 550, 730);
    });

    // The homepage uses a separate orthographic camera. Move around the
    // model and update reflections once before comparing each frozen pose.
    const mini = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    mini.setSize(600, 450);
    const eye = new THREE.OrthographicCamera(-8.55, 8.55, 6.4125, -6.4125, .1, 68);
    for (const [name, build] of [...scenes, ['rain']]) {
      const model = build ? createSeason(mini.domElement, name, build) : createRainShop();
      const { initial, centre, scene } = model;
      const poses = [[initial.yaw, initial.pitch, 0], [1.63, .12, 3.4], [3.3, .59, 5.2], [-1.1, .78, 12]];
      for (const [yaw, pitch, time] of poses) {
        const span = 29 * Math.cos(pitch);
        eye.position.set(span * Math.sin(yaw), centre + 29 * Math.sin(pitch), span * Math.cos(yaw));
        eye.lookAt(0, centre, 0);
        eye.updateMatrixWorld();
        model.animate({ time, reduced: false, signal: 0, focus: 0, launch: null, switchPulse: 0 }, mini, eye, true);
        samples.push(compare(name + ' ' + yaw, mini, eye, () => mini.render(scene, eye), 68, 106));
      }
    }
    mini.dispose();
    return samples;
  });
  console.table(results);
  assert.deepEqual(errors, []);
  for (const { name, changed, range, pixels } of results) {
    assert.ok(range > 8, name + ' produced a blank frame');
    // Allow isolated antialiased edge samples, but catch clusters of competing surfaces.
    assert.ok(changed / pixels < .00002, name + ' unstable pixels: ' + changed);
  }
} finally {
  await browser.close();
}

