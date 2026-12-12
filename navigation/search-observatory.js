import { drawSearchParticles } from './search-effect-particles.js';

const WIDTH = 640;
const HEIGHT = 540;
const ART_HEIGHT = WIDTH * 5 / 6;
const ART_TOP = (HEIGHT - ART_HEIGHT) / 2;
const ENTRANCE_DURATION = 1.15;
const LAUNCH_DURATION = 1.35;
const CLICK_DURATION = 700;
const MAX_CLICKS = 4;
const THEME_DURATION = .64;
const BREATH_DURATION = 6.8;
const ROTATION_KEY = 'li-search-effect-rotation.v1';
const EFFECTS = {
  a: {
    artwork: new URL('../assets/scenes/search-optics.webp', import.meta.url),
    tone: 'brightness(.91) saturate(.85)',
    themeDuration: .55,
    load: () => import('./search-effect-optics.js?v=20261129-optics-switch').then(({ createOpticsEffect }) => createOpticsEffect()),
  },
  b: {
    artwork: new URL('../assets/scenes/search-index.webp', import.meta.url),
    tone: 'brightness(.90) saturate(.86)',
    load: () => import('./search-effect-index.js').then(({ drawIndex: draw, drawClick }) => ({ draw, drawClick })),
  },
  c: {
    artwork: new URL('../assets/scenes/search-portal.webp', import.meta.url),
    tone: 'brightness(.96) saturate(.9)',
    load: () => import('./search-effect-portal.js?v=20261129-curtain-light').then(({ drawPortal: draw, drawClick }) => ({ draw, drawClick })),
  },
  d: {
    load: () => import('./search-effect-rain.js'),
    poster: new URL('../assets/scenes/search-rain.webp', import.meta.url),
  },
};
const EFFECT_IDS = Object.keys(EFFECTS);
const ENGINES = {
  baidu: [70, 240, 166],
  bing: [77, 166, 255],
  google: [187, 130, 255],
  yuanbao: [255, 162, 76],
};
const AMBIENT_COLOR = [142, 184, 193];
const clamp = value => Math.max(0, Math.min(1, value));
const lerp = (from, to, progress) => from + (to - from) * progress;
const smooth = value => value ** 2 * (3 - 2 * value);
const settle = (from, to, amount) => Math.abs(from - to) < .003 ? to : lerp(from, to, amount);
const rgb = channels => `rgb(${channels.map(Math.round).join(',')})`;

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

function loadArtwork(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url.href;
  });
}

function toneArtwork(image, tone) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context || !('filter' in context)) return image;
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  // Tint the static artwork once so the moving highlights can keep their local contrast.
  context.filter = tone;
  context.drawImage(image, 0, 0);
  return canvas;
}

