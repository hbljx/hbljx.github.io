// Shared by both GitHub Pages players. No credentials in config, exported state or track data.
export const platforms = {
  netease: { title: '网易云音乐', field: 'id', label: '歌曲 ID', playlist: true },
  qq: { title: 'QQ 音乐', field: 'mid', label: '歌曲 MID / ID', playlist: true, svip: true },
  kugou: { title: '酷狗音乐', field: 'id', label: '歌曲 ID' }
};
const storageKey = 'li.music.chksz.key';
const levels = { '128k': 'standard', '320k': 'exhigh', flac: 'lossless', hires: 'hires', master: 'jymaster' };
const qualityOrder = ['master', 'hires', 'flac', '320k', '128k'];
const validIds = { netease: /^[1-9]\d{0,19}$/, qq: /^[a-z0-9]{1,64}$/i, kugou: /^[\w-]{1,64}$/ };
const keyPattern = /^chksz_[\w-]{8,200}$/;

function musicKey() {
  try {
    const key = localStorage.getItem(storageKey);
    if (keyPattern.test(key)) return key;
  } catch { /* Storage may be disabled. */ }
  return '';
}

export function hasMusicKey() {
  return !!musicKey();
}

export function saveMusicKey(value) {
  const key = value.trim();
  if (key && !keyPattern.test(key)) throw new Error('请输入以 chksz_ 开头的完整 API Key。');
  try {
    if (key) localStorage.setItem(storageKey, key);
    else localStorage.removeItem(storageKey);
  } catch {
    throw new Error('浏览器禁止保存，请允许本站使用本地存储。');
  }
}

export function officialPage(source, value, byId) {
  const text = encodeURIComponent(value);
  if (source === 'audius') return 'https://audius.co/search/' + text;
  if (source === 'netease') return 'https://music.163.com/#/' + (byId ? 'song?id=' : 'search/m/?s=') + text;
  if (source === 'qq') return 'https://y.qq.com/n/ryqq/' + (byId ? 'songDetail/' : 'search?w=') + text;
  return byId ? 'https://www.kugou.com/song/#hash=' + text
    : 'https://www.kugou.com/yy/html/search.html#searchType=song&searchKeyWord=' + text;
}

const errors = {
  400: '请检查关键词或编号。', 401: '密钥无效，请重新设置。', 402: '今日额度已用完。',
  403: '音乐服务拒绝访问。', 404: '未找到资源。', 429: '查询太频繁，请稍后再试。',
  503: '音乐服务暂时不可用。'
};

async function request(path, params, signal) {
  const key = musicKey();
  if (!key) throw new Error('请先在本机设置 ChKSz API Key。');
  const url = new URL('https://api.chksz.com/api/' + path);
  url.search = new URLSearchParams({ ...params, apikey: key });
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, 14000);
  let response, json;
  try {
    response = await fetch(url, {
      signal: controller.signal, credentials: 'omit', redirect: 'error',
      referrerPolicy: 'no-referrer', cache: 'no-store'
    });
    json = await response.json().catch(() => null);
  } catch {
    throw new Error(controller.signal.aborted ? '查询已取消或超时。' : '无法连接 ChKSz，请检查网络或前往官网。');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
  const code = response.ok ? Number(json?.code ?? 200) : response.status;
  if (![0, 200].includes(code) || json?.success === false) {
    const msg = typeof json?.msg === 'string' ? json.msg.trim() : '';
    const safe = msg && !msg.includes(key) && !/https?:|apikey|chksz_|[<>]/i.test(msg);
    const reason = safe ? msg.slice(0, 120) : errors[code] || '曲库暂时不可用。';
    const wait = code === 429 && Number(response.headers.get('Retry-After'));
    throw Object.assign(
      new Error('ChKSz (' + code + ') ' + reason + (wait > 0 ? ' 请在 ' + wait + ' 秒后重试。' : '')),
      { skippable: code === 404 }
    );
  }
  // Drop the entire response if the provider echoes a key, including in media links.
  if (!json || JSON.stringify(json).includes(key)) throw new Error('曲库返回的数据不安全或无法识别。');
  return json.data ?? json;
}

function label(value) {
  if (Array.isArray(value)) return value.map(label).filter(Boolean).join(' / ').slice(0, 160);
  if (value?.name) return label(value.name);
  return typeof value === 'string' && !/https?:\/\/|chksz_|apikey=/i.test(value) ? value.trim().slice(0, 160) : '';
}

