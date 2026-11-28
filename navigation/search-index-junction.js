const TAU = Math.PI * 2;
const CAMERA = 390;
const CENTER_X = 276;
const CENTER_Y = 194;

// Register the live refractions to the glass in the painted housing.
const CHAMBER_GLASS = [[228, 169], [276, 149], [319, 165], [320, 214], [276, 235], [229, 217]];
const FRONT_PANES = [
  [[230, 171], [276, 187], [276, 233], [231, 216]],
  [[276, 187], [318, 167], [318, 213], [276, 233]],
];

const clamp = value => Math.max(0, Math.min(1, value));
const lerp = (from, to, progress) => from + (to - from) * progress;

function facing(points) {
  const [a, b, c] = points;
  return [
    (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
    (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
  ];
}

function outward(points) {
  const normal = facing(points);
  const [x, y, z] = points[0];
  return normal[0] * x + normal[1] * y + normal[2] * z > 0 ? points : points.slice().reverse();
}

const EQUATOR = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]];
const CRYSTAL = EQUATOR.flatMap((point, index) => {
  const next = EQUATOR[(index + 1) % EQUATOR.length];
  return [outward([[0, -1.18, 0], point, next]), outward([[0, 1.18, 0], point, next])];
});

function camera(x, y, size, yaw, pitch, roll) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  return ([px, py, pz]) => {
    const turnX = px * cy + pz * sy;
    const turnZ = pz * cy - px * sy;
    const tiltY = py * cp - turnZ * sp;
    const depth = (py * sp + turnZ * cp) * size;
    const perspective = CAMERA / (CAMERA - depth);
    return [(turnX * cr - tiltY * sr) * size * perspective + x,
      (turnX * sr + tiltY * cr) * size * perspective + y, depth];
  };
}

function polygon(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index++) ctx.lineTo(points[index][0], points[index][1]);
  ctx.closePath();
}

function trace(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index++) ctx.lineTo(points[index][0], points[index][1]);
}

function line(ctx, color, width, alpha) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = clamp(alpha);
  ctx.stroke();
}

function bloom(ctx, x, y, radius, color, alpha) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, color);
  glow.addColorStop(.24, color);
  glow.addColorStop(1, 'transparent');
  ctx.globalAlpha = clamp(alpha);
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function onPane(points, u, v) {
  return [
    lerp(lerp(points[0][0], points[1][0], u), lerp(points[3][0], points[2][0], u), v),
    lerp(lerp(points[0][1], points[1][1], u), lerp(points[3][1], points[2][1], u), v),
  ];
}

function drawPaneReflections(ctx, state, energy, phase) {
  const { entrance, compact, ink, light } = state;
  for (const [index, points] of FRONT_PANES.entries()) {
    const pane = (u, v) => onPane(points, u, v);
    const sweep = .54 + phase * .15 + index * .1;
    const tint = ctx.createLinearGradient(...pane(.22, sweep - .11), ...pane(.22, sweep + .085));
    tint.addColorStop(0, 'transparent');
    tint.addColorStop(.55, light);
    tint.addColorStop(1, 'transparent');
    polygon(ctx, [pane(.05, sweep - .14), pane(.92, sweep - .31), pane(.92, sweep - .14), pane(.05, sweep + .035)]);
    ctx.fillStyle = tint;
    ctx.globalAlpha = entrance * (.07 + energy * .11);
    ctx.fill();

    trace(ctx, [pane(.13, .69), pane(.29, .69), pane(.37, .61), pane(.57, .61)]);
    line(ctx, ink, .75, entrance * (.11 + energy * .18));
    ctx.beginPath();
    const tickCount = compact ? 3 : 5;
    for (let tick = 0; tick < tickCount; tick++) {
      const u = .15 + tick * .054;
      ctx.moveTo(...pane(u, .19));
      ctx.lineTo(...pane(u, tick % 3 === 0 ? .27 : .235));
    }
    line(ctx, light, .68, entrance * (.12 + energy * .20));
  }
}

function drawCrystal(ctx, project, state, energy, pulse) {
  const { entrance, ink, light } = state;
  const faces = CRYSTAL.map(face => face.map(project)).filter(face => facing(face)[2] > 0);
  faces.sort((a, b) => a[0][2] + a[1][2] + a[2][2] - (b[0][2] + b[1][2] + b[2][2]));
  for (const face of faces) {
    const [a, b, c] = face;
    const tint = ctx.createLinearGradient(a[0], a[1], c[0], c[1]);
    tint.addColorStop(0, light);
    tint.addColorStop(.45, ink);
    tint.addColorStop(1, '#164469');
    polygon(ctx, face);
    ctx.fillStyle = tint;
    ctx.globalAlpha = entrance * (.11 + energy * .16 + pulse * .10);
    ctx.fill();
    line(ctx, light, .8, entrance * (.22 + energy * .30 + pulse * .19));

    const center = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
    trace(ctx, [a, center, b]);
    line(ctx, '#dff8ff', .58, entrance * (.11 + energy * .29));
  }
}

