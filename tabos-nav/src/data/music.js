import { parseLrc, prepareLyrics } from '../../../navigation/music-lyrics.js';
import { parseTimedLyrics } from '../../../navigation/music-timed-lyrics.js';
import { hasMusicKey, readLyrics } from '../../../navigation/music-chksz.js';

const coverPalettes = [
  ['#ff8766', '#da004d'], ['#fbb965', '#e45b47'], ['#66c8ed', '#3572d8'],
  ['#b795f9', '#6a50ce'], ['#63d2c9', '#178785']
];

// The jukebox stores paths relative to the site, one level above this page.
export async function loadMusicPlaylist() {
  const site = new URL('../', document.baseURI);
  const response = await fetch(new URL('navigation/music-playlist.json', site));
  if (!response.ok) throw new Error('歌单加载失败');
  const { title, tracks } = await response.json();
  return tracks.filter(track => track?.src?.trim()).map((track, idx) => {
    const src = track.src.trim();
    const [coverColor1, coverColor2] = coverPalettes[idx % coverPalettes.length];
    return {
      id: track.id || `track-${idx + 1}`,
      title: track.title?.trim() || src.split('/').pop().replace(/\.[^.]+$/, ''),
      artist: track.artist?.trim() || '未知音乐人',
      album: title || '唱片机歌单',
      duration: track.duration || 0,
      audioUrl: new URL(src, site).href,
      artwork: track.cover ? [new URL(track.cover, site).href] : [],
      lyricUrl: new URL(track.lrc?.trim() || src.replace(/\.[^.]+$/, '.lrc'), site).href,
      coverColor1,
      coverColor2
    };
  });
}

export function buildSyncedLyrics(data, track) {
  const entries = parseTimedLyrics(data, track?.duration);
  if (!entries.length) return [];
  const lines = prepareLyrics(entries, track?.title || '', track?.duration).lines;
  const usedYrc = typeof data?.yrc === 'string' && parseTimedLyrics({ yrc: data.yrc }, track?.duration).length > 0;
  const rawTrans = (usedYrc && data?.ytlrc) || data?.tlyric || '';
  if (typeof rawTrans === 'string' && rawTrans.trim()) {
    const timed = rawTrans.split(/\r?\n/).filter(row =>
      /^\s*\[(?:\d{1,3}:[0-5]\d(?:[.:]\d{1,3})?|offset:\s*[+-]?\d+\s*)\]/i.test(row));
    const trans = timed.length ? parseLrc(timed.join('\n'), track?.duration) : [];
    for (const line of lines) {
      if (line.intro) continue;
      let best = null, gap = 0.85;
      for (const item of trans) {
        const diff = Math.abs(item.time - line.time);
        if (diff <= gap && item.text && item.text !== '//' && item.text !== line.text) {
          best = item.text;
          gap = diff;
        }
      }
      if (best) line.translation = best;
    }
  }
  return lines;
}

export async function syncOnlineLyrics(track, signal) {
  if (!track || track.source !== 'qq' || !track.songId || !track.audioUrl ||
      track.customLyrics || track.syncedLyrics || track.lyricTried || !hasMusicKey()) return;
  track.lyricTried = true;
  try {
    const data = await readLyrics('qq', track.songId, signal);
    if (signal?.aborted || track.customLyrics) return;
    const lines = buildSyncedLyrics(data, track);
    if (lines.length) {
      track.lyrics = lines;
      track.syncedLyrics = true;
    }
  } catch {
    // Missing or 404 instrumental lyrics must not interrupt audio playback.
  }
}

export async function loadLyrics(track) {
  if (track?.rawLyrics && !track.lyrics) {
    const entries = parseTimedLyrics({ lrc: track.rawLyrics }, track.duration);
    if (entries.length) track.lyrics = prepareLyrics(entries, track.title, track.duration).lines;
    return;
  }
  if (!track?.lyricUrl || track.lyrics) return;
  try {
    const response = await fetch(track.lyricUrl);
    if (!response.ok) return;
    const entries = parseLrc(await response.text(), track.duration);
    track.lyrics ??= prepareLyrics(entries, track.title, track.duration).lines;
  } catch {
    // A missing lyric file must not prevent audio playback.
  }
}
