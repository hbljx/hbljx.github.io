import * as THREE from 'three';
import { BoxBatch } from '@engine/world/blocks.js';
import { BASEMENT } from './basement.js';
import { HOUSE, HOUSE_ELEVATOR as shaft, LOFT, LOFT_ELEVATOR_DOOR as loftDoor } from './layout.js';

const center = (a, b) => (a + b) / 2;
const cabX = center(shaft.x0, shaft.x1), z = center(shaft.z0, shaft.z1);
const bottom = BASEMENT.y - .35, top = shaft.top + 3.02;
const gateX = shaft.x0 + .05, gateHeight = 2.65, gateWidth = 2.76;
const eastGateX = shaft.x1 - .05;
const exteriorLanding = { x: shaft.x1 + .9, y: 0, z };
const hallHeight = LOFT.y;
const loftEntry = { x: -4.3, y: hallHeight, z: center(loftDoor.z0, loftDoor.z1) };
const bendX = 3.9, galleryEast = shaft.x0 + .03;
const stops = [
  { id: 'B1', label: '地下观景层', y: BASEMENT.y, landing: { x: 27.85, y: BASEMENT.y, z } },
  { id: '1', label: '一楼', y: 0, landing: { x: HOUSE.x1 - .9, y: 0, z } },
  { id: '2', label: '二楼', y: hallHeight, landing: { x: HOUSE.x1 - .9, y: hallHeight, z } },
  { id: '3', label: '三楼 · 屋顶停机坪', y: shaft.top, landing: { x: HOUSE.x1 - .9, y: shaft.top, z } },
];
const gl = { tex: 'glass', glass: true, tint: 0xb3e3e5 };
const trim = { tex: 'steel', tint: 0x879d9f };
const frame = { tex: 'black_metal', tint: 0x48626c };
const pale = { tex: 'concrete', tint: 0xbcced0 };
const light = { tex: 'paint', tint: 0x9bebe0, emissive: .72 };
const noShadow = { shadow: false };
const rectangles = [
  { x0: LOFT.x1, x1: 5.3, z0: loftDoor.z0, z1: loftDoor.z1 },
  { x0: 2.5, x1: 5.3, z0: loftDoor.z1, z1: shaft.z0 + .10 },
  { x0: 2.5, x1: galleryEast, z0: shaft.z0 + .10, z1: shaft.z1 - .10 },
];
const galleryEdge = [
  [LOFT.x1, loftDoor.z0], [5.3, loftDoor.z0], [5.3, shaft.z0 + .10],
  [galleryEast, shaft.z0 + .10], [galleryEast, shaft.z1 - .10],
  [2.5, shaft.z1 - .10], [2.5, loftDoor.z1], [LOFT.x1, loftDoor.z1],
];
const inRect = (r, x, z, padding = 0) =>
  x >= r.x0 - padding && x <= r.x1 + padding && z >= r.z0 - padding && z <= r.z1 + padding;
const onGallery = (x, z) => rectangles.some(rect => inRect(rect, x, z));
const inBasementHall = (x, z) => x >= BASEMENT.x1 - .16 && x <= galleryEast && Math.abs(z - center(shaft.z0, shaft.z1)) <= 1.37;
const onRoofSill = (x, z) => x >= HOUSE.x1 && x <= galleryEast && Math.abs(z - center(shaft.z0, shaft.z1)) <= 1.37;

// Clear the shaft through the shore slab below the ground-floor threshold.
export function excavateElevator(grid) {
  grid.fill(shaft.x0, -2, shaft.z0, Math.ceil(shaft.x1), 0, shaft.z1, null);
}

function buildGallery(batch) {
  const guards = [];
  for (const rect of rectangles) {
    batch.box(center(rect.x0, rect.x1), hallHeight - .18, center(rect.z0, rect.z1),
      rect.x1 - rect.x0, .18, rect.z1 - rect.z0, pale, noShadow);
  }
  for (let i = 0; i < galleryEdge.length - 1; i++) {
    if (i === 3) continue;
    const [ax, az] = galleryEdge[i], [bx, bz] = galleryEdge[i + 1];
    const x = center(ax, bx), z = center(az, bz);
    const w = Math.max(Math.abs(ax - bx), .052), d = Math.max(Math.abs(az - bz), .052);
    batch.box(x, hallHeight + .08, z, w, .98, d, gl, noShadow);
    batch.box(x, hallHeight + 1.02, z, Math.max(w, .083), .072, Math.max(d, .083), trim, noShadow);
    const sections = Math.ceil(Math.hypot(bx - ax, bz - az) / 2.7);
    for (let j = 0; j <= sections; j++) {
      batch.box(THREE.MathUtils.lerp(ax, bx, j / sections), hallHeight, THREE.MathUtils.lerp(az, bz, j / sections),
        .08, 1.07, .08, trim, noShadow);
    }
    guards.push({ x0: x - w / 2 - .02, x1: x + w / 2 + .02, z0: z - d / 2 - .02, z1: z + d / 2 + .02 });
  }
  // Paired ties carry the long gallery without crowding the downstairs aisle.
  for (const x of [7, 14.5, 22, 28.5]) for (const side of [shaft.z0 + .14, shaft.z1 - .14]) {
    batch.box(x, hallHeight + 1.05, side, .065, HOUSE.height - hallHeight - 1.05, .065, trim, noShadow);
  }
  return guards;
}

