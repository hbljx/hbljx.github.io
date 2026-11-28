const TAU = Math.PI * 2;
const OPTICAL_PATH = [[146, 251], [215, 258], [296, 264], [371, 272], [447, 277], [549, 285]];
const INDEX_PATH = [
  [97, 79], [99, 97], [129, 108], [129, 126], [200, 151], [200, 174],
  [229, 186], [276, 194], [276, 228], [295, 247], [295, 263], [351, 286],
  [352, 307], [422, 333], [423, 354], [467, 375],
];
const OPTICAL_MINT = '#84d8bf';
const INDEX_CYAN = '#84c8e6';
const PORTAL_VIOLET = '#ae97dc';
const WARM_GLINT = '#efd6b2';

const clamp = value => Math.max(0, Math.min(1, value));
const mix = (from, to, amount) => from + (to - from) * amount;
const fraction = value => value - Math.floor(value);
const envelope = progress => Math.sin(Math.PI * clamp(progress)) ** 2;

const PARTICLES = Array.from({ length: 12 }, (_, index) => ({
  offset: fraction((index + 1) * .61803399),
  speed: .13 + fraction((index + 1) * .413) * .18,
  phase: fraction((index + 1) * .75487766) * TAU,
  spread: .35 + fraction((index + 1) * .352) * .65,
  size: .72 + fraction((index + 1) * .283) * .91,
}));

function measure(points) {
  const distances = [0];
  for (let index = 1; index < points.length; index++) {
    const [x, y] = points[index];
    const [lastX, lastY] = points[index - 1];
    distances.push(distances[index - 1] + Math.hypot(x - lastX, y - lastY));
  }
  return { points, distances, length: distances.at(-1) };
}

const BEAM = measure(OPTICAL_PATH);
const NETWORK = measure(INDEX_PATH);

function onPath(path, progress) {
  const distance = clamp(progress) * path.length;
  for (let index = 1; index < path.points.length; index++) {
    if (distance > path.distances[index]) continue;
    const [ax, ay] = path.points[index - 1];
    const [bx, by] = path.points[index];
    const start = path.distances[index - 1];
    const ratio = (distance - start) / (path.distances[index] - start);
    return [mix(ax, bx, ratio), mix(ay, by, ratio)];
  }
  return path.points.at(-1);
}

function trace(ctx, x, y, dx, dy, size, color, alpha) {
  ctx.beginPath();
  ctx.moveTo(x - dx, y - dy);
  ctx.lineTo(x, y);
  ctx.lineCap = 'round';
  ctx.lineWidth = size;
  ctx.strokeStyle = color;
  ctx.globalAlpha = clamp(alpha);
  ctx.stroke();
}

function chip(ctx, x, y, size, slope, ink, light, alpha) {
  ctx.beginPath();
  ctx.moveTo(x - size * 1.9, y + slope * size);
  ctx.lineTo(x + size * .45, y - size);
  ctx.lineTo(x + size * 1.9, y - slope * size);
  ctx.lineTo(x - size * .55, y + size);
  ctx.closePath();
  ctx.fillStyle = ink;
  ctx.globalAlpha = clamp(alpha * .64);
  ctx.fill();
  trace(ctx, x + size * .45, y - size, size * 2.35, -size * (1 + slope), .64, light, alpha);
}

function voxel(ctx, x, y, size, ink, light, alpha) {
  const rise = size * .54;
  ctx.beginPath();
  ctx.moveTo(x - size, y);
  ctx.lineTo(x, y - rise);
  ctx.lineTo(x + size, y);
  ctx.lineTo(x, y + rise);
  ctx.closePath();
  ctx.fillStyle = light;
  ctx.globalAlpha = clamp(alpha);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(x - size, y);
  ctx.lineTo(x, y + rise);
  ctx.lineTo(x + size, y);
  ctx.lineTo(x + size, y + size);
  ctx.lineTo(x, y + rise + size);
  ctx.lineTo(x - size, y + size);
  ctx.closePath();
  ctx.fillStyle = ink;
  ctx.globalAlpha = clamp(alpha * .58);
  ctx.fill();
  trace(ctx, x, y + rise + size, 0, size, .66, light, alpha * .48);
}

