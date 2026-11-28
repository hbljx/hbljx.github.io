import { drawIndexJunction } from './search-index-junction.js';
import { drawIndexVolumes } from './search-index-volumes.js';

const lerp = (from, to, progress) => from + (to - from) * progress;

// Coordinates are traced from the index artwork in its 640-unit canvas space.
const ORIGIN = [97, 79];
const JUNCTION = [276, 194];
const BEACON = [467, 375];
const INBOUND = [ORIGIN, [96, 94], [129, 108], [129, 125], [174, 140], [174, 144], [201, 150], [201, 172], [214, 178]];
const SPINE = makeRoute([
  ...INBOUND, JUNCTION, [287, 238], [293, 259], [350, 285], [350, 302], [368, 311],
  [422, 329], [422, 350], [440, 359], BEACON,
], 6);
const ENGINE_BRANCHES = {
  baidu: makeRoute([JUNCTION, [241, 257], [198, 273], [174, 284], [150, 288]]),
  bing: makeRoute([JUNCTION, ...INBOUND.slice().reverse()]),
  google: makeRoute([JUNCTION, [336, 198], [383, 169], [411, 146], [429, 105]]),
  yuanbao: makeRoute([JUNCTION, [354, 221], [408, 233], [478, 240], [503, 223], [509, 210]]),
};
const CLICK_BRANCHES = [
  [[0, 0], [25, 0], [25, -19], [64, -19], [64, -34], [88, -34]],
  [[0, 0], [0, 20], [18, 20], [18, 50], [42, 50]],
  [[0, 0], [-23, 0], [-23, 17], [-62, 17], [-62, 31], [-82, 31]],
  [[0, 0], [0, -24], [-23, -24], [-23, -53], [-42, -53]],
].map(points => makeRoute(points));
// Keep light traveling through the actual housing behind its metal rim.
const HOUSING = [[196, 203], [200, 188], [210, 176], [216, 159], [276, 145], [321, 161],
  [340, 171], [342, 205], [352, 211], [352, 221], [342, 224], [326, 237],
  [300, 246], [294, 256], [276, 275], [237, 265], [218, 243], [197, 233]];
const GRID_PLANES = [
  { corners: [[55, 136], [192, 58], [425, 113], [286, 191]], depth: -.65, color: '#5587ed' },
  { corners: [[89, 306], [329, 178], [575, 244], [333, 372]], depth: .24, color: '#54bed8' },
  { corners: [[276, 403], [423, 312], [608, 390], [465, 481]], depth: .8, color: '#67f1fd' },
];
const IMPACT_AT = .53;
const FRAGMENTS = Array.from({ length: 12 }, (_, index) => ({
  angle: index * 2.3999632,
  speed: .55 + (index * 31 % 19) / 35,
  lift: 20 + (index * 17 % 23) * 2.6,
  size: 1.4 + (index * 9 % 13) * .19,
}));
const clamp = value => Math.max(0, Math.min(1, value));
const smooth = value => value * value * (3 - 2 * value);

function roundCorners(points, radius) {
  const rounded = [points[0]];
  for (let index = 1; index < points.length - 1; index++) {
    const [x, y] = points[index];
    const [priorX, priorY] = points[index - 1];
    const [nextX, nextY] = points[index + 1];
    const inFraction = Math.min(.36, radius / Math.hypot(priorX - x, priorY - y));
    const outFraction = Math.min(.36, radius / Math.hypot(nextX - x, nextY - y));
    const inX = lerp(x, priorX, inFraction), inY = lerp(y, priorY, inFraction);
    const outX = lerp(x, nextX, outFraction), outY = lerp(y, nextY, outFraction);
    for (let sample = 0; sample <= 4; sample++) {
      const progress = sample / 4;
      rounded.push([
        lerp(lerp(inX, x, progress), lerp(x, outX, progress), progress),
        lerp(lerp(inY, y, progress), lerp(y, outY, progress), progress),
      ]);
    }
  }
  rounded.push(points.at(-1));
  return rounded;
}

