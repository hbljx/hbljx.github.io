import defaultPlaylist from './music-playlist.json';
import { BUNDLED_LYRICS } from './music-lyrics-fallback.js';

const STORAGE_KEY = 'li-mc-jukebox-v1';

const DISC_PALETTES = {
  emerald: ['#98f58c', '#3db853'],
  gold: ['#ffd863', '#d48d22'],
  diamond: ['#72eefc', '#28a3c4'],
  amethyst: ['#d2a8ff', '#8652cc'],
  coral: ['#ff9482', '#cc4c40'],
};
const DISC_KEYS = Object.keys(DISC_PALETTES);

const MODES = [
  { id: 'sequence', label: '顺序播放' },
  { id: 'single', label: '单曲循环' },
  { id: 'shuffle', label: '随机播放' },
];

const ICONS = {
  prev: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h2v10H2zm3 4h2V5h2V3h3v10H9v-2H7V9H5z"/></svg>',
  play: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2h3v2h2v2h2v1h2v2h-2v1H9v2H7v2H4z"/></svg>',
  pause: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2h4v12H3zm6 0h4v12H9z"/></svg>',
  next: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M12 3h2v10h-2zM4 3h3v2h2v2h2v2H9v2H7v2H4z"/></svg>',
  sequence: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3h8V1l3 3-3 3V5H4v3H2V4h1zm10 10H5v2l-3-3 3-3v2h7V8h2v4h-1z"/></svg>',
  single: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3h8V1l3 3-3 3V5H4v3H2V4h1zm10 10H5v2l-3-3 3-3v2h7V8h2v4h-1zM7 6h2v5H7V8H6V7h1z"/></svg>',
  shuffle: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h3l2 2-1 2-2-2H2zm9-2 3 3-3 3V6h-1L6 12H2v-2h3l4-6h2zm0 8v2h-1L9 11l1-2 1 1zm0 0 3 3-3 3v-6z"/></svg>',
  volOn: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h3l4-3v10L5 10H2zm9-2h2v2h-2zm2 2h1v4h-1zm-2 4h2v2h-2z"/></svg>',
  volMute: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h3l4-3v10L5 10H2zm9-1h2v2h2V5h1v2h-1v2h1v2h-1V9h-2v2h-2V9h1V7h-1z"/></svg>',
  up: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M7 4h2v2h2v2h2v3H3V8h2V6h2z"/></svg>',
  down: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5h10v3h-2v2H9v2H7v-2H5V8H3z"/></svg>',
};

function jukeboxBoxSvg() {
  return `<svg class="mc-jukebox-box-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#23120b" d="M12 1 22 6v12l-10 5L2 18V6z"/>
    <path fill="#b87d4f" d="M12 2.5 20.5 6.8 12 11 3.5 6.8z"/>
    <path fill="#24130c" d="m9 6.2 5.2 2.5 1.3-.8-5.2-2.5z"/>
    <path fill="#7c4b2d" d="M3.2 8.1 11.3 12v9.3l-8.1-4z"/>
    <path fill="#351d12" d="M4.6 10.2 10 12.8v6.4l-5.4-2.6z"/>
    <path fill="#9d6641" d="M5.6 11.7h1.4v1.4H5.6zm2.4 1.2h1.4v1.4H8zm-2.4 2.2h1.4v1.4H5.6zm2.4 1.2h1.4v1.4H8z"/>
    <path fill="#5b3520" d="M12.7 12 20.8 8.1v9.2l-8.1 4z"/>
    <path fill="#452717" d="m13.6 14.3 6.3-3v1.3l-6.3 3zm0 3.1 6.3-3v1.3l-6.3 3z"/>
  </svg>`;
}

function discSvg(discKey = 'emerald', spin = false) {
  const [hi, lo] = DISC_PALETTES[discKey] || DISC_PALETTES.emerald;
  return `<svg class="mc-disc-svg${spin ? ' mc-disc-spin' : ''}" viewBox="0 0 16 16" aria-hidden="true">
    <path fill="#141a1f" d="M5 1h6v1h2v1h1v2h1v6h-1v2h-1v1h-2v1H5v-1H3v-1H2v-2H1V5h1V3h1V2h2z"/>
    <path fill="#27323b" d="M5 2h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2z"/>
    <path fill="#41525f" d="M5 3h3v1H5zM3 5h1v3H3zm9 3h1v3h-1zm-4 4h3v1H8z"/>
    <path fill="${lo}" d="M6 5h4v1h1v4h-1v1H6v-1H5V6h1z"/>
    <path fill="${hi}" d="M6 5h3v1H6zm-1 1h1v3H5zm2 0h3v3H7z"/>
    <path fill="#11161b" d="M7 7h2v2H7z"/>
  </svg>`;
}

