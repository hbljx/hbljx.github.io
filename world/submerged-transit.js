import * as THREE from 'three';
import { CARRIER_ACCESS, GARAGE, HOUSE, HOUSE_ELEVATOR, POOL, SEA_BRIDGE, SUBMARINE_ACCESS } from './layout.js';
import { bridgeHeight } from './sea-bridge.js';
import { BODY_HEIGHT, BODY_RADIUS, overlapsRect } from '@engine/world/actor-collision.js';
import { TUNNEL_HOME, TUNNEL_POINTS } from './transit-layout.js';

const CEILING = 4.35;
// The mountain's voxel faces start at z=173.4 along the portal.
const MOUNTAIN_WALL = 173.3;
const tunnelExit = TUNNEL_POINTS.at(-1)[2], halfOpening = 5.25;
// Continue the platform along the seaward edge. Its thin deck leaves the
// pool and the airlock approach open underneath and on the house side.
const link = {x0:POOL.x0, x1:POOL.x1, z0:POOL.z1-1, z1:POOL.z1+1};
const approach = [
  { x0: HOUSE.x1, x1: 38, z0: GARAGE.door.z0 - .75, z1: .1 },
  { x0: 30.9, x1: 38, z0: -.9, z1: 26.4 },
  { x0: 18.8, x1: 38, z0: 21.1, z1: 27.4 },
  { x0: 4.4, x1: 18.8, z0: 22.35, z1: 26.8 },
  { x0: 4.4, x1: 7, z0: 26.8, z1: link.z0 },
  { x0: -13.5, x1: 7, z0: link.z0, z1: link.z1 },
  { x0: -42.2, x1: -13.5, z0: 25.9, z1: link.z1 },
  { x0: 14.75, x1: 61.65, z0: 149.8, z1: MOUNTAIN_WALL },
  // The return bus, pedestrian link and metro platform are west of the
  // main court. Continue its glazing around them instead of across the road.
  { x0: 5.8, x1: 14.75, z0: 149.8, z1: MOUNTAIN_WALL },
  { x0: -44.2, x1: 5.8, z0: 167.8, z1: MOUNTAIN_WALL },
];
const bridge = [
  { x0: SEA_BRIDGE.x - 5.2, x1: SEA_BRIDGE.x + 5.2, z0: 27.4, z1: 150 },
  { x0: SEA_BRIDGE.x - 9.2, x1: SEA_BRIDGE.x + 9.2, z0: 150, z1: 168 },
];
const inside = (r, x, z) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1;

