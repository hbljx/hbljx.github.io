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
  const state = { ctx, levels, caps: new Float32Array(48), time: 0, width: 0 };
  let paint;

  function render() {
    if (!ctx || !paint || !state.width) return;
    ctx.clearRect(0, 0, state.width, canvas.height);
    paint(state);
  }

  // Use whole CSS pixels to match the record, even on high-density screens.
  new ResizeObserver(([entry]) => {
    state.width = Math.round(entry.contentRect.width);
    if (!state.width) return;
    canvas.width = state.width;
    canvas.height = Math.round(entry.contentRect.height);
    render();
  }).observe(canvas);

  function setTrack(id, hi, lo) {
    paint = effects.get(id) || waveform;
    state.hi = hi;
    state.lo = lo;
    state.time = 0;
    state.caps.fill(0);
    // A still preview before playback and when reduced motion is requested.
    for (let i = 0; i < levels.length; i++) {
      levels[i] = .36 + .2 * Math.cos(i * .57) + .13 * Math.sin(i * 1.31);
    }
    render();
  }

  function draw(samples, time) {
    for (let i = 0; i < levels.length; i++) {
      let peak = 0;
      for (let j = edges[i]; j < edges[i + 1]; j++) peak = Math.max(peak, samples[j]);
      // Lift quieter treble bands while keeping silence at zero.
      levels[i] = Math.min(1, Math.max(0, (peak - 98 + i * 1.35) / 150));
    }
    state.time = time;
    render();
  }
  return { setTrack, draw };
}

// Mirrored bars with a bright core, tapered at both ends.
function waveform({ ctx, width, levels, hi, lo }) {
  const count = Math.floor(width / 4);
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const x = Math.round(t * width);
    const amount = levels[Math.floor(t * levels.length)];
    const h = 1 + Math.round((10 + 10 * Math.sqrt(Math.sin(t * Math.PI))) * amount ** 1.4);
    const core = Math.ceil(h * .62);
    ctx.fillStyle = lo;
    ctx.fillRect(x, 22 - h, 3, h * 2);
    ctx.fillStyle = hi;
    ctx.fillRect(x, 22 - core, 3, core * 2);
    ctx.fillStyle = '#e1ffcd';
    ctx.fillRect(x, 21, 3, 2);
  }
}

// A stepped, symmetrical skyline. The small lights fall behind the beat.
function peaks({ ctx, width, levels, caps, hi, lo }) {
  const mid = Math.floor(width / 2);
  const count = Math.max(1, Math.floor((mid - 2) / 5));
  for (let i = 0; i <= count; i++) {
    const band = Math.floor(i * (levels.length - 1) / count);
    const level = Math.max(levels[band], levels[band - 1] || 0);
    const rows = 1 + Math.round(level ** 1.5 * 11);
    caps[i] = Math.max(rows, caps[i] - .32);
    for (let y = 0; y < rows; y++) {
      ctx.fillStyle = y < 3 ? lo : hi;
      ctx.fillRect(mid + i * 5 - 2, 40 - y * 3, 4, 2);
      if (i) ctx.fillRect(mid - i * 5 - 2, 40 - y * 3, 4, 2);
    }
    ctx.fillStyle = '#fff1ac';
    const top = 39 - Math.round(caps[i]) * 3;
    ctx.fillRect(mid + i * 5 - 2, top, 4, 2);
    if (i) ctx.fillRect(mid - i * 5 - 2, top, 4, 2);
  }
}

// Two crossing pixel waves, modulated locally by the frequency envelope.
function ribbons({ ctx, width, levels, time, hi, lo }) {
  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = layer ? hi : lo;
    let previous = 22;
    for (let x = 0; x < width; x += 2) {
      const t = x / width;
      const band = Math.floor(t * (levels.length - 2));
      const height = (levels[band] + levels[band + 1] + levels[band + 2]) * 6.5;
      const phase = layer ? t * tau * 2.5 - time * 3 : t * tau * 2 + time * 2.5;
      const y = 21 + Math.round(height * Math.sin(phase) * Math.sin(t * Math.PI) ** .5);
      ctx.fillRect(x, Math.min(y, previous), 2, Math.abs(y - previous) + 2);
      previous = y;
    }
  }
}

// The petals of each blossom open to a different group of frequencies.
function blossoms({ ctx, width, levels, time, hi, lo }) {
  const count = width >= 194 ? 5 : 3;
  const step = width / count;
  for (let i = 0; i < count; i++) {
    const cx = Math.round((i + .5) * step);
    const scale = Math.min(step / 2 - 1, 20 - 2 * Math.abs(i - (count - 1) / 2));
    for (let p = 0; p < 48; p++) {
      const angle = p * tau / 48 + time * (i % 2 ? .42 : -.42);
      const level = levels[i * 9 + Math.floor(p / 8)];
      const radius = scale * (.58 + .42 * level) * (.78 - .22 * Math.cos(p * tau / 8));
      const dx = Math.cos(angle), dy = Math.sin(angle);
      for (let r = 3; r <= radius; r += 1.5) {
        ctx.fillStyle = r > radius - 3 ? hi : lo;
        ctx.fillRect(cx + Math.round(dx * r) - 1, 21 + Math.round(dy * r), 2, 2);
      }
    }
    ctx.fillStyle = '#ffecab';
    ctx.fillRect(cx - 3, 21, 6, 2);
    ctx.fillRect(cx - 1, 19, 2, 6);
  }
}

// Seven outward-facing level meters flanking a bass-driven pixel heart.
function pulse({ ctx, width, levels, hi, lo }) {
  const mid = Math.floor(width / 2);
  const count = Math.floor((mid - 13) / 6);
  for (let row = 0; row < 7; row++) {
    const band = Math.abs(3 - row) * 12 + row;
    const n = Math.max(1, Math.round(count * levels[band]));
    for (let j = 0; j < n; j++) {
      ctx.fillStyle = j === n - 1 ? '#ffe3ac' : j < n / 2 ? lo : hi;
      ctx.fillRect(mid + 13 + j * 6, 2 + row * 6, 5, 4);
      ctx.fillRect(mid - 18 - j * 6, 2 + row * 6, 5, 4);
    }
  }
  const size = levels[0] > .8 ? 3 : 2;
  const left = mid - Math.floor(3.5 * size);
  ctx.fillStyle = hi;
  ctx.fillRect(left + size, 22 - 3 * size, 2 * size, size);
  ctx.fillRect(left + 4 * size, 22 - 3 * size, 2 * size, size);
  ctx.fillRect(left, 22 - 2 * size, 7 * size, size);
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(left + i * size, 22 + (i - 1) * size, (7 - 2 * i) * size, size);
  }
  ctx.fillStyle = '#ffe3ac';
  ctx.fillRect(left + size, 22 - 2 * size, size, size);
}