function gimbalPoint(angle, track) {
  return track === 0 ? [Math.cos(angle), .32 * Math.sin(angle), Math.sin(angle)] :
    [.3 * Math.sin(angle), Math.cos(angle) * .96, Math.sin(angle)];
}

function drawGimbals(ctx, project, state, energy, front, time) {
  const { entrance, compact, ink, light } = state;
  const steps = compact ? 16 : 24;
  const tracks = compact ? 1 : 2;
  for (let track = 0; track < tracks; track++) {
    const head = time * (track ? -.92 : .94) + 1.4 + track * 2.4;
    ctx.beginPath();
    for (let step = 0; step < steps; step++) {
      const angle = step / steps * TAU;
      const a = project(gimbalPoint(angle, track));
      const b = project(gimbalPoint(angle + TAU / steps * .92, track));
      if ((a[2] + b[2] >= 0) !== front) continue;
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
    }
    line(ctx, front ? '#a5eeff' : '#5da5d8', front ? .74 : .62,
      entrance * (front ? .24 + energy * .35 : .15 + energy * .18));

    const point = project(gimbalPoint(head, track));
    if ((point[2] >= 0) !== front) continue;
    const tail = project(gimbalPoint(head - (track ? -.28 : .28), track));
    trace(ctx, [tail, point]);
    line(ctx, ink, 3.4, entrance * (.12 + energy * .2));
    line(ctx, light, 1.15, entrance * (.36 + energy * .38));
    const size = 1.5 + energy * .75;
    ctx.globalAlpha = entrance * (.52 + energy * .4);
    ctx.fillStyle = light;
    ctx.fillRect(point[0] - size / 2, point[1] - size / 2, size, size);
  }
}

export function drawIndexJunction(ctx, state) {
  const { entrance, time, reduced, compact, ink, light, focus, signal, charge, launch, parallaxX, parallaxY } = state;
  if (entrance <= 0) return;

  const pulse = reduced || launch === null ? 0 : Math.sin(clamp((launch - .13) / .28) * Math.PI) ** 2;
  const energy = clamp(.12 + .32 * focus + .24 * charge + .20 * signal + .56 * pulse);
  const t = reduced ? 0 : time;
  const shiftX = reduced ? 0 : parallaxX;
  const shiftY = reduced ? 0 : parallaxY;
  const x = CENTER_X + shiftX * 2.4;
  const y = CENTER_Y + shiftY * 2.1 + Math.sin(t * 1.6) * 1.4;
  const yaw = .65 + t * .36 + shiftX * .38 + Math.sin(t * 1.1) * energy * .13;
  const pitch = -.49 + Math.sin(t * .91) * .13 - shiftY * .25;
  const roll = -.17 + Math.sin(t * .64) * .12;
  const size = (compact ? 21 : 26) + energy * 2.5 + pulse * 3.3;
  const track = camera(x, y, size, yaw + .66, pitch + .23, roll);
  const crystal = camera(x, y + Math.sin(t * 1.34) * 1.4, size * (.49 + energy * .13),
    1.1 - t * .83 + shiftX * .27, -.36 - shiftY * .15, .15 + Math.sin(t * 1.2) * .2);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash([]);
  polygon(ctx, CHAMBER_GLASS);
  ctx.clip();
  bloom(ctx, x, y, 28 + pulse * 8, ink, entrance * (.06 + energy * .12));
  drawGimbals(ctx, track, state, energy, false, t);
  drawCrystal(ctx, crystal, state, energy, pulse);
  drawGimbals(ctx, track, state, energy, true, t);
  drawPaneReflections(ctx, state, energy, Math.sin(t * 1.24));
  if (pulse > .05) {
    bloom(ctx, x, y, 21 + pulse * 11, ink, entrance * pulse * .36);
    bloom(ctx, x, y, 9 + pulse * 6, light, entrance * pulse * .62);
    trace(ctx, [[x - 29 * pulse, y - 2 + 5 * pulse], [x, y], [x + 29 * pulse, y + 2 - 5 * pulse]]);
    line(ctx, '#f3faff', 1.25, entrance * pulse * .84);
  }
  ctx.restore();
}
