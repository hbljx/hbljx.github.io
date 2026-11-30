// The home's west-shore pier and its moored sailboat.
import * as THREE from 'three';
import { BoxBatch } from '@engine/world/blocks.js';
import { SEA_LEVEL } from './layout.js';
import { seabedAt } from './deep-sea.js';

const PIER_FLOOR = SEA_LEVEL + 1.28;
export const PIER = { x: -31.6, z: 2, length: 12.8, width: 3.8, deck: PIER_FLOOR - .08 };
const LANDING = 1.5;
const OAK = { tex: 'wood_floor' }, WALNUT = { tex: 'walnut' }, STEEL = { tex: 'steel' };
const paint = tint => ({ tex: 'paint', tint });
const WHITE = paint(0xf1efe9), CHARCOAL = paint(0x2f3438);
const WARM = { tex: 'paint', tint: 0xffd8a0, emissive: 0.85 };
const BOAT_WATERLINE = SEA_LEVEL - .22;

export function buildOuter(layer, materials, staticBatch = null) {
  const root = new THREE.Group(); root.name = 'shore';
  let B = null, boat = null;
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
    const group = new THREE.Group(); group.name = name; group.position.set(x, y, z);
    for (const m of B.build(materials)) group.add(m);
    B = outerBatch; root.add(group); return group;
  }
  cluster('shore-pier', () => {
    // The pier: planks on posts running out from the shore, rails, two lamps.
    // Built along its own length (local z), turned to point west.
    const P = PIER;
    B.at(P.x, 0, P.z, -Math.PI / 2, () => {
      box(0, P.deck, (P.length - LANDING) / 2, P.width, .08, P.length + LANDING, OAK);
      for (let z = -1; z < P.length; z += 2) for (const o of [-P.width / 2 + .1, P.width / 2 - .1]) {
        const bed = seabedAt(P.x - z, P.z + o) - .4;
        box(o, bed, z, .32, P.deck - bed, .32, WALNUT);
      }
      for (const o of [-P.width / 2 + .1, P.width / 2 - .1]) box(o, P.deck + 0.85, P.length / 2 + 0.5, 0.06, 0.06, P.length - 1, WALNUT);
      for (const o of [-P.width / 2 + .1, P.width / 2 - .1]) { box(o, P.deck, P.length - 0.3, 0.08, 1.8, 0.08, STEEL); box(o, P.deck + 1.8, P.length - 0.3, 0.24, 0.28, 0.24, WARM); }
    });
    // A mooring buoy sits above the old pier, beside the floating sailboat.
    const anchorX = P.x - P.length, anchorZ = P.z + 2.6;
    box(anchorX, SEA_LEVEL - .22, anchorZ, .52, .35, .52, paint(0xd17955));
    box(anchorX, SEA_LEVEL + .13, anchorZ, .2, .16, .2, WHITE);
    boat = part('shore-boat', anchorX + 2.5, BOAT_WATERLINE, anchorZ, () => {
      box(0, 0, 0, 1.6, 0.7, 4.2, WHITE); box(0, 0.1, 2.3, 1.1, 0.6, 0.5, WHITE); box(0, 0.25, 2.65, 0.6, 0.45, 0.3, WHITE);
      box(0, 0.7, -0.2, 1.4, 0.05, 3.4, OAK); box(0, 0.75, -0.9, 1, 0.45, 1.1, WHITE); box(0, 0.95, -0.34, 0.9, 0.16, 0.02, CHARCOAL);
      box(0, 0.75, 0.5, 0.1, 5.5, 0.1, STEEL); box(0, 1.6, -0.7, 0.08, 0.08, 2.4, STEEL);
      for (const [z, len, y] of [[-0.2, 1.9, 1.7], [-0.05, 1.45, 2.7], [0.1, 0.95, 3.7], [0.25, 0.45, 4.7]]) box(0.03, y, z, 0.03, 1, len, paint(0xefe9dc));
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
  const frustum = new THREE.Frustum(), viewProjection = new THREE.Matrix4(), sphere = new THREE.Sphere();
  let t = 0, clock = 0, seen = true;
  return {
    group: root,
    foot: { x: PIER.x + 1, y: PIER_FLOOR, z: PIER.z },
    levels(x, z, out) { if (x >= deck.x0 && x <= deck.x1 && z >= deck.z0 && z <= deck.z1) out.push(deck); },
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