export function mountSearchObservatory(environment) {
  const stage = environment.closest('.hero-stage');
  const surface = environment.parentElement;
  const canvas = document.createElement('canvas');
  canvas.className = 'search-observatory';
  canvas.setAttribute('aria-hidden', 'true');
  environment.append(canvas);
  // Each canvas can acquire only one kind of context. Wait for the random choice.
  let context;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const phase = {
    time: 0, motionTime: 0, breath: .5, ink: '', light: '', entrance: 0, focus: 0, signal: 0, charge: 0,
    parallaxX: 0, parallaxY: 0, reduced: reducedMotion.matches, compact: false,
    engine: 'baidu', previousEngine: 'baidu', engineTime: 1, engineProgress: 1, engineAccent: rgb(ENGINES.baidu), launch: null,
  };
  let variant, artwork;
  let frameId = 0, idleTimer = 0, lastFrame = 0, time = 0, motionTime = 0;
  let visible = true, focused = false, hovering = false;
  let entranceAge = 0, launchAt = -Infinity, launchCharge = 0, targetCharge = 0, signalTarget = 0;
  let themeDuration = THEME_DURATION, themeAge = THEME_DURATION;
  let colorFrom = ENGINES.baidu, color = ENGINES.baidu;
  let pointerX = 0, pointerY = 0;
  const clicks = [];
  // In the static layout the user can still rotate the model when the form
  // has scrolled out of sight. No animation loop runs in that layout.
  const canDraw = () => !document.hidden && (visible || (phase.reduced && !!variant?.render));

  function updateTheme(engineTime) {
    const progress = smooth(engineTime);
    phase.engineTime = engineTime;
    phase.engineProgress = progress;
    color = ENGINES[phase.engine].map((channel, index) => lerp(colorFrom[index], channel, progress));
    const artworkColor = color.map((channel, index) => lerp(channel, AMBIENT_COLOR[index], .17));
    phase.ink = rgb(artworkColor);
    phase.light = rgb(artworkColor.map(channel => lerp(channel, 255, .58)));
    stage?.style.setProperty('--search-energy', rgb(color));
  }

  function drawArtwork(opacity = 1) {
    context.save();
    context.globalAlpha *= opacity * smooth(entranceAge / ENTRANCE_DURATION);
    context.drawImage(artwork, 0, 0, WIDTH, ART_HEIGHT);
    context.restore();
  }

  function draw(now = performance.now()) {
    if (!variant || !canDraw() || !canvas.width || !canvas.height) return;
    const entry = entranceAge / ENTRANCE_DURATION;
    phase.entrance = smooth(clamp((entry - .14) / .86));
    phase.time = phase.reduced ? 0 : time;
    phase.motionTime = phase.reduced ? 0 : motionTime;
    phase.breath = phase.reduced ? .5 : .5 - .5 * Math.cos(time * 2 * Math.PI / BREATH_DURATION);
    if (variant.render) {
      variant.render(phase);
      return;
    }
    context.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.save();
    const arrival = (1 - smooth(entry)) * 5;
    context.translate(phase.parallaxX * 5, ART_TOP + phase.parallaxY * 4 + arrival);
    drawSearchParticles(context, phase, canvas.dataset.effect);
    variant.draw(context, phase, drawArtwork);
    drawSearchParticles(context, phase, canvas.dataset.effect, true);
    context.restore();
    for (const click of clicks) {
      const progress = (now - click.at) / CLICK_DURATION;
      if (progress < 1) variant.drawClick(context, phase, click.x, click.y, clamp(progress));
    }
  }

  function stop() {
    cancelAnimationFrame(frameId);
    clearTimeout(idleTimer);
    frameId = idleTimer = lastFrame = 0;
  }

  function frame(now) {
    frameId = 0;
    if (!visible || document.hidden || phase.reduced) { lastFrame = 0; return; }
    const delta = lastFrame ? Math.max(0, Math.min((now - lastFrame) / 1000, .09)) : 0;
    lastFrame = now;
    time += delta;
    if (variant) entranceAge = Math.min(ENTRANCE_DURATION, entranceAge + delta);
    const ease = 1 - Math.exp(-delta * 7);
    const focusTarget = focused ? 1 : hovering ? .48 : 0;
    phase.focus = settle(phase.focus, focusTarget, ease);
    phase.parallaxX = settle(phase.parallaxX, pointerX, ease);
    phase.parallaxY = settle(phase.parallaxY, pointerY, ease);
    phase.signal = settle(phase.signal, signalTarget, 1 - Math.exp(-delta * (signalTarget > phase.signal ? 13 : 7)));
    signalTarget = Math.max(0, signalTarget - delta * 1.8);
    const launchAge = Math.max(0, (now - launchAt) / 1000);
    phase.launch = launchAge < LAUNCH_DURATION ? launchAge / LAUNCH_DURATION : null;
    const launchPulse = phase.launch === null ? 0 : Math.sin(Math.PI * phase.launch);
    // Integrate speed over time so typing or launching never relocates a moving highlight.
    motionTime += delta * (1 + phase.signal * .4 + launchPulse * .22);
    const charge = phase.launch === null ? targetCharge : Math.max(launchCharge, targetCharge);
    phase.charge = settle(phase.charge, charge, ease);
    if (themeAge < themeDuration) {
      themeAge = Math.min(themeDuration, themeAge + delta);
      updateTheme(themeAge / themeDuration);
    }
    while (clicks.length && now - clicks[0].at >= CLICK_DURATION) clicks.shift();
    draw(now);
    if ((variant && (focused || hovering || entranceAge < ENTRANCE_DURATION)) ||
        clicks.length || phase.signal > 0 || signalTarget > 0 || themeAge < themeDuration || phase.launch !== null ||
        phase.charge !== charge || phase.focus !== focusTarget || phase.parallaxX !== pointerX || phase.parallaxY !== pointerY) {
      frameId = requestAnimationFrame(frame);
    } else if (variant) {
      // Slow ambience needs fewer canvas updates than an active interaction.
      idleTimer = setTimeout(() => { idleTimer = 0; frame(performance.now()); }, 1000 / (phase.compact ? 16 : 24));
    } else {
      lastFrame = 0;
    }
  }

  function start() {
    if (!canDraw()) return;
    if (phase.reduced) {
      themeAge = themeDuration;
      updateTheme(1);
      phase.charge = targetCharge;
      phase.focus = Number(focused);
      signalTarget = phase.signal = phase.parallaxX = phase.parallaxY = 0;
      launchAt = -Infinity;
      phase.launch = null;
      clicks.length = 0;
      entranceAge = ENTRANCE_DURATION;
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

  function resetPointer() {
    if (!hovering) return;
    hovering = false;
    surface.removeAttribute('data-search-effect-hover');
    pointerX = pointerY = 0;
    start();
  }

  function positionOnEffect(event) {
    if (!variant || variant.render || !visible || document.hidden || phase.reduced || event.target.closest?.('a, button, form')) return null;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return null;
    const x = (event.clientX - left) / width * 2 - 1;
    const y = (event.clientY - top) / height * 2 - 1;
    return Math.abs(x) <= .92 && Math.abs(y) <= .85 ? { x, y } : null;
  }

  surface.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || !finePointer.matches) return;
    const position = positionOnEffect(event);
    if (!position) { resetPointer(); return; }
    if (!hovering) surface.setAttribute('data-search-effect-hover', '');
    hovering = true;
    pointerX = position.x;
    pointerY = position.y;
    start();
  }, { passive: true });
  surface.addEventListener('pointerleave', resetPointer, { passive: true });
  // The artwork is below the form, so its hit area never intercepts form controls.
  surface.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.detail === 0) return;
    const position = positionOnEffect(event);
    if (!position) return;
    if (clicks.length === MAX_CLICKS) clicks.shift();
    clicks.push({ x: (position.x + 1) * WIDTH / 2, y: (position.y + 1) * HEIGHT / 2, at: performance.now() });
    signalTarget = 1;
    start();
  }, { passive: true });
  finePointer.addEventListener('change', resetPointer);
  new ResizeObserver(resize).observe(canvas);
  resize();

  function suspend() {
    environment.removeAttribute('data-effect-visible');
    variant?.release?.();
    clicks.length = 0;
    resetPointer();
    stop();
  }
  function resume() {
    environment.toggleAttribute('data-effect-visible', canDraw());
    start();
  }
  function placeModel() {
    // In the reduced-motion layout the island map never fades out. Give the
    // model its own space so the map labels don't cover the shop windows.
    if (environment.dataset.effect !== 'd' || !stage) return;
    const parent = phase.reduced ? stage : surface;
    if (environment.parentElement !== parent) parent.append(environment);
  }
  reducedMotion.addEventListener('change', () => {
    stop();
    variant?.release?.();
    phase.reduced = reducedMotion.matches;
    placeModel();
    resetPointer();
    resume();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); else resume(); });
  window.addEventListener('pagehide', suspend);
  window.addEventListener('pageshow', resume);
  updateTheme(1);
  resume();

  async function loadEffect(effect) {
    if (effect.poster) {
      try {
        const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power' });
        if (!gl) throw new Error('WebGL2 unavailable');
        const { createRainShop } = await effect.load();
        variant = createRainShop(canvas, gl, start);
        canvas.setAttribute('data-interactive', '');
      } catch {
        // The same model, rendered ahead of time for browsers with WebGL disabled.
        canvas.style.background = `url("${effect.poster.href}") center/contain no-repeat`;
      }
    } else {
      context = canvas.getContext('2d');
      if (!context) return;
      const [loadedVariant, image] = await Promise.all([effect.load(), loadArtwork(effect.artwork)]);
      artwork = toneArtwork(image, effect.tone);
      variant = loadedVariant;
    }
    environment.setAttribute('data-effect-ready', '');
    resize();
    resume();
  }

  function selectEffect() {
    const id = nextEffect();
    const effect = EFFECTS[id];
    const nextDuration = effect.themeDuration ?? THEME_DURATION;
    themeAge = themeAge / themeDuration * nextDuration;
    themeDuration = nextDuration;
    canvas.dataset.effect = environment.dataset.effect = id;
    placeModel();
    loadEffect(effect).catch(() => {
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
      if (burst && count) signalTarget = Math.max(signalTarget, .82);
      start();
    },
    engine(id, animate = true) {
      if (!Object.hasOwn(ENGINES, id)) return;
      canvas.dataset.engine = id;
      phase.previousEngine = phase.engine;
      phase.engine = id;
      phase.engineAccent = rgb(ENGINES[id]);
      colorFrom = color;
      variant?.engineChanged?.();
      themeAge = animate && !phase.reduced ? 0 : themeDuration;
      if (themeAge === themeDuration) { updateTheme(1); draw(); }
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