export function buildSubmergedTransit(batch, obstacles) {
  const positions = [];
  const walls = [];
  batch.box((link.x0+link.x1)/2,-.16,POOL.z1,link.x1-link.x0,.16,link.z1-link.z0,
    {tex:'concrete',tint:0xa2b2b5});
  const sill = { tex: 'black_metal', tint: 0x557582 };
  const cuts = (rects, keys, extras = []) => [...new Set([
    ...extras, ...rects.flatMap(rect => keys.map(key => rect[key])),
  ])].sort((a, b) => a - b);
  const xCuts = cuts([...approach, ...bridge, HOUSE_ELEVATOR], ['x0', 'x1'], [-31.7,-30,-28,-26.3]);
  const zCuts = cuts([...approach, ...bridge, HOUSE_ELEVATOR], ['z0', 'z1'], [
    30, 62, 118,
    TUNNEL_HOME.z - halfOpening, TUNNEL_HOME.z + halfOpening,
    tunnelExit - halfOpening, tunnelExit + halfOpening,
    CARRIER_ACCESS.z - CARRIER_ACCESS.width / 2, CARRIER_ACCESS.z + CARRIER_ACCESS.width / 2,
    SUBMARINE_ACCESS.z - SUBMARINE_ACCESS.width / 2, SUBMARINE_ACCESS.z + SUBMARINE_ACCESS.width / 2,
  ]);
  const sectionAt = (x, z) => {
    for (const span of bridge) if (inside(span, x, z)) return 2;
    for (const span of approach) if (inside(span, x, z)) return 1;
    return 0;
  };
  const deckAt = (x, z) => sectionAt(x, z) === 2 ? bridgeHeight(z) : 0;
  const quad = (a, b, c, d) => positions.push(...a, ...b, ...c, ...a, ...c, ...d);

  function side(x0, z0, x1, z1, y0, y1) {
    const length = Math.hypot(x1 - x0, z1 - z0);
    if (length < .015) return;
    // At the east shoreline the opaque voxel wall reaches all the way to
    // the road. Stop the glazing there instead of tinting its vertical face.
    const lip = x0 === 38 && x1 === 38 ? 0 : .22;
    quad([x0, y0 - lip, z0], [x1, y1 - lip, z1], [x1, y1 + CEILING, z1], [x0, y0 + CEILING, z0]);
    const spans = Math.ceil(length / 8);
    for (let i = 0; i < spans; i++) {
      const t = (i + .5) / spans;
      batch.box(THREE.MathUtils.lerp(x0, x1, t), THREE.MathUtils.lerp(y0, y1, t) - .2,
        THREE.MathUtils.lerp(z0, z1, t), .13, CEILING + .4, .13, sill, { shadow: false });
    }
    const a = Math.abs(x1 - x0), b = Math.abs(z1 - z0);
    const wall = {
      x0: Math.min(x0, x1) - .04, x1: Math.max(x0, x1) + .04,
      z0: Math.min(z0, z1) - .04, z1: Math.max(z0, z1) + .04,
      bottom: Math.min(y0, y1) - .22, top: Math.max(y0, y1) + CEILING,
    };
    walls.push(wall);
    if (y0 < .3 && y1 < .3 && (a > .1 || b > .1)) obstacles.push({ ...wall, level: 0, dynamic: true });
  }

  for (let j = 1; j < zCuts.length; j++) for (let i = 1; i < xCuts.length; i++) {
    const x0 = xCuts[i - 1], x1 = xCuts[i], z0 = zCuts[j - 1], z1 = zCuts[j];
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    const kind = sectionAt(x, z);
    if (!kind) continue;
    const y0 = kind === 2 ? bridgeHeight(z0) : 0;
    const y1 = kind === 2 ? bridgeHeight(z1) : 0;
    if (!inside(HOUSE_ELEVATOR, x, z)) {
      quad([x0, y0 + CEILING, z0], [x0, y1 + CEILING, z1], [x1, y1 + CEILING, z1], [x1, y0 + CEILING, z0]);
    }
    const submarinePortal = kind === 2 && Math.abs(z - SUBMARINE_ACCESS.z) < SUBMARINE_ACCESS.width / 2;
    const carrierPortal = kind === 2 && Math.abs(z - CARRIER_ACCESS.z) < CARRIER_ACCESS.width / 2;
    if (!sectionAt(x0 - .01, z) && !submarinePortal && !(x0 <= HOUSE.x1 + .01 && z < HOUSE.z1)) side(x0, z0, x0, z1, y0, y1);
    const tunnelPortal = x1 >= TUNNEL_HOME.x && (Math.abs(z - TUNNEL_HOME.z) < halfOpening || Math.abs(z - tunnelExit) < halfOpening);
    if (!sectionAt(x1 + .01, z) && !carrierPortal && !tunnelPortal) side(x1, z0, x1, z1, y0, y1);
    // Align access gaps with the middle car's sliding doors.
    const mountainTrain = z0 === 167.8 && Math.abs(x + 30.85) < .85;
    const homeTrain = z1 === link.z1 && Math.abs(x + 27.15) < .85;
    if (!sectionAt(x, z0 - .01) && !mountainTrain) side(x0, z0, x1, z0, y0, y0);
    // The existing mountain portal meets the far end of this enclosed road.
    if (!sectionAt(x, z1 + .01) && !homeTrain && !(z1 === MOUNTAIN_WALL && Math.abs(x - SEA_BRIDGE.x) < 5)) side(x0, z1, x1, z1, y1, y1);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshPhongMaterial({
    color: 0x9dd1d7, specular: 0xcff9ff, shininess: 80,
    opacity: .22, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
  });
  const group = new THREE.Mesh(geometry, material);
  group.name = 'submerged-transport-glazing';
  group.renderOrder = 2;

  const wallAt = (x, y, z, radius = 0) => walls.some(wall => y < wall.top && y + BODY_HEIGHT > wall.bottom &&
    (radius ? overlapsRect(x, z, wall.x0, wall.x1, wall.z0, wall.z1, radius) : inside(wall, x, z)));
  return {
    group,
    supportsGrid(x,z) { return inside(link,x,z); },
    levels() {},
    obstructed(x, z, y) { return wallAt(x, y, z); },
    collides(x, y, z) {
      if (wallAt(x, y, z, BODY_RADIUS)) return true;
      if (!sectionAt(x, z) || inside(HOUSE_ELEVATOR, x, z)) return false;
      const roof = deckAt(x, z) + CEILING;
      return y < roof + .035 && y + BODY_HEIGHT > roof - .045;
    },
    dryContains(x, y, z) {
      if (!sectionAt(x, z)) return false;
      const deck = deckAt(x, z);
      return y >= deck - .22 && y < deck + CEILING;
    },
  };
}
