import { watch } from '../../vendor/vue.esm-browser.prod.js';
import { openTabOSDB, kvGet, kvSet } from './db.js';
import { loadMusicPlaylist } from '../data/music.js';
import { setOrder } from './music-queue.js';
import { catalogArtwork, catalogTrack, platforms } from '../../../navigation/music-chksz.js';

const key = 'music_v1';
const filePrefix = 'music_file:';

// Keep large blobs out of the desktop settings and out of the JSON serializer.
async function filesTransaction(mode, run) {
  const db = await openTabOSDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv', mode);
    const request = run(tx.objectStore('kv'));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}

export function saveAudioFile(track) {
  const { id, title, artist, album, catalogId, duration, file } = track;
  const artwork = catalogArtwork(track.artwork);
  return filesTransaction('readwrite', store =>
    store.put({ id, title, artist, album, catalogId, artwork, duration, file }, filePrefix + id));
}

export function deleteAudioFile(id) {
  return filesTransaction('readwrite', store => store.delete(filePrefix + id));
}

export function localTrack(metadata) {
  return {
    ...metadata, isLocal: true, audioUrl: URL.createObjectURL(metadata.file), artwork: catalogArtwork(metadata.artwork),
    coverColor1: '#0f766e', coverColor2: '#14b8a6'
  };
}

function restoreOnline(item) {
  const match = /^(netease|qq|kugou):([\w-]{1,64})$/.exec(item?.id);
  if (match && item.title) {
    const [, source, id] = match;
    try {
      return [catalogTrack(source, { id, name: item.title, singer: item.artist,
        album: item.album, duration: item.duration, artwork: catalogArtwork(item.artwork) }, item.quality || '320k')];
    } catch { return []; }
  }
  if (!/^audius:[\w-]{1,64}$/.test(item?.id)) return [];
  const { id, title, artist, duration, pageUrl, artwork } = item;
  return [{
    id, title, artist, duration, album: 'Audius', isOnline: true,
    audioUrl: 'https://api.audius.co/v1/tracks/' + id.slice(7) + '/stream',
    pageUrl: /^https:\/\/audius\.co\//.test(pageUrl) ? pageUrl : '',
    artwork: artwork?.filter(url => /^https:\/\//.test(url))
  }];
}

export async function restoreMusic(m, notify) {
  const [songs, saved, local] = await Promise.all([
    loadMusicPlaylist().catch(() => {
      notify('唱片机歌单加载失败', '仍可导入本地歌曲', 'warn');
      return [];
    }),
    kvGet(key),
    filesTransaction('readonly', store => store.getAll(IDBKeyRange.bound(filePrefix, filePrefix + '\uffff')))
      .catch(() => [])
  ]);
  m.tracks.push(...local.map(t => localTrack({ ...t, saved: true })), ...songs,
    ...(saved?.online || []).flatMap(restoreOnline));
  const ids = new Set(m.tracks.map(t => t.id));
  const available = list => (list || []).filter(id => ids.has(id));
  if (saved) {
    m.likedIds = available(saved.likedIds);
    m.historyIds = available(saved.historyIds);
    m.playlists = (saved.playlists || []).map(list => ({ ...list, ids: available(list.ids) }));
    m.repeat = ['all','one'].includes(saved.repeat) ? saved.repeat : 'off';
    m.shuffle = !!saved.shuffle;
    m.autoplay = !!saved.autoplay;
    m.fadeSeconds = Math.max(0, Math.min(12, Number(saved.fadeSeconds) || 0));
    m.resume = saved.resume !== false;
    m.colors = saved.colors !== false;
    m.skipFailed = saved.skipFailed !== false;
    m.edgeSeconds = Math.max(0, Math.min(12, Number(saved.edgeSeconds) || 0));
    if (m.resume) m.progress = Object.fromEntries(Object.entries(saved.progress || {}).filter(([id,t]) =>
      ids.has(id) && Number.isFinite(t) && t > 0));
    m.rate = Math.max(.5, Math.min(2, Number(saved.rate) || 1));
    if (saved.eq) Object.assign(m.eq, saved.eq);
    for (const { id, lyrics } of saved.lyrics || []) {
      const song = m.tracks.find(t => t.id === id);
      if (song) Object.assign(song, { customLyrics: true, lyrics });
    }
  }
  if (!m.order.length) {
    const order = available(saved?.order);
    if (order.length && ids.has(saved.current)) {
      m.order = order;
      m.original = available(saved.original);
      m.cursor = available(saved.order.slice(0, saved.cursor)).length;
      m.currentTime = m.resume ? Math.max(0, Number(saved.time) || 0) : 0;
    } else {
      setOrder(m, [...ids], 0, m.shuffle);
    }
  }

  const snapshot = () => ({
    likedIds: m.likedIds, historyIds: m.historyIds, playlists: m.playlists,
    shuffle: m.shuffle, repeat: m.repeat, autoplay: m.autoplay, rate: m.rate,
    resume:m.resume, colors:m.colors, edgeSeconds:m.edgeSeconds, skipFailed:m.skipFailed, progress:m.progress,
    fadeSeconds: m.fadeSeconds, eq: m.eq, order: m.order, original: m.original,
    cursor: m.cursor, current: m.order[m.cursor],
    // Signed URLs and provider lyrics stay in memory. Resolve again only on playback.
    online: m.tracks.filter(t => t.isOnline).map(({ id, title, artist, duration, pageUrl, artwork, source, album, quality }) =>
      platforms[source] ? { id, title, artist, album, duration, quality, artwork: catalogArtwork(artwork) }
        : { id, title, artist, duration, pageUrl, artwork }),
    lyrics: m.tracks.filter(t => t.customLyrics && (!t.isLocal || t.saved))
      .map(({ id, lyrics }) => ({ id, lyrics }))
  });
  let timer;
  const flush = () => {
    clearTimeout(timer);
    kvSet(key, { ...snapshot(), time: m.currentTime });
  };
  watch([snapshot, () => Math.floor(m.currentTime / 5), () => m.playing], () => {
    clearTimeout(timer);
    timer = setTimeout(flush, 150);
  }, { deep: true });
  window.addEventListener('pagehide', flush);
}
