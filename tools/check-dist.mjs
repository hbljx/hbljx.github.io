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
      if (mode === 'liquid' && (name === 'navigation/data.json' || name === 'navigation/business-sources.json')) {
        errors.push('Unexpected non-liquid directory request ' + url);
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
      assert.equal(await frame.locator('.tabos-style-switcher [data-switch-style]').count(), 2);
      assert(!scripts.some(name => name.includes('/main-L') || name.includes('world-entry')), 'Liquid loaded the 3D world');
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
