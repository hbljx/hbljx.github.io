import { drawSearchParticles } from './search-effect-particles.js';

const WIDTH = 640;
const HEIGHT = 540;
const ART_HEIGHT = WIDTH * 5 / 6;
const ART_TOP = (HEIGHT - ART_HEIGHT) / 2;
const ENTRANCE_DURATION = 1.25;
const LAUNCH_DURATION = 1.65;
const THEME_DURATION = .5;
const ROTATION_KEY = 'li-search-effect-rotation.v1';
const EFFECT_IDS = ['a', 'b', 'c'];
const EFFECTS = {
  a: {
    artwork: new URL('../assets/scenes/search-optics.webp', import.meta.url),
    themeDuration: .78,
    load: async () => (await import('./search-effect-optics.js')).drawOptics,
  },
  b: {
    artwork: new URL('../assets/scenes/search-index.webp', import.meta.url),
    load: async () => (await import('./search-effect-index.js')).drawIndex,
  },
  c: {
    artwork: new URL('../assets/scenes/search-portal.webp', import.meta.url),
    load: async () => (await import('./search-effect-portal.js')).drawPortal,
  },
};
const ENGINES = {
  baidu: [70, 240, 166],
  bing: [77, 166, 255],
  google: [187, 130, 255],
  yuanbao: [255, 162, 76],
};
const lerp = (from, to, progress) => from + (to - from) * progress;
const rgb = channels => `rgb(${channels.map(Math.round).join(',')})`;

function nextEffect() {
  let last;
  let remaining = [];
  try {
    const saved = JSON.parse(localStorage.getItem(ROTATION_KEY));
    if (EFFECT_IDS.includes(saved?.last)) last = saved.last;
    if (Array.isArray(saved?.remaining) && saved.remaining.length <= 2 &&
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
    // Keep all three effects in each round and avoid a repeat across two rounds.
    if (remaining[0] === last) {
      const swap = 1 + Math.floor(Math.random() * (remaining.length - 1));
      [remaining[0], remaining[swap]] = [remaining[swap], remaining[0]];
    }
  }
  const choice = remaining.shift();
  try { localStorage.setItem(ROTATION_KEY, JSON.stringify({ last: choice, remaining })); } catch {}
  return choice;
}

function loadArtwork(image, url) {
  return new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
    image.src = url.href;
  });
}

