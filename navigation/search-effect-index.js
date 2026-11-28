import { drawIndexJunction } from './search-index-junction.js';
import { drawIndexVolumes } from './search-index-volumes.js';

// Coordinates are traced from the index artwork in its 640-unit canvas space.
const ORIGIN = [97, 79];
const JUNCTION = [276, 194];
const BEACON = [467, 375];
const INBOUND = [ORIGIN, [96, 94], [129, 108], [129, 125], [174, 140], [174, 144], [201, 150], [201, 172], [214, 178]];
const SPINE = makeRoute([
  ...INBOUND, JUNCTION, [287, 238], [293, 259], [350, 285], [350, 302], [368, 311],
  [422, 329], [422, 350], [440, 359], BEACON,
]);
const ENGINE_BRANCHES = {
  baidu: makeRoute([JUNCTION, [241, 257], [198, 273], [174, 284], [150, 288]]),
  bing: makeRoute([JUNCTION, ...INBOUND.slice().reverse()]),
  google: makeRoute([JUNCTION, [336, 198], [383, 169], [411, 146], [429, 105]]),
  yuanbao: makeRoute([JUNCTION, [354, 221], [408, 233], [478, 240], [503, 223], [509, 210]]),
};
// Keep light traveling through the actual housing behind its metal rim.
const HOUSING = [[196, 203], [200, 188], [210, 176], [216, 159], [276, 145], [321, 161],
  [340, 171], [342, 205], [352, 211], [352, 221], [342, 224], [326, 237],
  [300, 246], [294, 256], [276, 275], [237, 265], [218, 243], [197, 233]];
const TAU = Math.PI * 2;
const GRID_PLANES = [
  { corners: [[55, 136], [192, 58], [425, 113], [286, 191]], depth: -.65, color: '#5587ed' },
  { corners: [[89, 306], [329, 178], [575, 244], [333, 372]], depth: .24, color: '#54bed8' },
  { corners: [[276, 403], [423, 312], [608, 390], [465, 481]], depth: .8, color: '#67f1fd' },
];
const IMPACT_AT = .53;
const JUNCTION_AT = .27;
const JUNCTION_DISTANCE = SPINE.offsets[INBOUND.length] / SPINE.length;
const FRAGMENTS = Array.from({ length: 22 }, (_, index) => ({
  angle: index * 2.3999632,
  speed: .55 + (index * 31 % 19) / 35,
  lift: 20 + (index * 17 % 23) * 2.6,
  size: 1.4 + (index * 9 % 13) * .19,
}));
const clamp = value => Math.max(0, Math.min(1, value));
const lerp = (from, to, progress) => from + (to - from) * progress;

function makeRoute(points) {
  const offsets = [0];
  for (let index = 1; index < points.length; index++) {
    const [x, y] = points[index];
    const [previousX, previousY] = points[index - 1];
    offsets.push(offsets[index - 1] + Math.hypot(x - previousX, y - previousY));
  }
  return { points, offsets, length: offsets.at(-1) };
}

function drawTrace(ctx, route, from, to) {
  const start = from * route.length;
  const end = to * route.length;
  ctx.beginPath();
  let cursor;
  for (let index = 1; index < route.points.length; index++) {
    const left = route.offsets[index - 1];
    const right = route.offsets[index];
    if (right <= start || left >= end) continue;
    const [x0, y0] = route.points[index - 1];
    const [x1, y1] = route.points[index];
    if (!cursor) {
      const position = (Math.max(start, left) - left) / (right - left);
      ctx.moveTo(lerp(x0, x1, position), lerp(y0, y1, position));
    }
    const position = (Math.min(end, right) - left) / (right - left);
    cursor = [lerp(x0, x1, position), lerp(y0, y1, position)];
    ctx.lineTo(...cursor);
  }
  return cursor;
}

function line(ctx, color, width, opacity) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = opacity;
  ctx.stroke();
}

function cube(ctx, x, y, size, color, opacity) {
  const rise = size * .46;
  ctx.beginPath();
  ctx.moveTo(x - size, y);
  ctx.lineTo(x, y - rise);
  ctx.lineTo(x + size, y);
  ctx.lineTo(x, y + rise);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.globalAlpha = opacity * .16;
  ctx.fill();
  ctx.moveTo(x - size, y);
  ctx.lineTo(x - size, y + rise);
  ctx.lineTo(x, y + rise * 2);
  ctx.lineTo(x + size, y + rise);
  ctx.lineTo(x + size, y);
  ctx.moveTo(x, y + rise);
  ctx.lineTo(x, y + rise * 2);
  line(ctx, color, .9, opacity);
}