function buildShaft(batch) {
  const w = shaft.x1 - shaft.x0, d = shaft.z1 - shaft.z0;
  for (const x of [shaft.x0 + .07, shaft.x1 - .07]) for (const side of [shaft.z0 + .06, shaft.z1 - .06]) {
    batch.box(x, bottom, side, .135, top - bottom, .135, frame, noShadow);
  }
  for (const side of [shaft.z0 + .035, shaft.z1 - .035]) {
    batch.box(cabX, bottom, side, w - .1, top - bottom, .045, gl, noShadow);
    batch.box(shaft.x1 - .23, bottom, side + Math.sign(z - side) * .12, .035, top - bottom, .052, trim, noShadow);
  }
  batch.box(shaft.x1 - .035, bottom, z, .045, -bottom, d - .1, gl, noShadow);
  batch.box(shaft.x1 - .035, gateHeight, z, .045, top - gateHeight, d - .1, gl, noShadow);
  batch.box(cabX, top - .14, z, w + .13, .14, d + .13, frame, noShadow);
  batch.box(cabX, top - .16, z, w - .22, .024, d - .22, gl, noShadow);
  for (const stop of stops) {
    for (const y of [stop.y - .14, stop.y + gateHeight]) {
      for (const side of [shaft.z0 + .07, shaft.z1 - .07]) batch.box(cabX, y, side, w, .14, .125, frame, noShadow);
      for (const x of [shaft.x0 + .07, shaft.x1 - .07]) batch.box(x, y, z, .125, .14, d, frame, noShadow);
    }
    for (const side of [shaft.z0 + .18, shaft.z1 - .18]) {
      batch.box(gateX - .047, stop.y + .83, side, .12, .38, .12, frame, noShadow);
      batch.box(gateX - .11, stop.y + 1.01, side, .027, .09, .09, light, noShadow);
    }
  }
  for (const side of [shaft.z0 + .18, shaft.z1 - .18]) {
    batch.box(eastGateX + .047, .83, side, .12, .38, .12, frame, noShadow);
    batch.box(eastGateX + .11, 1.01, side, .027, .09, .09, light, noShadow);
  }
  batch.box(shaft.x1 - .005, -.13, z, .29, .13, gateWidth, pale, noShadow);

  // Close the shaft behind the landing openings between floors.
  let end = bottom;
  for (const { y } of stops) {
    if (y > end) batch.box(shaft.x0 + .03, end, z, .042, y - end, d - .13, gl, noShadow);
    end = y + gateHeight;
  }
  batch.box(shaft.x0 + .03, end, z, .042, top - end, d - .13, gl, noShadow);

  const hx = center(BASEMENT.x1, galleryEast), hw = galleryEast - BASEMENT.x1;
  batch.box(hx, BASEMENT.y - .18, z, hw, .18, gateWidth, pale, noShadow);
  batch.box(hx, BASEMENT.y + 2.76, z, hw, .14, gateWidth, pale, noShadow);
  for (const side of [z - gateWidth / 2, z + gateWidth / 2]) {
    batch.box(hx, BASEMENT.y, side, hw, 2.77, .045, gl, noShadow);
    for (const y of [BASEMENT.y, BASEMENT.y + 2.68]) batch.box(hx, y, side, hw, .09, .09, trim, noShadow);
  }
  for (const stop of stops) batch.box(galleryEast + .055, stop.y - .13, z, .13, .13, gateWidth, pale, noShadow);
}

