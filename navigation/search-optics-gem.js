// A cushion cut with a broad table, staggered crown facets and a deep pavilion.
const OUTLINE = [
  [-.54, -1], [.54, -1], [1, -.54], [1, .54],
  [.54, 1], [-.54, 1], [-1, .54], [-1, -.54],
];
const CAMERA = 5.6;
const KEY = [-.43, -.6, .675];
const BOUNCE = [.65, .42, .632];
const clamp = value => Math.max(0, Math.min(1, value));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a, b) => a.map((value, index) => value - b[index]);
const unit = vector => {
  const length = Math.hypot(...vector);
  return vector.map(value => value / length);
};
const mix = (a, b, fraction) => a.map((value, index) => value + (b[index] - value) * fraction);
const rgb = values => `rgb(${values.map(value => Math.round(value)).join(',')})`;

function colorChannels(value, fallback) {
  if (Array.isArray(value)) return value;
  const parsed = /^#([a-f0-9]{6}|[a-f0-9]{3})$/i.exec(value)?.[1];
  if (!parsed) return fallback;
  const digits = parsed.length === 3 ? [...parsed].map(character => character.repeat(2)) : parsed.match(/../g);
  return digits.map(digit => Number.parseInt(digit, 16));
}

function ring(scale, z, twist = 0) {
  const cosine = Math.cos(twist), sine = Math.sin(twist);
  return OUTLINE.map(([x, y]) => [(x * cosine - y * sine) * scale, (x * sine + y * cosine) * scale * 1.05, z]);
}

function makeCut() {
  const points = [...ring(.55, .67), ...ring(.82, .34, -.09), ...ring(1, .03), ...ring(.98, -.12), ...ring(.45, -.66, .08), [0, 0, -.91]];
  const faces = [];
  function face(indices, kind, grade) {
    const center = [0, 1, 2].map(axis => indices.reduce((sum, index) => sum + points[index][axis], 0) / indices.length);
    const [a, b, c] = indices.map(index => points[index]);
    const u = minus(b, a), v = minus(c, a);
    let normal = unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
    if (dot(normal, center) < 0) normal = normal.map(value => -value);
    faces.push({ indices, kind, grade, center, normal });
  }

  face([0, 1, 2, 3, 4, 5, 6, 7], 'table', .56);
  for (let index = 0; index < 8; index++) {
    const next = (index + 1) % 8;
    face([index, next, next + 8], 'crown', .71);
    face([index, next + 8, index + 8], 'crown', .35);
    face([index + 8, next + 8, next + 16], 'crown', .48);
    face([index + 8, next + 16, index + 16], 'crown', .67);
    face([index + 16, next + 16, next + 24, index + 24], 'rim', .54);
    face([index + 24, next + 24, next + 32], 'base', .35);
    face([index + 24, next + 32, index + 32], 'base', .51);
    face([index + 32, next + 32, 40], 'base', .29);
  }
  return { points, faces };
}

const CUT = makeCut();
const INNER_RING = ring(.47, -.21, .19);
const REFLECTIONS = [
  { corners: [0, 2, 8], tint: 'light', amount: .39 },
  { corners: [2, 4, 8], tint: 'shadow', amount: .81 },
  { corners: [4, 6, 8], tint: 'color', amount: .65 },
  { corners: [6, 0, 8], tint: 'shadow', amount: .73 },
  { corners: [2, 3, 9], tint: 'light', amount: .55 },
];

function optics(x, y, size, yaw, pitch, roll) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  function rotate([u, v, w]) {
    const turnX = u * cy + w * sy, turnZ = w * cy - u * sy;
    const tiltY = v * cp - turnZ * sp;
    return [turnX * cr - tiltY * sr, turnX * sr + tiltY * cr, v * sp + turnZ * cp];
  }
  function project([u, v, w]) {
    const scale = size * CAMERA / (CAMERA - w);
    return [x + u * scale, y + v * scale];
  }
  return { rotate, project };
}

function polygon(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let index = 1; index < points.length; index++) ctx.lineTo(...points[index]);
  ctx.closePath();
}

function fill(ctx, color, alpha) {
  ctx.fillStyle = color;
  ctx.globalAlpha = clamp(alpha);
  ctx.fill();
}

function edge(ctx, color, width, alpha) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = clamp(alpha);
  ctx.stroke();
}

function tableReflections(ctx, projected, shape, palette, alpha, energy, specular) {
  ctx.save();
  polygon(ctx, projected);
  ctx.clip();
  const spots = [...INNER_RING, [.06, -.065, -.05], [.31, .13, -.07]].map(point => shape.project(shape.rotate(point)));
  for (const { corners, tint, amount } of REFLECTIONS) {
    polygon(ctx, corners.map(index => spots[index]));
    fill(ctx, rgb(palette[tint]), alpha * amount * (.67 + energy * .33));
  }

  const [northWest, northEast] = projected;
  const southWest = projected[7];
  polygon(ctx, [northWest, northEast, mix(northEast, spots[8], .14), mix(southWest, spots[8], .18), southWest]);
  fill(ctx, rgb(palette.light), alpha * (.31 + specular * .32 + energy * .08));
  polygon(ctx, [mix(northWest, northEast, .1), mix(northWest, northEast, .76), mix(northEast, spots[8], .18), mix(northWest, spots[8], .07)]);
  fill(ctx, '#f4ffff', alpha * (.37 + specular * .4));
  ctx.restore();
}

