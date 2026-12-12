const ROTATION_KEY = 'li-search-effect-rotation.v1';
const THEME_DURATION = .64;
const LAUNCH_DURATION = 1.35;

// Only the selected miniature is fetched. Fallback images are renders of
// those same models, for browsers that cannot create a WebGL2 context.
const EFFECTS = {
  a: { name: 'beijing', load: () => import('./seasons/beijing.js') },
  b: { name: 'washington', load: () => import('./seasons/washington.js') },
  c: { name: 'castle', load: () => import('./seasons/castle.js') },
  d: { name: 'rain', load: () => import('./search-effect-rain.js?v=seasons') },
};
const EFFECT_IDS = Object.keys(EFFECTS);
const ENGINES = {
  baidu: [70, 240, 166],
  bing: [77, 166, 255],
  google: [187, 130, 255],
  yuanbao: [255, 162, 76],
};
const lerp = (from, to, t) => from + (to - from) * t;
const settle = (from, to, amount) => Math.abs(from - to) < .003 ? to : lerp(from, to, amount);

function nextEffect() {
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

export function mountSearchObservatory(environment) {
  const stage = environment.closest('.hero-stage');
  const surface = environment.parentElement;
  const canvas = document.createElement('canvas');
  canvas.className = 'search-observatory';
  canvas.setAttribute('aria-hidden', 'true');
  environment.append(canvas);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const phase = {
    time: 0, focus: 0, signal: 0, charge: 0, switchPulse: 0, launch: null,
    reduced: reducedMotion.matches, compact: false,
  };
  let variant, visible = true, focused = false;
  let frameId = 0, idleTimer = 0, lastFrame = 0, time = 0;
  let launchAt = -Infinity, launchCharge = 0, targetCharge = 0, signalTarget = 0;
  let engine = 'baidu', colorFrom = ENGINES.baidu, color = ENGINES.baidu;
  let themeAge = THEME_DURATION;

  // Reduced motion gives the model a separate spot outside the island map.
  // It still supports deliberate drag/zoom, without running an animation loop.
  const canDraw = () => !document.hidden && (visible || phase.reduced);
  function placeModel() {
    const parent = phase.reduced && stage ? stage : surface;
    if (environment.parentElement !== parent) parent.append(environment);
  }
  function updateTheme(t) {
    const progress = t * t * (3 - 2 * t);
    color = ENGINES[engine].map((c, i) => lerp(colorFrom[i], c, progress));
    phase.switchPulse = t < 1 ? Math.sin(Math.PI * t) : 0;
    stage?.style.setProperty('--search-energy', `rgb(${color.map(Math.round).join(',')})`);
  }
  function draw() {
    if (!variant || !canDraw() || !canvas.width || !canvas.height) return;
    phase.time = phase.reduced ? 0 : time;
    variant.render(phase);
  }
  function stop() {
    cancelAnimationFrame(frameId);
    clearTimeout(idleTimer);
    frameId = idleTimer = lastFrame = 0;
  }

  function frame(now) {
    frameId = 0;
    if (!canDraw() || phase.reduced) { lastFrame = 0; return; }
    const delta = lastFrame ? Math.max(0, Math.min((now - lastFrame) / 1000, .09)) : 0;
    lastFrame = now;
    time += delta;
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
    draw();
    if (themeAge < THEME_DURATION || (variant && (phase.signal > 0 || signalTarget > 0 ||
        phase.launch !== null || phase.charge !== charge || phase.focus !== Number(focused)))) {
      frameId = requestAnimationFrame(frame);
    } else if (variant) {
      // Idle weather runs at a lower rate. A camera gesture wakes the next frame.
      idleTimer = setTimeout(() => { idleTimer = 0; frame(performance.now()); }, 1000 / (phase.compact ? 16 : 24));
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
    const { width, height } = canvas.getBoundingClientRect();
    const density = Math.min(Math.max(devicePixelRatio || 1, variant?.density ?? 1), 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    phase.compact = width < 400;
    draw();
  }
  new ResizeObserver(resize).observe(canvas);

  function suspend() {
    environment.removeAttribute('data-effect-visible');
    variant?.release?.();
    stop();
  }
  function resume() {
    environment.toggleAttribute('data-effect-visible', canDraw());
    start();
  }
  reducedMotion.addEventListener('change', () => {
    stop();
    variant?.release?.();
    phase.reduced = reducedMotion.matches;
    placeModel();
    resume();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); else resume(); });
  window.addEventListener('pagehide', suspend);
  window.addEventListener('pageshow', resume);
  updateTheme(1);
  placeModel();
  resume();

  async function loadEffect(effect) {
    try {
      const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power' });
      if (!gl) throw new Error('WebGL2 unavailable');
      if (effect.name === 'rain') {
        const { createRainShop } = await effect.load();
        variant = createRainShop(canvas, gl, start);
      } else {
        const [{ createSeason }, { buildScene }] = await Promise.all([import('./seasons/index.js'), effect.load()]);
        variant = createSeason(canvas, gl, start, effect.name, buildScene);
      }
      resize();
      canvas.setAttribute('data-interactive', '');
    } catch {
      variant = null;
      const poster = new URL(`../assets/scenes/search-${effect.name}.webp`, import.meta.url);
      canvas.style.background = `url("${poster.href}") center/contain no-repeat`;
    }
    environment.setAttribute('data-effect-ready', '');
    resume();
  }

  function selectEffect() {
    const id = nextEffect();
    canvas.dataset.effect = environment.dataset.effect = id;
    loadEffect(EFFECTS[id]);
  }

  // Serialize just the shuffle, not network requests, when tabs open together.
  if (navigator.locks) navigator.locks.request(ROTATION_KEY, selectEffect).catch(selectEffect);
  else selectEffect();

  return {
    focus(value) { if (focused !== value) { focused = value; start(); } },
    input(value, burst = true) {
      const count = Array.from(value.trim()).length;
      targetCharge = Math.min(1, count / 18);
      if (burst && count) signalTarget = Math.max(signalTarget, .82);
      start();
    },
    engine(id, animate = true) {
      if (!Object.hasOwn(ENGINES, id)) return;
      canvas.dataset.engine = engine = id;
      colorFrom = color;
      themeAge = animate && !phase.reduced ? 0 : THEME_DURATION;
      if (themeAge === THEME_DURATION) { updateTheme(1); draw(); }
      else { updateTheme(0); signalTarget = Math.max(signalTarget, .62); start(); }
    },
    launch() { launchCharge = Math.max(phase.charge, targetCharge); launchAt = performance.now(); start(); },
    visibility(value) {
      visible = value;
      if (canDraw()) resume();
      else suspend();
    },
    stop,
  };
}
