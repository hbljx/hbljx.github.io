import { PRE_SWITCH_FADE } from './search-sound.js';

const ROTATION_KEY = 'li-search-effect-rotation.v1';
const EFFECT_DURATION = 30;
const PRELOAD_AT = EFFECT_DURATION / 2;
const FADE_OUT_AT = EFFECT_DURATION - PRE_SWITCH_FADE;
const THEME_DURATION = .64;
const LAUNCH_DURATION = 1.35;

// Load one miniature at a time, with a matching poster for browsers without WebGL2.
const EFFECTS = {
  a: { name: 'beijing', load: () => import('./seasons/beijing.js') },
  b: { name: 'washington', load: () => import('./seasons/washington.js') },
  c: { name: 'castle', load: () => import('./seasons/castle.js') },
  d: { name: 'rain', load: () => import('./search-effect-rain.js') },
};
const EFFECT_IDS = Object.keys(EFFECTS);
const ENGINES = {
  baidu: { color: [70, 240, 166], effect: 'a' },
  bing: { color: [77, 166, 255], effect: 'b' },
  google: { color: [187, 130, 255], effect: 'c' },
  yuanbao: { color: [255, 162, 76], effect: 'd' },
};
const lerp = (from, to, t) => from + (to - from) * t;
const settle = (from, to, amount) => Math.abs(from - to) < .003 ? to : lerp(from, to, amount);

function initialEffect() {
  let last;
  let remaining = [];
  try {
    const saved = JSON.parse(localStorage.getItem(ROTATION_KEY));
    if (EFFECT_IDS.includes(saved?.last)) last = saved.last;
    if (Array.isArray(saved?.remaining) && saved.remaining.length < EFFECT_IDS.length &&
        new Set(saved.remaining).size === saved.remaining.length &&
        saved.remaining.every(id => EFFECT_IDS.includes(id) && id !== last)) {
      remaining = saved.remaining;
    }
  } catch {
    // A blocked or unavailable store still allows a fresh random effect.
  }
  if (!remaining.length) {
    remaining = EFFECT_IDS.slice();
    for (let index = remaining.length - 1; index > 0; index--) {
      const swap = Math.floor(Math.random() * (index + 1));
      [remaining[index], remaining[swap]] = [remaining[swap], remaining[index]];
    }
    // Complete each shuffled round and avoid a repeat across two rounds.
    if (remaining[0] === last) {
      const swap = 1 + Math.floor(Math.random() * (remaining.length - 1));
      [remaining[0], remaining[swap]] = [remaining[swap], remaining[0]];
    }
  }
  const choice = remaining.shift();
  try { localStorage.setItem(ROTATION_KEY, JSON.stringify({ last: choice, remaining })); } catch {}
  return choice;
}