function ember(ctx, x, y, size, ink, light, alpha) {
  ctx.fillStyle = ink;
  ctx.globalAlpha = clamp(alpha * .13);
  ctx.beginPath();
  ctx.arc(x, y, size * 3.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = light;
  ctx.globalAlpha = clamp(alpha);
  ctx.fillRect(x - size * .5, y - size * .5, size, size);
}

function drawOpticalParticles(ctx, state, foreground, count, action, launch) {
  const switchPulse = envelope(state.engineProgress);
  const reach = clamp(.43 + state.charge * .57 + launch * .58);
  for (let index = 0; index < count; index++) {
    const sample = PARTICLES[index];
    const depth = fraction(sample.offset + index * .27);
    if ((depth >= .5) !== foreground) continue;
    const progress = fraction(sample.offset + state.motionTime * sample.speed);
    const [x, center] = onPath(BEAM, progress * reach);
    const wave = Math.sin(sample.phase + progress * TAU * 1.6);
    const y = center + wave * (16 + sample.spread * 23) * (1 - progress * .48);
    const alpha = state.entrance * envelope(progress) * (.06 + state.breath * .05 + action * .15 + launch * .22) * (foreground ? 1 : .55);
    const size = sample.size * (.76 + depth * .48 + launch * .25);
    const tint = index % 4 === 1 ? state.ink : OPTICAL_MINT;
    trace(ctx, x, y, 4 + launch * 9 + depth * 4, wave * 1.5, .62 + depth * .33, tint, alpha * .62);
    chip(ctx, x, y, size, wave, tint, state.light, alpha);
  }

  // The metallic seat scatters short sparks as the selected crystal locks in.
  const dock = clamp((state.engineProgress - .71) / .29);
  if (!foreground || dock === 0 || dock === 1) return;
  const radius = 10 + dock * 29;
  for (let index = 0; index < (state.compact ? 2 : 4); index++) {
    const sample = PARTICLES[index];
    const dx = Math.cos(sample.phase + .2) * radius;
    const dy = Math.sin(sample.phase + .2) * radius * .72;
    const alpha = state.entrance * switchPulse * envelope(dock) * .62;
    trace(ctx, 109 + dx, 259 + dy, dx * .22, dy * .22, .72, state.ink, alpha);
    chip(ctx, 109 + dx, 259 + dy, .9 + sample.size * .46, .52, state.ink, state.light, alpha);
  }
}

function drawIndexParticles(ctx, state, foreground, count, action, launch) {
  const reach = clamp(.4 + state.charge * .6 + launch * .7);
  for (let index = 0; index < count; index++) {
    const sample = PARTICLES[index];
    const depth = sample.spread;
    if ((depth >= .69) !== foreground) continue;
    const progress = fraction(sample.offset + state.motionTime * (sample.speed + .03));
    const position = progress * reach;
    const [baseX, baseY] = onPath(NETWORK, position);
    const [lastX, lastY] = onPath(NETWORK, position - .026);
    const scale = .78 + depth * .61;
    const offset = Math.cos(sample.phase + progress * TAU) * depth;
    const x = baseX + offset * 14;
    const y = baseY + offset * 17 - 10 - depth * 9;
    const alpha = state.entrance * envelope(progress) * (.055 + state.breath * .04 + action * .17 + launch * .20) * (foreground ? 1 : .55);
    const tint = index % 4 === 0 ? state.ink : INDEX_CYAN;
    trace(ctx, x, y, baseX - lastX, baseY - lastY, .9, tint, alpha * .73);
    voxel(ctx, x, y, sample.size * scale, tint, '#d9f6ff', alpha);
  }
}

function drawPortalParticles(ctx, state, foreground, count, action, launch) {
  const opening = clamp(state.charge * .55 + launch * .85);
  for (let index = 0; index < count; index++) {
    const sample = PARTICLES[index];
    const depth = fraction(sample.offset + state.motionTime * (sample.speed + .06));
    const blend = clamp((depth - .54) / .20);
    const front = blend * blend * (3 - 2 * blend);
    const layer = foreground ? front * .86 : (1 - front) * .58;
    if (layer <= .001) continue;
    const trail = Math.sin(sample.phase + depth * 5.8);
    const perspective = depth ** 1.4;
    const radius = (16 + perspective * (47 + opening * 31)) * sample.spread;
    const x = mix(327, 253, perspective) + trail * radius;
    const y = Math.min(516, mix(289, 462 + opening * 30, perspective) + Math.cos(sample.phase) * radius * .48);
    const alpha = state.entrance * envelope(depth) * (.06 + state.breath * .04 + action * .21 + launch * .33) * layer;
    const size = sample.size * (.56 + perspective * 1.32 + launch * .28);
    const tint = index % 3 === 1 ? state.ink : PORTAL_VIOLET;
    trace(ctx, x, y, trail * (3 + launch * 9), (3 + depth * 8 + launch * 13), .84 + depth * .38, tint, alpha * .74);
    ember(ctx, x, y, size, tint, index % 7 === 0 ? WARM_GLINT : '#e9ddff', alpha);
  }
}

const RENDERERS = { a: drawOpticalParticles, b: drawIndexParticles, c: drawPortalParticles };

export function drawSearchParticles(ctx, state, effectId, foreground = false) {
  if (state.reduced || state.entrance <= .01 || !Object.hasOwn(RENDERERS, effectId)) return;
  const action = clamp(state.focus * .42 + state.signal * .25 + state.charge * .43);
  const launch = state.launch === null ? 0 : envelope((state.launch - .025) / .91);
  const count = state.compact ? 6 : PARTICLES.length;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  RENDERERS[effectId](ctx, state, foreground, count, action, launch);
  ctx.restore();
}
