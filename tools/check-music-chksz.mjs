// Offline contract checks for the Pages client. Install both fakes before importing it.
import assert from 'node:assert/strict';

const entries = new Map();
Object.defineProperty(globalThis, 'localStorage', { value: {
  getItem: key => entries.get(key) ?? null,
  setItem: (key, value) => entries.set(key, String(value)),
  removeItem: key => entries.delete(key)
} });
const key = 'chksz_' + 'synthetic-test-value-'.repeat(2);
const calls = [];
let reply;
globalThis.fetch = async (...args) => {
  const request = new Request(...args);
  calls.push(request);
  return Response.json(reply.body, { status: reply.status });
};
const {
  saveMusicKey, hasMusicKey, searchSongs, resolveTrack, readPlaylist, readLyrics, readSongDetail, officialPage
} = await import('../navigation/music-chksz.js');

async function check(path, params, body, run, status = 200) {
  calls.length = 0;
  reply = { body, status };
  const result = await run();
  assert.equal(calls.length, 1, path);
  const [request] = calls;
  const url = new URL(request.url);
  assert.equal(url.origin, 'https://api.chksz.com');
  assert.equal(url.pathname, '/api/' + path);
  assert.equal(request.method, 'GET');
  assert.equal(request.credentials, 'omit');
  assert.equal(request.referrerPolicy, 'no-referrer');
  assert.equal(request.cache, 'no-store');
  assert.notEqual(request.redirect, 'follow');
  assert.deepEqual(url.searchParams.getAll('apikey'), [key]);
  for (const [field, value] of Object.entries(params)) {
    assert.deepEqual(url.searchParams.getAll(field), [String(value)], path + ' ' + field);
  }
  assert(!JSON.stringify(result ?? null).includes(key));
  return result;
}

assert.equal(hasMusicKey(), false);
assert.throws(() => saveMusicKey('invalid'));
await assert.rejects(searchSongs('qq', '无密钥'));
saveMusicKey(key);
assert.equal(hasMusicKey(), true);
await assert.rejects(resolveTrack('netease', { id: 'abc' }, '320k'));
await assert.rejects(resolveTrack('qq', { id: 'bad&mid=x' }, '320k'));
await assert.rejects(readPlaylist('qq', 'https://y.qq.com.invalid/playlist/123', 0));
await assert.rejects(resolveTrack('qq', { id: 'TestMid42', restricted: true }, '320k'));
assert.equal(calls.length, 0, 'Missing credentials, bad inputs and known restrictions must fail locally');

const query = '测试 & #1 + ?apikey=ignore';
const meta = { name: '测试曲目', singer: '演示音乐人', album: '样例专辑' };
const song = { id: 55, name: meta.name, artists: meta.singer, album: meta.album,
  duration: 176000, picUrl: 'https://p1.music.126.net/cover.jpg' };
const found = await check('163_search', { keyword: query },
  { code: 200, data: { songs: [song], total: 1 } }, () => searchSongs('netease', query));
const [item] = found.list;
assert.equal(item.id, '55');
assert.equal(item.duration, 176);
assert.equal(item.singer, meta.singer);
assert.equal(item.album, meta.album);
const url = 'https://m10.music.126.net/pure-test.mp3';
for (const [quality, level] of [['320k', 'exhigh'], ['flac', 'lossless']]) {
  const track = await check('163_music', { id: item.id, level },
    { code: 200, data: { ...song, url } }, () => resolveTrack('netease', item, quality));
  assert.equal(track.audioUrl, url);
  assert.equal(track.id, 'netease:55');
  assert.equal(track.duration, 176);
  assert.equal(track.pageUrl, officialPage('netease', '55', true));
}
for (const bad of [
  { id: 56 }, { vip: true }, { access: { stream: false } },
  { url: 'https://m10.music.126.net.invalid/test.mp3' },
  { url: 'https://user:pass@m10.music.126.net/test.mp3' },
  { url: url + '?apikey=' + key }
]) {
  await check('163_music', { id: item.id }, { code: 200, data: { ...song, url, ...bad } },
    () => assert.rejects(resolveTrack('netease', item, '128k'), error => !error.message.includes(key)));
}

for (const [source, field, id, audioUrl] of [
  ['qq', 'mid', 'TestMid42', 'https://sample.qq.com/test.mp3'],
  ['kugou', 'id', '12345', 'https://test.kugou.com/test.mp3']
]) {
  const entry = { n: 1, [field]: id, ...meta };
  const path = source + '_music';
  const { list } = await check(path, { msg: query },
    { code: 200, list: [entry] }, () => searchSongs(source, query));
  assert.equal(list[0].id, id);
  assert.equal(list[0].name, meta.name);
  assert(!list[0].audioUrl, 'Search must not start a stream');
  const track = await check(path, { [field]: id, size: '320k' },
    { code: 200, ...entry, interval: 176, url: audioUrl, lrc: '[00:01]测试' },
    () => resolveTrack(source, list[0], '320k'));
  assert.equal(track.id, source + ':' + id);
  assert.equal(track.artist, meta.singer);
  assert.equal(track.title, meta.name);
  assert.equal(track.isOnline, true);
  assert.equal(track.duration, 176);
  assert.equal(track.audioUrl, audioUrl);
  assert.equal(track.rawLyrics, '[00:01]测试');
  assert.equal(track.pageUrl, officialPage(source, id, true));
}

