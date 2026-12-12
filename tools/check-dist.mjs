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
    ['home', '/', 1280], ['directory', '/project/directory.html?zone=blog', 390],
    ['3D', '/project/?view=3d', 390],
  ]) {
    const base = 'http://127.0.0.1' + (path.startsWith('/project/') ? '/project/' : '/');
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    const errors = [], scripts = [];
    let bytes = 0;
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const url = route.request().url();
      const name = url.startsWith(base) && decodeURIComponent(url.slice(base.length).split('?')[0] || 'index.html');
      const file = name && resolve(root, name);
      if (!file || !file.startsWith(resolve(root) + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
        errors.push('Unexpected request ' + url);
        return route.fulfill({ status: 404 });
      }
      const body = readFileSync(file);
      bytes += /\.(html|js|css|json|svg|lrc)$/.test(name) ? gzipSync(body).length : body.length;
      if (name.endsWith('.js')) scripts.push(name);
      return route.fulfill({ path: file });
    });
    await page.goto('http://127.0.0.1' + path);
    if (mode === '3D') {
      await page.waitForFunction(() => window.__homeStartupError ||
        (window.__home?.player && !document.documentElement.classList.contains('world-booting')),
        null, { timeout: 90000 });
      assert.equal(await page.evaluate(() => window.__homeStartupError?.message), undefined);
      assert(bytes < 500_000, '3D exceeds 500 KB at ' + bytes + ' bytes');
    } else if (mode === 'directory') {
      await page.waitForSelector('body[data-ready="true"] .site-card');
    } else {
      await page.waitForSelector('.room-card');
      await page.waitForSelector('.search-environment[data-effect-ready]');
      assert(!scripts.some(name => name.includes('/main-')), 'Homepage loaded the 3D world');
    }
    assert(scripts.length && scripts.every(name => /-[A-Z0-9]{8}\.js$/.test(name)), scripts.join(', '));
    assert.deepEqual(errors, []);
    console.log(`${mode}: ${scripts.length} scripts, ${bytes} bytes (gzip estimate)`);
    await page.close();
  }
} finally {
  await browser.close();
}
