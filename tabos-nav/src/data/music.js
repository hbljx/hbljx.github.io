import { parseLrc, prepareLyrics } from '../../../navigation/music-lyrics.js';
import { parseTimedLyrics } from '../../../navigation/music-timed-lyrics.js';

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
      lyricUrl: new URL(track.lrc?.trim() || src.replace(/\.[^.]+$/, '.lrc'), site).href,
      coverColor1,
      coverColor2
    };
  });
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
