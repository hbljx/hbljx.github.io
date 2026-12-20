import * as THREE from 'three';
import { BODY_HEIGHT, BODY_RADIUS } from '@engine/world/actor-collision.js';
import { seabedAt } from './deep-sea.js';
import { MOUNTAIN_SITE, SEA_LEVEL } from './layout.js';

const SITE = 'offshore';

// Intersect the body's projected vertical span with one blade section.
function intersectsSection(x, y, dx, dy, x0, x1, y0, y1) {
  let near = 0, far = 1;
  if (Math.abs(dx) < 1e-7) {
    if (x < x0 || x > x1) return false;
  } else {
    const a = (x0 - x) / dx, b = (x1 - x) / dx;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  if (Math.abs(dy) < 1e-7) return near <= far && y >= y0 && y <= y1;
  const a = (y0 - y) / dy, b = (y1 - y) / dy;
  return Math.max(near, Math.min(a, b)) <= Math.min(far, Math.max(a, b));
}

// Beyond the mountain's far (south) shore, as seen from the house and bridge.
// The low tower is screened by the ridge; the rotor clears the skyline.
export function buildOffshore() {
  const x = MOUNTAIN_SITE.x - 12, z = MOUNTAIN_SITE.z + MOUNTAIN_SITE.r + 18;
  const lift = SEA_LEVEL + 1.08;
  const hubY = 44.8, hubZ = -2.65;
  const deckTop = 3.2, deckBottom = 2.9, deckRadius = 3.05, deckSides = 32;
  const deckY = lift + deckTop, walkRadius = deckRadius * Math.cos(Math.PI / deckSides);
  const railRadius = 2.87, railLow = 3.72, railHigh = 4.23, railWidth = .055;
  const gateAngle = Math.asin(.67 / railRadius), gateSlope = Math.tan(gateAngle);
  const ladderZ = -3.15, ladderHalfWidth = BODY_RADIUS + .08, rungDepth = .065;
  const climbZ = z + ladderZ - BODY_RADIUS - rungDepth / 2 - .02;
  const ladder = {
    site: SITE, x, z: climbZ, bottom: SEA_LEVEL - 1.2, top: deckY + .55,
    mountY: deckY + .04, facing: { x: 0, z: 1 },
    foot: { x, y: SEA_LEVEL - 1.2, z: climbZ, water: true },
    exit: { x, y: deckY, z: z - 2.25, site: SITE },
  };
  const white = 0xe8eee9, edge = 0xb9c9cd, steel = 0x425c65;
  const teal = 0x43858b, amber = 0xd9a254;
  const positions = [], normals = [], colors = [], moving = [];
  const columns = [], solidBoxes = [], housings = [], bladeSections = [];
  const tint = new THREE.Color();
  function append(geometry, color, rotates = false) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (!g.attributes.normal) g.computeVertexNormals();
    for (let i = 0; i < g.attributes.position.count; i++) {
      const px = g.attributes.position.getX(i), py = g.attributes.position.getY(i), pz = g.attributes.position.getZ(i);
      positions.push(px, py + (rotates ? hubY : 0), pz + (rotates ? hubZ : 0));
      normals.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i));
      if (g.attributes.color) tint.fromBufferAttribute(g.attributes.color, i);
      else tint.setHex(color);
      colors.push(tint.r, tint.g, tint.b); moving.push(rotates ? 1 : 0);
    }
    if (g !== geometry) g.dispose();
    geometry.dispose();
  }
  function cylinder(cx, cy, cz, top, bottom, height, color, sides = 24) {
    const g = new THREE.CylinderGeometry(top, bottom, height, sides);
    g.translate(cx, cy, cz); append(g, color);
  }
  function column(bottom, top, lowerRadius, upperRadius, color) {
    columns.push({ bottom, top, lowerRadius, upperRadius });
    cylinder(0, (bottom + top) / 2, 0, upperRadius, lowerRadius, top - bottom, color);
  }
  function box(cx, cy, cz, w, h, d, color, solid = false) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(cx, cy, cz); append(g, color);
    if (solid) solidBoxes.push({ cx, cy, cz, w: w / 2, h: h / 2, d: d / 2 });
  }
  function ring(radius, tube, cy, color) {
    const g = new THREE.TorusGeometry(radius, tube, 5, 32, Math.PI * 2 - 2 * gateAngle);
    g.rotateZ(-Math.PI / 2 + gateAngle); g.rotateX(Math.PI / 2); g.translate(0, cy, 0); append(g, color);
  }
  function ellipsoid(cx, cy, cz, rx, ry, rz, color, rotates = false) {
    const g = new THREE.SphereGeometry(1, 20, 12);
    g.scale(rx, ry, rz); g.translate(cx, cy, cz); append(g, color, rotates);
    housings.push({ cx, cy: cy + (rotates ? hubY : 0), cz: cz + (rotates ? hubZ : 0), rx, ry, rz });
  }

  // A marine monopile, service deck and slim safety rail, all in the same draw.
  const pileBottom = seabedAt(x, z) - lift - 2;
  column(pileBottom, 2, 1.75, 1.5, steel);
  column(.2, 3, 1.53, 1.53, amber);
  cylinder(0, (deckBottom + deckTop) / 2, 0, deckRadius, deckRadius, deckTop - deckBottom, steel, deckSides);
  ring(railRadius, railWidth, railHigh, edge); ring(railRadius, .04, railLow, edge);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2 - Math.PI / 2;
    if (i) cylinder(Math.cos(a) * railRadius, 3.7, Math.sin(a) * railRadius, .045, .045, 1.08, edge, 6);
  }
  for (const sx of [-1, 1]) cylinder(sx * .67, 3.7, -Math.cos(gateAngle) * railRadius, .045, .045, 1.08, edge, 6);
  column(deckTop, 44, 1.24, .63, white);
  for (const cy of [16.4, 29.6]) {
    const r = 1.24 - (cy - deckTop) / (44 - deckTop) * .61 + .018;
    column(cy - .0325, cy + .0325, r, r, edge);
  }
  column(4.56, 5.04, 1.24, 1.22, teal);
  box(0, 4.38, -1.22, .62, 1.9, .08, steel, true);
  box(0, 4.38, -1.27, .5, 1.73, .04, edge, true);
  box(.15, 4.35, -1.31, .045, .23, .035, steel);
  // Put the ladder outside the deck rim, with a clear path onto the platform.
  for (const sx of [-ladderHalfWidth, ladderHalfWidth]) {
    box(sx, 1.32, ladderZ, .07, 5.82, .07, steel, true);
    for (const cy of [-.35, 1.65]) box(sx, cy, -2.29, .075, .09, 1.72, steel, true);
    box(sx, deckTop - .15, ladderZ + .12, .10, .12, .24, steel, true);
  }
  for (let cy = -1.45; cy < deckTop; cy += .32) box(0, cy, ladderZ, 2 * ladderHalfWidth, .055, rungDepth, edge, true);

  // Softly rounded nacelle, dark cooling slots, a roof hatch and wind sensor.
  column(43.575, 44.125, .72, .85, steel);
  ellipsoid(0, hubY, .05, 1.15, 1.03, 2.5, white);
  ellipsoid(0, hubY - .45, .7, 1.02, .46, 1.65, edge);
  for (const sx of [-1, 1]) {
    box(sx * 1.105, hubY + .12, .42, .035, .16, 1.5, teal);
    for (let i = 0; i < 5; i++) box(sx * 1.025, hubY - .18, .65 + i * .19, .045, .23, .065, steel);
  }
  box(0, hubY + 1.01, .35, .68, .07, .95, edge, true);
  cylinder(0, hubY + 1.38, 1.15, .035, .035, .85, steel, 6);
  box(0, hubY + 1.8, 1.15, .65, .04, .04, steel);
  cylinder(0, hubY + 1.16, -.55, .12, .14, .22, amber, 10);

  // Each blade has a rounded airfoil section, gradual twist and swept tip.
  // All three share the same closed geometry, rotated exactly 120 degrees.
  const rings = [
    [.45, 0, .30, .26], [1.2, 0, .42, .24], [2.1, -.12, .68, .20],
    [3.4, -.27, .86, .16], [5.2, -.20, .78, .13], [7.2, -.03, .64, .10],
    [9.5, .20, .48, .075], [11.8, .46, .34, .055], [13.8, .72, .22, .04],
    [15.4, .94, .12, .025], [16.3, 1.08, .045, .014], [16.5, 1.11, 0, 0],
  ];
  const vertices = [], indices = [], bladeColors = [], sides = 12;
  rings.forEach(([r, sweep, chord, thickness]) => {
    const pitch = .28 * (1 - r / 16.5);
    tint.setHex(r >= 15.4 ? teal : white);
    for (let j = 0; j < sides; j++) {
      const a = j / sides * Math.PI * 2;
      const u = Math.cos(a) * chord, v = Math.sin(a) * thickness;
      vertices.push(sweep + u * Math.cos(pitch) - v * Math.sin(pitch), r,
        -.08 - r * r * .0013 + u * Math.sin(pitch) + v * Math.cos(pitch));
      bladeColors.push(tint.r, tint.g, tint.b);
    }
  });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sides; j++) {
    const a = i * sides + j, b = i * sides + (j + 1) % sides;
    indices.push(a, a + sides, b, b, a + sides, b + sides);
  }
  // Use the airfoil's own section bounds so clear gaps stay open as it turns.
  for (let i = 0; i < rings.length - 1; i++) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let j = i * sides * 3; j < (i + 2) * sides * 3; j += 3) {
      x0 = Math.min(x0, vertices[j]); x1 = Math.max(x1, vertices[j]);
      z0 = Math.min(z0, vertices[j + 2]); z1 = Math.max(z1, vertices[j + 2]);
    }
    bladeSections.push({ x0, x1, y0: rings[i][0], y1: rings[i + 1][0], z0, z1 });
  }
  for (let j = 1; j < sides - 1; j++) indices.push(0, j, j + 1);
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  blade.setAttribute('color', new THREE.Float32BufferAttribute(bladeColors, 3));
  blade.setIndex(indices); blade.computeVertexNormals();
  for (let i = 0; i < 3; i++) append(blade.clone().rotateZ(i * Math.PI * 2 / 3), white, true);
  blade.dispose();
  ellipsoid(0, 0, -.12, .79, .79, 1.05, white, true);
  ellipsoid(0, 0, -1.01, .26, .26, .18, edge, true);

  const geometry = new THREE.BufferGeometry();
  for (const [name, values, size] of [['position', positions, 3], ['normal', normals, 3], ['color', colors, 3], ['turbineRotor', moving, 1]]) {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  }
  // Include the full swept disc: the vertex shader turns blades after culling.
  const upper = hubY + 16.6, middle = (upper + pileBottom) / 2;
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, middle, 0), Math.hypot(upper - middle, 17));
  const rotor = new THREE.Object3D(), angle = { value: 0 };
  rotor.name = 'offshore-turbine-rotor'; rotor.position.set(0, hubY, hubZ);
  rotor.rotation.z = .25;
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = shader => {
    shader.uniforms.uTurbineAngle = angle;
    shader.vertexShader = 'attribute float turbineRotor; uniform float uTurbineAngle;\n' + shader.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nmat2 turbineTurn=mat2(cos(uTurbineAngle),sin(uTurbineAngle),-sin(uTurbineAngle),cos(uTurbineAngle));\nif(turbineRotor>.5)objectNormal.xy=turbineTurn*objectNormal.xy;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nif(turbineRotor>.5)transformed.xy=turbineTurn*(transformed.xy-vec2(0.,${hubY}))+vec2(0.,${hubY});`);
  };
  material.customProgramCacheKey = () => 'offshore-turbine';
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'offshore-turbine'; mesh.onBeforeRender = () => { angle.value = rotor.rotation.z; };
  // Static shadow maps must not retain a frozen rotor silhouette.
  mesh.castShadow = false; mesh.receiveShadow = true;
  const group = new THREE.Group(); group.name = 'offshore-wind-turbine';
  group.position.set(x, lift, z); group.add(mesh, rotor);
  function hitsRotor(px, feet, pz, padding) {
    const zFromHub = pz - hubZ;
    if (zFromHub < -.65 - padding || zFromHub > .28 + padding || feet > hubY + 17 || feet + BODY_HEIGHT < hubY - 17) return false;
    for (let i = 0; i < 3; i++) {
      const angle = rotor.rotation.z + i * Math.PI * 2 / 3, s = Math.sin(angle), c = Math.cos(angle);
      const py = feet - hubY, bx = px * c + py * s, by = py * c - px * s;
      for (const blade of bladeSections) {
        if (zFromHub < blade.z0 - padding || zFromHub > blade.z1 + padding) continue;
        if (intersectsSection(bx, by, BODY_HEIGHT * s, BODY_HEIGHT * c,
          blade.x0 - padding, blade.x1 + padding, blade.y0 - padding, blade.y1 + padding)) return true;
      }
    }
    return false;
  }
  function touches(px, feet, pz, padding) {
    if (Math.abs(px) > 17 + padding || Math.abs(pz) > 3.9 + padding) return false;
    const head = feet + BODY_HEIGHT, r = Math.hypot(px, pz);
    for (const column of columns) {
      if (feet >= column.top || head <= column.bottom) continue;
      const section = column.upperRadius > column.lowerRadius ? Math.min(head, column.top) : Math.max(feet, column.bottom);
      const fraction = (section - column.bottom) / (column.top - column.bottom);
      const radius = THREE.MathUtils.lerp(column.lowerRadius, column.upperRadius, fraction);
      if (r < radius + padding) return true;
    }
    if (r < deckRadius + padding && feet < deckTop - .015 && head > deckBottom) return true;
    // Treat the railing as a continuous barrier up to the handrail, with one opening.
    if (Math.abs(r - railRadius) < railWidth + padding && feet < railHigh + railWidth && head > deckTop
      && !(pz < 0 && Math.abs(px) + padding < -pz * gateSlope)) return true;
    for (const box of solidBoxes) {
      if (Math.abs(px - box.cx) < box.w + padding && Math.abs(pz - box.cz) < box.d + padding
        && feet < box.cy + box.h && head > box.cy - box.h) return true;
    }
    for (const housing of housings) {
      const py = Math.max(feet - housing.cy, housing.cy - head, 0);
      if (((px - housing.cx) / (housing.rx + padding)) ** 2 + (py / housing.ry) ** 2
        + ((pz - housing.cz) / (housing.rz + padding)) ** 2 < 1) return true;
    }
    return hitsRotor(px, feet, pz, padding);
  }
  const onDeck = (px, pz) => px ** 2 + pz ** 2 <= walkRadius ** 2;
  const deckSurface = { y: deckY, site: SITE };
  function deckRoute(from, to) {
    const fx = from.x - x, fz = from.z - z;
    const dx = to.x - from.x, dz = to.z - from.z;
    const squareLength = dx ** 2 + dz ** 2;
    if (squareLength < .001) return [to];
    const closest = THREE.MathUtils.clamp(-(fx * dx + fz * dz) / squareLength, 0, 1);
    // The service door protrudes slightly farther than the tower at deck level.
    if (Math.hypot(fx + dx * closest, fz + dz * closest) >= 1.68) return [to];
    const fromAngle = Math.atan2(fz, fx), toAngle = Math.atan2(to.z - z, to.x - x);
    const turn = Math.atan2(Math.sin(toAngle - fromAngle), Math.cos(toAngle - fromAngle));
    const count = Math.max(1, Math.ceil(Math.abs(turn) / (Math.PI / 4)));
    const route = [];
    for (let i = 0; i <= count; i++) {
      const a = fromAngle + turn * i / count;
      route.push({ x: x + Math.cos(a) * 2.1, z: z + Math.sin(a) * 2.1, y: deckY });
    }
    route.push(to);
    return route;
  }
  const hit = new THREE.Vector3();
  return {
    group, rotor, ladder, x, z,
    levels(wx, wz, out) { if (onDeck(wx - x, wz - z)) out.push(deckSurface); },
    obstructed(wx, wz, y) { return touches(wx - x, y - lift, wz - z, 0); },
    collides(wx, y, wz) { return touches(wx - x, y - lift, wz - z, BODY_RADIUS); },
    ladderAt(wx, y, wz) {
      if (Math.abs(wx - x) > .62) return null;
      const nearWater = y >= ladder.bottom - .3 && y <= SEA_LEVEL + .25 && wz >= ladder.z - .65 && wz <= ladder.z + .05;
      const nearDeck = Math.abs(y - deckY) < .2 && wz >= z - 2.74 && wz <= ladder.exit.z + .3;
      return nearWater || nearDeck ? ladder : null;
    },
    pick(ray) {
      if (ray.direction.y >= 0) return null;
      const t = (deckY - ray.origin.y) / ray.direction.y;
      if (t < 0) return null;
      ray.at(t, hit);
      return onDeck(hit.x - x, hit.z - z) && !touches(hit.x - x, deckTop, hit.z - z, 0)
        ? { t, point: hit.clone(), site: SITE } : null;
    },
    navigate(actor, world, wx, wz, y) {
      if (actor.mode !== 'ground' || actor.island !== SITE || !onDeck(wx - x, wz - z)
        || (y !== null && Math.abs(y - deckY) > .65)) return null;
      const target = world.ground.nearestStand(wx, wz, deckY);
      return target?.site === SITE && actor.follow(deckRoute(actor.pos, target));
    },
  };
}
