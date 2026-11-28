// Engine clusters are registered to the route, with depth measured relative to its screen plane.
const CLUSTERS = [
  { id: 'bing', x: 97, y: 79, size: 15, depth: -.78, tint: '#62aaff', light: '#d7eeff', shade: '#101e3b' },
  { id: 'google', x: 429, y: 105, size: 16, depth: -.46, tint: '#bc96ff', light: '#f2ddff', shade: '#281d40' },
  { id: 'yuanbao', x: 509, y: 210, size: 15, depth: .06, tint: '#ffb475', light: '#fff0cb', shade: '#382618' },
  { id: 'baidu', x: 150, y: 288, size: 17, depth: .28, tint: '#52e4b5', light: '#d5ffee', shade: '#112e2d' },
  { id: 'terminal', x: 467, y: 375, size: 28, depth: .86, tint: '#52e1fa', light: '#d7fbff', shade: '#112c40' },
];

const CORNERS = [
  [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
  [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
];
const SIDES = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 4, 7, 3], [1, 2, 6, 5], [3, 7, 6, 2], [0, 1, 5, 4]];
const TAU = Math.PI * 2;
const limit = value => Math.max(0, Math.min(1, value));
const mix = (left, right, amount) => left + (right - left) * amount;
const smooth = value => value * value * (3 - 2 * value);

function blendColor(base, accent, amount) {
  if (amount <= .001 || !accent) return base;
  const packed = Number.parseInt(base.slice(1), 16);
  const red = Math.round(mix(packed >> 16, accent[0], amount));
  const green = Math.round(mix(packed >> 8 & 255, accent[1], amount));
  const blue = Math.round(mix(packed & 255, accent[2], amount));
  return `rgb(${red},${green},${blue})`;
}

function createProjection(cluster, state, index) {
  const { time, reduced, focus, parallaxX, parallaxY } = state;
  const motion = reduced ? 0 : time;
  const hoverX = reduced ? 0 : (parallaxX || 0);
  const hoverY = reduced ? 0 : (parallaxY || 0);
  const yaw = .68 + hoverX * .48 + Math.sin(motion * .77 + index * .55) * .22;
  const pitch = .37 + hoverY * .22;
  const turn = Math.cos(yaw), swing = Math.sin(yaw);
  const tip = Math.cos(pitch), lift = Math.sin(pitch);
  const x0 = cluster.x + hoverX * cluster.depth * 7;
  const y0 = cluster.y + hoverY * cluster.depth * 4 + Math.sin(motion * 1.47 + index) * focus * 1.6;
  return (x, y, z) => {
    const x1 = x * turn + z * swing;
    const z1 = z * turn - x * swing;
    const y2 = y * tip - z1 * lift;
    const depth = y * lift + z1 * tip;
    const scale = 246 / (246 - depth);
    return { x: x0 + x1 * scale, y: y0 - y2 * scale, depth };
  };
}

function outline(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length; index++) ctx.lineTo(points[index].x, points[index].y);
  ctx.closePath();
}

function stroke(ctx, color, width, alpha) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = limit(alpha);
  ctx.stroke();
}

function box(project, x, y, z, halfX, halfY, halfZ) {
  const vertices = CORNERS.map(([a, b, c]) => project(x + a * halfX, y + b * halfY, z + c * halfZ));
  return SIDES.map(side => {
    const points = side.map(index => vertices[index]);
    const [a, b, c] = points;
    const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    return { points, area, depth: points.reduce((sum, point) => sum + point.depth, 0) / 4 };
  }).sort((a, b) => a.depth - b.depth);
}

function drawChip(ctx, faces, shade, tint, light, energy, alpha) {
  for (const { points, area } of faces) {
    if (area > 0) continue;
    outline(ctx, points);
    ctx.fillStyle = shade;
    ctx.globalAlpha = alpha * .69;
    ctx.fill();
    stroke(ctx, tint, 2.4, alpha * (.06 + energy * .1));
    stroke(ctx, light, .7, alpha * (.41 + energy * .31));
  }
}