function rivetsHtml() {
  return '<i class="mc-rivet mc-rivet-tl" aria-hidden="true"></i><i class="mc-rivet mc-rivet-tr" aria-hidden="true"></i><i class="mc-rivet mc-rivet-bl" aria-hidden="true"></i><i class="mc-rivet mc-rivet-br" aria-hidden="true"></i>';
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function parseLrc(rawText, fallbackDuration = 180) {
  if (typeof rawText !== 'string' || !rawText.trim()) return [];
  const clean = rawText.replace(/^\uFEFF/, '');
  const rawLines = clean.split(/\r?\n/);
  let offsetSec = 0;
  const entries = [];
  const plainLines = [];
  const timeRe = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

  for (const rawLine of rawLines) {
    const line = rawLine.trim();
    if (!line) continue;
    const offsetMatch = /^\[offset:\s*([+-]?\d+)\s*\]$/i.exec(line);
    if (offsetMatch) {
      offsetSec = Number(offsetMatch[1]) / 1000;
      continue;
    }
    if (/^\[(ti|ar|al|by|au|length|re|ve):.*\]$/i.test(line)) continue;

    const stamps = [...line.matchAll(timeRe)];
    if (stamps.length) {
      const text = line.replace(timeRe, '').trim();
      if (!text || /未经著作权人许可/.test(text)) continue;
      for (const m of stamps) {
        const mins = Number(m[1]);
        const secs = Number(m[2]);
        const frac = m[3] ? Number(m[3].padEnd(3, '0')) / 1000 : 0;
        const time = Math.max(0, mins * 60 + secs + frac - offsetSec);
        entries.push({ time, text });
      }
    } else if (!/^\[.*\]$/.test(line) && !/未经著作权人许可/.test(line)) {
      plainLines.push(line);
    }
  }

  if (entries.length) {
    entries.sort((a, b) => a.time - b.time);
    return entries;
  }

  if (plainLines.length) {
    const dur = fallbackDuration > 0 ? fallbackDuration : 180;
    const step = dur / Math.max(1, plainLines.length);
    return plainLines.map((text, idx) => ({ time: +(idx * step).toFixed(2), text }));
  }

  return [];
}

function normalizeTracks(rawTracks) {
  if (!Array.isArray(rawTracks)) return [];
  return rawTracks
    .filter(item => item && typeof item.src === 'string' && item.src.trim())
    .map((item, idx) => {
      const src = item.src.trim();
      const fileBase = src.split('/').pop().replace(/\.[^.]+$/, '');
      const deducedLrc = src.replace(/\.[^.]+$/, '.lrc');
      return {
        id: item.id || `track-${idx + 1}`,
        title: (item.title || fileBase || `曲目 ${idx + 1}`).trim(),
        artist: (item.artist || '像素小岛伴奏').trim(),
        src,
        lrc: typeof item.lrc === 'string' && item.lrc.trim() ? item.lrc.trim() : deducedLrc,
        duration: Number.isFinite(item.duration) && item.duration > 0 ? item.duration : 0,
        disc: DISC_PALETTES[item.disc] ? item.disc : DISC_KEYS[idx % DISC_KEYS.length],
      };
    });
}

function encodeAudioSrc(src) {
  if (/^https?:\/\//i.test(src)) return src;
  return src.split('/').map(part => encodeURIComponent(part)).join('/');
}

function loadSavedState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

export function mountMusicPlayer(host = document.querySelector('#flat-home') || document.body) {
  if (!host || document.querySelector('.mc-jukebox')) return null;

  let tracks = normalizeTracks(defaultPlaylist.tracks);
  if (!tracks.length) return null;

  const saved = loadSavedState();
  let currentIndex = Number.isInteger(saved.index) && saved.index >= 0 && saved.index < tracks.length ? saved.index : 0;
  let mode = MODES.some(m => m.id === saved.mode) ? saved.mode : 'sequence';
  let volume = typeof saved.volume === 'number' ? Math.min(1, Math.max(0.25, saved.volume)) : 0.75;
  let muted = Boolean(saved.muted);
  // Always collapse into the mini jukebox bar on startup as requested.
  let expanded = false;
  let playing = false;
  let scrubbing = false;
  let pendingSeekRatio = null;
  const shuffleHistory = [];
  let shuffleBag = [];

  // Lyrics state
  const lyricsCache = new Map();
  let activeLyrics = [];
  let activeLyricIndex = -1;
  let lyricRaf = 0;
  let lyricLoadToken = 0;

  const audio = new Audio();
  audio.preload = 'none';
  audio.volume = volume;
  audio.muted = muted;
  let loadedTrackSrc = '';

  const root = document.createElement('aside');
  root.className = 'mc-jukebox';
  root.setAttribute('aria-label', '我的世界风格音乐歌单播放器');
  root.dataset.playing = 'false';
  root.dataset.mode = mode;

  root.innerHTML = `
    <div class="mc-jukebox-mini">
      ${rivetsHtml()}
      <div class="mc-mini-deck">
        <button type="button" class="mc-mini-lead" aria-label="展开音乐歌单面板">
          ${jukeboxBoxSvg()}
          <span class="mc-mini-disc"></span>
          <span class="mc-mini-title-wrap">
            <strong class="mc-mini-title"></strong>
            <small class="mc-mini-artist"></small>
          </span>
        </button>
        <div class="mc-mini-controls">
          <button type="button" class="mc-btn mc-btn-icon" data-action="prev" aria-label="上一首" title="上一首">${ICONS.prev}</button>
          <button type="button" class="mc-btn mc-btn-icon mc-btn-play" data-action="toggle" aria-label="播放音乐" title="播放">${ICONS.play}</button>
          <button type="button" class="mc-btn mc-btn-icon" data-action="next" aria-label="下一首" title="下一首">${ICONS.next}</button>
          <button type="button" class="mc-btn mc-btn-icon" data-action="cycle-mode" aria-label="切换播放模式" title="播放模式"></button>
          <button type="button" class="mc-btn mc-btn-wood" data-action="expand" aria-expanded="false" aria-controls="mc-jukebox-panel">
            ${ICONS.up}<span class="mc-btn-expand-label">歌单</span>
          </button>
        </div>
        <div class="mc-mini-progress" aria-hidden="true"><i></i></div>
      </div>
      <div class="mc-mini-lyrics-bar" aria-label="实时滚动歌词">
        <span class="mc-lyrics-tag" aria-hidden="true">♪ 词</span>
        <div class="mc-lyrics-viewport">
          <div class="mc-lyrics-reel" aria-live="off"></div>
        </div>
      </div>
    </div>

    <div class="mc-jukebox-panel" id="mc-jukebox-panel" hidden>
      <header class="mc-panel-header">
        ${rivetsHtml()}
        <div class="mc-header-brand">
          ${jukeboxBoxSvg()}
          <h2 class="mc-header-title">${defaultPlaylist.title || '唱片机歌单 · JUKEBOX'}</h2>
        </div>
        <button type="button" class="mc-btn mc-btn-wood" data-action="collapse" aria-expanded="true" aria-controls="mc-jukebox-panel">
          ${ICONS.down}<span>收起</span>
        </button>
      </header>

      <div class="mc-panel-body">
        <div class="mc-now-playing">
          <div class="mc-disc-slot">
            <span class="mc-now-disc"></span>
            <span class="mc-notes" aria-hidden="true"><i>♪</i><i>♫</i></span>
          </div>
          <div class="mc-track-meta">
            <p class="mc-now-title"></p>
            <div class="mc-now-subrow">
              <span class="mc-now-artist"></span>
              <span class="mc-now-time">00:00 / 00:00</span>
            </div>
            <div class="mc-xp-wrap">
              <div class="mc-xp-bar">
                <div class="mc-xp-fill"></div>
                <input type="range" class="mc-xp-range" min="0" max="1000" value="0" aria-label="播放进度">
              </div>
              <div class="mc-xp-status">
                <span class="mc-xp-mode-hint"></span>
                <span class="mc-xp-percent">0%</span>
              </div>
            </div>
          </div>
        </div>

        <div class="mc-panel-lyrics-bar" aria-label="实时滚动歌词">
          <span class="mc-lyrics-tag" aria-hidden="true">♪ 词</span>
          <div class="mc-lyrics-viewport">
            <div class="mc-lyrics-reel" aria-live="off"></div>
          </div>
        </div>

        <div class="mc-transport-row">
          <button type="button" class="mc-btn" data-action="prev" aria-label="上一首">
            ${ICONS.prev}<span class="mc-btn-label">上一首</span>
          </button>
          <button type="button" class="mc-btn mc-btn-play" data-action="toggle" aria-label="播放音乐">
            <span class="mc-main-play-icon">${ICONS.play}</span><span class="mc-main-play-label">播放</span>
          </button>
          <button type="button" class="mc-btn" data-action="next" aria-label="下一首">
            ${ICONS.next}<span class="mc-btn-label">下一首</span>
          </button>
          <div class="mc-volume-box" role="group" aria-label="音量控制">
            <button type="button" class="mc-mute-btn" data-action="mute" aria-label="静音切换" title="静音切换">${ICONS.volOn}</button>
            <div class="mc-vol-bars">
              <button type="button" class="mc-vol-step" data-step="1" aria-label="音量 25%"></button>
              <button type="button" class="mc-vol-step" data-step="2" aria-label="音量 50%"></button>
              <button type="button" class="mc-vol-step" data-step="3" aria-label="音量 75%"></button>
              <button type="button" class="mc-vol-step" data-step="4" aria-label="音量 100%"></button>
            </div>
          </div>
        </div>

        <div class="mc-mode-row" role="radiogroup" aria-label="播放模式">
          ${MODES.map(m => `
            <button type="button" class="mc-btn mc-mode-btn" role="radio" data-mode="${m.id}" aria-checked="${m.id === mode}">
              <span class="mc-mode-dot" aria-hidden="true"></span>
              ${ICONS[m.id]}
              <span>${m.label}</span>
            </button>
          `).join('')}
        </div>

        <div class="mc-playlist-box" role="listbox" aria-label="音乐歌单列表"></div>
      </div>
    </div>
  `;

  host.append(root);

  const miniEl = root.querySelector('.mc-jukebox-mini');
  const panelEl = root.querySelector('.mc-jukebox-panel');
  const miniDiscEl = root.querySelector('.mc-mini-disc');
  const miniTitleEl = root.querySelector('.mc-mini-title');
  const miniArtistEl = root.querySelector('.mc-mini-artist');
  const miniPlayBtn = miniEl.querySelector('[data-action="toggle"]');
  const miniModeBtn = miniEl.querySelector('[data-action="cycle-mode"]');
  const expandBtn = miniEl.querySelector('[data-action="expand"]');
  const collapseBtn = panelEl.querySelector('[data-action="collapse"]');
  const miniLyricsViewport = miniEl.querySelector('.mc-lyrics-viewport');
  const miniLyricsReel = miniEl.querySelector('.mc-lyrics-reel');
  const panelLyricsViewport = panelEl.querySelector('.mc-lyrics-viewport');
  const panelLyricsReel = panelEl.querySelector('.mc-lyrics-reel');
  const nowDiscEl = panelEl.querySelector('.mc-now-disc');
  const nowTitleEl = panelEl.querySelector('.mc-now-title');
  const nowArtistEl = panelEl.querySelector('.mc-now-artist');
  const nowTimeEl = panelEl.querySelector('.mc-now-time');
  const xpRangeEl = panelEl.querySelector('.mc-xp-range');
  const xpPercentEl = panelEl.querySelector('.mc-xp-percent');
  const xpModeHintEl = panelEl.querySelector('.mc-xp-mode-hint');
  const mainPlayBtn = panelEl.querySelector('.mc-transport-row [data-action="toggle"]');
  const mainPlayIcon = panelEl.querySelector('.mc-main-play-icon');
  const mainPlayLabel = panelEl.querySelector('.mc-main-play-label');
  const muteBtn = panelEl.querySelector('[data-action="mute"]');
  const volStepBtns = [...panelEl.querySelectorAll('.mc-vol-step')];
  const modeBtns = [...panelEl.querySelectorAll('.mc-mode-btn')];
  const playlistEl = panelEl.querySelector('.mc-playlist-box');

  function persist() {
    saveState({ index: currentIndex, mode, volume, muted });
  }

  function currentTrack() {
    return tracks[currentIndex] || tracks[0];
  }

  function effectiveDuration(track = currentTrack()) {
    if (loadedTrackSrc === track.src && Number.isFinite(audio.duration) && audio.duration > 0) {
      return audio.duration;
    }
    return track.duration || 0;
  }

  function ensureAudioSource() {
    const track = currentTrack();
    if (loadedTrackSrc !== track.src) {
      loadedTrackSrc = track.src;
      audio.src = encodeAudioSrc(track.src);
    }
  }

  function buildReelDom(reelEl, lines) {
    reelEl.replaceChildren();
    const list = lines.length
      ? lines
      : [{ time: 0, text: `${currentTrack().title} - ${currentTrack().artist}` }];
    for (const item of list) {
      const row = document.createElement('div');
      row.className = 'mc-lyric-line';
      const span = document.createElement('span');
      span.textContent = item.text;
      row.append(span);
      reelEl.append(row);
    }
  }

  function updateLineOverflow(viewportEl, lineEl) {
    if (!lineEl) return;
    const span = lineEl.firstElementChild;
    if (!span) return;
    const vw = viewportEl.clientWidth;
    const sw = span.scrollWidth;
    if (vw > 0 && sw > vw + 6) {
      const shift = vw - sw - 8;
      const dur = Math.max(4.5, Math.min(14, Math.abs(shift) / 18 + 3));
      lineEl.dataset.overflow = 'true';
      lineEl.style.setProperty('--marquee-shift', `${shift}px`);
      lineEl.style.setProperty('--marquee-dur', `${dur.toFixed(1)}s`);
    } else {
      delete lineEl.dataset.overflow;
      lineEl.style.removeProperty('--marquee-shift');
      lineEl.style.removeProperty('--marquee-dur');
    }
  }

  function findLyricIndexAt(timeSec) {
    if (!activeLyrics.length) return 0;
    const target = timeSec + 0.08;
    let lo = 0;
    let hi = activeLyrics.length - 1;
    let ans = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (activeLyrics[mid].time <= target) {
        ans = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return ans;
  }

  function applyActiveLyricIndex(nextIdx, force = false) {
    if (!force && nextIdx === activeLyricIndex) return;
    const prevIdx = activeLyricIndex;
    activeLyricIndex = nextIdx;

    for (const [viewportEl, reelEl] of [
      [miniLyricsViewport, miniLyricsReel],
      [panelLyricsViewport, panelLyricsReel],
    ]) {
      reelEl.style.setProperty('--lyric-index', String(nextIdx));
      const children = reelEl.children;
      if (prevIdx >= 0 && prevIdx < children.length) {
        delete children[prevIdx].dataset.current;
        delete children[prevIdx].dataset.overflow;
      }
      const curLine = children[nextIdx];
      if (curLine) {
        curLine.dataset.current = 'true';
        updateLineOverflow(viewportEl, curLine);
      }
    }
  }

  function syncLyricsToCurrentTime(overrideSec = null) {
    const track = currentTrack();
    const sec = overrideSec !== null
      ? overrideSec
      : (loadedTrackSrc === track.src && Number.isFinite(audio.currentTime)
          ? audio.currentTime
          : (pendingSeekRatio !== null ? pendingSeekRatio * effectiveDuration(track) : 0));
    applyActiveLyricIndex(findLyricIndexAt(sec));
  }

  function stopLyricLoop() {
    if (lyricRaf) {
      cancelAnimationFrame(lyricRaf);
      lyricRaf = 0;
    }
  }

  function tickLyricLoop() {
    lyricRaf = 0;
    if (!playing || audio.paused || document.hidden) return;
    if (!scrubbing) syncLyricsToCurrentTime();
    lyricRaf = requestAnimationFrame(tickLyricLoop);
  }

  function startLyricLoop() {
    if (!lyricRaf && playing && !document.hidden) {
      lyricRaf = requestAnimationFrame(tickLyricLoop);
    }
  }

  function mountParsedLyrics(lines) {
    activeLyrics = lines;
    activeLyricIndex = -1;
    buildReelDom(miniLyricsReel, lines);
    buildReelDom(panelLyricsReel, lines);
    const track = currentTrack();
    const cur = loadedTrackSrc === track.src && Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    applyActiveLyricIndex(findLyricIndexAt(cur), true);
  }

  async function loadLyricsForCurrentTrack() {
    const track = currentTrack();
    const lrcKey = track.lrc;
    const token = ++lyricLoadToken;

    if (lyricsCache.has(lrcKey)) {
      mountParsedLyrics(lyricsCache.get(lrcKey));
      return;
    }

    // Immediate zero-latency render from bundled fallback if present
    const bundledRaw = BUNDLED_LYRICS[lrcKey];
    if (bundledRaw) {
      const parsed = parseLrc(bundledRaw, effectiveDuration(track));
      lyricsCache.set(lrcKey, parsed);
      mountParsedLyrics(parsed);
    } else {
      mountParsedLyrics([]);
    }

    // Fetch live .lrc file over HTTP(S) so updated or newly added .lrc files work without rebuild
    if (location.protocol !== 'file:' && lrcKey) {
      try {
        const res = await fetch(encodeAudioSrc(lrcKey));
        if (res.ok) {
          const text = await res.text();
          const parsed = parseLrc(text, effectiveDuration(track));
          if (parsed.length) {
            lyricsCache.set(lrcKey, parsed);
            if (token === lyricLoadToken && currentTrack().lrc === lrcKey) {
              mountParsedLyrics(parsed);
            }
          }
        }
      } catch {}
    }
  }

  function renderPlaylist() {
    playlistEl.replaceChildren();
    tracks.forEach((track, idx) => {
      const slot = document.createElement('button');
      slot.type = 'button';
      slot.className = 'mc-track-slot';
      slot.setAttribute('role', 'option');
      const active = idx === currentIndex;
      slot.dataset.active = String(active);
      slot.dataset.index = String(idx);
      slot.setAttribute('aria-selected', String(active));
      const durText = track.duration > 0 ? formatTime(track.duration) : '--:--';
      slot.innerHTML = `
        <span class="mc-slot-index">${String(idx + 1).padStart(2, '0')}</span>
        <span class="mc-slot-disc">${discSvg(track.disc, false)}</span>
        <span class="mc-slot-name">
          <span class="mc-slot-title">${track.title}</span>
          <span class="mc-slot-artist">- ${track.artist}</span>
        </span>
        <span class="mc-slot-right">
          <span class="mc-slot-eq" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="mc-slot-duration">${durText}</span>
          <span class="mc-slot-badge">正在播放</span>
        </span>
      `;
      playlistEl.append(slot);
    });
  }

  function updateProgressUI(overrideRatio = null) {
    const track = currentTrack();
    const dur = effectiveDuration(track);
    const cur = loadedTrackSrc === track.src && Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    const ratio = overrideRatio !== null
      ? Math.min(1, Math.max(0, overrideRatio))
      : (dur > 0 ? Math.min(1, Math.max(0, cur / dur)) : (pendingSeekRatio ?? 0));
    const displayCur = overrideRatio !== null && dur > 0 ? overrideRatio * dur : cur;

    root.style.setProperty('--mc-progress', ratio.toFixed(4));
    if (!scrubbing) {
      xpRangeEl.value = String(Math.round(ratio * 1000));
    }
    xpPercentEl.textContent = `${Math.round(ratio * 100)}%`;
    nowTimeEl.textContent = `${formatTime(displayCur)} / ${dur > 0 ? formatTime(dur) : '--:--'}`;
    syncLyricsToCurrentTime(displayCur);
  }

  function updateTrackHeaderUI() {
    const track = currentTrack();
    miniDiscEl.innerHTML = discSvg(track.disc, true);
    nowDiscEl.innerHTML = discSvg(track.disc, true);
    miniTitleEl.textContent = track.title;
    miniArtistEl.textContent = track.artist;
    nowTitleEl.textContent = track.title;
    nowArtistEl.textContent = track.artist;

    for (const [idx, slot] of [...playlistEl.children].entries()) {
      const active = idx === currentIndex;
      slot.dataset.active = String(active);
      slot.setAttribute('aria-selected', String(active));
      const durEl = slot.querySelector('.mc-slot-duration');
      if (durEl && tracks[idx].duration > 0) {
        durEl.textContent = formatTime(tracks[idx].duration);
      }
    }
    updateProgressUI();
  }

  function updatePlaybackButtonsUI() {
    root.dataset.playing = String(playing);
    miniPlayBtn.innerHTML = playing ? ICONS.pause : ICONS.play;
    miniPlayBtn.setAttribute('aria-label', playing ? '暂停音乐' : '播放音乐');
    miniPlayBtn.title = playing ? '暂停' : '播放';
    mainPlayIcon.innerHTML = playing ? ICONS.pause : ICONS.play;
    mainPlayLabel.textContent = playing ? '暂停' : '播放';
    mainPlayBtn.setAttribute('aria-label', playing ? '暂停音乐' : '播放音乐');
    if (playing) startLyricLoop();
    else stopLyricLoop();
  }

  function updateModeUI() {
    root.dataset.mode = mode;
    const modeObj = MODES.find(m => m.id === mode) || MODES[0];
    miniModeBtn.innerHTML = ICONS[modeObj.id];
    miniModeBtn.title = `当前：${modeObj.label}（点击切换）`;
    miniModeBtn.setAttribute('aria-label', `播放模式：${modeObj.label}，点击切换`);
    xpModeHintEl.textContent = `${modeObj.label} · 共 ${tracks.length} 首`;
    for (const btn of modeBtns) {
      btn.setAttribute('aria-checked', String(btn.dataset.mode === mode));
    }
  }

  function updateVolumeUI() {
    const activeSteps = muted ? 0 : Math.max(1, Math.round(volume * 4));
    muteBtn.innerHTML = muted ? ICONS.volMute : ICONS.volOn;
    muteBtn.setAttribute('aria-label', muted ? '取消静音' : '静音');
    muteBtn.title = muted ? '取消静音' : '静音';
    for (const btn of volStepBtns) {
      const step = Number(btn.dataset.step);
      btn.dataset.lit = String(step <= activeSteps);
    }
  }

  function setExpanded(nextExpanded, restoreFocus = false) {
    expanded = Boolean(nextExpanded);
    miniEl.hidden = expanded;
    panelEl.hidden = !expanded;
    expandBtn.setAttribute('aria-expanded', String(expanded));
    collapseBtn.setAttribute('aria-expanded', String(expanded));
    // Re-measure active lyric line overflow for the newly visible viewport
    requestAnimationFrame(() => {
      const viewportEl = expanded ? panelLyricsViewport : miniLyricsViewport;
      const reelEl = expanded ? panelLyricsReel : miniLyricsReel;
      updateLineOverflow(viewportEl, reelEl.children[activeLyricIndex]);
    });
    if (expanded) {
      const activeSlot = playlistEl.querySelector('[data-active="true"]');
      activeSlot?.scrollIntoView({ block: 'nearest' });
      if (restoreFocus) collapseBtn.focus({ preventScroll: true });
    } else if (restoreFocus) {
      expandBtn.focus({ preventScroll: true });
    }
  }

  async function playCurrent() {
    ensureAudioSource();
    if (pendingSeekRatio !== null && Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = pendingSeekRatio * audio.duration;
      pendingSeekRatio = null;
    }
    try {
      await audio.play();
      playing = true;
    } catch {
      playing = false;
    }
    updatePlaybackButtonsUI();
  }

  function pauseCurrent() {
    audio.pause();
    playing = false;
    updatePlaybackButtonsUI();
  }

  function togglePlay() {
    if (playing && !audio.paused) {
      pauseCurrent();
    } else {
      void playCurrent();
    }
  }

  function nextShuffleIndex() {
    if (tracks.length <= 1) return 0;
    shuffleBag = shuffleBag.filter(idx => idx >= 0 && idx < tracks.length && idx !== currentIndex);
    if (!shuffleBag.length) {
      shuffleBag = tracks.map((_, idx) => idx).filter(idx => idx !== currentIndex);
      for (let i = shuffleBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffleBag[i], shuffleBag[j]] = [shuffleBag[j], shuffleBag[i]];
      }
    }
    return shuffleBag.pop();
  }

  function selectTrack(nextIndex, { autoPlay = true, recordHistory = true } = {}) {
    if (!tracks.length) return;
    const normalized = ((nextIndex % tracks.length) + tracks.length) % tracks.length;
    if (recordHistory && normalized !== currentIndex) {
      shuffleHistory.push(currentIndex);
      if (shuffleHistory.length > 32) shuffleHistory.shift();
    }
    currentIndex = normalized;
    pendingSeekRatio = null;
    audio.pause();
    loadedTrackSrc = '';
    ensureAudioSource();
    audio.currentTime = 0;
    persist();
    void loadLyricsForCurrentTrack();
    updateTrackHeaderUI();
    const activeSlot = playlistEl.querySelector('[data-active="true"]');
    if (expanded) activeSlot?.scrollIntoView({ block: 'nearest' });
    if (autoPlay) {
      void playCurrent();
    } else {
      playing = false;
      updatePlaybackButtonsUI();
    }
  }

  function stepNext(autoPlay = true) {
    if (mode === 'shuffle') {
      selectTrack(nextShuffleIndex(), { autoPlay, recordHistory: true });
    } else {
      selectTrack(currentIndex + 1, { autoPlay, recordHistory: false });
    }
  }

  function stepPrev(autoPlay = true) {
    if (mode === 'shuffle' && shuffleHistory.length) {
      const prevIdx = shuffleHistory.pop();
      selectTrack(prevIdx, { autoPlay, recordHistory: false });
    } else if (mode === 'shuffle') {
      selectTrack(nextShuffleIndex(), { autoPlay, recordHistory: false });
    } else {
      selectTrack(currentIndex - 1, { autoPlay, recordHistory: false });
    }
  }

  function setMode(nextMode) {
    if (!MODES.some(m => m.id === nextMode)) return;
    mode = nextMode;
    shuffleBag = [];
    persist();
    updateModeUI();
  }

  function cycleMode() {
    const idx = MODES.findIndex(m => m.id === mode);
    setMode(MODES[(idx + 1) % MODES.length].id);
  }

  // Event bindings
  root.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    if (target.closest('.mc-mini-lead')) {
      setExpanded(true, true);
      return;
    }

    const actionBtn = target.closest('[data-action]');
    if (actionBtn) {
      const action = actionBtn.dataset.action;
      if (action === 'expand') setExpanded(true, true);
      else if (action === 'collapse') setExpanded(false, true);
      else if (action === 'toggle') togglePlay();
      else if (action === 'prev') stepPrev(true);
      else if (action === 'next') stepNext(true);
      else if (action === 'cycle-mode') cycleMode();
      else if (action === 'mute') {
        muted = !muted;
        audio.muted = muted;
        persist();
        updateVolumeUI();
      }
      return;
    }

    const volBtn = target.closest('.mc-vol-step');
    if (volBtn) {
      const step = Number(volBtn.dataset.step);
      if (step >= 1 && step <= 4) {
        volume = step / 4;
        muted = false;
        audio.volume = volume;
        audio.muted = false;
        persist();
        updateVolumeUI();
      }
      return;
    }

    const modeBtn = target.closest('.mc-mode-btn');
    if (modeBtn) {
      setMode(modeBtn.dataset.mode);
      return;
    }

    const slotBtn = target.closest('.mc-track-slot');
    if (slotBtn) {
      const idx = Number(slotBtn.dataset.index);
      if (Number.isInteger(idx)) {
        if (idx === currentIndex) {
          if (!playing || audio.paused) void playCurrent();
        } else {
          selectTrack(idx, { autoPlay: true });
        }
      }
    }
  });

  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && expanded) {
      event.stopPropagation();
      setExpanded(false, true);
    }
  });

  xpRangeEl.addEventListener('input', () => {
    scrubbing = true;
    const ratio = Number(xpRangeEl.value) / 1000;
    updateProgressUI(ratio);
  });

  xpRangeEl.addEventListener('change', () => {
    const ratio = Number(xpRangeEl.value) / 1000;
    scrubbing = false;
    const track = currentTrack();
    if (loadedTrackSrc === track.src && Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = ratio * audio.duration;
      pendingSeekRatio = null;
    } else {
      pendingSeekRatio = ratio;
    }
    updateProgressUI();
  });

  audio.addEventListener('loadedmetadata', () => {
    const track = currentTrack();
    if (loadedTrackSrc === track.src && Number.isFinite(audio.duration) && audio.duration > 0) {
      track.duration = Math.round(audio.duration);
      if (pendingSeekRatio !== null) {
        audio.currentTime = pendingSeekRatio * audio.duration;
        pendingSeekRatio = null;
      }
      updateTrackHeaderUI();
    }
  });

  audio.addEventListener('timeupdate', () => {
    if (!scrubbing) updateProgressUI();
  });

  audio.addEventListener('play', () => {
    playing = true;
    updatePlaybackButtonsUI();
  });

  audio.addEventListener('pause', () => {
    if (!audio.ended) {
      playing = false;
      updatePlaybackButtonsUI();
    }
  });

  audio.addEventListener('ended', () => {
    if (mode === 'single') {
      audio.currentTime = 0;
      applyActiveLyricIndex(0, true);
      void playCurrent();
    } else {
      stepNext(true);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLyricLoop();
    else if (playing && !audio.paused) startLyricLoop();
  });

  // Initial render
  renderPlaylist();
  void loadLyricsForCurrentTrack();
  updateTrackHeaderUI();
  updatePlaybackButtonsUI();
  updateModeUI();
  updateVolumeUI();
  setExpanded(false);

  // Sync runtime edits to navigation/music-playlist.json if served over HTTP(S).
  if (location.protocol !== 'file:') {
    fetch('navigation/music-playlist.json')
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        const fresh = normalizeTracks(data?.tracks);
        if (!fresh.length) return;
        const same = fresh.length === tracks.length
          && fresh.every((t, i) => t.src === tracks[i].src && t.title === tracks[i].title && t.lrc === tracks[i].lrc);
        if (same) return;
        const activeSrc = currentTrack().src;
        tracks = fresh;
        const matchIdx = tracks.findIndex(t => t.src === activeSrc);
        currentIndex = matchIdx >= 0 ? matchIdx : 0;
        renderPlaylist();
        void loadLyricsForCurrentTrack();
        updateTrackHeaderUI();
        updateModeUI();
      })
      .catch(() => {});
  }

  return {
    element: root,
    audio,
    play: playCurrent,
    pause: pauseCurrent,
    next: () => stepNext(true),
    prev: () => stepPrev(true),
    setMode,
    setExpanded,
  };
}
