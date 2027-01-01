import defaultPlaylist from './music-playlist.json' with { type: 'json' };
import { BUNDLED_LYRICS } from './music-lyrics-fallback.js';

import { parseLrc, prepareLyrics, indexAt } from './music-lyrics.js';
import { DISC_PALETTES, ICONS, MODES, coverMarkup, playerMarkup, singleNote } from './music-player-view.js';
import { createMeter } from './music-spectrum.js';
import { setupMusicSearch } from './music-player-search.js';

export { parseLrc };
const DISC_KEYS = Object.keys(DISC_PALETTES);
const STORAGE_KEY = 'li-mc-jukebox-v1';

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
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
        artist: (item.artist || '未知音乐人').trim(),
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

function isValidAnchor(anchor) {
  return Boolean(
    anchor
    && (anchor.h === 'left' || anchor.h === 'right')
    && (anchor.v === 'top' || anchor.v === 'bottom')
    && Number.isFinite(anchor.x)
    && Number.isFinite(anchor.y)
  );
}


const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export function mountMusicPlayer(host = document.querySelector('#flat-home') || document.body) {
  if (!host || document.querySelector('.mc-jukebox')) return null;
  let tracks = normalizeTracks(defaultPlaylist.tracks);
  if (!tracks.length) return null;

  const saved = loadSavedState();
  let currentIndex = tracks.findIndex(t => t.id === saved.track);
  if (currentIndex < 0) currentIndex = tracks[saved.index]?.src ? Number(saved.index) : 0;
  const currentTrack = () => tracks[currentIndex];
  let mode = MODES.some(m => m.id === saved.mode) ? saved.mode : 'sequence';
  let volume = Number.isFinite(saved.volume) ? clamp(saved.volume, 0, 1) : 0.75;
  let muted = Boolean(saved.muted);
  let anchor = isValidAnchor(saved.anchor) ? saved.anchor : null;
  let size = clamp(Number(saved.size) || 18, 14, 26);
  let byWord = saved.byWord !== false;
  const offsets = { ...saved.offsets };
  const favorites = new Set(Array.isArray(saved.favorites) ? saved.favorites : []);
  const shuffleHistory = [];
  let shuffleBag = [];
  let favoritesOnly = false;
  let stage = 'disc';
  let lyricsWingOpen = false;
  let immersive = false;
  let playback = 'paused';
  const isWaiting = () => playback === 'loading' || playback === 'buffering';
  const playRequested = () => playback === 'playing' || isWaiting();
  let scrubbing = false;
  let pending = Number.isFinite(saved.position) && saved.track === currentTrack().id
    ? clamp(saved.position, 0, currentTrack().duration || Infinity) : 0;
  let loadedTrackSrc = '';
  let warming = false;
  let libraryReady = false;
  let playToken = 0;
  let timer = 0;
  let timerId = 0;
  let frame = 0;
  let lastSave = 0;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 790px)');
  // A MediaElementAudioSourceNode permanently routes its element through Web Audio.
  // CDNs without CORS need a separate native output, even after switching tracks.
  const meteredAudio = new Audio();
  const nativeAudio = document.createElement('audio');
  let audio = meteredAudio;
  meteredAudio.preload = nativeAudio.preload = 'none';
  const root = document.createElement('aside');
  root.className = 'mc-jukebox';
  root.setAttribute('aria-label', '音乐播放器');
  root.innerHTML = playerMarkup();
  host.append(root);
  const $ = s => root.querySelector(s);
  const $$ = s => [...root.querySelectorAll(s)];
  const control = action => $(`[data-action="${action}"]`);
  const turntableEl = $('.mc-jukebox-turntable');
  const miniEl = $('.mc-jukebox-mini');
  const workspaceEl = $('.mc-jukebox-workspace');
  const panelEl = $('.mc-jukebox-panel');
  const miniReadout = miniEl.querySelector('.mc-readout');
  const panelReadout = panelEl.querySelector('.mc-readout');
  const panelPreview = panelReadout.querySelector('.mc-lyrics-bar');
  const bufferEl = $('.mc-buffer');
  const bufferTrack = $('.mc-buffer-track');
  const library = $('.mc-library');
  const playlistEl = $('.mc-playlist-box');
  const wingEl = $('.mc-lyrics-wing');
  const wingScrollEl = $('.mc-wing-scroll');
  const followBtn = control('follow');
  const xpRangeEl = $('.mc-xp-range');
  const seekTip = $('.mc-seek-tip');
  const volumeRange = $('.mc-volume-range');
  const sheet = $('.mc-sheet');
  const meter = createMeter(meteredAudio, root);
  const duration = () => loadedTrackSrc === currentTrack().src && Number.isFinite(audio.duration)
    ? audio.duration : currentTrack().duration;
  const position = () => pending ?? (loadedTrackSrc === currentTrack().src ? audio.currentTime : 0);
  const offset = () => clamp(Number(offsets[currentTrack().id]) || 0, -100, 100) / 10;

  function persist() {
    lastSave = Date.now();
    saveState({ track: currentTrack().id, index: currentIndex, mode, volume, muted, anchor,
      position: audio.ended && pending === null ? 0 : position(), size, byWord, offsets, favorites: [...favorites] });
  }

  function displayVolume() {
    const value = Math.round(volume * 100);
    audio.volume = volume;
    audio.muted = muted;
    const silent = muted || !value;
    const button = control('mute');
    button.innerHTML = silent ? ICONS.volMute : ICONS.volOn;
    button.setAttribute('aria-label', silent ? '取消静音' : '静音');
    button.title = button.getAttribute('aria-label') + ' (M)';
    volumeRange.value = silent ? 0 : value;
    volumeRange.title = `音量 ${volumeRange.value}%`;
    volumeRange.setAttribute('aria-valuetext', volumeRange.value + '%');
    volumeRange.style.setProperty('--volume', volumeRange.value + '%');
  }

  function displayMode() {
    const option = MODES.find(m => m.id === mode);
    for (const button of $$('[data-action="cycle-mode"]')) {
      button.innerHTML = ICONS[mode];
      button.dataset.mode = mode;
      button.title = `播放模式：${option.label}，点击切换`;
      button.setAttribute('aria-label', button.title);
    }
  }

  function renderPlaylist() {
    playlistEl.replaceChildren();
    tracks.forEach((track, idx) => {
      const slot = document.createElement('button');
      slot.type = 'button';
      slot.className = 'mc-track-slot';
      slot.setAttribute('role', 'option');
      slot.dataset.index = idx;
      slot.innerHTML = `
        ${coverMarkup(track.disc)}
        <span class="mc-slot-name"><strong></strong><small></small></span>
        <span class="mc-slot-badge"></span><span class="mc-slot-duration"></span>`;
      slot.querySelector('strong').textContent = track.title;
      slot.querySelector('small').textContent = track.artist;
      playlistEl.append(slot);
    });
  }

  function refreshSelection() {
    const liked = favorites.has(currentTrack().id);
    const status = {
      failed: '播放失败', loading: '加载中', buffering: '缓冲中', playing: '正在播放',
      paused: position() > 0 ? '已暂停' : '已选中',
    }[playback];
    const like = control('like');
    like.setAttribute('aria-pressed', String(liked));
    like.title = liked ? '取消收藏' : '收藏当前歌曲';
    let count = 0;
    const slots = playlistEl.children;
    for (let i = 0; i < tracks.length; i++) {
      const track = tracks[i];
      const favorite = favorites.has(track.id);
      if (favorite) count++;
      const slot = slots[i];
      const active = i === currentIndex;
      slot.hidden = favoritesOnly && !favorite;
      slot.setAttribute('aria-selected', String(active));
      slot.tabIndex = active ? 0 : -1;
      const badge = slot.querySelector('.mc-slot-badge');
      badge.textContent = active ? status : '';
      slot.querySelector('.mc-slot-duration').textContent = track.duration ? formatTime(track.duration) : '--:--';
    }
    if (slots[currentIndex].hidden) {
      const first = playlistEl.querySelector('button:not([hidden])');
      if (first) first.tabIndex = 0;
    }
    $('.mc-empty').hidden = !favoritesOnly || count > 0;
    control('all').querySelector('small').textContent = tracks.length;
    control('favorites').querySelector('small').textContent = count;
  }

  function displayTrack() {
    const track = currentTrack();
    const [hi, lo] = DISC_PALETTES[track.disc];
    meter.setTrack(track.id, hi, lo);
    const art = coverMarkup(track.disc);
    for (const disc of $$('.mc-dock-disc,.mc-mini-disc,.mc-now-disc')) disc.innerHTML = art;
    for (const el of $$('.mc-mini-title,.mc-now-title,.mc-turntable-hint-song')) el.textContent = track.title;
    for (const el of $$('.mc-mini-artist,.mc-now-artist')) el.textContent = track.artist;
    turntableEl.setAttribute('aria-label', `${track.title}，点击展开播放器（按住拖动）`);
    $('.mc-wing-banner strong').textContent = `${track.title} · ${track.artist}`;
    refreshSelection();
    updateProgressUI();
  }

  function placeBuffer() {
    const parent = stage === 'disc' ? root : stage === 'mini' ? miniReadout : panelReadout;
    if (bufferEl.parentElement !== parent) parent.append(bufferEl);
    panelReadout.hidden = !isWaiting() && panelPreview.hidden;
  }

  function updateBuffer() {
    if (!isWaiting()) return;
    // Measure only contiguous audio at the intended playhead. This is a display
    // window, never a threshold for starting playback or requesting more data.
    const time = position();
    const target = Math.min(3, duration() - time);
    const ranges = audio.buffered;
    let ahead = 0;
    for (let i = 0; i < ranges.length; i++) {
      if (ranges.start(i) <= time && ranges.end(i) > time) {
        ahead = ranges.end(i) - time;
        break;
      }
    }
    if (ahead > 0 && target > 0) {
      const percent = Math.min(100, Math.round(100 * ahead / target));
      bufferTrack.style.setProperty('--buffered', percent + '%');
      bufferTrack.setAttribute('aria-valuenow', percent);
      bufferTrack.setAttribute('aria-valuetext', `已缓冲 ${ahead.toFixed(1)} 秒`);
    } else {
      bufferTrack.style.removeProperty('--buffered');
      bufferTrack.removeAttribute('aria-valuenow');
      bufferTrack.removeAttribute('aria-valuetext');
    }
  }

  function setPlayback(state) {
    playback = state;
    root.dataset.playing = String(state === 'playing');
    root.dataset.waiting = String(isWaiting());
    bufferEl.hidden = !isWaiting();
    placeBuffer();
    if (isWaiting()) {
      const resuming = state === 'buffering';
      $('.mc-buffer-copy strong').textContent = resuming ? '正在缓冲' : '音乐加载中';
      $('.mc-buffer-copy span').textContent = resuming ? '请稍候，将自动续播' : '请稍候，将自动播放';
      updateBuffer();
    }
    const label = playRequested() ? '暂停' : '播放';
    for (const button of $$('[data-action="toggle"]')) {
      button.setAttribute('aria-label', label + '音乐');
      button.querySelector('.mc-play-icon').innerHTML = playRequested() ? ICONS.pause : ICONS.play;
    }
    refreshSelection();
    updateLoop();
  }

  const lyricsCache = new Map();
  let lines = [];
  let credits = [];
  let activeLine = -1;
  let colored = 0;
  let manual = false;
  const reels = $$('.mc-reel');
  const wingClock = $('.mc-wing-clock');
  const countEl = $('.mc-wing-count');
  const playhead = $('.mc-elapsed');
  const totalEl = $('.mc-duration');

  function follow(enabled) {
    manual = !enabled;
    followBtn.hidden = enabled;
    if (enabled) centerLine();
  }

  function centerLine(smooth = true) {
    if (manual || !lyricsWingOpen || stage !== 'panel') return;
    const el = wingScrollEl.children[activeLine];
    if (!el) return;
    const h = wingScrollEl.clientHeight;
    const top = el.offsetTop - (h - el.offsetHeight) / 2;
    wingScrollEl.scrollTo({ top, behavior: smooth && !reducedMotion.matches ? 'smooth' : 'instant' });
  }

  function measureLyrics() {
    if (lyricsWingOpen) {
      wingScrollEl.style.setProperty('--scroll-pad', `${Math.max(0, wingScrollEl.parentElement.clientHeight / 2 - 18)}px`);
      centerLine(false);
    } else {
      const line = (stage === 'mini' ? reels[0] : reels[1]).children[activeLine];
      if (!line || !line.clientWidth) return;
      const shift = line.clientWidth - line.firstChild.scrollWidth;
      line.classList.toggle('marquee', shift < -4);
      line.style.setProperty('--shift', shift + 'px');
    }
  }

  function mountLyrics(entries) {
    ({ lines, credits } = prepareLyrics(entries, currentTrack().title, duration()));
    activeLine = -1;
    manual = false;
    followBtn.hidden = true;
    const list = lines.length ? lines : [{ text: '暂无歌词', time: 0 }];
    for (const reel of reels) {
      if (!lines.length) reel.style.removeProperty('--row');
      reel.replaceChildren(...list.map(item => {
        const row = document.createElement('span');
        const text = document.createElement('span');
        text.textContent = item.intro ? `前奏 · ${currentTrack().title}` : item.text;
        if (item.intro) text.insertAdjacentHTML('afterbegin', singleNote);
        row.append(text);
        return row;
      }));
    }
    wingScrollEl.replaceChildren(...list.map((item, i) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'mc-wing-line';
      row.dataset.line = i;
      row.setAttribute('role', 'option');
      row.disabled = !lines.length;
      row.innerHTML = `${item.intro ? singleNote : ICONS.play}<span class="mc-line-text"></span><time>${formatTime(item.time)}</time>`;
      row.querySelector('span').textContent = item.intro ? `前奏 · ${currentTrack().title}` : item.text;
      row.setAttribute('aria-label', `${item.text} ${formatTime(item.time)}`);
      if (item.intro) row.classList.add('mc-intro');
      return row;
    }));
    if (!lines.length) countEl.textContent = '';
    if (sheet.open) fillSheet();
    syncLyrics(position());
    measureLyrics();
  }

  async function loadLyricsForCurrentTrack() {
    const track = currentTrack();
    const key = track.lrc;
    const raw = track.rawLyrics || lyricsCache.get(key) || BUNDLED_LYRICS[key] || '';
    mountLyrics(parseLrc(raw, track.duration));
    if (lyricsCache.has(key) || !key || location.protocol === 'file:') return;
    try {
      const response = await fetch(encodeAudioSrc(key));
      if (!response.ok) return;
      const fresh = await response.text();
      if (fresh.trim() === raw.trim()) {
        lyricsCache.set(key, raw);
      } else {
        const entries = parseLrc(fresh, track.duration);
        if (!entries.length) return;
        lyricsCache.set(key, fresh);
        if (currentTrack() === track) mountLyrics(entries);
      }
    } catch { /* The bundled lyrics remain available offline. */ }
  }

  function setActiveLine(idx) {
    const prev = wingScrollEl.children[activeLine];
    if (prev && lines[activeLine] && !lines[activeLine].intro) prev.querySelector('span').textContent = lines[activeLine].text;
    activeLine = idx;
    colored = 0;
    for (const reel of reels) {
      reel.style.setProperty('--row', idx);
      reel.querySelector('.current')?.classList.remove('current', 'marquee');
      reel.children[idx]?.classList.add('current');
    }
    const focusInside = wingScrollEl.contains(document.activeElement);
    for (const el of wingScrollEl.children) {
      const n = Number(el.dataset.line);
      el.setAttribute('aria-selected', String(n === idx));
      el.classList.toggle('past', n < idx);
      el.tabIndex = (focusInside && manual ? el === document.activeElement : n === idx) ? 0 : -1;
    }
    const item = lines[idx];
    if (item && byWord && !item.intro) {
      const text = wingScrollEl.children[idx].querySelector('span');
      text.replaceChildren(...[...item.text].map(char => {
        const glyph = document.createElement('span');
        glyph.textContent = char;
        return glyph;
      }));
    }
    countEl.textContent = lines.length ? `${idx + 1} / ${lines.length}` : '';
    if (lyricsWingOpen) centerLine();
    else if (stage !== 'disc') measureLyrics();
  }

  function syncLyrics(time) {
    if (!lines.length) return;
    const shifted = time - offset();
    const idx = indexAt(lines, shifted);
    if (idx !== activeLine) setActiveLine(idx);
    const line = lines[idx];
    if (!lyricsWingOpen || !line || line.intro || !byWord) return;
    const glyphs = wingScrollEl.children[idx].querySelector('.mc-line-text').children;
    while (colored && line.times[colored - 1] > shifted) glyphs[--colored].classList.remove('sung');
    while (colored < glyphs.length && line.times[colored] <= shifted) glyphs[colored++].classList.add('sung');
  }

  function updateProgressUI(ratio = null) {
    const dur = duration();
    const progress = ratio ?? (dur > 0 ? clamp(position() / dur, 0, 1) : 0);
    const time = ratio === null ? position() : dur * ratio;
    const stamp = formatTime(time);
    root.style.setProperty('--mc-progress', progress);
    if (!scrubbing) xpRangeEl.value = Math.round(progress * 1000);
    playhead.textContent = wingClock.textContent = stamp;
    totalEl.textContent = dur ? formatTime(dur) : '--:--';
    xpRangeEl.setAttribute('aria-valuetext', `${stamp} / ${totalEl.textContent}`);
    syncLyrics(time);
  }

  function tick(now) {
    frame = 0;
    if (document.hidden || playback !== 'playing' || stage === 'disc') return;
    if (!scrubbing) syncLyrics(position());
    if (!reducedMotion.matches && audio === meteredAudio) meter.draw(now, stage === 'mini');
    frame = requestAnimationFrame(tick);
  }

  function updateLoop() {
    cancelAnimationFrame(frame);
    if (playback === 'playing' && !document.hidden && stage !== 'disc') frame = requestAnimationFrame(tick);
  }

  function layout() {
    const single = mobile.matches || immersive;
    root.dataset.stage = stage;
    $('.mc-backdrop').hidden = !immersive;
    root.dataset.single = String(single);
    root.dataset.lyricsOpen = String(lyricsWingOpen);
    root.dataset.immersive = String(immersive);
    turntableEl.hidden = stage !== 'disc';
    miniEl.hidden = stage !== 'mini';
    workspaceEl.hidden = stage !== 'panel';
    const parent = single ? library : workspaceEl;
    if (wingEl.parentElement !== parent) parent.append(wingEl);
    wingEl.hidden = !lyricsWingOpen;
    panelPreview.hidden = lyricsWingOpen || single;
    placeBuffer();
    control('focus').textContent = immersive ? '还原' : '放大';
    const lyricTab = single && lyricsWingOpen;
    for (const tab of $$('.mc-library-tabs button')) {
      const selected = lyricTab ? 'lyrics' : favoritesOnly ? 'favorites' : 'all';
      tab.setAttribute('aria-pressed', String(tab.dataset.action === selected));
    }
    for (const btn of $$('[data-action="lyrics"]')) btn.setAttribute('aria-expanded', String(lyricsWingOpen));
    applyAnchoredPosition();
    syncLyrics(position());
    measureLyrics();
    revealSelection();
    updateLoop();
  }

  function revealSelection() {
    if (stage !== 'panel' || !playlistEl.clientHeight) return;
    const slot = playlistEl.children[currentIndex];
    if (slot?.offsetHeight) {
      const bottom = slot.offsetTop + slot.offsetHeight;
      if (slot.offsetTop < playlistEl.scrollTop) playlistEl.scrollTop = slot.offsetTop;
      else if (bottom > playlistEl.scrollTop + playlistEl.clientHeight) playlistEl.scrollTop = bottom - playlistEl.clientHeight;
    }
  }

  function setLyricsWing(open) {
    lyricsWingOpen = Boolean(open);
    if (!open) immersive = false;
    layout();
    follow(true);
  }

  function setStage(nextStage, { restoreFocus = false, withLyrics = false } = {}) {
    if (!['disc', 'mini', 'panel'].includes(nextStage)) return;
    if (nextStage !== 'disc') {
      // Reuse this element and its buffered start on Play. Never warm the whole queue.
      const network = navigator.connection;
      if (!loadedTrackSrc && !network?.saveData && !['slow-2g', '2g'].includes(network?.effectiveType)
          && new URL(currentTrack().src, location.href).origin === location.origin) {
        warming = true;
        audio.preload = 'metadata';
        ensureAudioSource();
      }
      prepareLibrary();
    }
    stage = nextStage;
    immersive = false;
    setLyricsWing(stage === 'panel' && withLyrics);
    if (restoreFocus) {
      const target = stage === 'disc' ? turntableEl : stage === 'mini' ? control('toggle')
        : panelEl.querySelector('[data-action="to-mini"]');
      target.focus({ preventScroll: true });
    }
  }

  function edgePad() {
    return mobile.matches ? 8 : 12;
  }

  function positionPlayer(x, y, width) {
    root.style.left = Math.round(x) + 'px';
    root.style.top = Math.round(y) + 'px';
    root.style.bottom = root.style.right = 'auto';
    if (stage === 'disc') root.style.setProperty('--disc-center', Math.round(x + width / 2) + 'px');
  }

  function applyAnchoredPosition() {
    if (root.classList.contains('is-dragging')) return;
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const pad = edgePad();
    root.style.setProperty('--available-w', `${vw - 2 * pad}px`);
    root.style.setProperty('--available-h', `${vh - 2 * pad - 5}px`);
    const h = anchor?.h || 'left';
    const v = anchor?.v || 'bottom';
    root.dataset.hSide = h;
    root.dataset.vSide = v;
    root.dataset.customPos = String(Boolean(anchor));
    if (!anchor && !immersive) {
      root.style.removeProperty('inset');
      for (const prop of ['left', 'right', 'top', 'bottom']) root.style.removeProperty(prop);
      return;
    }
    const { width, height } = root.getBoundingClientRect();
    const x = immersive ? (vw - width) / 2 : h === 'left' ? anchor.x : vw - width - anchor.x;
    const y = immersive ? (vh - height) / 2 : v === 'top' ? anchor.y : vh - height - anchor.y;
    positionPlayer(clamp(x, pad, Math.max(pad, vw - width - pad)),
      clamp(y, pad, Math.max(pad, vh - height - pad)), width);
  }

  function notify(message, retry = false) {
    const notice = $('.mc-notice');
    notice.hidden = !message;
    notice.querySelector('span').textContent = message;
    control('retry').hidden = !retry;
    const link = notice.querySelector('a');
    link.hidden = !retry || !currentTrack().pageUrl;
    if (!link.hidden) link.href = currentTrack().pageUrl;
    else link.removeAttribute('href');
  }

  function markFailure() {
    if (loadedTrackSrc !== currentTrack().src || playback === 'failed') return;
    pending = position();
    setPlayback('failed');
    notify('这首歌暂时无法播放', true);
  }

  function ensureAudioSource() {
    const track = currentTrack();
    if (loadedTrackSrc === track.src && playback !== 'failed') return;
    loadedTrackSrc = track.src;
    const output = track.platform ? nativeAudio : meteredAudio;
    if (audio !== output) {
      const previous = audio;
      audio = output;
      previous.removeAttribute('src');
      previous.load();
      displayVolume();
      root.dataset.nativeOutput = String(audio === nativeAudio);
    }
    if (track.isOnline && audio === meteredAudio) audio.crossOrigin = 'anonymous';
    else audio.removeAttribute('crossorigin');
    audio.src = encodeAudioSrc(track.src);
  }

  async function playCurrent() {
    const token = ++playToken;
    notify('');
    warming = false;
    ensureAudioSource();
    if (audio.paused || !playRequested()) setPlayback('loading');
    try {
      const request = audio.play();
      if (audio === meteredAudio && tracks.every(t => t.isOnline || new URL(t.src, location.href).origin === location.origin)) meter.enable();
      await request;
      if (token === playToken) onPlaying();
    } catch (error) {
      if (token !== playToken) return;
      if (error.name === 'AbortError') setPlayback('paused');
      else markFailure();
    }
  }

  function pauseCurrent() {
    playToken++;
    audio.pause();
    setPlayback('paused');
    persist();
  }

  function togglePlay() {
    if (playRequested()) pauseCurrent();
    else void playCurrent();
  }

  function seekToSeconds(sec, autoPlay = false) {
    // Seeking exactly to the end of a FLAC stream can trigger a decoder error.
    // Dispatch the normal end action, or leave a paused track ready to replay.
    const end = duration();
    if (end && sec >= end && playRequested()) {
      handleEnd();
      return;
    }
    const next = clamp(sec, 0, end ? Math.max(0, end - 0.25) : Infinity);
    if (loadedTrackSrc === currentTrack().src && audio.readyState >= 1 && playback !== 'failed') {
      audio.currentTime = next;
      pending = null;
    } else pending = next;
    updateBuffer();
    updateProgressUI();
    follow(true);
    refreshSelection();
    persist();
    if (autoPlay) void playCurrent();
  }

  function selectTrack(nextIndex, { autoPlay = true, recordHistory = true } = {}) {
    const normalized = ((nextIndex % tracks.length) + tracks.length) % tracks.length;
    if (recordHistory && normalized !== currentIndex) {
      shuffleHistory.push(currentIndex);
      if (shuffleHistory.length > 32) shuffleHistory.shift();
    }
    playToken++;
    audio.pause();
    scrubbing = false;
    pending = 0;
    loadedTrackSrc = '';
    currentIndex = normalized;
    if (timer === -1) setTimer(0);
    notify('');
    if (autoPlay) void playCurrent();
    else setPlayback('paused');
    if (libraryReady) void loadLyricsForCurrentTrack();
    displayTrack();
    revealSelection();
    persist();
  }
  function queue() {
    const indices = tracks.map((_, i) => i);
    if (!favoritesOnly) return indices;
    const liked = indices.filter(i => favorites.has(tracks[i].id));
    return liked.length ? liked : indices;
  }

  function nextShuffleIndex() {
    const list = queue();
    if (list.length === 1) return list[0];
    shuffleBag = shuffleBag.filter(idx => list.includes(idx) && idx !== currentIndex);
    if (!shuffleBag.length) {
      shuffleBag = list.filter(idx => idx !== currentIndex);
      for (let i = shuffleBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffleBag[i], shuffleBag[j]] = [shuffleBag[j], shuffleBag[i]];
      }
    }
    return shuffleBag.pop();
  }

  function stepNext(autoPlay = true) {
    if (mode === 'shuffle') {
      selectTrack(nextShuffleIndex(), { autoPlay, recordHistory: true });
    } else {
      const list = queue();
      selectTrack(list[(list.indexOf(currentIndex) + 1) % list.length], { autoPlay, recordHistory: false });
    }
  }

  function stepPrev(autoPlay = true) {
    if (mode === 'shuffle' && shuffleHistory.length) {
      const prevIdx = shuffleHistory.pop();
      selectTrack(prevIdx, { autoPlay, recordHistory: false });
    } else if (mode === 'shuffle') {
      selectTrack(nextShuffleIndex(), { autoPlay, recordHistory: false });
    } else {
      const list = queue();
      const i = Math.max(0, list.indexOf(currentIndex));
      selectTrack(list[(i + list.length - 1) % list.length], { autoPlay, recordHistory: false });
    }
  }

  function setMode(nextMode) {
    if (!MODES.some(m => m.id === nextMode)) return;
    mode = nextMode;
    shuffleBag = [];
    persist();
    displayMode();
  }

  function cycleMode() {
    const idx = MODES.findIndex(m => m.id === mode);
    setMode(MODES[(idx + 1) % MODES.length].id);
  }

  function updateTimer() {
    const seconds = timer > 0 ? Math.ceil((timer - Date.now()) / 1000) : 0;
    if (timer > 0 && seconds <= 0) {
      finishTimer();
      return;
    }
    control('timer').querySelector('span').textContent = timer === -1 ? '本曲' : timer ? formatTime(seconds) : '';
    control('timer').classList.toggle('armed', !!timer);
    $('.mc-sleep-status').textContent = timer === -1 ? '这首歌结束后暂停'
      : timer ? `将在 ${formatTime(seconds)} 后暂停` : '选择自动暂停的时间';
  }

  function setTimer(minutes) {
    clearInterval(timerId);
    timer = minutes > 0 ? Date.now() + minutes * 60000 : minutes;
    if (timer > 0) timerId = setInterval(updateTimer, 1000);
    updateTimer();
  }

  function finishTimer() {
    setTimer(0);
    pauseCurrent();
    notify('定时已结束，音乐已暂停');
  }

  function setLyricStyle() {
    root.style.setProperty('--lyric-size', size + 'px');
    root.dataset.words = String(byWord);
    control('words').setAttribute('aria-pressed', String(byWord));
    control('words').title = byWord ? '切换为逐句高亮' : '开启逐字高亮';
    if (lines.length) {
      setActiveLine(activeLine);
      syncLyrics(position());
    }
    measureLyrics();
  }

  function fillSheet() {
    const track = currentTrack();
    $('.mc-credit-title').textContent = `${track.title} · ${track.artist}`;
    const source = $('.mc-source');
    source.hidden = !track.pageUrl;
    if (track.pageUrl) {
      source.href = track.pageUrl;
      source.textContent = `在 ${track.platform || 'Audius'} 打开 ↗`;
    }
    else source.removeAttribute('href');
    $('.mc-credits').textContent = credits.join('\n');
    $('#mc-type-size').value = size;
    $('.mc-size-label').textContent = size + ' px';
    $('.mc-size-sample').textContent = lines.find(item => !item.intro)?.text || track.title;
    $('[data-shift="0"]').textContent = (offset() > 0 ? '+' : '') + offset().toFixed(1) + ' 秒';
    $('[data-shift="-1"]').disabled = offset() <= -10;
    $('[data-shift="1"]').disabled = offset() >= 10;
    $('.mc-timing-note').textContent = !lines.length ? '这首歌暂无歌词。' : lines.some(line => line.words)
      ? '优先使用歌词文件中的逐字时间。' : '此曲为逐句时间轴，逐字高亮按句长估算。';
    updateTimer();
  }

  function openSheet(kind) {
    $('#mc-dialog-title').textContent = { timer: '睡眠定时', info: '歌曲详情', tune: '歌词设置', search: '在线找歌' }[kind];
    for (const section of $$('[data-sheet]')) section.hidden = section.dataset.sheet !== kind;
    fillSheet();
    sheet.showModal();
    if (kind === 'search') $('.mc-search-form input').focus();
  }

  function chooseView(view) {
    if (view === 'lyrics') setLyricsWing(true);
    else {
      if (favoritesOnly !== (view === 'favorites')) shuffleHistory.length = shuffleBag.length = 0;
      favoritesOnly = view === 'favorites';
      refreshSelection();
      if (mobile.matches || immersive) setLyricsWing(false);
      else layout();
    }
  }

  setupMusicSearch(sheet, formatTime, track => {
    chooseView('all');
    let index = tracks.findIndex(item => item.id === track.id);
    // A new selection may have refreshed an expired signed link.
    const refreshed = index >= 0 && tracks[index].src !== track.audioUrl;
    if (index < 0 || refreshed) {
      if (index < 0) index = tracks.length;
      tracks[index] = { ...track, src: track.audioUrl, lrc: '', disc: DISC_KEYS[index % DISC_KEYS.length] };
      shuffleBag.length = 0;
      renderPlaylist();
    }
    if (index !== currentIndex || refreshed) selectTrack(index);
    else if (!playRequested()) void playCurrent();
  });

  function toggleMute() {
    if (!volume) {
      volume = 0.75;
      muted = false;
    } else muted = !muted;
    displayVolume();
    persist();
  }

  function toggleFocus() {
    immersive = !immersive;
    layout();
    control('focus').focus({ preventScroll: true });
  }

  root.addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (!btn) return;
    const { action, minutes, shift, index, line } = btn.dataset;
    const restoreFocus = event.detail === 0;
    if (minutes !== undefined) {
      setTimer(Number(minutes));
      sheet.close();
    } else if (shift !== undefined) {
      offsets[currentTrack().id] = shift === '0' ? 0 : clamp(Math.round(offset() * 10) + Number(shift), -100, 100);
      fillSheet();
      syncLyrics(position());
      follow(true);
      persist();
    } else if (index !== undefined) {
      if (Number(index) !== currentIndex) selectTrack(Number(index));
      else if (!playRequested()) void playCurrent();
    } else if (line !== undefined && lines[line]) {
      const item = lines[line];
      seekToSeconds(item.intro ? 0 : item.time + offset(), true);
    } else if (action === 'to-mini') setStage('mini', { restoreFocus });
    else if (action === 'to-disc') setStage('disc', { restoreFocus });
    else if (action === 'to-panel') setStage('panel', { restoreFocus });
    else if (action === 'lyrics') {
      if (stage === 'mini') setStage('panel', { withLyrics: true });
      else chooseView('lyrics');
      if (restoreFocus) control('words').focus({ preventScroll: true });
    } else if (action === 'all' || action === 'favorites') chooseView(action);
    else if (action === 'close-lyrics') {
      setLyricsWing(false);
      if (restoreFocus) panelEl.querySelector('.mc-lyrics-bar').focus({ preventScroll: true });
    } else if (action === 'toggle') togglePlay();
    else if (action === 'prev') stepPrev();
    else if (action === 'next') stepNext();
    else if (action === 'cycle-mode') cycleMode();
    else if (action === 'mute') toggleMute();
    else if (action === 'follow') follow(true);
    else if (action === 'retry') void playCurrent();
    else if (action === 'dismiss') notify('');
    else if (action === 'focus' || action === 'exit-focus') toggleFocus();
    else if (action === 'words') {
      byWord = !byWord;
      setLyricStyle();
      persist();
    } else if (action === 'like') {
      const id = currentTrack().id;
      if (favorites.has(id)) favorites.delete(id);
      else favorites.add(id);
      if (favoritesOnly) shuffleHistory.length = shuffleBag.length = 0;
      refreshSelection();
      persist();
    } else if (action === 'info' || action === 'tune' || action === 'timer' || action === 'search') openSheet(action);
    else if (action === 'done') sheet.close();
  });

  $('#mc-type-size').addEventListener('input', event => {
    size = Number(event.target.value);
    setLyricStyle();
    fillSheet();
    persist();
  });
  volumeRange.addEventListener('input', () => {
    muted = false;
    volume = Number(volumeRange.value) / 100;
    displayVolume();
    persist();
  });

  root.addEventListener('keydown', event => {
    if (sheet.open || event.ctrlKey || event.altKey || event.metaKey) return;
    const { key, target } = event;
    const box = target.closest('[role="listbox"]');
    if (key === 'Escape') {
      if (immersive) toggleFocus();
      else if (lyricsWingOpen) {
        setLyricsWing(false);
        (mobile.matches ? control(favoritesOnly ? 'favorites' : 'all') : panelEl.querySelector('.mc-lyrics-bar')).focus({ preventScroll: true });
      } else if (stage !== 'disc') setStage(stage === 'panel' ? 'mini' : 'disc', { restoreFocus: true });
      else return;
    } else if (target.matches('input')) return;
    else if (box && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) {
      const items = [...box.querySelectorAll('[role="option"]:not([hidden])')];
      const next = key === 'Home' ? 0 : key === 'End' ? items.length - 1
        : clamp(items.indexOf(target) + (key === 'ArrowDown' ? 1 : -1), 0, items.length - 1);
      if (box === wingScrollEl) follow(false);
      for (const item of items) item.tabIndex = item === items[next] ? 0 : -1;
      items[next]?.focus();
    } else if (key.toLowerCase() === 'k') togglePlay();
    else if (key.toLowerCase() === 'p') stepPrev();
    else if (key.toLowerCase() === 'n') stepNext();
    else if (key.toLowerCase() === 'm') toggleMute();
    else if (key.toLowerCase() === 'j') seekToSeconds(position() - 5);
    else if (key.toLowerCase() === 'l') seekToSeconds(position() + 5);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });

  // Keep browsing independent of the live playhead until the user returns.
  for (const type of ['wheel', 'touchmove']) {
    wingScrollEl.addEventListener(type, () => {
      if (wingScrollEl.scrollHeight > wingScrollEl.clientHeight) follow(false);
    }, { passive: true });
  }
  wingScrollEl.addEventListener('pointerdown', e => {
    if (e.target === wingScrollEl && e.offsetX >= wingScrollEl.clientWidth) follow(false);
  });
  let swipe = null;
  library.addEventListener('touchstart', e => {
    swipe = mobile.matches && !immersive && e.touches.length === 1 ? e.touches[0] : null;
  }, { passive: true });
  library.addEventListener('touchend', e => {
    if (!swipe) return;
    const dx = e.changedTouches[0].clientX - swipe.clientX;
    const dy = e.changedTouches[0].clientY - swipe.clientY;
    swipe = null;
    if (Math.abs(dx) < 48 || Math.abs(dx) <= Math.abs(dy) * 1.5) return;
    suppressClickUntil = performance.now() + 300;
    chooseView(dx < 0 ? 'lyrics' : favoritesOnly ? 'favorites' : 'all');
  }, { passive: true });
  library.addEventListener('touchcancel', () => { swipe = null; });

  function showPreview(ratio) {
    seekTip.style.left = `${clamp(ratio, 0.09, 0.91) * 100}%`;
    seekTip.textContent = formatTime(ratio * duration());
    seekTip.hidden = false;
  }
  xpRangeEl.addEventListener('pointermove', event => {
    if (!scrubbing) showPreview(clamp(event.offsetX / xpRangeEl.clientWidth, 0, 1));
  });
  xpRangeEl.addEventListener('pointerleave', () => { if (!scrubbing) seekTip.hidden = true; });
  xpRangeEl.addEventListener('pointercancel', () => {
    scrubbing = false;
    seekTip.hidden = true;
    updateProgressUI();
  });
  xpRangeEl.addEventListener('input', () => {
    scrubbing = true;
    const ratio = Number(xpRangeEl.value) / 1000;
    showPreview(ratio);
    updateProgressUI(ratio);
  });
  xpRangeEl.addEventListener('change', () => {
    scrubbing = false;
    seekTip.hidden = true;
    seekToSeconds(Number(xpRangeEl.value) / 1000 * duration());
  });
  // ---------- Unified Pointer Drag-Anywhere Controller ----------
  let dragState = null;
  let suppressClickUntil = 0;

  window.addEventListener('dragstart', event => {
    if (dragState) event.preventDefault();
  }, true);

  root.addEventListener('pointerdown', event => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target || immersive || !event.isPrimary || sheet.open) return;
    if (target.closest('input, label, .mc-library, .mc-wing-scroll, .mc-notice, button:not(.mc-jukebox-turntable):not(.mc-mini-lead)')) return;

    const rect = root.getBoundingClientRect();
    dragState = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      width: rect.width,
      height: rect.height,
      moved: false,
      lastLeft: rect.left,
      lastTop: rect.top,
    };
  });

  window.addEventListener('pointermove', event => {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    const dx = event.clientX - dragState.startX;
    const dy = event.clientY - dragState.startY;

    if (!dragState.moved) {
      if (Math.hypot(dx, dy) <= 5) return;
      dragState.moved = true;
      root.classList.add('is-dragging');
    }

    if (event.cancelable) event.preventDefault();
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    const pad = edgePad();
    const nextLeft = Math.min(Math.max(pad, event.clientX - dragState.offsetX), Math.max(pad, vw - dragState.width - pad));
    const nextTop = Math.min(Math.max(pad, event.clientY - dragState.offsetY), Math.max(pad, vh - dragState.height - pad));

    dragState.lastLeft = nextLeft;
    dragState.lastTop = nextTop;
    positionPlayer(nextLeft, nextTop, dragState.width);
    root.dataset.customPos = 'true';
    root.dataset.hSide = nextLeft + dragState.width / 2 <= vw / 2 ? 'left' : 'right';
    root.dataset.vSide = nextTop + dragState.height / 2 <= vh / 2 ? 'top' : 'bottom';
  }, { passive: false });

  function finishDrag(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    const wasMoved = dragState.moved;
    const { lastLeft, lastTop, width, height } = dragState;
    dragState = null;
    root.classList.remove('is-dragging');
    if (wasMoved) {
      suppressClickUntil = performance.now() + 260;
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const vh = document.documentElement.clientHeight || window.innerHeight;
      const hSide = (lastLeft + width / 2 <= vw / 2) ? 'left' : 'right';
      const vSide = (lastTop + height / 2 <= vh / 2) ? 'top' : 'bottom';
      anchor = {
        h: hSide,
        x: Math.round(hSide === 'left' ? lastLeft : Math.max(edgePad(), vw - (lastLeft + width))),
        v: vSide,
        y: Math.round(vSide === 'top' ? lastTop : Math.max(edgePad(), vh - (lastTop + height))),
      };
      root.dataset.hSide = hSide;
      root.dataset.vSide = vSide;
      persist();
    }
  }

  window.addEventListener('pointerup', finishDrag);
  window.addEventListener('pointercancel', finishDrag);

  root.addEventListener('click', event => {
    if (performance.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopImmediatePropagation();
      suppressClickUntil = 0;
    }
  }, true);


  window.addEventListener('resize', layout, { passive: true });
  window.addEventListener('pagehide', persist);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) persist();
    else {
      updateTimer();
      updateProgressUI();
      measureLyrics();
    }
    updateLoop();
  });

  function onAudio(event, handler) {
    for (const output of [meteredAudio, nativeAudio]) {
      output.addEventListener(event, () => {
        if (output === audio) handler();
      });
    }
  }
  onAudio('loadedmetadata', () => {
    if (loadedTrackSrc !== currentTrack().src || !Number.isFinite(audio.duration)) return;
    currentTrack().duration = audio.duration;
    if (pending !== null) {
      if (pending > 0) audio.currentTime = Math.min(pending, Math.max(0, audio.duration - 0.25));
      pending = null;
    }
    refreshSelection();
    updateProgressUI();
  });
  onAudio('timeupdate', () => {
    if (!scrubbing) updateProgressUI();
    if (playback === 'playing' && Date.now() - lastSave >= 5000) persist();
    if (timer > 0 && Date.now() >= timer) finishTimer();
  });
  for (const event of ['progress', 'loadedmetadata', 'loadeddata', 'seeking', 'seeked', 'canplay']) {
    onAudio(event, updateBuffer);
  }
  function onWaiting() {
    if (audio.paused || audio.ended || !playRequested()) return;
    if (playback === 'playing') setPlayback('buffering');
    else updateBuffer();
  }
  onAudio('waiting', onWaiting);
  onAudio('stalled', () => {
    // The network may stall while the decoder still has enough audio.
    if (audio.readyState < audio.HAVE_FUTURE_DATA) onWaiting();
  });
  function onPlaying() {
    if (audio.paused || !isWaiting() || audio.readyState < audio.HAVE_FUTURE_DATA) return;
    setPlayback('playing');
  }
  onAudio('playing', onPlaying);
  onAudio('pause', () => {
    if (audio.ended || !audio.paused || !playRequested()) return;
    setPlayback('paused');
    persist();
  });
  onAudio('error', () => {
    if (!audio.error) return;
    // A speculative load can fail offline. Retry on the user's first Play.
    if (warming) { warming = false; loadedTrackSrc = ''; return; }
    markFailure();
  });
  onAudio('ended', handleEnd);
  function handleEnd() {
    follow(true);
    if (timer === -1 || (timer > 0 && Date.now() >= timer)) {
      audio.currentTime = 0;
      finishTimer();
    } else if (mode === 'single') {
      audio.currentTime = 0;
      void playCurrent();
    } else stepNext();
  }

  renderPlaylist();
  setLyricStyle();
  displayTrack();
  displayMode();
  displayVolume();
  setPlayback('paused');
  setStage('disc');

  // A closed record needs only the saved song title and artwork. Keep live
  // playlist and lyric overrides, but fetch them only when the player opens.
  function prepareLibrary() {
    if (libraryReady) return;
    libraryReady = true;
    void loadLyricsForCurrentTrack();
    if (location.protocol === 'file:') return;
    fetch('navigation/music-playlist.json')
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        const fresh = normalizeTracks(data?.tracks);
        if (!fresh.length || JSON.stringify(data.tracks) === JSON.stringify(defaultPlaylist.tracks)) return;
        // A listener might have already played a search result while this request was pending.
        fresh.push(...tracks.filter(track => track.isOnline));
        const active = currentTrack();
        const idx = fresh.findIndex(t => t.src === active.src);
        tracks = fresh;
        shuffleHistory.length = shuffleBag.length = 0;
        currentIndex = Math.max(idx, 0);
        renderPlaylist();
        if (idx < 0) selectTrack(0, { autoPlay: !audio.paused, recordHistory: false });
        else {
          if (Number.isFinite(audio.duration)) currentTrack().duration = audio.duration;
          void loadLyricsForCurrentTrack();
          displayTrack();
        }
      })
      .catch(() => {});
  }

  return {
    element: root, get audio() { return audio; }, play: playCurrent, pause: pauseCurrent, next: () => stepNext(true),
    prev: () => stepPrev(true), setMode, setStage, setLyricsWing,
  };
}