function drawDepthPlanes(ctx, state) {
  const activity = state.focus * .38 + state.charge * .3 + state.signal * .32;
  const x = state.reduced ? 0 : state.parallaxX;
  const y = state.reduced ? 0 : state.parallaxY;
  for (const { corners: [a, b, c, d], color, depth } of GRID_PLANES) {
    const opacity = state.entrance * (depth < 0 ? .15 : .24) * (.8 + activity * .36);
    ctx.save();
    ctx.translate(x * depth * 18, y * depth * 15 + (1 - state.entrance) * depth * 22);
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.lineTo(...c);
    ctx.lineTo(...d);
    ctx.closePath();
    const glass = ctx.createLinearGradient(a[0], a[1], c[0], d[1]);
    glass.addColorStop(0, '#061932');
    glass.addColorStop(.74, color);
    glass.addColorStop(1, 'transparent');
    ctx.globalAlpha = opacity * .22;
    ctx.fillStyle = glass;
    ctx.fill();
    line(ctx, color, 1, opacity * .74);

    ctx.beginPath();
    const count = state.compact ? 4 : 7;
    for (let row = 1; row < count; row++) {
      const amount = row / count;
      ctx.moveTo(lerp(a[0], b[0], amount), lerp(a[1], b[1], amount));
      ctx.lineTo(lerp(d[0], c[0], amount), lerp(d[1], c[1], amount));
      ctx.moveTo(lerp(a[0], d[0], amount), lerp(a[1], d[1], amount));
      ctx.lineTo(lerp(b[0], c[0], amount), lerp(b[1], c[1], amount));
    }
    line(ctx, color, .7, opacity * .37);

    const step = depth < 0 ? 3 : 6;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1] + step);
    ctx.lineTo(d[0], d[1] + step);
    ctx.lineTo(c[0], c[1] + step);
    ctx.lineTo(...c);
    ctx.moveTo(...d);
    ctx.lineTo(d[0], d[1] + step);
    line(ctx, color, 1.15, opacity);
    for (const [cx, cy] of [a, c, d]) {
      ctx.fillStyle = color;
      ctx.globalAlpha = opacity;
      ctx.fillRect(cx - 1.3, cy - 1.3, 2.6, 2.6);
    }
    ctx.restore();
  }
}

function clipConduits(ctx) {
  ctx.beginPath();
  ctx.rect(0, 0, 640, 534);
  ctx.moveTo(...HOUSING[0]);
  for (const vertex of HOUSING.slice(1)) ctx.lineTo(...vertex);
  ctx.closePath();
  ctx.clip('evenodd');
}

function drawBranch(ctx, route, progress, state, strength) {
  if (progress <= 0 || strength <= .01) return;
  const point = drawTrace(ctx, route, 0, progress);
  line(ctx, state.ink, 8, strength * .12);
  line(ctx, state.ink, 2.65, strength * .48);
  line(ctx, state.light, .9, strength * .75);
  if (point) cube(ctx, ...point, 4.1, state.light, strength);
}

function drawBranches(ctx, state) {
  const selection = clamp(state.engineProgress);
  const activity = .23 + state.focus * .32 + state.signal * .17 + state.charge * .17;
  const branch = ENGINE_BRANCHES[state.engine] || ENGINE_BRANCHES.baidu;
  const previous = ENGINE_BRANCHES[state.previousEngine];
  if (previous && previous !== branch) {
    drawBranch(ctx, previous, 1 - selection, state, state.entrance * activity * (1 - selection));
  }
  drawBranch(ctx, branch, selection, state, state.entrance * activity);
}

function drawPulse(ctx, state, progress, size, alpha) {
  const point = drawTrace(ctx, SPINE, Math.max(0, progress - .095), progress);
  if (!point) return;
  line(ctx, state.ink, 11, alpha * .22);
  line(ctx, state.light, 2.7, alpha);
  cube(ctx, ...point, size, state.light, alpha);
}

function drawSpine(ctx, state, charge, travel) {
  if (charge <= .001) return;
  const alpha = state.entrance * (.63 + state.signal * .24);
  drawTrace(ctx, SPINE, 0, charge);
  line(ctx, state.ink, 15, alpha * .23);
  line(ctx, state.ink, 5.2, alpha * .77);
  line(ctx, state.light, 1.85, alpha);

  if (state.reduced) return;
  if (travel !== null) {
    if (travel > .001) drawPulse(ctx, state, travel, 6.5, state.entrance);
    if (travel > .12) drawPulse(ctx, state, travel - .12, 4.2, state.entrance * .58);
    return;
  }
  const span = Math.min(.27, charge * .91);
  const drift = (state.time * (.16 + state.signal * .22)) % span;
  drawPulse(ctx, state, charge - drift, 3.7, alpha);
  if (!state.compact && charge > .38) {
    drawPulse(ctx, state, charge * .56 - drift * .35, 2.8, alpha * .52);
  }
}

function routeTravel(launch) {
  if (launch === null) return null;
  if (launch <= JUNCTION_AT) return JUNCTION_DISTANCE * (launch / JUNCTION_AT) ** .86;
  const outbound = clamp((launch - JUNCTION_AT) / (IMPACT_AT - JUNCTION_AT));
  return lerp(JUNCTION_DISTANCE, 1, 1 - (1 - outbound) ** 1.55);
}