function facetReflection(ctx, points, saturated, lit, shine, light, contrast, opacity) {
  const [a, , c] = points;
  const gradient = ctx.createLinearGradient(...a, ...c);
  gradient.addColorStop(0, rgb(mix(shine, light, contrast)));
  gradient.addColorStop(.23, rgb(shine));
  gradient.addColorStop(.72, rgb(mix(saturated, lit, .16)));
  gradient.addColorStop(1, rgb(mix(lit, light, contrast * .67)));
  fill(ctx, gradient, opacity);
}

function crownGlint(ctx, faces, points, light, size, opacity, power) {
  let brightest;
  let strength = 0;
  for (const face of faces) {
    if (face.kind !== 'crown') continue;
    const highlight = face.diffuse * .58 + face.specular * .32 + face.facing * .10;
    if (highlight <= strength) continue;
    brightest = face;
    strength = highlight;
  }
  if (!brightest) return;

  const [a, b] = brightest.indices.map(index => points[index]);
  const glint = ctx.createLinearGradient(...a, ...b);
  glint.addColorStop(0, 'transparent');
  glint.addColorStop(.3, rgb(light));
  glint.addColorStop(.52, '#f6fdff');
  glint.addColorStop(1, 'transparent');
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(...b);
  edge(ctx, rgb(light), size * .11, opacity * (.13 + power * .17));
  edge(ctx, glint, size * .057, opacity * (.62 + power * .30));
}

export function drawOpticsGem(ctx, {
  x, y, size, yaw = 0, pitch = 0, roll = 0, skin, opacity = 1, energy = 0, sweep, crownLight = 1,
}) {
  if (opacity <= .001 || size <= 0) return;
  const color = colorChannels(skin?.color, [72, 237, 174]);
  const shadow = mix([3, 10, 15], colorChannels(skin?.shadow, [5, 34, 37]), .57);
  const light = colorChannels(skin?.light, mix(color, [248, 253, 255], .82));
  const body = colorChannels(skin?.body, mix(shadow, color, .54));
  const palette = { color, shadow, light };
  const power = clamp(energy);
  const shape = optics(x, y, size, yaw, pitch, roll);
  const points = CUT.points.map(point => shape.project(shape.rotate(point)));
  const faces = [];
  for (const face of CUT.faces) {
    const center = shape.rotate(face.center);
    const normal = shape.rotate(face.normal);
    const view = unit([-center[0], -center[1], CAMERA - center[2]]);
    const facing = dot(normal, view);
    if (facing <= .02) continue;
    const halfway = unit(mix(KEY, view, .5));
    const reflection = Math.max(0, dot(normal, halfway)) ** (face.kind === 'table' ? 14 : 9);
    // The moving highlight follows the projected position of each visible facet.
    const across = center[0] * CAMERA / (CAMERA - center[2]);
    const glint = sweep ? clamp(1 - Math.abs(across - sweep.position) / .59) ** 2 * sweep.strength : 0;
    const specular = clamp(reflection + glint * .72);
    faces.push({ ...face, depth: center[2], diffuse: Math.max(0, dot(normal, KEY)), reflected: Math.max(0, dot(normal, BOUNCE)), specular, facing });
  }
  faces.sort((a, b) => a.depth - b.depth);

  ctx.save();
  ctx.lineJoin = 'round';
  for (const { indices, kind, grade, diffuse, reflected, specular, facing } of faces) {
    const projected = indices.map(index => points[index]);
    const darkness = kind === 'base' ? .36 : kind === 'rim' ? .23 : 0;
    const saturated = mix(shadow, body, clamp(.11 + grade * .48 + diffuse * .28 - darkness));
    const lit = mix(saturated, color, clamp((diffuse * .77 + reflected * .23) * (.76 + power * .22)));
    const shine = mix(lit, light, clamp(specular * (.68 + power * .23) + (kind === 'rim' ? .15 : 0)));
    polygon(ctx, projected);
    if (kind === 'table') {
      const surface = ctx.createLinearGradient(...projected[0], ...projected[4]);
      surface.addColorStop(0, rgb(mix(shine, light, .38)));
      surface.addColorStop(.29, rgb(lit));
      surface.addColorStop(.69, rgb(mix(shadow, color, .29 + power * .16)));
      surface.addColorStop(1, rgb(mix(shine, color, .47)));
      fill(ctx, surface, opacity);
      tableReflections(ctx, projected, shape, palette, opacity, power, specular);
      polygon(ctx, projected);
    } else if (facing > .25 && kind !== 'rim') {
      facetReflection(ctx, projected, saturated, lit, shine, light, .13 + specular * .37 + reflected * .14, opacity);
    } else {
      fill(ctx, rgb(shine), opacity);
    }
    const rim = kind === 'table' ? .39 : .075;
    edge(ctx, rgb(mix(lit, light, .53)), size * (kind === 'table' ? .048 : .033), opacity * (rim + specular * .61 + (1 - facing) * .2));
  }
  crownGlint(ctx, faces, points, light, size, opacity * crownLight, power);
  ctx.restore();
}