function drawBacklight(ctx, cluster, opacity, energy, tint) {
  const { x, y, size } = cluster;
  const radius = size * (2.85 + energy * .52);
  const glow = ctx.createRadialGradient(x, y, 2, x, y + 4, radius);
  glow.addColorStop(0, '#d8f5ff');
  glow.addColorStop(.28, tint);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.globalAlpha = opacity * (.085 + energy * .145);
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function drawWindowCaustics(ctx, cluster, state, energy, tint, light, index) {
  const { x, y, size } = cluster;
  const pulse = state.reduced ? .52 : .5 + Math.sin(state.time * 1.34 + index * .91) * .34;
  const parallax = state.reduced ? 0 : (state.parallaxX || 0);
  const alpha = state.entrance * (.105 + energy * .24);
  const seam = y + mix(-size * .49, size * .52, pulse);
  ctx.save();
  // Keep the scan inside the front planes already painted in the material artwork.
  ctx.beginPath();
  ctx.moveTo(x, y - size * .88);
  ctx.lineTo(x + size * .8, y - size * .34);
  ctx.lineTo(x + size * .8, y + size * .40);
  ctx.lineTo(x, y + size * .85);
  ctx.lineTo(x - size * .8, y + size * .40);
  ctx.lineTo(x - size * .8, y - size * .34);
  ctx.closePath();
  ctx.clip();
  ctx.globalCompositeOperation = 'screen';

  const scan = ctx.createLinearGradient(0, seam - size * .29, 0, seam + size * .29);
  scan.addColorStop(0, 'transparent');
  scan.addColorStop(.44, light);
  scan.addColorStop(.58, tint);
  scan.addColorStop(1, 'transparent');
  ctx.globalAlpha = alpha * .46;
  ctx.fillStyle = scan;
  ctx.fillRect(x - size, seam - size * .29, size * 2, size * .58);

  const offset = size * (.14 + parallax * .13);
  ctx.beginPath();
  ctx.moveTo(x - size * .69, seam - size * .31);
  ctx.lineTo(x + offset, seam + size * .2);
  ctx.lineTo(x + size * .65, seam - size * .23);
  stroke(ctx, tint, 3.1, alpha * .31);
  stroke(ctx, light, .7, alpha);
  if (!state.compact) {
    ctx.beginPath();
    ctx.moveTo(x + offset, seam + size * .2);
    ctx.lineTo(x + offset + parallax * 2, seam + size * .52);
    stroke(ctx, light, .62, alpha * .54);
  }
  ctx.restore();
}

function drawSatellites(ctx, project, cluster, state, energy, tint, light, foreground) {
  const count = state.compact ? 2 : 3;
  const phase = state.reduced ? 0 : state.time * .62;
  const alpha = state.entrance;
  const size = cluster.size;
  for (let index = 0; index < count; index++) {
    const angle = phase + index * TAU / count + cluster.depth * 2;
    const radius = size * (1.3 + (index % 3) * .21 + energy * .14);
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
    const y = size * (.12 + Math.sin(angle * 1.9 + index) * .66);
    const node = project(x, y, z);
    const front = smooth(limit(.5 + node.depth / (size * .44)));
    const strength = foreground ? front * .67 : (1 - front) * .44;
    if (strength <= .005) continue;
    const trail = project(Math.cos(angle - .19) * radius, y - size * .06, Math.sin(angle - .19) * radius);
    ctx.beginPath();
    ctx.moveTo(trail.x, trail.y);
    ctx.lineTo(node.x, node.y);
    stroke(ctx, tint, 2.2, alpha * strength * .19);
    stroke(ctx, tint, .7, alpha * strength * .81);
    const chip = box(project, x, y, z, size * .12, size * .095, size * .12);
    drawChip(ctx, chip, cluster.shade, tint, light, energy, alpha * strength);
    if (foreground) {
      ctx.fillStyle = light;
      ctx.globalAlpha = alpha * strength * (.48 + energy * .48);
      ctx.fillRect(node.x - 1, node.y - 1, 2, 2);
    }
  }
}

export function drawIndexVolumes(ctx, state, foreground = false) {
  if (state.entrance <= 0) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const ink = state.ink.match(/\d+/g)?.map(Number);
  const highlight = state.light.match(/\d+/g)?.map(Number);
  for (const [index, cluster] of CLUSTERS.entries()) {
    const active = cluster.id === state.engine ? state.engineProgress :
      cluster.id === state.previousEngine ? 1 - state.engineProgress : 0;
    const arrival = cluster.id === 'terminal' && state.launch !== null && !state.reduced ?
      smooth(limit((state.launch - .45) / .14)) * (1 - smooth(limit((state.launch - .59) / .34))) : 0;
    const energy = limit(.18 + (state.breath ?? .5) * .09 + state.focus * .22 + active * .24 + state.signal * .12 + arrival * .52);
    const accent = smooth(limit(active * .88 + arrival * .63));
    const tint = blendColor(cluster.tint, ink, accent);
    const light = blendColor(cluster.light, highlight, accent);
    const project = createProjection(cluster, state, index);
    if (foreground) drawWindowCaustics(ctx, cluster, state, energy, tint, light, index);
    else drawBacklight(ctx, cluster, state.entrance, energy, tint);
    drawSatellites(ctx, project, cluster, state, energy, tint, light, foreground);
  }
  ctx.restore();
}
