// The home's west-shore pier and its moored sailboat.
import * as THREE from 'three';
import { BoxBatch } from '@engine/world/blocks.js';
import { BODY_HEIGHT, overlapsRect } from '@engine/world/actor-collision.js';
import { SEA_LEVEL } from './layout.js';

const PIER_FLOOR = SEA_LEVEL + 1.28;
export const PIER = { x: -31.6, z: 2, length: 12.8, width: 3.8, deck: PIER_FLOOR - .08 };
const LANDING = 1.5;
const OAK = { tex: 'wood_floor' }, WALNUT = { tex: 'walnut' }, STEEL = { tex: 'steel' };
const paint = tint => ({ tex: 'paint', tint });
const WHITE = paint(0xf1efe9), CHARCOAL = paint(0x2f3438);
const WARM = { tex: 'paint', tint: 0xffd8a0, emissive: 0.85 };
const BOAT_WATERLINE = SEA_LEVEL - .22;

// Both the landing and the floating sections share the same level deck.
function buildPier(box) {
  const { width, length, deck } = PIER;
  const edge = width / 2 - .09;
  const joints = [-LANDING, 2.55, 5.85, 9.15, length];
  const endTrim = .14;
  const frame = paint(0x364248), fitting = paint(0x7a8c8c);
  const floatBody = paint(0x365d62), floatRim = paint(0x29454a);
  const rubber = { tex: 'rubber', tint: 0x626e70 };
  const boards = [0xf1e2cc, 0xe4cdb2, 0xf9ead6, 0xe9d7c0, 0xdec4a6].map(tint => ({ ...OAK, tint }));

  for (let i = 0; i < joints.length - 1; i++) {
    const start = joints[i], end = joints[i + 1], span = end - start, center = (start + end) / 2;
    const boardStart = i === 0 ? start + endTrim : start;
    const boardEnd = end === length ? end - endTrim : end;
    const boardSpan = boardEnd - boardStart;
    const boardCount = Math.round(boardSpan / .26), pitch = boardSpan / boardCount;
    box(0, deck - .18, center, width - .16, .18, span - .05, frame);
    for (let j = 0; j < boardCount; j++) {
      const z = boardStart + (j + .5) * pitch;
      box(0, deck, z, width - .36, .08, pitch - .018, boards[(j * 3 + Math.floor(j / 4) + i) % boards.length]);
    }
    for (const side of [-1, 1]) {
      const railX = side * edge;
      box(railX, deck - .15, (boardStart + boardEnd) / 2, .18, .23, boardSpan - .035, WALNUT);

      // Twin sealed floats sit directly under the frame, with a stepped hull at the waterline.
      const floatX = side * (edge - .49), floatLength = span - .27;
      box(floatX, SEA_LEVEL - .31, center, .95, .25, floatLength - .22, floatRim);
      box(floatX, SEA_LEVEL - .06, center, 1.08, .83, floatLength, floatBody);
      // Recess the rim behind the walnut rail and clear the rubber strip.
      box(floatX, SEA_LEVEL + .77, center, 1.10, .35, floatLength + .04, floatRim);
      box(railX, deck - .27, center, .24, .15, span - .29, rubber);
      for (const offset of [-.96, .96]) {
        box(side * (edge + .068), SEA_LEVEL + .3, center + offset, .09, .68, .15, frame);
        box(side * (edge + .11), deck - .29, center + offset, .035, .12, .16, fitting);
      }
    }
  }

  // Hinges bridge the seams at the edges of the walking lane.
  for (const z of joints.slice(1, -1)) for (const x of [-edge, edge]) {
    box(x, deck - .09, z, .19, .19, .25, fitting);
    for (const dz of [-.07, .07]) box(x, PIER_FLOOR + .02, z + dz, .05, .025, .042, frame);
  }
  for (const z of [-LANDING + endTrim / 2, length - endTrim / 2]) box(0, deck - .15, z, width, .23, endTrim, WALNUT);
  box(0, deck - .27, length - .03, width - .25, .15, .16, rubber);

  for (const side of [-1, 1]) {
    const x = side * (edge - .055);
    // Handrails cover the approach. The outer sections stay open for casting.
    for (const z of [-1.22, .34, 2.28]) {
      box(x, PIER_FLOOR, z, .21, .04, .2, fitting);
      box(x, PIER_FLOOR + .04, z, .11, .78, .11, frame);
    }
    box(x, PIER_FLOOR + .78, .53, .16, .10, 3.66, WALNUT);
    box(x, PIER_FLOOR + .39, .53, .065, .055, 3.5, frame);

    // Low dock cleats and shielded corner lamps fit along the edge of the deck.
    for (const z of [6.32, 10.28]) {
      box(x, PIER_FLOOR, z, .22, .04, .34, fitting);
      for (const dz of [-.09, .09]) box(x, PIER_FLOOR + .04, z + dz, .09, .095, .075, frame);
      box(x, PIER_FLOOR + .135, z, .12, .055, .39, frame);
    }
    const tip = length - .33;
    box(x, PIER_FLOOR, tip, .28, .07, .28, fitting);
    box(x, PIER_FLOOR + .07, tip, .2, .63, .2, frame);
    box(x, PIER_FLOOR + .70, tip, .16, .17, .16, WARM);
    for (const dx of [-.08, .08]) for (const dz of [-.08, .08]) {
      box(x + dx, PIER_FLOOR + .70, tip + dz, .036, .17, .036, frame);
    }
    box(x, PIER_FLOOR + .87, tip, .26, .065, .26, frame);
  }
}