function makeRoute(points, rounding = 0) {
  if (rounding) points = roundCorners(points, rounding);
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
  let tailX, tailY, headX, headY;
  for (let index = 1; index < route.points.length; index++) {
    const left = route.offsets[index - 1];
    const right = route.offsets[index];
    if (right <= start) continue;
    if (left >= end) break;
    const [x0, y0] = route.points[index - 1];
    const [x1, y1] = route.points[index];
    if (tailX === undefined) {
      const position = (Math.max(start, left) - left) / (right - left);
      tailX = lerp(x0, x1, position);
      tailY = lerp(y0, y1, position);
      ctx.moveTo(tailX, tailY);
    }
    const position = (Math.min(end, right) - left) / (right - left);
    headX = lerp(x0, x1, position);
    headY = lerp(y0, y1, position);
    ctx.lineTo(headX, headY);
  }
  return headX === undefined ? null : [headX, headY, tailX, tailY];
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
    const opacity = state.entrance * (depth < 0 ? .11 : .17) * (.79 + activity * .32);
    ctx.save();
    ctx.translate(x * depth * 13, y * depth * 10 + (1 - state.entrance) * depth * 13);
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
  line(ctx, state.ink, 7, strength * .1);
  line(ctx, state.ink, 2.3, strength * .44);
  line(ctx, state.light, .85, strength * .63);
  if (point) cube(ctx, point[0], point[1], 3.6, state.light, strength * .78);
}

function drawBranches(ctx, state) {
  const selection = clamp(state.engineProgress);
  const activity = .18 + (state.breath ?? .5) * .07 + state.focus * .24 + state.signal * .11 + state.charge * .13;
  const branch = ENGINE_BRANCHES[state.engine] || ENGINE_BRANCHES.baidu;
  const previous = ENGINE_BRANCHES[state.previousEngine];
  if (previous && previous !== branch) {
    drawBranch(ctx, previous, 1 - selection, state, state.entrance * activity * (1 - selection));
  }
  drawBranch(ctx, branch, selection, state, state.entrance * activity);
}

function drawPulse(ctx, state, progress, trailLength, size, opacity) {
  if (progress <= .001 || opacity <= .005) return;
  const point = drawTrace(ctx, SPINE, Math.max(0, progress - trailLength), progress);
  if (!point) return;
  const [x, y, tailX, tailY] = point;
  const trail = ctx.createLinearGradient(tailX, tailY, x, y);
  trail.addColorStop(0, 'transparent');
  trail.addColorStop(.53, state.ink);
  trail.addColorStop(1, state.light);
  line(ctx, trail, 8, opacity * .26);
  line(ctx, trail, 2.1, opacity * .83);
  cube(ctx, x, y, size, state.light, opacity * .83);
}

function drawSpine(ctx, state, launch) {
  const { charge, entrance, signal } = state;
  const alpha = entrance * (.42 + (state.breath ?? .5) * .09 + signal * .11);
  if (charge > .001) {
    drawTrace(ctx, SPINE, 0, charge);
    line(ctx, state.ink, 10, alpha * .22);
    line(ctx, state.ink, 3.75, alpha * .68);
    line(ctx, state.light, 1.35, alpha);
  }

  if (state.reduced) return;
  if (launch !== null) {
    // A single eased route carries the same momentum through the junction.
    const flight = smooth(clamp(launch / IMPACT_AT));
    const settle = 1 - smooth(clamp((launch - IMPACT_AT) / .15));
    drawPulse(ctx, state, flight, .16, 5.2, entrance * settle * smooth(clamp(flight / .11)) * .86);
    return;
  }

  if (charge <= .001) return;
  const span = Math.min(.29, charge * .96);
  const motionTime = state.motionTime ?? state.time;
  const count = state.compact ? 1 : 2;
  for (let index = 0; index < count; index++) {
    const cycle = (motionTime * .57 + index * .52) % 1;
    const progress = charge - span * (1 - cycle);
    const fade = Math.sin(cycle * Math.PI) ** 1.4;
    const strength = fade * (1 - index * .43) * smooth(clamp(charge / .19));
    drawPulse(ctx, state, progress, .081, 3.35 - index * .65, strength * alpha);
  }
}

function tiltIndex(ctx, state) {
  if (state.reduced) return;
  const { parallaxX: yaw, parallaxY: pitch } = state;
  ctx.translate(320, 267);
  ctx.transform(1 - Math.abs(yaw) * .016, yaw * .028, pitch * .038, 1 - Math.abs(pitch) * .016, 0, 0);
  ctx.translate(-320, -267);
}

