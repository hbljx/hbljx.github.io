// Run with node tools/check-music-catalog.mjs. All upstream responses are synthetic.
import assert from 'node:assert/strict';
import worker from '../backend/music/src/index.js';

const env = {
  SITE: 'https://hbljx.github.io',
  MUSIC_API_KEY: 'unit-test-secret',
  MUSIC_LIMIT: { limit: async () => ({ success: true }) },
};
const qq = 'qq_music?msg=晴天&num=5';
const kugou = 'kugou_music?msg=晴天';
const meta = { name: '测试歌曲', singer: '测试歌手', album: '测试专辑' };
const privateFields = { url: 'https://private.invalid/' + env.MUSIC_API_KEY, lrc: 'private-marker' };

async function check(path, status, { origin = env.SITE, bindings, upstream } = {}) {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (...args) => {
    calls.push(new Request(...args));
    if (upstream instanceof Error) throw upstream;
    if (upstream instanceof Response) return upstream;
    return Response.json(upstream ?? {});
  };
  try {
    const request = new Request('https://catalog.example/api/' + path, {
      headers: { Origin: origin, 'CF-Connecting-IP': '192.0.2.1' },
    });
    const response = await worker.fetch(request, { ...env, ...bindings });
    assert.equal(response.status, status, path);
    assert.equal(calls.length, upstream ? 1 : 0, path);
    if (upstream) {
      const [call] = calls;
      const url = new URL(call.url);
      const input = new URL(request.url);
      assert.equal(url.origin, 'https://api.chksz.com');
      assert.equal(url.pathname, input.pathname);
      assert.equal(call.method, 'GET');
      assert.equal(call.redirect, 'manual', 'Worker must reject redirects on the configured compatibility date');
      assert.equal(url.searchParams.get('type'), 'json');
      assert.equal(url.searchParams.get('apikey'), env.MUSIC_API_KEY);
      for (const [key, value] of input.searchParams) {
        assert.equal(url.searchParams.get(key), key === 'id' ? value.toUpperCase() : value);
      }
    }
    const text = await response.text();
    assert.doesNotMatch(text + JSON.stringify([...response.headers]), /unit-test-secret|private-marker|private\.invalid/);
    if (status === 200) {
      assert.equal(response.headers.get('Access-Control-Allow-Origin'), env.SITE);
      return JSON.parse(text);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
}

for (const [path, ids] of [[qq, { mid: '0039MnYb0qxYhV' }], [kugou, { id: '123456' }]]) {
  const id = ids.mid ?? ids.id;
  const result = await check(path, 200, {
    upstream: { code: 200, list: [{ n: 1, ...ids, ...meta, duration: 176, ...privateFields }] },
  });
  assert.deepEqual(result, { list: [{ n: 1, id, ...meta, duration: 176 }] });

  const detail = { code: 200, ...ids, ...meta, interval: '2:56', format: 'flac', ...privateFields };
  const direct = path.split('?')[0] + '?' + new URLSearchParams(ids);
  const indexed = path.split('&')[0] + '&n=1' + (ids.id ? '&size=flac' : '');
  for (const query of [direct, indexed]) {
    const song = await check(query, 200, { upstream: detail });
    assert.deepEqual(song, { song: { id, ...meta, duration: 176, format: 'flac' } });
  }
}

const hash = '48C685F679FFC7CF08B8A8341CA9DB44';
const byHash = await check('kugou_music?id=' + hash.toLowerCase() + '&size=320k', 200, {
  upstream: { code: 200, id: hash, ...meta, format: '320k' }
});
assert.equal(byHash.song.id, hash);
assert.equal(byHash.song.format, '320k');
await check(qq, 403, { origin: 'https://other.example' });
await check(qq, 503, { bindings: { MUSIC_API_KEY: '' } });
await check(kugou, 429, { bindings: { MUSIC_LIMIT: { limit: async () => ({ success: false }) } } });
for (const path of [qq + '&apikey=override', 'qq_music?id=123', kugou + '&n=0', 'kugou_music?msg=',
  qq + '&num=2', kugou + '&n=51', kugou + '&n=1&size=unknown', 'qq_music?mid=ABC&msg=x']) {
  await check(path, 400);
}
await check(qq, 502, { upstream: new Error(privateFields.url) });
await check(qq, 502, { upstream: Response.redirect(privateFields.url, 302) });
await check(qq, 502, { upstream: { code: 200, list: [{ ...meta, mid: 'valid', singer: env.MUSIC_API_KEY }] } });
await check(kugou, 502, { upstream: { code: 500, msg: privateFields.lrc } });
console.log('Music catalog OK: both providers, metadata filtering, origin, parameters, limits and errors.');