function jolt(ctx, state, launch) {
  if (launch === null || launch < IMPACT_AT) return;
  const time = (launch - IMPACT_AT) / .17;
  if (time >= 1) return;
  const impulse = Math.min(1, time * 14) * Math.exp(-time * 4.8) * (1 - time);
  const amplitude = impulse * (state.compact ? 5.5 : 11.5);
  ctx.translate(Math.sin(time * 23) * amplitude, Math.sin(time * 19 + .6) * amplitude * .54);
}

function tiltIndex(ctx, state) {
  if (state.reduced) return;
  const { parallaxX: yaw, parallaxY: pitch } = state;
  ctx.translate(320, 267);
  ctx.transform(1 - Math.abs(yaw) * .026, yaw * .043, pitch * .063, 1 - Math.abs(pitch) * .022, 0, 0);
  ctx.translate(-320, -267);
}

function drawImpact(ctx, state, launch) {
  if (launch === null || launch < IMPACT_AT) return;
  const age = clamp((launch - IMPACT_AT) / (1 - IMPACT_AT));
  const fade = state.entrance * (1 - age) ** .85;
  const [x, y] = BEACON;
  const bloom = Math.sin(Math.PI * clamp(age / .64)) * fade;
  const radius = 59 + age * 28;
  const glow = ctx.createRadialGradient(x, y, 1, x, y, radius);
  glow.addColorStop(0, '#f2fcff');
  glow.addColorStop(.17, state.light);
  glow.addColorStop(.34, state.ink);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.globalAlpha = bloom * .82;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);

  const shaft = Math.sin(Math.PI * clamp(age / .78)) * fade;
  if (shaft > .01) {
    const head = y - (65 + 77 * age);
    const beam = ctx.createLinearGradient(x, head, x, y + 10);
    beam.addColorStop(0, 'transparent');
    beam.addColorStop(.68, state.ink);
    beam.addColorStop(1, state.light);
    ctx.beginPath();
    ctx.moveTo(x - 2, head);
    ctx.lineTo(x + 4, head);
    ctx.lineTo(x + 21, y - 3);
    ctx.lineTo(x, y + 10);
    ctx.lineTo(x - 21, y - 3);
    ctx.closePath();
    ctx.fillStyle = beam;
    ctx.globalAlpha = shaft * .49;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 1, head + 15);
    ctx.lineTo(x, y + 7);
    line(ctx, beam, 9, shaft * .41);
    line(ctx, state.light, 1.4, shaft * .82);
  }

  const waves = state.compact ? 2 : 3;
  for (let wave = 0; wave < waves; wave++) {
    const spread = (age - wave * .17) / (.82 - wave * .04);
    if (spread <= 0 || spread >= 1) continue;
    const size = 13 + (1 - (1 - spread) ** 1.4) * (111 - wave * 14);
    const strength = Math.sin(spread * Math.PI) * fade * (1 - wave * .19);
    ctx.beginPath();
    for (let arc = 0; arc < 6; arc++) {
      const start = arc * TAU / 6 + wave * .24;
      ctx.moveTo(x + Math.cos(start) * size, y + Math.sin(start) * size * .43);
      ctx.ellipse(x, y, size, size * .43, 0, start, start + .82);
    }
    line(ctx, state.ink, 9 - spread * 5, strength * .38);
    line(ctx, wave === 1 ? '#e5f0ff' : state.light, 2.4 - spread * 1.15, strength);
  }

  const flight = 1 - (1 - age) ** 1.6;
  const count = state.compact ? 10 : FRAGMENTS.length;
  for (let index = 0; index < count; index++) {
    const fragment = FRAGMENTS[index];
    const depth = Math.sin(fragment.angle);
    const distance = flight * (20 + fragment.speed * 103);
    const lift = Math.sin(age * Math.PI * .82) * fragment.lift;
    const dx = Math.cos(fragment.angle) * distance, dy = depth * distance * .44;
    const px = x + dx, py = y + dy - lift;
    const alpha = fade * Math.sin(Math.PI * clamp(age * 2.6)) * (.71 + depth * .25);
    const size = fragment.size * (1 + depth * .24) * (1 - age * .25);
    if (alpha <= .025) continue;
    ctx.beginPath();
    ctx.moveTo(px - dx * .21, py - dy * .21 + lift * .22);
    ctx.lineTo(px, py);
    line(ctx, state.ink, 1.55, alpha * .72);
    cube(ctx, px, py, size, state.light, alpha);
  }
}

export function drawIndex(ctx, state, drawArtwork) {
  const launch = state.reduced ? null : state.launch;
  const travel = routeTravel(launch);
  const charge = Math.max(state.charge, travel ?? 0);

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  jolt(ctx, state, launch);
  tiltIndex(ctx, state);
  drawDepthPlanes(ctx, state);
  drawIndexVolumes(ctx, state);
  drawArtwork(.99);

  ctx.save();
  clipConduits(ctx);
  drawBranches(ctx, state);
  drawSpine(ctx, state, charge, travel);
  ctx.restore();

  ctx.globalAlpha = 1;
  drawIndexVolumes(ctx, state, true);
  drawIndexJunction(ctx, state);
  drawImpact(ctx, state, launch);
  ctx.restore();
}