for (const [source, prefix, field, id] of [['netease', '163', 'id', '55'], ['qq', 'qq', 'mid', 'TestMid42']]) {
  const lyrics = await check(prefix + '_lyric', { [field]: id },
    { code: 200, data: { lrc: '[00:01]测试', yrc: '[1000,300](1000,300,0)甲' } },
    () => readLyrics(source, id));
  assert.equal(lyrics.yrc, '[1000,300](1000,300,0)甲');
  const page = { id: '123', name: '测试歌单', tracks: [], pagination: { hasMore: true, nextOffset: 30 } };
  const first = await check(prefix + '_playlist', { id: page.id, offset: 0 },
    { code: 200, data: page }, () => readPlaylist(source, page.id, 0));
  assert.equal(first.nextOffset, 30, 'An empty intermediate page is not the last page');
  const entry = source === 'qq' ? { id: 88, mid: id, ...meta } : song;
  const last = await check(prefix + '_playlist', { id: page.id, offset: 30 },
    { code: 200, data: { ...page, tracks: [entry], pagination: { hasMore: false, nextOffset: null } } },
    () => readPlaylist(source, page.id, first.nextOffset));
  assert.equal(last.name, page.name);
  assert.equal(last.list[0].id, id);
  assert.equal(last.nextOffset, null);
}

// Verify QQ SVIP native VIP playback, /api/qq_detail and quality ordering.
{
  const vipEntry = { n: 1, mid: 'TestMid42', ...meta, pay: '付费', vip: true };
  const { list } = await check('qq_music', { msg: 'SVIP测试' },
    { code: 200, list: [vipEntry] }, () => searchSongs('qq', 'SVIP测试'));
  assert.equal(list[0].vip, true);
  assert.equal(list[0].restricted, false, 'QQ SVIP must unlock VIP tracks');
  const resolvedVip = await check('qq_music', { mid: 'TestMid42', size: 'flac' },
    { code: 200, ...vipEntry, interval: 200, url: 'https://sample.qq.com/svip.flac', format: 'flac', bitrate: 960 },
    () => resolveTrack('qq', list[0], 'flac'));
  assert.equal(resolvedVip.audioUrl, 'https://sample.qq.com/svip.flac');
  assert.equal(resolvedVip.vip, true);
  assert.equal(resolvedVip.format, 'flac');
  assert.equal(resolvedVip.bitrate, '960kbps');

  const detailPayload = {
    id: 102065756, mid: 'TestMid42', name: meta.name, subtitle: '电影主题曲',
    timePublic: '2026-08-01', interval: 208, singer: meta.singer, album: meta.album,
    cover: 'https://y.gtimg.cn/music/photo_new/T002R300x300M000Test.jpg',
    vip: true, availableQualities: ['128k', 'flac', '320k', 'hires']
  };
  const byMid = await check('qq_detail', { mid: 'TestMid42' },
    { code: 200, msg: 'success', data: detailPayload }, () => readSongDetail('qq', 'TestMid42'));
  assert.equal(byMid.id, 'TestMid42');
  assert.equal(byMid.songNumId, '102065756');
  assert.equal(byMid.vip, true);
  assert.equal(byMid.restricted, false);
  assert.equal(byMid.subtitle, '电影主题曲');
  assert.equal(byMid.timePublic, '2026-08-01');
  assert.deepEqual(byMid.availableQualities, ['hires', 'flac', '320k', '128k']);

  const byNumId = await check('qq_detail', { id: '102065756' },
    { code: 200, msg: 'success', data: detailPayload }, () => readSongDetail('qq', '102065756'));
  assert.equal(byNumId.id, 'TestMid42');
}

for (const code of [401, 402, 403, 429]) {
  for (const status of [code, 200]) {
    const msg = '示例提示' + code;
    const text = '错误' + code + '-' + status;
    await check('qq_music', { msg: text }, { code, msg, list: [] },
      () => assert.rejects(searchSongs('qq', text), error => error.message.includes(msg)), status);
  }
}
await check('qq_music', { msg: '异常' }, { code: 403, msg: 'https://private.invalid/?apikey=' + key },
  () => assert.rejects(searchSongs('qq', '异常'), error =>
    !error.message.includes(key) && !error.message.includes('private.invalid')), 403);
saveMusicKey('');
assert.equal(hasMusicKey(), false);
assert(![...entries.values()].some(value => value.includes(key)));
console.log('ChKSz Pages client OK: three catalogs, playback, playlists, lyrics, privacy and error handling.');
