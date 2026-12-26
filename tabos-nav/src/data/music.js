import { parseLrc, prepareLyrics } from '../../../navigation/music-lyrics.js';

const DISC_PALETTES = {
  cat: ['#6fe06e', '#1a7a3a'],
  blocks: ['#ef8354', '#b83c2a'],
  chirp: ['#e84a5f', '#8c1d32'],
  mellohi: ['#b482ff', '#5e2ca5'],
  mall: ['#6ec6ff', '#2558b8'],
  wait: ['#7ba7ff', '#294898'],
  ward: ['#7de2a7', '#1e7858'],
  strad: ['#e2e8f0', '#64748b'],
};

function makeDiscSvg(c1, c2) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#16181f"/><circle cx="32" cy="32" r="23" fill="none" stroke="#282c37" stroke-width="1.5"/><circle cx="32" cy="32" r="16" fill="none" stroke="#282c37" stroke-width="1.5"/><circle cx="32" cy="32" r="10.5" fill="${c1}"/><circle cx="32" cy="32" r="6" fill="${c2}"/><circle cx="32" cy="32" r="2.2" fill="#111319"/></svg>`;
}

// The jukebox stores paths relative to the site, one level above this page.
export async function loadMusicPlaylist() {
  const site = new URL('../', document.baseURI);
  const response = await fetch(new URL('navigation/music-playlist.json', site));
  if (!response.ok) throw new Error('歌单加载失败');
  const { title, tracks } = await response.json();
  const discs = Object.keys(DISC_PALETTES);
  return tracks.filter(track => track?.src?.trim()).map((track, idx) => {
    const src = track.src.trim();
    const disc = DISC_PALETTES[track.disc] ? track.disc : discs[idx % discs.length];
    const [coverColor1, coverColor2] = DISC_PALETTES[disc];
    return {
      id: track.id || `track-${idx + 1}`,
      title: track.title?.trim() || src.split('/').pop().replace(/\.[^.]+$/, ''),
      artist: track.artist?.trim() || '像素小岛伴奏',
      album: title || '唱片机歌单',
      duration: track.duration || 0,
      audioUrl: new URL(src, site).href,
      lyricUrl: new URL(track.lrc?.trim() || src.replace(/\.[^.]+$/, '.lrc'), site).href,
      get coverUrl() {
        const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(makeDiscSvg(coverColor1, coverColor2));
        Object.defineProperty(this, 'coverUrl', { value: url, configurable: true });
        return url;
      },
      coverColor1,
      coverColor2
    };
  });
}

export async function loadLyrics(track) {
  if (!track?.lyricUrl || track.lyrics) return;
  try {
    const response = await fetch(track.lyricUrl);
    if (!response.ok) return;
    const entries = parseLrc(await response.text(), track.duration);
    track.lyrics = prepareLyrics(entries, track.title, track.duration).lines;
  } catch {
    // A missing lyric file must not prevent audio playback.
  }
}