function buildCabin(layer, materials) {
  const cabin = new THREE.Group();
  cabin.name = 'glass-elevator-cabin';
  const batch = new BoxBatch(layer), w = 2.62, d = 2.68;
  batch.box(0, -.16, 0, w, .16, d, frame, noShadow);
  batch.box(0, -.022, 0, w - .12, .025, d - .12, pale, noShadow);
  for (const z of [-d / 2 + .07, d / 2 - .07]) {
    batch.box(0, 0, z, w - .12, 2.58, .044, gl, noShadow);
    batch.box(0, 1.05, z - Math.sign(z) * .06, w - .33, .043, .058, trim, noShadow);
  }
  batch.box(0, 2.54, 0, w, .12, d, frame, noShadow);
  for (const x of [-w / 2 + .07, w / 2 - .07]) {
    for (const z of [-d / 2 + .07, d / 2 - .07]) batch.box(x, 0, z, .105, 2.6, .105, trim, noShadow);
    batch.box(x - Math.sign(x) * .19, 2.50, 0, .065, .05, d - .45, light, noShadow);
  }
  for (const mesh of batch.build(materials)) cabin.add(mesh);
  return cabin;
}

function buildDoorPanels() {
  const glass = new THREE.MeshPhongMaterial({
    color: 0x9fdadc, transparent: true, opacity: .31, side: THREE.DoubleSide, depthWrite: false, shininess: 62,
  });
  glass.forceSinglePass = true;
  const panes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glass, (stops.length + 3) * 2);
  panes.name = 'glass-elevator-sliding-panels';
  panes.renderOrder = 3;
  panes.frustumCulled = false;
  panes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), scale = new THREE.Vector3();
  const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  function doorsAt(index, x, y, open) {
    for (let side = 0; side < 2; side++) {
      const width = gateWidth * .5 * (1 - open);
      position.set(x, y + gateHeight / 2, z + (side ? 1 : -1) * (gateWidth - width) / 2);
      scale.set(Math.max(.001, width - .018), gateHeight - .08, 1);
      panes.setMatrixAt(index * 2 + side, matrix.compose(position, rotation, scale));
    }
    panes.instanceMatrix.needsUpdate = true;
  }
  return { panes, doorsAt };
}

