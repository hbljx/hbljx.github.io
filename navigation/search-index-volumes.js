// Engine clusters are registered to the route, with depth measured relative to its screen plane.
const CLUSTERS = [
  { id: 'bing', x: 105, y: 96, size: 24, depth: -.78, tint: '#62aaff', light: '#d7eeff', shade: '#101e3b' },
  { id: 'google', x: 400, y: 176, size: 27, depth: -.46, tint: '#bc96ff', light: '#f2ddff', shade: '#281d40' },
  { id: 'yuanbao', x: 467, y: 243, size: 22, depth: .06, tint: '#ffb475', light: '#fff0cb', shade: '#382618' },
  { id: 'baidu', x: 156, y: 338, size: 29, depth: .28, tint: '#52e4b5', light: '#d5ffee', shade: '#112e2d' },
  { id: 'terminal', x: 490, y: 382, size: 38, depth: .86, tint: '#52e1fa', light: '#d7fbff', shade: '#112c40' },
];

const CORNERS = [
  [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
  [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
];
const SIDES = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 4, 7, 3], [1, 2, 6, 5], [3, 7, 6, 2], [0, 1, 5, 4]];
const TAU = Math.PI * 2;
const limit = value => Math.max(0, Math.min(1, value));
const mix = (left, right, amount) => left + (right - left) * amount;

