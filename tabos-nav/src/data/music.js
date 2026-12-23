import { parseLrc, prepareLyrics } from '../../../navigation/music-lyrics.js';
import { DISC_PALETTES, gramophoneVinylSvg } from '../../../navigation/music-player-view.js';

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
    const cover = gramophoneVinylSvg(disc).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    return {
      id: track.id || `track-${idx + 1}`,
      title: track.title?.trim() || src.split('/').pop().replace(/\.[^.]+$/, ''),
      artist: track.artist?.trim() || '像素小岛伴奏',
      album: title || '唱片机歌单',
      duration: track.duration || 0,
      audioUrl: new URL(src, site).href,
      lyricUrl: new URL(track.lrc?.trim() || src.replace(/\.[^.]+$/, '.lrc'), site).href,
      coverUrl: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(cover),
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