export function buildHouseElevator(layer, materials) {
  const group = new THREE.Group();
  group.name = 'house-glass-elevator';
  const batch = new BoxBatch(layer);
  buildShaft(batch);
  const guards = buildGallery(batch);
  for (const mesh of batch.build(materials)) group.add(mesh);
  const cabin = buildCabin(layer, materials), { panes, doorsAt } = buildDoorPanels();
  group.add(cabin, panes);
  let lastY, lastLevel, lastOpen, lastExterior;
  function position(y, open = 0, level = null, exterior = false) {
    if (y === lastY && level === lastLevel && open === lastOpen && exterior === lastExterior) return;
    cabin.position.set(cabX, y, z);
    if (level !== lastLevel || open !== lastOpen || exterior !== lastExterior) {
      for (const [i, stop] of stops.entries()) doorsAt(i, gateX, stop.y, !exterior && stop.id === level ? open : 0);
      doorsAt(stops.length, eastGateX, 0, exterior && level === '1' ? open : 0);
    }
    doorsAt(stops.length + 1, cabX - 1.29, y, exterior ? 0 : open);
    doorsAt(stops.length + 2, cabX + 1.29, y, exterior ? open : 0);
    lastY = y; lastLevel = level; lastOpen = open; lastExterior = exterior;
  }
  position(0);

  const hit = new THREE.Vector3(), target = new THREE.Vector3();
  const callBoxes = stops.map(({ y }) => ({ y, box: new THREE.Box3(
    new THREE.Vector3(gateX - .34, y + .15, z - gateWidth / 2),
    new THREE.Vector3(gateX + .15, y + gateHeight, z + gateWidth / 2),
  ) }));
  callBoxes.push({ y: 0, box: new THREE.Box3(
    new THREE.Vector3(eastGateX - .15, .15, z - gateWidth / 2),
    new THREE.Vector3(eastGateX + .34, gateHeight, z + gateWidth / 2),
  ) });
  function pick(ray) {
    let nearest = null;
    for (const { box, y } of callBoxes) {
      if (!ray.intersectBox(box, hit)) continue;
      const t = hit.distanceTo(ray.origin);
      if (!nearest || t < nearest.t) nearest = { t, point: new THREE.Vector3(cabX, y, z), site: 'elevator-door' };
    }
    if (ray.direction.y < -.0001) {
      const t = (hallHeight - ray.origin.y) / ray.direction.y;
      if (t >= 0 && (!nearest || t < nearest.t)) {
        ray.at(t, target);
        if (onGallery(target.x, target.z)) nearest = { t, point: target.clone(), site: 'elevator-gallery' };
      }
    }
    return nearest;
  }
  const guardAt = (x, y, z) => y < hallHeight + 1.09 && y + 1.8 > hallHeight &&
    guards.some(guard => inRect(guard, x, z));
  const inShaft = (x, y, z, radius = 0) => y < top && y + 1.8 > bottom && inRect(shaft, x, z, radius);
  return {
    group, stops, position, pick, exteriorLanding, cabX, cabZ: z,
    maskWater(coast) {
      // The raised reservoir already avoids the well. Cut out the original
      // ocean plane too, so it cannot cross through the cabin on the B1 leg.
      const sea = coast.sea.material;
      const compile = sea.onBeforeCompile, key = sea.customProgramCacheKey();
      const bounds = new THREE.Vector4(shaft.x0, shaft.z0, shaft.x1, shaft.z1);
      sea.onBeforeCompile = function (shader, renderer) {
        compile.call(this, shader, renderer);
        shader.uniforms.uElevatorDryBounds = { value: bounds };
        shader.fragmentShader = 'uniform vec4 uElevatorDryBounds;\n' + shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\nif(all(greaterThanEqual(vOceanXZ,uElevatorDryBounds.xy))&&all(lessThanEqual(vOceanXZ,uElevatorDryBounds.zw)))discard;',
        );
      };
      sea.customProgramCacheKey = () => key + '-elevator';
      sea.needsUpdate = true;
    },
    levels(x, z, out) {
      if (inBasementHall(x, z)) out.push({ y: BASEMENT.y, site: 'basement' });
      if (onGallery(x, z)) out.push({ y: hallHeight, site: 'elevator-gallery' });
      if (onRoofSill(x, z)) out.push({ y: shaft.top, site: 'roof' });
    },
    obstructed(x, z, y) { return inShaft(x, y, z) || guardAt(x, y, z); },
    collides(x, y, z) {
      const throughFloor = onGallery(x, z) && y < hallHeight - .02 && y + 1.8 > hallHeight - .18;
      const basementHallWall = x >= BASEMENT.x1 && x <= galleryEast && Math.abs(z - center(shaft.z0, shaft.z1)) < 1.66 &&
        y < BASEMENT.y + 2.9 && y + 1.8 > BASEMENT.y - .18 &&
        (Math.abs(z - center(shaft.z0, shaft.z1)) > 1.1 || y + 1.8 > BASEMENT.y + 2.76 || y < BASEMENT.y - .02);
      return inShaft(x, y, z, .3) || guardAt(x, y, z) || throughFloor || basementHallWall;
    },
    dryContains(x, y, z) {
      return (inRect(shaft, x, z) && y >= bottom && y < top) ||
        (inBasementHall(x, z) && y >= BASEMENT.y - .18 && y < BASEMENT.y + 2.76);
    },
    navigate(actor, world, nav, x, z, y) {
      if (actor.mode !== 'ground') return null;
      const call = x === cabX && z === center(shaft.z0, shaft.z1) ? stops.find(s => s.y === y) : null;
      if (call && Math.abs(actor.y - call.y) < .65 && actor === this.ride?.player) {
        if (this.ride.open()) return true;
        const finish = () => this.ride.open();
        if (call.id === '1') {
          const landing = actor.pos.x > shaft.x1 ? exteriorLanding : call.landing;
          return actor.follow([landing], landing, finish);
        }
        if (call.id === 'B1') return actor.follow(world.basement.route(actor.pos.x, actor.y, actor.pos.z, call.landing.x, y, z), null, finish);
        if (call.id === '3') return actor.follow(world.thirdFloor.roofRoute(actor.pos.x, actor.pos.z, call.landing.x, z), null, finish);
        return actor.follow(galleryRoute(actor.pos, call.landing), actor.island ? null : loftEntry, finish);
      }
      const on = actor.island === 'elevator-gallery', to = y !== null && Math.abs(y - hallHeight) < .5 && onGallery(x, z);
      const loft = nav.canStand(x, z, hallHeight) && Math.abs(nav.heightAt(x, z) - hallHeight) < .5;
      if (on && (to || loft)) return actor.follow(galleryRoute(actor.pos, { x, y: hallHeight, z }));
      if (to && Math.abs(actor.y - hallHeight) < .65 && nav.canStand(actor.pos.x, actor.pos.z, hallHeight)) {
        return actor.follow(galleryRoute(loftEntry, { x, y: hallHeight, z }), loftEntry);
      }
      return null;
    },
  };
}

const corners = [{ x: bendX, y: hallHeight, z: loftEntry.z }, { x: bendX, y: hallHeight, z }];
function galleryRoute(from, to) {
  // Restrict each turn to the centre of the overlap between adjoining sections.
  const part = point => point.z >= shaft.z0 + .10 ? 2 : point.x < 2.5 || point.z <= loftDoor.z1 ? 0 : 1;
  const start = part(from), end = part(to), points = [];
  if (start < end) for (let i = start; i < end; i++) points.push(corners[i]);
  if (start > end) for (let i = start - 1; i >= end; i--) points.push(corners[i]);
  points.push(to);
  return points;
}