function createProjection(cluster, state, index) {
  const { time, reduced, focus, parallaxX, parallaxY } = state;
  const motion = reduced ? 0 : time;
  const hoverX = reduced ? 0 : (parallaxX || 0);
  const hoverY = reduced ? 0 : (parallaxY || 0);
  const yaw = .68 + hoverX * .48 + Math.sin(motion * .77 + index * .55) * .22;
  const pitch = .37 + hoverY * .22;
  const turn = Math.cos(yaw), swing = Math.sin(yaw);
  const tip = Math.cos(pitch), lift = Math.sin(pitch);
  const x0 = cluster.x + hoverX * cluster.depth * 17;
  const y0 = cluster.y + hoverY * cluster.depth * 10 + Math.sin(motion * 1.47 + index) * focus * 3;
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

function connect(ctx, from, to) {
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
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

function shell(ctx, faces, shade, tint, light, energy, alpha, glass = false) {
  for (const { points, area } of faces) {
    if (area > 0) continue;
    outline(ctx, points);
    if (glass) {
      const [a, , c] = points;
      const gradient = ctx.createLinearGradient(a.x, a.y, c.x, c.y);
      gradient.addColorStop(0, shade);
      gradient.addColorStop(.3, tint);
      gradient.addColorStop(.48, light);
      gradient.addColorStop(.57, tint);
      gradient.addColorStop(1, shade);
      ctx.fillStyle = gradient;
      ctx.globalAlpha = alpha * (.08 + energy * .1);
    } else {
      ctx.fillStyle = shade;
      ctx.globalAlpha = alpha * .62;
    }
    ctx.fill();
    stroke(ctx, tint, glass ? 4.2 : 2.7, alpha * (.06 + energy * .1));
    stroke(ctx, glass ? light : tint, glass ? .95 : .72, alpha * (.39 + energy * .27));
  }
}

function terminalLight(ctx, project, cluster, state, energy, tint) {
  const { x, y } = project(0, 0, 0);
  const radius = cluster.size * (1.8 + energy * .64);
  const glow = ctx.createRadialGradient(x, y, 2, x, y, radius);
  glow.addColorStop(0, tint);
  glow.addColorStop(.17, tint);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.globalAlpha = state.entrance * (.2 + energy * .24);
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function drawLayers(ctx, project, cluster, state, energy, tint, light) {
  const size = cluster.size;
  const alpha = state.entrance;
  const faces = box(project, 0, 1, 0, size * .78, size * .75, size * .78);

  for (const { points, area } of faces) {
    if (area <= 0) continue;
    outline(ctx, points);
    stroke(ctx, tint, .85, alpha * (.19 + energy * .12));
  }

  const layers = state.compact ? 3 : 5;
  const stack = box(project, 0, 0, 0, size * .48, size * .47, size * .48);
  shell(ctx, stack, cluster.shade, tint, light, energy, alpha * .91);
  const active = state.reduced ? layers - 1 : Math.floor((state.time * (1.1 + energy) * layers) % layers);
  for (let index = 0; index < layers; index++) {
    const height = mix(-size * .4, size * .41, index / (layers - 1));
    const spread = size * (.48 + (index % 2) * .07);
    const bright = index === active ? .82 : .47;
    const corners = [[-spread, -spread], [spread, -spread], [spread, spread], [-spread, spread]];
    outline(ctx, corners.map(([x, z]) => project(x, height, z)));
    ctx.fillStyle = tint;
    ctx.globalAlpha = alpha * (.07 + energy * .12);
    ctx.fill();
    stroke(ctx, light, index === active ? 1.18 : .76, alpha * bright);
    ctx.beginPath();
    for (let trace = 1; trace <= (state.compact ? 2 : 4); trace++) {
      const z = -spread + (trace / 5) * spread * 2;
      connect(ctx, project(-spread * .79, height, z), project(spread * (.29 + (trace % 3) * .18), height, z));
    }
    stroke(ctx, tint, .65, alpha * (.21 + energy * .28));
  }

  shell(ctx, faces, cluster.shade, tint, light, energy, alpha, true);
  const [front] = faces.filter(face => face.area < 0).sort((a, b) => a.area - b.area);
  if (!front || state.compact) return;
  ctx.beginPath();
  front.points.forEach((corner, index, points) => {
    const near = points[(index + 1) % points.length];
    const far = points[(index + points.length - 1) % points.length];
    ctx.moveTo(mix(corner.x, near.x, .1), mix(corner.y, near.y, .1));
    ctx.lineTo(corner.x, corner.y);
    ctx.lineTo(mix(corner.x, far.x, .1), mix(corner.y, far.y, .1));
  });
  stroke(ctx, light, 1.7, alpha * (.57 + energy * .32));
}

function drawSatellites(ctx, project, cluster, state, energy, tint, light, foreground) {
  const count = state.compact ? 2 : 4;
  const phase = state.reduced ? 0 : state.time * (.31 + state.focus * .35 + state.signal * .29);
  const alpha = state.entrance;
  const size = cluster.size;
  for (let index = 0; index < count; index++) {
    const angle = phase + index * TAU / count + cluster.depth * 2;
    const radius = size * (1.3 + (index % 3) * .21 + energy * .14);
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
    const y = size * (.12 + Math.sin(angle * 1.9 + index) * .66);
    const node = project(x, y, z);
    if ((node.depth >= 0) !== foreground) continue;
    const connector = project(x * .52, y * .42, z * .63);
    const dock = project(x * .45, y * .75, z * .48);
    const strength = foreground ? .72 : .38;
    ctx.beginPath();
    connect(ctx, node, connector);
    ctx.lineTo(dock.x, dock.y);
    stroke(ctx, tint, 3, alpha * strength * .16);
    stroke(ctx, tint, .8, alpha * strength);
    const chip = box(project, x, y, z, size * .13, size * .12, size * .13);
    shell(ctx, chip, cluster.shade, tint, light, energy, alpha * strength);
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
  for (const [index, cluster] of CLUSTERS.entries()) {
    const active = cluster.id === state.engine ? state.engineProgress :
      cluster.id === state.previousEngine ? 1 - state.engineProgress : 0;
    const arrival = cluster.id === 'terminal' && state.launch !== null && !state.reduced ?
      limit(1 - Math.abs(state.launch - .59) * 3.5) : 0;
    const energy = limit(.23 + state.focus * .25 + active * .27 + state.signal * .17 + arrival * .66);
    const tint = active > .58 || arrival > .24 ? state.ink : cluster.tint;
    const light = active > .58 || arrival > .24 ? state.light : cluster.light;
    const project = createProjection(cluster, state, index);
    if (foreground) {
      drawLayers(ctx, project, cluster, state, energy, tint, light);
      drawSatellites(ctx, project, cluster, state, energy, tint, light, true);
    } else {
      terminalLight(ctx, project, cluster, state, energy, tint);
      const size = cluster.size;
      const base = box(project, 0, -size * .94, 0, size * .94, size * .09, size * .94);
      shell(ctx, base, cluster.shade, tint, light, energy, state.entrance * .82);
      drawSatellites(ctx, project, cluster, state, energy, tint, light, false);
    }
  }
  ctx.restore();
}