export function mountSearchObservatory(environment, sound) {
  const stage = environment.closest('.hero-stage');
  const surface = environment.parentElement;
  const canvas = document.createElement('canvas');
  canvas.className = 'search-observatory';
  canvas.setAttribute('aria-hidden', 'true');
  environment.append(canvas);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const cover = stage?.querySelector('#hero-image');
  let selecting = false;
  const phase = {
    time: 0, focus: 0, signal: 0, charge: 0, switchPulse: 0, launch: null,
    reduced: reducedMotion.matches, compact: false,
  };
  const effects = new Map();
  let viewer, current, requestedId, visible = false, focused = false;
  let frameId = 0, idleTimer = 0, lastFrame = 0;
  let shownAt = null, elapsed = 0;
  let launchAt = -Infinity, launchCharge = 0, targetCharge = 0, signalTarget = 0;
  let engine = 'baidu', colorFrom = ENGINES.baidu.color, color = colorFrom;
  let themeAge = THEME_DURATION;

  // Reduced motion gives the model a separate spot outside the island map.
  // It still supports deliberate drag/zoom, without running an animation loop.
  let active = true, contextLost = false, generation = 0;
  const canDraw = () => active && !contextLost && !document.hidden && (visible || phase.reduced);
  function placeModel() {
    const parent = phase.reduced && stage ? stage : surface;
    if (environment.parentElement !== parent) parent.append(environment);
  }
  function updateTheme(t) {
    const progress = t * t * (3 - 2 * t);
    color = ENGINES[engine].color.map((c, i) => lerp(colorFrom[i], c, progress));
    phase.switchPulse = t < 1 ? Math.sin(Math.PI * t) : 0;
    stage?.style.setProperty('--search-energy', `rgb(${color.map(Math.round).join(',')})`);
  }
  // Count only visible time. The UI easing below caps long frames, but the
  // weather and rotation need the same real clock even on slower phones.
  function sceneTime() {
    return elapsed + (shownAt === null ? 0 : (performance.now() - shownAt) / 1000);
  }
  sound.timing?.(() => canDraw() && !phase.reduced && !requestedId && !canvas.hasAttribute('data-dragging')
    ? Math.max(0, EFFECT_DURATION - sceneTime())
    : Infinity);
  function draw(time = sceneTime()) {
    if (!current || !canDraw() || !canvas.width || !canvas.height) return;
    if (current.model) {
      phase.time = phase.reduced ? 0 : time;
      viewer.render(current.model, phase);
    }
    // First-frame shader compilation should not shorten the scene's turn.
    if (shownAt === null && !phase.reduced) shownAt = performance.now();
  }
  function stop() {
    elapsed = sceneTime();
    shownAt = null;
    cancelAnimationFrame(frameId);
    clearTimeout(idleTimer);
    frameId = idleTimer = lastFrame = 0;
  }

  function advanceScene() {
    const age = sceneTime();
    if (!current || requestedId || age < PRELOAD_AT) return age;
    const id = EFFECT_IDS[(EFFECT_IDS.indexOf(current.id) + 1) % EFFECT_IDS.length];
    if (!effects.has(id)) loadEffect(id);
    const next = effects.get(id);
    if (canvas.hasAttribute('data-dragging')) {
      sound.holdScene?.();
      return age;
    }
    if (next && age >= FADE_OUT_AT && age < EFFECT_DURATION) {
      sound.fadeBeforeSwitch?.(EFFECT_DURATION - age);
    }
    if (!next || age < EFFECT_DURATION) return age;
    showEffect(next);
    return 0;
  }

  function frame(now) {
    frameId = 0;
    if (!canDraw() || phase.reduced) { lastFrame = 0; return; }
    const delta = lastFrame ? Math.max(0, Math.min((now - lastFrame) / 1000, .09)) : 0;
    lastFrame = now;
    const time = advanceScene();
    const ease = 1 - Math.exp(-delta * 7);
    phase.focus = settle(phase.focus, Number(focused), ease);
    phase.signal = settle(phase.signal, signalTarget, 1 - Math.exp(-delta * (signalTarget > phase.signal ? 13 : 7)));
    signalTarget = Math.max(0, signalTarget - delta * 1.8);
    const launchAge = Math.max(0, (now - launchAt) / 1000);
    phase.launch = launchAge < LAUNCH_DURATION ? launchAge / LAUNCH_DURATION : null;
    const charge = phase.launch === null ? targetCharge : Math.max(launchCharge, targetCharge);
    phase.charge = settle(phase.charge, charge, ease);
    if (themeAge < THEME_DURATION) {
      themeAge = Math.min(THEME_DURATION, themeAge + delta);
      updateTheme(themeAge / THEME_DURATION);
    }
    draw(time);
    if (themeAge < THEME_DURATION || (current?.model && (phase.signal > 0 || signalTarget > 0 ||
        phase.launch !== null || phase.charge !== charge || phase.focus !== Number(focused)))) {
      frameId = requestAnimationFrame(frame);
    } else if (current?.model) {
      // Idle weather runs at a lower rate. Wake on time for the scene switch.
      const step = 1000 / (phase.compact ? 16 : 24);
      const delay = !requestedId && time < EFFECT_DURATION ? Math.min(step, Math.ceil((EFFECT_DURATION - time) * 1000)) : step;
      idleTimer = setTimeout(() => { idleTimer = 0; frame(performance.now()); }, delay);
    } else if (current && time < EFFECT_DURATION) {
      // Static posters only wake up to prepare, fade audio, and display the next scene.
      const wakeAt = time < PRELOAD_AT ? PRELOAD_AT : time < FADE_OUT_AT ? FADE_OUT_AT : EFFECT_DURATION;
      idleTimer = setTimeout(start, (wakeAt - time) * 1000);
    } else lastFrame = 0;
  }

  function start() {
    if (!canDraw()) return;
    if (phase.reduced) {
      themeAge = THEME_DURATION;
      updateTheme(1);
      phase.charge = targetCharge;
      phase.focus = Number(focused);
      signalTarget = phase.signal = 0;
      launchAt = -Infinity;
      phase.launch = null;
      draw();
    } else if (!frameId) {
      clearTimeout(idleTimer);
      idleTimer = 0;
      frameId = requestAnimationFrame(frame);
    }
  }

  function resize() {
    // The scroll transition scales the canvas down almost to zero. Its visual
    // bounds change without a ResizeObserver callback when scrolling back up.
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    // Avoid rendering twice the native resolution of an already large canvas.
    const density = Math.min(Math.max(devicePixelRatio || 1, viewer?.density ?? 1), 2, Math.max(1, 1600 / width));
    const w = Math.round(width * density), h = Math.round(height * density);
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    phase.compact = width < 400;
    draw();
  }
  new ResizeObserver(resize).observe(canvas);
  // Browser zoom and moving between displays can change only the pixel ratio.
  function watchDensity() {
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => {
      watchDensity();
      resize();
    }, { once: true });
  }
  watchDensity();
  const copy = stage?.querySelector('.hero-copy');
  if (copy) {
    const fitPortrait = new ResizeObserver(() => {
      if (!phase.reduced && copy.offsetHeight) environment.style.setProperty('--copy-top', copy.offsetTop + 'px');
    });
    fitPortrait.observe(stage);
    fitPortrait.observe(copy);
  }

  function suspend() {
    sound.visibility(false);
    environment.removeAttribute('data-effect-visible');
    viewer?.release();
    stop();
  }
  function resume() {
    sound.visibility(visible && canDraw());
    environment.toggleAttribute('data-effect-visible', canDraw());
    if (canDraw()) resize();
    startInitialEffect();
    start();
  }
  reducedMotion.addEventListener('change', () => {
    stop();
    viewer?.release();
    phase.reduced = reducedMotion.matches;
    placeModel();
    resume();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); else resume(); });
  window.addEventListener('li-style-change', event => {
    active = event.detail.style === 'craft';
    if (active) resume();
    else suspend();
  });
  window.addEventListener('pagehide', suspend);
  window.addEventListener('pageshow', resume);
  window.addEventListener('focus', () => { if (canDraw()) { resize(); start(); } });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    generation++;
    suspend();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    // Give Three.js and the reflection caches a chance to restore first.
    const restored = generation;
    requestAnimationFrame(() => {
      if (restored !== generation) return;
      contextLost = false;
      for (const [id, entry] of effects) if (!entry?.model) effects.delete(id);
      if (requestedId) requestEffect(requestedId);
      else if (current && !current.model) requestEffect(current.id);
      if (active) resume();
    });
  });
  updateTheme(1);
  placeModel();
  resume();

  async function loadEffect(id) {
    const started = generation;
    const effect = EFFECTS[id];
    effects.set(id, null); // A slow import must not start again on every frame.
    let model, poster;
    try {
      const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power' });
      if (!gl) throw new Error('WebGL2 unavailable');
      const [{ createViewer }, scene, seasons] = await Promise.all([
        import('./diorama.js'), effect.load(), effect.name === 'rain' ? null : import('./seasons/index.js'),
      ]);
      if (started !== generation) return;
      viewer ??= createViewer(canvas, gl, start);
      model = seasons ? seasons.createSeason(canvas, effect.name, scene.buildScene) : scene.createRainShop();
      if (current) await viewer.prepare(model);
    } catch {
      if (started !== generation) return;
      model = null;
      poster = new Image();
      poster.src = new URL(`../assets/scenes/search-${effect.name}.webp`, import.meta.url).href;
      await poster.decode().catch(() => {});
    }
    if (started !== generation) return;
    const entry = { id, model, poster };
    effects.set(id, entry);
    // A preload or a slow earlier click can finish after the latest selection.
    if (requestedId === id) showEffect(entry);
    start();
  }

  function requestEffect(id) {
    requestedId = id;
    if (contextLost) return;
    if (!effects.has(id)) loadEffect(id);
    else if (effects.get(id)) {
      showEffect(effects.get(id));
      start();
    }
  }

  function showEffect(entry) {
    const first = !current;
    requestedId = null;
    viewer?.release();
    current = entry;
    sound.show(EFFECTS[entry.id].name);
    elapsed = 0;
    shownAt = null;
    canvas.dataset.effect = environment.dataset.effect = entry.id;
    canvas.toggleAttribute('data-interactive', !!entry.model);
    canvas.style.background = entry.poster ? `url("${entry.poster.src}") center/contain no-repeat` : '';
    if (entry.poster) viewer?.clear();
    resize();
    if (first) environment.setAttribute('data-effect-ready', '');
  }

  // Serialize just the shuffle, not network requests, when tabs open together.
  function selectEffect() {
    selecting = false;
    if (canDraw() && !current && !requestedId) requestEffect(initialEffect());
  }
  // Give the cover priority over Three.js. Direct engine choices still load
  // immediately, and a deep link can skip the viewer until the hero is visible.
  function startInitialEffect() {
    if (selecting || current || requestedId || !canDraw() || (cover && !cover.complete)) return;
    selecting = true;
    if (navigator.locks) navigator.locks.request(ROTATION_KEY, selectEffect).catch(selectEffect);
    else selectEffect();
  }
  if (cover && !cover.complete) {
    cover.addEventListener('load', startInitialEffect, { once: true });
    cover.addEventListener('error', startInitialEffect, { once: true });
  }

  return {
    focus(value) { if (focused !== value) { focused = value; start(); } },
    input(value, burst = true) {
      const count = Array.from(value.trim()).length;
      targetCharge = Math.min(1, count / 18);
      if (burst && count) signalTarget = Math.max(signalTarget, .82);
      start();
    },
    engine(id, fromUser = true) {
      if (!Object.hasOwn(ENGINES, id)) return;
      canvas.dataset.engine = engine = id;
      if (active && fromUser) requestEffect(ENGINES[id].effect);
      colorFrom = color;
      themeAge = fromUser && !phase.reduced ? 0 : THEME_DURATION;
      if (themeAge === THEME_DURATION) { updateTheme(1); draw(); }
      else { updateTheme(0); signalTarget = Math.max(signalTarget, .62); start(); }
    },
    launch() { launchCharge = Math.max(phase.charge, targetCharge); launchAt = performance.now(); start(); },
    visibility(value) {
      if (visible === value) return;
      visible = value;
      if (canDraw()) resume();
      else suspend();
    },
    stop,
  };
}
