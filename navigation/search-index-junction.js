const TAU = Math.PI * 2;
const CAMERA = 390;
const CENTER_X = 282;
const CENTER_Y = 212;
const SIGNS = [-1, 1];

const clamp = value => Math.max(0, Math.min(1, value));
const lerp = (from, to, progress) => from + (to - from) * progress;

function vector(axis, side, horizontal, vertical) {
  const point = [0, 0, 0];
  point[axis] = side;
  point[(axis + 1) % 3] = horizontal;
  point[(axis + 2) % 3] = vertical;
  return point;
}

function facing(points) {
  const [a, b, c] = points;
  return [
    (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
    (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
  ];
}

function surface(points, kind) {
  const normal = facing(points);
  const a = points[0];
  return {
    points: normal[0] * a[0] + normal[1] * a[1] + normal[2] * a[2] > 0 ? points : points.slice().reverse(),
    kind,
  };
}

function beveledCube() {
  const flat = .79;
  const mesh = [];
  for (let axis = 0; axis < 3; axis++) {
    for (const side of SIGNS) {
      const square = [[-flat, -flat], [flat, -flat], [flat, flat], [-flat, flat]];
      mesh.push(surface(square.map(([u, v]) => vector(axis, side, u, v)), 'pane'));
    }
    for (const horizontal of SIGNS) {
      for (const vertical of SIGNS) {
        mesh.push(surface([
          vector(axis, -flat, horizontal, vertical * flat),
          vector(axis, flat, horizontal, vertical * flat),
          vector(axis, flat, horizontal * flat, vertical),
          vector(axis, -flat, horizontal * flat, vertical),
        ], 'bevel'));
      }
    }
  }
  for (const x of SIGNS) {
    for (const y of SIGNS) {
      for (const z of SIGNS) {
        mesh.push(surface([[x, y * flat, z * flat], [x * flat, y, z * flat], [x * flat, y * flat, z]], 'corner'));
      }
    }
  }
  return mesh;
}

const GLASS = beveledCube();
const EQUATOR = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]];
const CRYSTAL = EQUATOR.flatMap((point, index) => {
  const next = EQUATOR[(index + 1) % EQUATOR.length];
  return [surface([[0, -1.23, 0], point, next]), surface([[0, 1.18, 0], point, next])];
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

function projectMesh(mesh, project) {
  return mesh.map(({ points, kind }) => {
    const projected = points.map(project);
    return {
      points: projected,
      kind,
      front: facing(projected)[2] > 0,
      depth: projected.reduce((sum, point) => sum + point[2], 0) / projected.length,
    };
  }).sort((a, b) => a.depth - b.depth);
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
  glow.addColorStop(.39, color);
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

function etchPane(ctx, points, state, energy) {
  const { entrance, focus, charge, compact, ink, light } = state;
  const pane = (u, v) => onPane(points, u, v);
  polygon(ctx, [pane(.1, .1), pane(.84, .1), pane(.9, .17), pane(.9, .84), pane(.83, .9), pane(.1, .9)]);
  line(ctx, '#80bcf3', .68, entrance * (.25 + energy * .28));

  trace(ctx, [pane(.13, .68), pane(.31, .68), pane(.36, .6), pane(.68, .6), pane(.77, .47), pane(.85, .47)]);
  line(ctx, ink, 1, entrance * (.23 + charge * .4));
  trace(ctx, [pane(.13, .78), pane(.4, .78), pane(.48, .7), pane(.67, .7)]);
  line(ctx, light, .65, entrance * (.26 + focus * .23));

  ctx.beginPath();
  for (let tick = 0; tick < (compact ? 3 : 7); tick++) {
    const from = pane(.16 + tick * .052, .17);
    const to = pane(.16 + tick * .052, tick % 3 === 0 ? .27 : .23);
    ctx.moveTo(...from);
    ctx.lineTo(...to);
  }
  line(ctx, light, .75, entrance * (.23 + energy * .34));
}

function drawGlass(ctx, faces, state, energy, front) {
  const { entrance, ink, light } = state;
  for (const face of faces) {
    if (face.front !== front) continue;
    const { points, kind } = face;
    const isPane = kind === 'pane';
    polygon(ctx, points);

    if (front && isPane) {
      const start = onPane(points, .12, .06), end = onPane(points, .85, .93);
      const tint = ctx.createLinearGradient(...start, ...end);
      tint.addColorStop(0, '#327aa5');
      tint.addColorStop(.4, '#11294d');
      tint.addColorStop(.79, '#15385c');
      tint.addColorStop(1, ink);
      ctx.fillStyle = tint;
      ctx.globalAlpha = entrance * (.26 + energy * .14);
    } else {
      ctx.fillStyle = front ? (kind === 'corner' ? light : '#17628b') : '#0a244a';
      ctx.globalAlpha = entrance * (front ? .31 + energy * .2 : .18);
    }
    ctx.fill();
    line(ctx, front ? '#96c8fa' : '#3c7aaf', front ? .85 : .65,
      entrance * (front ? .48 + energy * .42 : .24 + energy * .14));

    if (front && kind === 'bevel') {
      trace(ctx, [points[0], points[1]]);
      line(ctx, ink, 2.3, entrance * (.18 + energy * .39));
      line(ctx, light, .65, entrance * (.23 + energy * .4));
    }
    if (front && isPane) etchPane(ctx, points, state, energy);
  }
}

function drawCrystal(ctx, faces, state, energy, pulse) {
  const { entrance, ink, light } = state;
  for (const face of faces) {
    if (!face.front) continue;
    const [a, b, c] = face.points;
    const tint = ctx.createLinearGradient(a[0], a[1], c[0], c[1]);
    tint.addColorStop(0, light);
    tint.addColorStop(.45, ink);
    tint.addColorStop(1, '#17295c');
    polygon(ctx, face.points);
    ctx.globalAlpha = entrance * (.47 + energy * .22 + pulse * .16);
    ctx.fillStyle = tint;
    ctx.fill();
    line(ctx, light, 1.05, entrance * (.63 + energy * .34));

    const center = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
    trace(ctx, [a, center, b]);
    line(ctx, '#f3faff', .75, entrance * (.32 + energy * .38));
  }
}

function gimbalPoint(angle, track) {
  return track === 0 ? [Math.cos(angle), .32 * Math.sin(angle), Math.sin(angle)] :
    [.3 * Math.sin(angle), Math.cos(angle) * .96, Math.sin(angle)];
}

function drawGimbals(ctx, project, state, energy, front) {
  const { entrance, time, reduced, compact, ink, light } = state;
  const steps = compact ? 18 : 30;
  const tracks = compact ? 1 : 2;
  for (let track = 0; track < tracks; track++) {
    const head = (reduced ? 1.4 : time * (track ? -.76 : .82) + 1.4) + track * 2.4;
    ctx.beginPath();
    for (let step = 0; step < steps; step++) {
      const angle = step / steps * TAU;
      const a = project(gimbalPoint(angle, track));
      const b = project(gimbalPoint(angle + TAU / steps * .92, track));
      if ((a[2] + b[2] >= 0) !== front) continue;
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
    }
    line(ctx, front ? '#8cd2ff' : '#427cac', front ? .96 : .75, entrance * (front ? .51 + energy * .3 : .3));

    const point = project(gimbalPoint(head, track));
    if ((point[2] >= 0) !== front) continue;
    const tail = project(gimbalPoint(head - (track ? -.28 : .28), track));
    trace(ctx, [tail, point]);
    line(ctx, ink, 4.5, entrance * (.2 + energy * .19));
    line(ctx, light, 1.9, entrance * (.64 + energy * .28));
    const size = 2.9 + energy;
    ctx.globalAlpha = entrance;
    ctx.fillStyle = light;
    ctx.fillRect(point[0] - size / 2, point[1] - size / 2, size, size);
  }
}

function drawRelay(ctx, project, state, energy, pulse) {
  const { entrance, ink, light, time, reduced, compact } = state;
  const relay = [[-1.71, -.43, -.23], [-1.2, -.43, -.23], [-.84, -.12, -.15],
    [.72, .1, .13], [1.15, .36, .21], [1.59, .36, .21]];
  const projected = relay.map(project);
  trace(ctx, projected);
  line(ctx, ink, 7 + 9 * pulse, entrance * (.13 + .31 * pulse));
  line(ctx, ink, 2.8, entrance * (.36 + energy * .42));
  line(ctx, light, 1.02, entrance * (.5 + energy * .4));

  if (reduced) return;
  for (let index = 0; index < (compact ? 3 : 6); index++) {
    const right = index % 2 === 0;
    const flow = (time * .82 + Math.sin(time * .72) * energy * .14) * (right ? 1 : -1);
    const session = (flow + index * .287) % 1;
    const fraction = session < 0 ? session + 1 : session;
    const x = lerp(right ? .46 : -1.6, right ? 1.54 : -.43, fraction);
    const point = project([x, right ? .35 : -.43, right ? .22 : -.22]);
    const size = 1.8 + pulse * 2 + index % 3 * .58;
    ctx.globalAlpha = entrance * (.35 + energy * .33) * Math.sin(fraction * Math.PI);
    ctx.fillStyle = light;
    ctx.fillRect(point[0] - size / 2, point[1] - size / 2, size, size);
  }
}

export function drawIndexJunction(ctx, state) {
  const { entrance, time, reduced, compact, ink, light, focus, signal, charge, launch, parallaxX, parallaxY } = state;
  if (entrance <= 0) return;

  const pulse = reduced || launch === null ? 0 : Math.sin(clamp((launch - .12) / .34) * Math.PI) ** 2;
  const energy = clamp(.35 * focus + .32 * charge + .2 * signal + .61 * pulse);
  const t = reduced ? 0 : time;
  const x = CENTER_X + (reduced ? 0 : parallaxX * 4);
  const y = CENTER_Y + (reduced ? 0 : parallaxY * 4 + Math.sin(t * 1.6) * 2.4);
  const yaw = .65 + (reduced ? 0 : t * .3 + parallaxX * .35 + Math.sin(t * 1.1) * energy * .14);
  const pitch = -.49 + (reduced ? 0 : Math.sin(t * .91) * .14 - parallaxY * .28);
  const roll = -.17 + (reduced ? 0 : Math.sin(t * .64) * .11);
  const size = (compact ? 45 : 52) + 4 * energy + 5 * pulse;
  const glass = projectMesh(GLASS, camera(x, y, size, yaw, pitch, roll));
  const track = camera(x, y, size * .99, yaw + .66, pitch + .23, roll);
  const lens = projectMesh(CRYSTAL, camera(x, y + Math.sin(t * 1.34) * 2.9, size * (.42 + energy * .09),
    1.1 - t * .83, -.36, .15 + Math.sin(t * 1.2) * .2));

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash([]);
  bloom(ctx, x, y, 63 + pulse * 24, ink, entrance * (.08 + energy * .2));
  drawGlass(ctx, glass, state, energy, false);
  drawRelay(ctx, camera(x, y, size * .93, .29, -.18, .22), state, energy, pulse);
  drawGimbals(ctx, track, state, energy, false);
  bloom(ctx, x, y, 25 + 18 * pulse, light, entrance * (.2 + energy * .33));
  drawCrystal(ctx, lens, state, energy, pulse);
  drawGimbals(ctx, track, state, energy, true);
  drawGlass(ctx, glass, state, energy, true);
  if (pulse > .05) {
    bloom(ctx, x, y, 36 + pulse * 13, ink, entrance * pulse * .36);
    bloom(ctx, x, y, 16 + pulse * 5, '#f1fcff', entrance * pulse * .65);
    trace(ctx, [[x - 60 * pulse, y + 7 * pulse], [x, y], [x + 60 * pulse, y - 7 * pulse]]);
    line(ctx, '#f3faff', 1.5, entrance * pulse * .82);
  }
  ctx.restore();
}