function drawImpact(ctx, state, launch) {
  if (launch === null || launch < IMPACT_AT) return;
  const age = clamp((launch - IMPACT_AT) / (1 - IMPACT_AT));
  const fade = state.entrance * (1 - age) ** .85;
  const [x, y] = BEACON;
  const bloom = smooth(clamp(age / .17)) * (1 - smooth(clamp((age - .17) / .67)));
  const radius = 37 + age * 19;
  const glow = ctx.createRadialGradient(x, y, 1, x, y, radius);
  glow.addColorStop(0, state.light);
  glow.addColorStop(.29, state.ink);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.globalAlpha = bloom * fade * .62;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);

  const waves = state.compact ? 1 : 2;
  for (let wave = 0; wave < waves; wave++) {
    const spread = clamp((age - wave * .16) / .69);
    const size = lerp(15, 64 - wave * 13, 1 - (1 - spread) ** 1.6);
    const strength = Math.sin(spread * Math.PI) ** 2 * fade * (1 - wave * .45);
    ctx.beginPath();
    ctx.ellipse(x, y, size, size * .43, 0, 0, Math.PI * 2);
    line(ctx, state.ink, 3.3 - spread * 1.5, strength * .36);
    line(ctx, state.light, 1.15 - spread * .4, strength * .66);
  }
  const flight = 1 - (1 - age) ** 1.6;
  const count = state.compact ? 6 : FRAGMENTS.length;
  for (let index = 0; index < count; index++) {
    const fragment = FRAGMENTS[index];
    const depth = Math.sin(fragment.angle);
    const distance = flight * (16 + fragment.speed * 58);
    const lift = Math.sin(age * Math.PI * .82) * fragment.lift * .63;
    const dx = Math.cos(fragment.angle) * distance, dy = depth * distance * .44;
    const px = x + dx, py = y + dy - lift;
    const alpha = fade * Math.sin(Math.PI * age) ** 2 * (.57 + depth * .24);
    const size = fragment.size * (1 + depth * .24) * (1 - age * .25);
    if (alpha <= .025) continue;
    ctx.beginPath();
    ctx.moveTo(px - dx * .21, py - dy * .21 + lift * .22);
    ctx.lineTo(px, py);
    line(ctx, state.ink, 1.15, alpha * .53);
    cube(ctx, px, py, size, state.light, alpha);
  }
}

export function drawIndex(ctx, state, drawArtwork) {
  const launch = state.reduced ? null : state.launch;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  tiltIndex(ctx, state);
  drawDepthPlanes(ctx, state);
  drawIndexVolumes(ctx, state);
  drawArtwork(.99);

  ctx.save();
  clipConduits(ctx);
  drawBranches(ctx, state);
  drawSpine(ctx, state, launch);
  ctx.restore();

  ctx.globalAlpha = 1;
  drawIndexVolumes(ctx, state, true);
  drawIndexJunction(ctx, state);
  drawImpact(ctx, state, launch);
  ctx.restore();
}

export function drawClick(ctx, state, x, y, progress) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'miter';

  const core = 1 - clamp(progress / .43);
  if (core > 0) {
    ctx.fillStyle = state.ink;
    ctx.globalAlpha = core * .35;
    ctx.fillRect(-11, -11, 22, 22);
    ctx.strokeStyle = state.light;
    ctx.lineWidth = 2;
    ctx.globalAlpha = core;
    ctx.strokeRect(-7, -7, 14, 14);
    ctx.fillStyle = state.light;
    ctx.fillRect(-2, -2, 4, 4);
  }

  const opacity = 1 - smooth(clamp((progress - .36) / .64));
  const count = state.compact ? 3 : CLICK_BRANCHES.length;
  for (let index = 0; index < count; index++) {
    const route = CLICK_BRANCHES[index];
    const age = clamp((progress - index * .045) / .45);
    const distance = 1 - (1 - age) ** 2;
    if (!distance) continue;
    const point = drawTrace(ctx, route, 0, distance);
    line(ctx, state.ink, 8, opacity * .24);
    line(ctx, state.ink, 3, opacity * .72);
    line(ctx, state.light, 1, opacity * .8);

    ctx.fillStyle = state.ink;
    ctx.globalAlpha = opacity * .94;
    for (let node = 1; node < route.points.length - 1; node += 2) {
      if (route.offsets[node] > distance * route.length) break;
      const [nodeX, nodeY] = route.points[node];
      ctx.fillRect(nodeX - 2, nodeY - 2, 4, 4);
    }
    if (point) cube(ctx, point[0], point[1], 4.6, state.light, opacity);
  }
  ctx.restore();
}
