// One ambience per scene. Unlock only on a gesture in the search area, keeping
// the initial page silent and all four audio files off the critical path.
export const PRE_SWITCH_FADE = 4.5;
const FADE_IN = 4;
const QUICK_FADE = .4;
const MAX_GAIN = .84;
const VOLUME_STEP = .1;
const DEFAULT_VOLUME = .5;

export function mountSearchSound(stage, status) {
  const muteKey = 'li-search-muted';
  const volumeKey = 'li-search-volume';
  const group = document.createElement('div');
  group.className = 'search-sound-group';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', '场景环境音');

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'search-sound';
  button.innerHTML = `<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
    <path fill="currentColor" d="M1 6h3l4-4v12l-4-4H1z"/>
    <path fill="none" stroke="currentColor" stroke-width="1.5" d="M10 5q3 3 0 6M12 3q5 5 0 10"/></svg><span>环境音</span>`;

  const down = document.createElement('button');
  down.type = 'button';
  down.className = 'search-sound-step';
  down.dataset.step = '-1';
  down.setAttribute('aria-label', '降低环境音音量');
  down.title = '降低环境音音量';
  down.innerHTML = '<svg viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path fill="currentColor" d="M1 4h8v2H1z"/></svg>';

  const levelNode = document.createElement('span');
  levelNode.className = 'search-sound-level';

  const up = document.createElement('button');
  up.type = 'button';
  up.className = 'search-sound-step';
  up.dataset.step = '1';
  up.setAttribute('aria-label', '增加环境音音量');
  up.title = '增加环境音音量';
  up.innerHTML = '<svg viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path fill="currentColor" d="M4 1h2v3h3v2H6v3H4V6H1V4h3z"/></svg>';

  group.append(button, down, levelNode, up);
  status.lastElementChild.before(group);

  const buffers = new Map();
  let context, track, scene, visible = false, muted = false;
  let volume = DEFAULT_VOLUME;
  let remainingTime = () => Infinity;
  let player;
  try {
    muted = localStorage.getItem(muteKey) === 'true';
    const raw = localStorage.getItem(volumeKey);
    if (raw !== null) {
      const saved = Number(raw);
      if (Number.isFinite(saved)) volume = Math.round(Math.min(1, Math.max(0, saved)) * 10) / 10;
    }
  } catch {}
  if (!volume) muted = true;

  const targetGain = () => volume * MAX_GAIN;
  function persist() {
    try {
      localStorage.setItem(muteKey, String(muted));
      localStorage.setItem(volumeKey, String(volume));
    } catch {}
  }

  function updateControls() {
    const on = !!context && !muted && volume > 0;
    const percent = Math.round(volume * 100);
    group.toggleAttribute('data-active', on);
    button.setAttribute('aria-pressed', String(on));
    button.toggleAttribute('data-low', volume > 0 && volume <= .4);
    button.setAttribute('aria-label', on ? `关闭场景环境音（当前音量 ${percent}%）` : '开启场景环境音');
    button.title = on ? `关闭场景环境音（音量 ${percent}%，播放音乐时自动暂停）` : '开启场景环境音';
    levelNode.textContent = `${percent}%`;
    down.disabled = volume <= 0;
    up.disabled = on && volume >= 1;
  }

  function fadeOut() {
    if (!track) return;
    const { source, gain } = track;
    track = null;
    if (!source) return; // A different scene won the race while loading.
    const now = context.currentTime;
    const level = gain.gain.value;
    const duration = level <= .008 ? .04 : QUICK_FADE;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(level, now);
    gain.gain.linearRampToValueAtTime(0, now + duration);
    source.stop(now + duration + .02);
  }

  function fadeBeforeSwitch(remaining) {
    if (!track?.source || track.preSwitching) return;
    const { gain } = track;
    const now = context.currentTime;
    const duration = Math.max(.25, remaining);
    const level = gain.gain.value;
    track.preSwitching = true;
    track.fadeOutStart = now;
    track.fadeOutEnd = now + duration;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(level, now);
    gain.gain.linearRampToValueAtTime(0, track.fadeOutEnd);
  }

  function holdScene() {
    if (!track?.source || !track.preSwitching) return;
    const { gain } = track;
    const now = context.currentTime;
    const level = gain.gain.value;
    track.preSwitching = false;
    track.fadeOutStart = track.fadeOutEnd = 0;
    track.fadeInEnd = now + .8;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(level, now);
    gain.gain.linearRampToValueAtTime(targetGain(), track.fadeInEnd);
  }

  function applyVolume() {
    if (!track?.source || !context) return;
    const { gain } = track;
    const now = context.currentTime;
    const target = targetGain();
    const current = gain.gain.value;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(current, now);
    if (track.preSwitching) {
      const left = track.fadeOutEnd - now;
      if (left <= .15) {
        gain.gain.linearRampToValueAtTime(0, Math.max(now + .05, track.fadeOutEnd));
      } else {
        const total = Math.max(.25, track.fadeOutEnd - track.fadeOutStart);
        const nextLevel = target * Math.max(0, Math.min(1, (left - .12) / total));
        gain.gain.linearRampToValueAtTime(nextLevel, now + .12);
        gain.gain.linearRampToValueAtTime(0, track.fadeOutEnd);
      }
    } else if (now < track.fadeInEnd) {
      gain.gain.linearRampToValueAtTime(target, Math.max(now + .12, track.fadeInEnd));
    } else {
      gain.gain.linearRampToValueAtTime(target, now + .12);
    }
  }

  async function sync() {
    const playing = player?.matches('[data-playing="true"],[data-waiting="true"]');
    if (!context || muted || !volume || !visible || !scene || playing) return fadeOut();
    if (track?.name === scene) return;
    fadeOut();
    const next = track = {
      name: scene, source: null, gain: null,
      fadeInEnd: 0, fadeOutStart: 0, fadeOutEnd: 0, preSwitching: false,
    };
    try {
      if (!buffers.has(scene)) {
        const url = new URL(`../assets/scenes/audio/${scene}.mp3`, import.meta.url);
        buffers.set(scene, fetch(url).then(r => {
          if (!r.ok) throw new Error('Scene audio unavailable');
          return r.arrayBuffer();
        }).then(data => context.decodeAudioData(data)));
      }
      const buffer = await buffers.get(scene);
      if (track !== next) return;
      const source = next.source = context.createBufferSource();
      const gain = next.gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain).connect(context.destination);
      const now = context.currentTime;
      const target = targetGain();
      const rem = remainingTime();
      gain.gain.setValueAtTime(0, now);
      if (rem <= PRE_SWITCH_FADE) {
        const window = Math.max(.5, rem);
        const rise = window * .35;
        const peak = target * Math.min(1, window / PRE_SWITCH_FADE) * .65;
        next.preSwitching = true;
        next.fadeInEnd = now + rise;
        next.fadeOutStart = now + rise;
        next.fadeOutEnd = now + window;
        gain.gain.linearRampToValueAtTime(peak, now + rise);
        gain.gain.linearRampToValueAtTime(0, now + window);
      } else {
        // Slowly increase volume up to the target level and maintain it until pre-switch fade-out.
        const fadeIn = Math.min(FADE_IN, Math.max(1.2, rem - PRE_SWITCH_FADE));
        next.fadeInEnd = now + fadeIn;
        gain.gain.linearRampToValueAtTime(target, next.fadeInEnd);
      }
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        if (track === next) track = null;
      };
      source.start();
    } catch {
      buffers.delete(next.name);
      if (track === next) { track = null; button.title = '环境音暂时不可用'; }
    }
  }

  function unlock(waitForScene = false) {
    if (muted || !volume) return;
    try {
      context ??= new (window.AudioContext || window.webkitAudioContext)();
      if (context.state !== 'running') context.resume().catch(() => {});
      updateControls();
      if (!waitForScene) sync();
    } catch { group.hidden = true; }
  }

  function adjustVolume(delta) {
    const wasOn = !!context && !muted && volume > 0;
    const nextVolume = Math.round(Math.min(1, Math.max(0, volume + delta * VOLUME_STEP)) * 10) / 10;
    if (delta > 0) {
      volume = muted && volume > 0 && !wasOn ? Math.min(1, nextVolume) : nextVolume;
      if (!volume) volume = VOLUME_STEP;
      muted = false;
      persist();
      if (!context || !track) unlock();
      else { updateControls(); applyVolume(); sync(); }
    } else {
      volume = nextVolume;
      if (!volume) {
        muted = true;
        persist();
        updateControls();
        fadeOut();
      } else {
        persist();
        if (!muted && !context) unlock();
        else { updateControls(); applyVolume(); }
      }
    }
  }

  button.addEventListener('click', () => {
    const on = !!context && !muted && volume > 0;
    if (on) {
      muted = true;
      persist();
      updateControls();
      fadeOut();
    } else {
      if (!volume) volume = DEFAULT_VOLUME;
      muted = false;
      persist();
      unlock();
    }
  });
  down.addEventListener('click', () => adjustVolume(-1));
  up.addEventListener('click', () => adjustVolume(1));

  function gesture(event) {
    if (group.contains(event.target) || !event.target.closest('.site-search,.search-observatory')) return;
    // A label click precedes the radio change. Unlock now, but let show()
    // choose the clip once the newly requested scene is displayed.
    if (context?.state !== 'running' || !track) unlock(!!event.target.closest('.search-engines label'));
  }
  stage.addEventListener('click', gesture, true);
  stage.addEventListener('keydown', gesture);
  stage.addEventListener('pointerup', event => {
    if (event.target.matches('.search-observatory')) gesture(event);
  });
  // The jukebox mounts after the search on a craft-first visit.
  queueMicrotask(() => {
    player = stage.closest('#flat-home').querySelector('.mc-jukebox');
    if (player) new MutationObserver(sync).observe(player, {
      attributes: true, attributeFilter: ['data-playing', 'data-waiting'],
    });
  });
  updateControls();
  return {
    show(name) { scene = name; fadeOut(); sync(); },
    visibility(value) { visible = value; sync(); },
    timing(fn) { remainingTime = fn; },
    fadeBeforeSwitch,
    holdScene,
  };
}
