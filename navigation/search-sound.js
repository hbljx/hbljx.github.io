// One ambience per scene. Unlock only on a gesture in the search area, keeping
// the initial page silent and all four audio files off the critical path.
export function mountSearchSound(stage, status) {
  const key = 'li-search-muted';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'search-sound';
  button.innerHTML = `<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
    <path fill="currentColor" d="M1 6h3l4-4v12l-4-4H1z"/>
    <path fill="none" stroke="currentColor" stroke-width="1.5" d="M10 5q3 3 0 6M12 3q5 5 0 10"/></svg><span>环境音</span>`;
  status.lastElementChild.before(button);
  const buffers = new Map();
  let context, track, scene, visible = false, muted = false;
  let player;
  try { muted = localStorage.getItem(key) === 'true'; } catch {}

  function updateButton() {
    const on = !!context && !muted;
    button.setAttribute('aria-pressed', String(on));
    button.setAttribute('aria-label', on ? '关闭场景环境音' : '开启场景环境音');
    button.title = on ? '关闭场景环境音（播放音乐时自动暂停）' : '开启场景环境音';
  }
  function fadeOut() {
    if (!track) return;
    const { source, gain } = track;
    track = null;
    if (!source) return; // A different scene won the race while loading.
    const now = context.currentTime;
    const level = gain.gain.value;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(level, now);
    gain.gain.linearRampToValueAtTime(0, now + .38);
    source.stop(now + .4);
  }
  async function sync() {
    const playing = player?.matches('[data-playing="true"],[data-waiting="true"]');
    if (!context || muted || !visible || !scene || playing) return fadeOut();
    if (track?.name === scene) return;
    fadeOut();
    const next = track = { name: scene };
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
      source.connect(gain).connect(context.destination);
      // Files have natural intro/outro fades. Also ramp interrupted transitions.
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(.42, context.currentTime + .48);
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
    if (muted) return;
    try {
      context ??= new (window.AudioContext || window.webkitAudioContext)();
      if (context.state !== 'running') context.resume().catch(() => {});
      updateButton();
      if (!waitForScene) sync();
    } catch { button.hidden = true; }
  }
  button.addEventListener('click', () => {
    muted = !!context && !muted;
    try { localStorage.setItem(key, String(muted)); } catch {}
    if (!muted) unlock();
    else { updateButton(); fadeOut(); }
  });
  function gesture(event) {
    if (button.contains(event.target) || !event.target.closest('.site-search,.search-observatory')) return;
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
  updateButton();
  return {
    show(name) { scene = name; fadeOut(); sync(); },
    visibility(value) { visible = value; sync(); },
  };
}