export function mountSearchObservatory(environment) {
  const stage = environment.closest('.hero-stage');
  const canvas = document.createElement('canvas');
  canvas.className = 'search-observatory';
  canvas.setAttribute('aria-hidden', 'true');
  environment.append(canvas);
  const context = canvas.getContext('2d');
  if (!context) return {
    focus() {}, input() {}, launch() {}, visibility() {}, stop() {},
    engine(id) {
      if (Object.hasOwn(ENGINES, id)) stage?.style.setProperty('--search-energy', rgb(ENGINES[id]));
    },
  };

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const artwork = new Image();
  const phase = {
    time: 0, ink: rgb(ENGINES.baidu), light: '#dffff0', entrance: 0, focus: 0, signal: 0, charge: 0,
    parallaxX: 0, parallaxY: 0, reduced: reducedMotion.matches, compact: false,
    engine: 'baidu', previousEngine: 'baidu', engineProgress: 1, launch: null,
  };
  let drawVariant;
  let frameId = 0, lastFrame = 0, time = 0, visible = true, focused = false, hovering = false;
  let entranceAge = 0, launchAge = Infinity, launchCharge = 0, targetCharge = 0;
  let themeDuration = THEME_DURATION, themeAge = THEME_DURATION;
  let colorFrom = ENGINES.baidu, color = ENGINES.baidu;
  let pointerX = 0, pointerY = 0;

  function updateTheme(progress) {
    phase.engineProgress = progress;
    color = ENGINES[phase.engine].map((channel, index) => lerp(colorFrom[index], channel, progress));
    phase.ink = rgb(color);
    phase.light = rgb(color.map(channel => lerp(channel, 255, .68)));
    if (stage?.style.getPropertyValue('--search-energy') !== phase.ink) stage?.style.setProperty('--search-energy', phase.ink);
  }

  function drawArtwork(opacity = 1) {
    context.save();
    context.globalAlpha *= opacity * phase.entrance;
    context.drawImage(artwork, 0, 0, WIDTH, ART_HEIGHT);
    context.restore();
  }

  function draw() {
    if (!drawVariant || !canvas.width || !canvas.height) return;
    context.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.save();
    const entry = entranceAge / ENTRANCE_DURATION;
    phase.entrance = 1 - (1 - entry) ** 3;
    phase.time = phase.reduced ? 0 : time;
    phase.launch = launchAge < LAUNCH_DURATION && !phase.reduced ? launchAge / LAUNCH_DURATION : null;
    const float = Math.sin(time * 1.65) * phase.focus * 2.5;
    context.translate(phase.parallaxX * 9, ART_TOP + phase.parallaxY * 7 + (1 - phase.entrance) * 11 + (phase.reduced ? 0 : float));
    drawSearchParticles(context, phase, canvas.dataset.effect);
    drawVariant(context, phase, drawArtwork);
    drawSearchParticles(context, phase, canvas.dataset.effect, true);
    context.restore();
  }

  function stop() {
    cancelAnimationFrame(frameId);
    frameId = lastFrame = 0;
  }

  function frame(now) {
    frameId = 0;
    if (!visible || document.hidden || phase.reduced) { lastFrame = 0; return; }
    const delta = lastFrame ? Math.min((now - lastFrame) / 1000, .05) : 0;
    lastFrame = now;
    time += delta;
    if (drawVariant) entranceAge = Math.min(ENTRANCE_DURATION, entranceAge + delta);
    const ease = 1 - Math.exp(-delta * 8);
    const focusTarget = focused ? 1 : hovering ? .6 : 0;
    phase.focus = lerp(phase.focus, focusTarget, ease);
    phase.parallaxX = lerp(phase.parallaxX, pointerX, ease);
    phase.parallaxY = lerp(phase.parallaxY, pointerY, ease);
    phase.signal = Math.max(0, phase.signal - delta * 1.35);
    launchAge += delta;
    const charge = launchAge < LAUNCH_DURATION ? Math.max(launchCharge, targetCharge) : targetCharge;
    phase.charge = Math.abs(phase.charge - charge) < .002 ? charge : lerp(phase.charge, charge, ease);
    if (themeAge < themeDuration) {
      themeAge = Math.min(themeDuration, themeAge + delta);
      const progress = themeAge / themeDuration;
      updateTheme(progress ** 2 * (3 - 2 * progress));
    }
    draw();
    if ((drawVariant && (focused || hovering || entranceAge < ENTRANCE_DURATION)) ||
        phase.signal > 0 || themeAge < themeDuration || launchAge < LAUNCH_DURATION ||
        phase.charge !== targetCharge || Math.abs(phase.focus - focusTarget) > .006 ||
        Math.abs(phase.parallaxX - pointerX) + Math.abs(phase.parallaxY - pointerY) > .007) {
      frameId = requestAnimationFrame(frame);
    } else {
      lastFrame = 0;
    }
  }

  function start() {
    if (!visible || document.hidden) return;
    if (phase.reduced) {
      themeAge = themeDuration;
      updateTheme(1);
      phase.charge = targetCharge;
      phase.focus = Number(focused);
      phase.signal = phase.parallaxX = phase.parallaxY = 0;
      launchAge = Infinity;
      entranceAge = ENTRANCE_DURATION;
      draw();
    } else if (!frameId) {
      frameId = requestAnimationFrame(frame);
    }
  }

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    const density = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    phase.compact = width < 400;
    draw();
  }

  function resetPointer() {
    if (!hovering) return;
    hovering = false;
    pointerX = pointerY = 0;
    start();
  }

  stage?.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || !finePointer.matches || phase.reduced || !visible) return;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    if (!width || !height) { resetPointer(); return; }
    const x = (event.clientX - left) / width * 2 - 1;
    const y = (event.clientY - top) / height * 2 - 1;
    if (Math.abs(x) > .92 || Math.abs(y) > .85) { resetPointer(); return; }
    hovering = true;
    pointerX = x;
    pointerY = y;
    start();
  }, { passive: true });
  stage?.addEventListener('pointerleave', resetPointer, { passive: true });
  finePointer.addEventListener('change', resetPointer);
  new ResizeObserver(resize).observe(canvas);
  resize();

  function suspend() {
    environment.removeAttribute('data-effect-visible');
    stop();
  }
  function resume() {
    environment.toggleAttribute('data-effect-visible', visible && !document.hidden);
    start();
  }
  reducedMotion.addEventListener('change', () => {
    stop();
    phase.reduced = reducedMotion.matches;
    resetPointer();
    start();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); else resume(); });
  window.addEventListener('pagehide', suspend);
  window.addEventListener('pageshow', resume);
  resume();

  function selectEffect() {
    const id = nextEffect();
    const effect = EFFECTS[id];
    const nextDuration = effect.themeDuration ?? THEME_DURATION;
    themeAge = themeAge / themeDuration * nextDuration;
    themeDuration = nextDuration;
    canvas.dataset.effect = environment.dataset.effect = id;
    Promise.all([effect.load(), loadArtwork(artwork, effect.artwork)]).then(([render]) => {
      drawVariant = render;
      environment.setAttribute('data-effect-ready', '');
      start();
    }).catch(() => {
      // Search remains available even if a decorative asset fails to load.
    });
  }

  // Serialize the shared rotation when several tabs open together, where supported.
  if (navigator.locks) navigator.locks.request(ROTATION_KEY, selectEffect).catch(selectEffect);
  else selectEffect();

  return {
    focus(value) { if (focused !== value) { focused = value; start(); } },
    input(value, burst = true) {
      const count = Array.from(value.trim()).length;
      targetCharge = Math.min(1, count / 18);
      if (burst && count) phase.signal = 1;
      start();
    },
    engine(id, animate = true) {
      if (!Object.hasOwn(ENGINES, id)) return;
      canvas.dataset.engine = id;
      phase.previousEngine = phase.engine;
      phase.engine = id;
      colorFrom = color;
      themeAge = animate && !phase.reduced ? 0 : themeDuration;
      if (themeAge === themeDuration) { updateTheme(1); draw(); }
      else { updateTheme(0); phase.signal = Math.max(phase.signal, .72); start(); }
    },
    launch() { launchCharge = Math.max(phase.charge, targetCharge); launchAge = 0; start(); },
    visibility(value) {
      visible = value;
      if (visible) resume();
      else { hovering = false; pointerX = pointerY = 0; suspend(); }
    },
    stop,
  };
}
