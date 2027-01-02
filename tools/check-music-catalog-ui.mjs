// Exercise the real liquid desktop without a network connection, key or recording.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const project = fileURLToPath(new URL('../', import.meta.url));
mkdirSync(project + 'tools/.check', { recursive: true });
const site = 'https://site.example';
const proxy = 'https://catalog.example';
const first = { n: 1, name: '晴天', singer: '示例歌手', album: '夏日', id: '0039MnYb0qxYhV', duration: 208 };
const second = { ...first, n: 2, name: '晴天（现场版）', id: 'another', duration: 256 };
const browser = await chromium.launch({ channel: 'chrome' })
  .catch(() => chromium.launch({ channel: 'msedge' })).catch(() => chromium.launch());
try {
  for (const [width, configured] of [[1280, true], [390, true], [360, false]]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: width < 500 });
    page.setDefaultTimeout(12000);
    const errors = [], requests = [], searches = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      window.open = href => { window.openedPage = href; };
      HTMLMediaElement.prototype.play = async function () { window.playSource = this.src; };
    });
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin === 'https://api.audius.co' && url.pathname === '/v1/tracks/search') {
        const headers = { 'Access-Control-Allow-Origin': '*' };
        const term = url.searchParams.get('query');
        searches.push(term);
        if (term === '限流') return route.fulfill({ headers, status: 429, json: {} });
        const track = {
          id: 'AaB34', title: '雨后', duration: 191, user: { name: '示例音乐人' }, permalink: '/example/rain',
          is_available: true, is_streamable: true, access: { stream: true }, is_stream_gated: false,
          stream: { url: 'https://untrusted.example/expired' }
        };
        const blocked = [
          { access: { stream: false } }, { is_stream_gated: true }, { is_delete: true },
          { is_unlisted: true }, { is_available: false }, { is_streamable: false },
          { allowed_api_keys: ['abc'] }, { access_authorities: ['abc'] }, { stream_conditions: { follow: 1 } }
        ].map((flags, i) => ({ ...track, id: 'X' + i, ...flags }));
        return route.fulfill({ headers, json: {
          data: term === '无结果' ? blocked : [
            track, track, ...blocked, { ...track, id: '../other' },
            { ...track, id: 'AaB35', title: '暮色与晚风'.repeat(12), permalink: '//untrusted.example' }
          ]
        } });
      }
      if (url.origin === proxy) {
        requests.push(url);
        const params = url.searchParams;
        const failure = new Map([['授权', 'auth'], ['额度', 'quota'], ['异常', 'do-not-render']]).get(params.get('msg'));
        if (failure) return route.fulfill({
          status: 502, headers: { 'Access-Control-Allow-Origin': site },
          json: { status: 502, reason: failure, msg: 'do-not-render' }
        });
        const index = params.get('n');
        const id = params.get('id') || params.get('mid');
        const song = id ? { ...first, id } : index === '2' ? second : first;
        return route.fulfill({
          status: params.get('msg') === '限流' ? 429 : 200,
          headers: { 'Access-Control-Allow-Origin': site },
          json: index || id ? { song: { ...song, format: 'flac' } } : { list: [first, second] }
        });
      }
      if (url.origin !== site) return route.abort();
      const file = resolve(project, decodeURIComponent(url.pathname.slice(1)));
      if (!file.startsWith(resolve(project) + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) return route.abort();
      if (url.pathname === '/home.config.js') {
        const body = readFileSync(file, 'utf8').replace(/music:\s*\{[^}]*\}/, 'music:' + JSON.stringify({ endpoint: configured ? proxy : '' }));
        return route.fulfill({ body, contentType: 'text/javascript' });
      }
      return route.fulfill({ path: file });
    });
    await page.goto(site + '/tabos-nav/index.html');
    await page.locator('[data-pane="widgets"] .classic-grid').waitFor();
    await page.getByRole('button', { name: '打开音乐播放器' }).click();
    const app = page.locator('.music-app');
    const open = app.getByRole('button', { name: '在线找歌' });
    await open.click();
    const catalog = app.locator('.music-catalog');
    const field = catalog.getByRole('searchbox');
    const mode = catalog.getByRole('combobox', { name: '查询方式' });
    const platforms = catalog.getByRole('group', { name: '音乐平台' });
    assert.deepEqual(await platforms.getByRole('button', { pressed: true }).allInnerTexts(), ['QQ 音乐']);
    await platforms.getByRole('button', { name: 'Audius' }).click();
    assert.equal(await mode.count(), 0);
    assert.deepEqual(searches, []);
    await catalog.getByRole('button', { name: '钢琴' }).click();
    await catalog.getByText('雨后').waitFor();
    await catalog.getByRole('button', { name: '全部播放', exact: true }).waitFor();
    assert.equal(await catalog.locator('.catalog-results button').count(), 2);
    assert.deepEqual(searches, ['钢琴']);
    assert.equal(await page.evaluate(() => window.playSource), undefined);
    assert.equal(await catalog.getByRole('combobox').count(), 0);
    assert(await catalog.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await app.screenshot({ path: project + 'tools/.check/audius-' + width + '.png' });
    for (const [term, expected] of [['无结果', '没找到可播放'], ['限流', '查询太频繁']]) {
      await field.fill(term);
      await field.press('Enter');
      await catalog.getByRole('status').filter({ hasText: expected }).waitFor();
    }
    assert.equal(requests.length, 0);
    await catalog.getByRole('button', { name: 'QQ 音乐' }).click();
    await field.fill('晴天');
    await field.press('Enter');
    if (configured) {
      await catalog.getByText(second.name).waitFor();
      assert.equal(requests[0].pathname, '/api/qq_music');
      assert.equal(requests[0].searchParams.get('msg'), '晴天');
      await app.screenshot({ path: project + 'tools/.check/catalog-' + width + '.png' });
      await catalog.getByText(second.name).click();
      await catalog.getByText('FLAC').waitFor();
      assert.equal(requests.at(-1).searchParams.get('n'), '2');
      assert.equal(await catalog.getByRole('link').getAttribute('href'), 'https://y.qq.com/n/ryqq/songDetail/another');
      await catalog.getByText('返回搜索结果').click();
      await mode.selectOption('id');
      await field.fill(first.id);
      await catalog.getByRole('combobox', { name: '查询音质' }).selectOption('320k');
      await field.press('Enter');
      await catalog.getByText('返回查询').waitFor();
      assert.equal(requests.at(-1).searchParams.get('mid'), first.id);
      assert.equal(requests.at(-1).searchParams.get('size'), '320k');
      await mode.selectOption('keyword');
      await catalog.getByRole('button', { name: '酷狗音乐' }).click();
      await field.fill('限流');
      await field.press('Enter');
      await catalog.getByText(/查询太频繁/).waitFor();
      for (const [query, text] of [['授权', '曲库授权失败'], ['额度', '查询额度已用完'], ['异常', '查询失败（502）']]) {
        await field.fill(query);
        await field.press('Enter');
        const status = catalog.getByRole('status');
        await status.filter({ hasText: text }).waitFor();
        assert.doesNotMatch(await status.textContent(), /do-not-render/);
      }
      await mode.selectOption('id');
      await catalog.getByRole('combobox', { name: '查询音质' }).selectOption('flac');
      const hash = '48C685F679FFC7CF08B8A8341CA9DB44';
      await field.fill(hash);
      await field.press('Enter');
      await catalog.getByText('FLAC').waitFor();
      assert.equal(requests.at(-1).pathname, '/api/kugou_music');
      assert.equal(requests.at(-1).searchParams.get('id'), hash);
      assert.equal(requests.at(-1).searchParams.get('size'), 'flac');
      assert(requests.every(url => !url.searchParams.has('apikey')));
      assert.equal(await page.evaluate(() => window.playSource), undefined);
      await app.screenshot({ path: project + 'tools/.check/catalog-song-' + width + '.png' });
      await catalog.locator('input[type=file]').setInputFiles({ name: 'local.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(0) });
      await app.locator('.music-player .media-title').filter({ hasText: first.name }).waitFor();
      assert.match(await page.evaluate(() => window.playSource), /^blob:/);
      await open.click();
      await catalog.getByText('播放本地音频').waitFor();
    } else {
      assert.equal(requests.length, 0);
      assert.equal(await page.evaluate(() => window.openedPage), 'https://y.qq.com/n/ryqq/search?w=' + encodeURIComponent('晴天'));
      await app.screenshot({ path: project + 'tools/.check/catalog-static.png' });
    }
    assert(await catalog.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'Catalog must fit the window');
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Liquid music catalog OK, width ' + width + (configured ? ' with mock Worker' : ' static fallback'));
  }
} finally {
  await browser.close();
}
