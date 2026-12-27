// Keep the same visual when the queue is shuffled or the playlist is reordered.
const effects = new Map([
  ['yizhi-hunshu', waveform],
  ['chuanshuo-xiqiang', peaks],
  ['nanque', ribbons],
  ['huangmeixi', blossoms],
  ['daitouniao-dj', pulse],
]);

// Approximately logarithmic bands, from bin 1 up to 12 kHz at 44.1 kHz.
const edges = Uint16Array.from({ length: 49 }, (_, i) => Math.round(1 + 16 * (18 ** (i / 48) - 1)));
const tau = 2 * Math.PI;

export function createMiniSpectrum(canvas) {
  const ctx = canvas.getContext('2d');
  const levels = new Float32Array(48);
  const state = { ctx, levels, time: 0, width: 0, height: 0 };
  let paint;

  function render() {
    if (!ctx || !paint || !state.width || !state.height) return;
    ctx.clearRect(0, 0, state.width, state.height);
    paint(state);
  }

  function configure() {
    if (!ctx || !paint || !state.width || !state.height) return;
    // Rebuild the cover tint only on resize or track change.
    const tint = ctx.createLinearGradient(0, 0, state.width, state.height);
    tint.addColorStop(0, state.lo);
    tint.addColorStop(1, state.hi);
    ctx.strokeStyle = ctx.fillStyle = tint;
    ctx.lineCap = ctx.lineJoin = 'round';
    render();
  }

  new ResizeObserver(([entry]) => {
    state.width = entry.contentRect.width;
    state.height = entry.contentRect.height;
    if (!ctx || !state.width || !state.height) return;
    const scale = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.ceil(state.width * scale);
    canvas.height = Math.ceil(state.height * scale);
    ctx.setTransform(canvas.width / state.width, 0, 0, canvas.height / state.height, 0, 0);
    configure();
  }).observe(canvas);

  function setTrack(id, hi, lo) {
    paint = effects.get(id) || waveform;
    state.hi = hi;
    state.lo = lo;
    state.time = 0;
    // A still preview before playback and when reduced motion is requested.
    for (let i = 0; i < levels.length; i++) {
      levels[i] = .4 + .2 * Math.cos(i * .57) + .13 * Math.sin(i * 1.31);
    }
    configure();
  }

  function draw(samples, time) {
    for (let i = 0; i < levels.length; i++) {
      let peak = 0;
      for (let j = edges[i]; j < edges[i + 1]; j++) peak = Math.max(peak, samples[j]);
      // Catch transients quickly, then ease down without flicker.
      const level = Math.min(1, Math.max(0, (peak - 98 + i * 1.35) / 150));
      levels[i] += (level - levels[i]) * (level > levels[i] ? .8 : .32);
    }
    state.time = time;
    render();
  }
  return { setTrack, draw };
}

function bars({ ctx, width, height, levels }, mirrored, gap = 0) {
  const count = Math.max(2, 2 * Math.floor((width - gap) / 8));
  const step = (width - gap) / count;
  ctx.lineWidth = Math.min(3, step * .62);
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const t = (i + .5) / count;
    const band = mirrored ? Math.abs(t * 2 - 1) : t;
    const amount = levels[Math.floor(band * levels.length)];
    const x = (i + .5) * step + (t > .5 ? gap : 0);
    const h = (height - ctx.lineWidth) * (.55 + .45 * Math.sin(t * Math.PI)) * amount ** 1.25;
    const base = mirrored && !gap ? height - ctx.lineWidth / 2 : (height + h) / 2;
    ctx.moveTo(x, base);
    ctx.lineTo(x, base - Math.max(.01, h));
  }
  ctx.stroke();
}

function waveform(state) { bars(state, false); }
function peaks(state) { bars(state, true); }

// Two crossing waves, modulated locally by the frequency envelope.
function ribbons({ ctx, width, height, levels, time, hi, lo }) {
  ctx.save();
  ctx.lineWidth = 1.8;
  for (let layer = 0; layer < 2; layer++) {
    ctx.strokeStyle = layer ? hi : lo;
    ctx.beginPath();
    for (let x = 0; x <= width; x++) {
      const t = x / width;
      const interval = Math.min(5, Math.floor(t * 6));
      const band = interval * 7 + 2;
      const u = t * 6 - interval;
      const amount = levels[band] + (levels[band + 7] - levels[band]) * u * u * (3 - 2 * u);
      const phase = layer ? t * tau * 1.5 - time * 3 : t * tau * 2 + time * 2.5;
      const y = height / 2 + (height / 2 - 1) * amount * Math.sin(phase) * Math.sin(t * Math.PI);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// Soft lobes expand with the bass, middle and treble bands.
function blossoms({ ctx, width, height, levels, time }) {
  const step = width / 3;
  const radius = Math.min(step, height) * .44;
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const size = radius * (.46 + .54 * levels[i * 16 + 4]);
    for (let p = 0; p < 48; p++) {
      const phase = tau * p / 48;
      const angle = phase + time * (i === 1 ? .4 : -.4);
      const r = size * (.83 - .17 * Math.cos(5 * phase));
      const x = (i + .5) * step + Math.cos(angle) * r;
      const y = height / 2 + Math.sin(angle) * r;
      if (!p) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
  ctx.stroke();
}

function pulse(state) {
  const { ctx, width, height, levels } = state;
  const size = Math.min(width * .36, height * .86);
  bars(state, true, size + 3);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  const scale = size * (.72 + .28 * levels[0]);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(0, .45);
  ctx.bezierCurveTo(-.98, -.21, -.26, -.7, 0, -.27);
  ctx.bezierCurveTo(.26, -.7, .98, -.21, 0, .45);
  ctx.fill();
  ctx.restore();
}