function mediaUrl(value) {
  if (typeof value !== 'string' || /apikey|chksz_/i.test(value)) return '';
  try {
    const url = new URL(value);
    if (url.username || url.password || !/^https?:$/.test(url.protocol) || url.port ||
        !/(^|\.)(126\.net|163\.com|qq\.com|qqmusic\.com|myqcloud\.com|kugou\.com|kgimg\.com|kugoucdn\.com|gtimg\.cn|qpic\.cn|chksz\.com)$/i.test(url.hostname)) return '';
    url.protocol = 'https:';
    return url.href;
  } catch { return ''; }
}

// A playlist or search result can have better cover information than the stream.
export function catalogArtwork(values) {
  if (!Array.isArray(values)) return [];
  const urls = values.map(value => typeof value === 'string'
    ? mediaUrl(value.replace(/^\/\//, 'https://').replace('{size}', '400')) : '').filter(Boolean);
  return [...new Set(urls)].slice(0, 4);
}

function durationOf(source, item) {
  const value = item.interval ?? item.dt ?? item.duration ?? item.time;
  const match = /^(\d+):([0-5]\d)$/.exec(value);
  if (match) return Number(match[1]) * 60 + Number(match[2]);
  const ms = item.dt != null || (source === 'netease' && item.duration != null && item.interval == null);
  const seconds = Number(value) / (ms ? 1000 : 1);
  return Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
}

const isVip = item => [item.vip, item.pay, item.needPay, item.isVip].some(v =>
  v === true || Number(v) > 0 || /^(true|vip|付费)$/i.test(v)) || item.fee === 1 || item.fee === 4;

const unavailable = item => item.is_available === false || item.is_streamable === false || item.access?.stream === false;

// QQ Music uses controlled SVIP native bridge resolution on ChKSz, so VIP tracks are playable.
const isRestricted = (source, item) => Boolean(item.restricted) || unavailable(item) || (source !== 'qq' && isVip(item));

function songInfo(source, item) {
  const id = String(item?.[platforms[source].field] ?? '');
  const name = label(item?.name || item?.title);
  if (!name || !validIds[source].test(id)) return null;
  const albumMid = item.albumMid || item.album?.mid;
  const artwork = catalogArtwork([item.picUrl, item.cover, item.al?.picUrl, item.album?.picUrl, item.pic,
    item.coverUrl, item.img, source === 'qq' && /^[a-z0-9]{1,64}$/i.test(albumMid || '')
      ? 'https://y.gtimg.cn/music/photo_new/T002R300x300M000' + albumMid + '.jpg' : '']);
  const vip = isVip(item);
  return {
    id, name, singer: label(item.artists || item.singer || item.ar || item.artist || item.singerList),
    album: label(item.album || item.al), duration: durationOf(source, item),
    vip, restricted: isRestricted(source, item), artwork
  };
}

function songs(source, rows) {
  if (!Array.isArray(rows)) throw new Error('无法识别歌曲列表。');
  const items = new Map();
  for (const row of rows) {
    const item = songInfo(source, row);
    if (item) items.set(item.id, item);
  }
  if (rows.length && !items.size) throw new Error('未找到有效的歌曲编号。');
  return [...items.values()];
}

export async function searchSongs(source, text, signal) {
  const keyword = text.trim();
  if (!Object.hasOwn(platforms, source) || !keyword || keyword.length > 100) throw new Error('请检查搜索词。');
  const data = source === 'netease'
    ? await request('163_search', { keyword, limit: 20, offset: 0 }, signal)
    : await request(source + '_music', { msg: keyword, ...source === 'qq' ? { num: 20 } : {}, type: 'json' }, signal);
  return { list: songs(source, data.songs ?? data.list ?? data.result?.songs ?? data) };
}

export async function readPlaylist(source, value, offset, signal) {
  const id = value.trim();
  if (!platforms[source]?.playlist || !Number.isSafeInteger(offset) || offset < 0 ||
      !(/^[1-9]\d{0,19}$/.test(id) || (source === 'qq' && id.length <= 500 && /https?:\/\/(?:[\w-]+\.)*y\.qq\.com\//i.test(id)))) {
    throw new Error('请填写歌单 ID' + (source === 'qq' ? ' 或 QQ 音乐歌单链接' : '') + '。');
  }
  const data = await request(source === 'qq' ? 'qq_playlist' : '163_playlist', { id, limit: 30, offset }, signal);
  const page = data.pagination;
  const nextOffset = page?.hasMore ? page.nextOffset : null;
  if (page?.hasMore && (!Number.isSafeInteger(nextOffset) || nextOffset <= offset)) throw new Error('歌单分页信息无效。');
  const trackCount = Number(data.trackCount) > 0 ? Math.floor(Number(data.trackCount)) : 0;
  return {
    list: songs(source, data.tracks),
    name: label(data.name),
    creator: label(data.creator?.nickname || data.creator),
    trackCount,
    nextOffset
  };
}

export async function readSongDetail(source, value, signal) {
  const raw = String(value ?? '').trim();
  if (source !== 'qq' || !raw) throw new Error('请检查歌曲编号。');
  const numeric = /^[1-9]\d{0,15}$/.test(raw) && Number.isSafeInteger(Number(raw));
  if (!numeric && !validIds.qq.test(raw)) throw new Error('请检查歌曲 MID 或数字 ID。');
  const data = await request('qq_detail', numeric ? { id: raw } : { mid: raw }, signal);
  const info = songInfo('qq', { ...data, mid: data.mid || (!numeric ? raw : '') });
  if (!info) throw new Error('未找到歌曲详情。');
  const availableQualities = Array.isArray(data.availableQualities)
    ? qualityOrder.filter(q => data.availableQualities.includes(q))
    : [];
  return {
    ...info,
    songNumId: Number.isSafeInteger(Number(data.id)) && Number(data.id) > 0 ? String(data.id) : '',
    subtitle: label(data.subtitle),
    timePublic: typeof data.timePublic === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.timePublic) ? data.timePublic : '',
    vip: Boolean(data.vip) || info.vip,
    availableQualities
  };
}

function checkId(source, id) {
  if (!Object.hasOwn(validIds, source) || !validIds[source].test(String(id ?? ''))) throw new Error('请检查歌曲编号。');
}

export async function readLyrics(source, id, signal) {
  checkId(source, id);
  if (source === 'kugou') throw new Error('酷狗歌词随歌曲返回。');
  const data = source === 'qq' ? await request('qq_lyric', { mid: id }, signal)
    : await request('163_lyric', { id }, signal);
  return {
    lrc: lyricText(data.lrc),
    yrc: lyricText(data.yrc),
    qrc: lyricText(data.qrc),
    tlyric: lyricText(data.tlyric),
    ytlrc: lyricText(data.ytlrc)
  };
}

function lyricText(value) {
  return typeof value === 'string' && value.length <= 512000 && !/^(https?:)?\/\//i.test(value) ? value : '';
}

export function catalogTrack(source, item, quality) {
  checkId(source, item.id);
  const platform = platforms[source].title;
  return {
    id: source + ':' + item.id, source, platform, songId: item.id, quality,
    title: item.name, artist: item.singer || '未知音乐人', album: item.album || platform,
    duration: item.duration || 0, vip: Boolean(item.vip), isOnline: true, artwork: item.artwork || [],
    pageUrl: officialPage(source, item.id, true)
  };
}

// Only resolve a selected track. Never follow provider redirects.
export async function resolveTrack(source, item, quality = '320k', signal) {
  checkId(source, item.id);
  if (!Object.hasOwn(levels, quality)) throw new Error('请选择有效音质。');
  if (item.restricted) throw Object.assign(new Error('该歌曲有播放限制，请前往官方平台。'), { skippable: true });
  const params = source === 'netease' ? { id: item.id, level: levels[quality] }
    : { [platforms[source].field]: item.id, size: quality };
  const data = await request(source === 'netease' ? '163_music' : source + '_music', { ...params, type: 'json' }, signal);
  const returnedId = data[platforms[source].field];
  if (returnedId != null && String(returnedId) !== String(item.id)) throw new Error('曲库返回的歌曲编号不匹配。');
  const audioUrl = mediaUrl(data.url ?? data.musicUrl);
  if (!audioUrl || isRestricted(source, data)) {
    throw Object.assign(new Error('暂无可用的播放地址，请前往官方平台或关联本地音频。'), { skippable: true });
  }
  const info = songInfo(source, { ...data, [platforms[source].field]: item.id, name: data.name || item.name });
  if (!info) throw Object.assign(new Error('未找到歌曲信息。'), { skippable: true });
  const track = catalogTrack(source, {
    ...item, name: info.name, singer: info.singer || item.singer, album: info.album || item.album,
    duration: info.duration || item.duration, vip: info.vip || item.vip,
    artwork: catalogArtwork([...info.artwork, ...(item.artwork || [])])
  }, quality);
  const bitrate = typeof data.bitrate === 'number' && data.bitrate > 0 ? data.bitrate + 'kbps' : label(data.bitrate);
  return { ...track, audioUrl, rawLyrics: lyricText(data.lrc || data.lyric), format: label(data.format || data.level), bitrate };
}
