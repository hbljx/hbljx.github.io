// Run the liquid player with an isolated browser, fake key, mocked API and silent PCM.
import assert from 'node:assert/strict';
import { mkdirSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
mkdirSync(root + 'tools/.check', { recursive: true });
const site = 'https://site.example';
const key = 'chksz_' + 'synthetic-test-value-'.repeat(2);
const providers = [
  ['网易云音乐', '163', 'id', '55', 'm10.music.126.net'],
  ['QQ 音乐', 'qq', 'mid', 'TestMid42', 'sample.qq.com'],
  ['酷狗音乐', 'kugou', 'id', '12345', 'test.kugou.com']
];
const samples = providers.map(([title, prefix, field, id, host]) => ({
  title, prefix, field, id, url: 'https://' + host + '/test.wav',
  song: { [field]: id, name: title + '测试曲', singer: '演示音乐人', album: '测试专辑', interval: 20 }
}));
const wav = Buffer.alloc(44 + 16000 * 20);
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

function mockApi(url) {
  const params = url.searchParams;
  const sample = samples.find(item => url.pathname.startsWith('/api/' + item.prefix + '_'));
  const { song, field, id } = sample;
  const keyword = params.get('msg') || params.get('keyword');
  if (keyword === '限流') return { code: 429, msg: '示例限流，请稍后重试' };
  if (keyword === '故障') return { code: 503, msg: 'https://private.invalid/?apikey=' + key };
  if (url.pathname.endsWith('_playlist')) {
    const more = params.get('offset') === '0';
    return { code: 200, data: {
      name: '分页测试', tracks: more ? [] : [song],
      pagination: { hasMore: more, nextOffset: more ? 30 : null }
    } };
  }
  if (keyword) return sample.prefix === '163'
    ? { code: 200, data: { songs: [song] } }
    : { code: 200, list: [song] };
  if (params.get(field) !== id) return { code: 400 };
  const detail = { ...song, url: sample.url, lrc: '[00:00]同步测试' };
  return sample.prefix === '163' ? { code: 200, data: detail } : { code: 200, ...detail };
}

const args = ['--mute-audio'];
const browser = await chromium.launch({ channel: 'chrome', args })
  .catch(() => chromium.launch({ channel: 'msedge', args })).catch(() => chromium.launch({ args }));
try {
  for (const width of [1280, 360]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: width < 500,
      reducedMotion: 'reduce', serviceWorkers: 'block' });
    page.setDefaultTimeout(9000);
    const errors = [], requests = [], streams = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      window.Audio = new Proxy(Audio, {
        construct(target, args) { return window.playerAudio = new target(...args); }
      });
    });
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === 'https://api.chksz.com') {
        requests.push(url);
        const json = mockApi(url);
        return route.fulfill({ status: json.code, headers: { 'Access-Control-Allow-Origin': '*' }, json });
      }
      if (url.href.includes(key)) errors.push('Credential sent to wrong host');
      if (samples.some(sample => sample.url === url.href)) {
        streams.push(url.href);
        return route.fulfill({ contentType: 'audio/wav', body: wav });
      }
      if (url.origin !== site) return route.abort();
      const file = resolve(root, decodeURIComponent(url.pathname.slice(1)));
      if (!file.startsWith(resolve(root) + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) return route.abort();
      return route.fulfill({ path: file });
    });
    const app = page.locator('.music-app');
    const catalog = app.locator('.music-catalog');
    const button = name => catalog.getByRole('button', { name, exact: true });
    const field = catalog.getByRole('searchbox');
    const password = catalog.getByLabel('ChKSz API Key');
    const mode = catalog.getByRole('combobox', { name: '查询方式' });
    const fits = async stage => assert(await catalog.evaluate(el => el.scrollWidth <= el.clientWidth + 1),
      stage + ' must fit at ' + width);
    async function open(provider) {
      await page.goto(site + '/tabos-nav/index.html');
      await page.locator('[data-pane="widgets"] .classic-grid').waitFor();
      await page.getByRole('button', { name: '打开音乐播放器' }).click();
      await app.getByRole('button', { name: '在线找歌' }).click();
      assert.equal(await button(provider).getAttribute('aria-pressed'), 'true');
    }
    async function search(value) {
      await field.fill(value);
      await field.press('Enter');
    }
    await open('Audius');
    await button('网易云音乐').click();
    await password.waitFor();
    await fits('Key form');
    await password.fill(key);
    await button('保存密钥').click();
    await catalog.locator('details:not([open])').waitFor();
    assert.equal(await password.inputValue(), '');
    await open('网易云音乐');
    await search(key);
    await catalog.getByRole('status').filter({ hasText: '密钥设置' }).waitFor();
    assert.equal(requests.length, 0);
    for (const sample of samples) {
      const before = requests.length;
      await button(sample.title).click();
      await search('测试曲');
      const row = catalog.locator('.track-select').filter({ hasText: sample.song.name });
      await row.waitFor();
      assert.equal(requests.length, before + 1);
      assert(!streams.includes(sample.url));
      await fits('Search results');
      await row.click();
      await page.waitForFunction(url => window.playerAudio?.currentSrc === url &&
        !playerAudio.paused && playerAudio.currentTime > 0, sample.url);
      assert.equal(requests[before + 1].searchParams.get(sample.field), sample.id);
      assert.equal(await app.locator('.music-player .media-title').textContent(), sample.song.name);
    }
    await button('网易云音乐').click();
    await mode.selectOption('playlist');
    await search('123');
    await button('加载下一页').click();
    await catalog.getByRole('status').filter({ hasText: '分页测试 · 已加载 1 首' }).waitFor();
    assert.equal(requests.at(-1).searchParams.get('offset'), '30');
    assert.equal(await button('加载下一页').count(), 0);
    await fits('Playlist');
    await app.screenshot({ path: root + 'tools/.check/chksz-' + width + '.png' });
    await mode.selectOption('keyword');
    for (const [term, text] of [['限流', '示例限流'], ['故障', '503']]) {
      const before = requests.length;
      await search(term);
      await catalog.getByRole('status').filter({ hasText: text }).waitFor();
      assert.equal(requests.length, before + 1);
      assert.doesNotMatch(await catalog.textContent(), /private\.invalid|synthetic-test-value/);
    }
    await catalog.locator('summary').click();
    await fits('Clear key controls');
    await button('清除').click();
    await password.waitFor();
    await open('Audius');
    assert(requests.every(url => url.searchParams.get('apikey') === key));
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Liquid ChKSz playback, persistence, pagination, errors and layout OK, width ' + width);
  }
} finally {
  await browser.close();
}