export function buildOuter(layer, materials, staticBatch = null) {
  const root = new THREE.Group(); root.name = 'shore';
  let B = null, boat = null;
  const boatParts = [];
  const box = (x, y, z, w, h, d, look, opts = {}) => B.box(x, y, z, w, h, d, look, { shadow: false, ...opts });
  function cluster(name, build) {
    B = new BoxBatch(layer); build();
    if (staticBatch) {
      for (const kind of Object.keys(B.items)) staticBatch.items[kind].push(...B.items[kind]);
      return;
    }
    const group = new THREE.Group(); group.name = name;
    for (const m of B.build(materials)) group.add(m);
    root.add(group);
  }
  function part(name, x, y, z, build) {
    const outerBatch = B; B = new BoxBatch(layer); build();
    // These boxes are local to the rocking boat, unlike the fixed pier.
    for (const items of Object.values(B.items)) for (const {matrix} of items) {
      const m = matrix.elements;
      boatParts.push({ x0:m[12]-m[0]/2, x1:m[12]+m[0]/2, y0:m[13]-m[5]/2,
        y1:m[13]+m[5]/2, z0:m[14]-m[10]/2, z1:m[14]+m[10]/2 });
    }
    const group = new THREE.Group(); group.name = name; group.position.set(x, y, z);
    for (const m of B.build(materials)) group.add(m);
    B = outerBatch; root.add(group); return group;
  }
  cluster('shore-pier', () => {
    // Built along its own length (local z), turned to point west.
    const P = PIER;
    B.at(P.x, 0, P.z, -Math.PI / 2, () => buildPier(box));
    // A mooring buoy sits beside the floating sailboat.
    const anchorX = P.x - P.length, anchorZ = P.z + 2.6;
    box(anchorX, SEA_LEVEL - .22, anchorZ, .52, .35, .52, paint(0xd17955));
    box(anchorX, SEA_LEVEL + .13, anchorZ, .2, .16, .2, WHITE);
    boat = part('shore-boat', anchorX + 2.5, BOAT_WATERLINE, anchorZ, () => {
      box(0, 0, 0, 1.6, 0.7, 4.2, WHITE); box(0, 0.1, 2.325, 1.1, 0.6, 0.45, WHITE); box(0, 0.25, 2.675, 0.6, 0.45, 0.25, WHITE);
      box(0, 0.7, -0.2, 1.4, 0.05, 3.4, OAK); box(0, 0.75, -0.9, 1, 0.45, 1.1, WHITE); box(0, 0.95, -0.34, 0.9, 0.16, 0.02, CHARCOAL);
      box(0, 0.75, 0.5, 0.1, 5.5, 0.1, STEEL); box(0, 1.6, -0.7, 0.08, 0.08, 2.4, STEEL);
      for (const [z, len, y] of [[-0.2, 1.9, 1.7], [-0.05, 1.45, 2.7], [0.1, 0.95, 3.7], [0.25, 0.45, 4.7]]) box(0, y, z, 0.03, 1, len, paint(0xefe9dc));
      box(0, 6.05, 0.3, 0.02, 0.22, 0.4, paint(0x2f5b46));
    });
    boat.rotation.y = -Math.PI / 2;
  });

  const deck = {
    site: 'pier', x0: PIER.x - PIER.length, x1: PIER.x + LANDING,
    z0: PIER.z - PIER.width / 2, z1: PIER.z + PIER.width / 2, y: PIER_FLOOR,
  };
  const deckBounds = new THREE.Box3(
    new THREE.Vector3(deck.x0, deck.y - .02, deck.z0),
    new THREE.Vector3(deck.x1, deck.y + .02, deck.z1),
  );
  const hit = new THREE.Vector3();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const local = new THREE.Vector3(), inverse = new THREE.Quaternion();
  const frustum = new THREE.Frustum(), viewProjection = new THREE.Matrix4(), sphere = new THREE.Sphere();
  let t = 0, clock = 0, seen = true;
  return {
    group: root,
    foot: { x: PIER.x + 1, y: PIER_FLOOR, z: PIER.z },
    levels(x, z, out) { if (x >= deck.x0 && x <= deck.x1 && z >= deck.z0 && z <= deck.z1) out.push(deck); },
    collides(x, y, z) {
      if (Math.abs(x-boat.position.x)>4 || Math.abs(z-boat.position.z)>2) return false;
      local.set(x,y+BODY_HEIGHT/2,z).sub(boat.position).applyQuaternion(inverse.copy(boat.quaternion).invert());
      return boatParts.some(b=>local.y+BODY_HEIGHT/2>b.y0 && local.y-BODY_HEIGHT/2<b.y1 &&
        overlapsRect(local.x,local.z,b.x0,b.x1,b.z0,b.z1));
    },
    pick(ray) {
      if (!ray.intersectBox(deckBounds, hit)) return null;
      return { t: hit.distanceTo(ray.origin), point: hit.clone(), site: deck.site };
    },
    spots: () => [{ x: (deck.x0 + deck.x1) / 2, z: PIER.z }],
    update(dt, camera) {
      if (reduced.matches) return;
      t += dt; clock += dt;
      if (camera && clock >= 0.25) {
        clock = 0;
        viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(viewProjection);
        boat.getWorldPosition(sphere.center); sphere.radius = 4; seen = frustum.intersectsSphere(sphere);
      }
      if (seen) {
        boat.rotation.z = Math.sin(t * 0.9) * 0.05; boat.rotation.x = Math.sin(t * 0.7) * 0.025;
        boat.position.y = BOAT_WATERLINE + Math.sin(t * 0.8) * 0.05;
      }
    },
  };
}
