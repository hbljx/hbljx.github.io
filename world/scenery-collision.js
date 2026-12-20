import * as THREE from 'three';
import { BODY_HEIGHT, BODY_RADIUS, hitsVehicle, overlapsRect } from '@engine/world/actor-collision.js';

// Index the actual building and furniture boxes before they are merged for
// rendering. Cutaways, glass flattening and camera visibility never affect them.
// Each bin includes the character radius, so a query visits just one bin.
const cell = value => Math.floor(value / 2);
const key = (x, z) => x + z * 65536;

export function createSceneryCollision(batches, stationGlass, animated) {
  const bins = new Map();
  function add(x0, x1, y0, y1, z0, z1, axes = null) {
    const box = { x0, x1, y0, y1, z0, z1, axes };
    for (let i = cell(x0 - BODY_RADIUS); i <= cell(x1 + BODY_RADIUS); i++) {
      for (let j = cell(z0 - BODY_RADIUS); j <= cell(z1 + BODY_RADIUS); j++) {
        const k = key(i, j);
        if (!bins.has(k)) bins.set(k, []);
        bins.get(k).push(box);
      }
    }
  }
  for (const batch of Object.values(batches)) for (const items of Object.values(batch.items)) {
    for (const { matrix, tag } of items) {
      // Steps and road surfaces have their own height and underside tests.
      if (tag === 'walkable') continue;
      const m = matrix.elements, x = m[12], y = m[13], z = m[14];
      const half = i => (Math.abs(m[i]) + Math.abs(m[i+4]) + Math.abs(m[i+8])) / 2;
      const w = half(0), h = half(1), d = half(2);
      // A sloping rail or cable must not fill the entire space below it.
      let axes = null;
      for (const i of [0, 4, 8]) {
        const a = m[i], b = m[i+1], c = m[i+2];
        if (Math.abs(a*b) + Math.abs(b*c) + Math.abs(c*a) < 1e-8) continue;
        const projection = a*x + b*y + c*z;
        const extent = (a*a + b*b + c*c)/2 + BODY_RADIUS*Math.hypot(a, c) + BODY_HEIGHT*Math.abs(b)/2;
        (axes ??= []).push({ a, b, c, projection, extent });
      }
      add(x-w, x+w, y-h, y+h, z-d, z+d, axes);
    }
  }
  for (const instrument of animated.instruments.children) {
    const { min, max } = new THREE.Box3().setFromObject(instrument);
    add(min.x, max.x, min.y, max.y, min.z, max.z);
  }
  // The station glazing is built from pairs of triangles, outside BoxBatch.
  const panels = stationGlass.geometry.attributes.position;
  for (let i = 0; i < panels.count; i += 6) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let j = i; j < i + 6; j++) {
      x0 = Math.min(x0, panels.getX(j)); x1 = Math.max(x1, panels.getX(j));
      y0 = Math.min(y0, panels.getY(j)); y1 = Math.max(y1, panels.getY(j));
      z0 = Math.min(z0, panels.getZ(j)); z1 = Math.max(z1, panels.getZ(j));
    }
    add(x0, x1, y0, y1, z0, z1);
  }

  // Parked vehicles can change location and elevation after the world is built.
  const parked = [animated.carObstacle, animated.roadsterObstacle, animated.motorcycleObstacle];
  function blocksBody(x, y, z) {
    if (animated.doors.collides(x, y, z)) return true;
    for (const vehicle of parked) {
      if (vehicle.moving && hitsVehicle(vehicle.moving, x, y, z)) return true;
      const bottom = vehicle.y ?? 0;
      if (y < bottom + 1.85 && y + BODY_HEIGHT > bottom &&
          overlapsRect(x, z, vehicle.x0, vehicle.x1, vehicle.z0, vehicle.z1)) return true;
    }
    const nearby = bins.get(key(cell(x), cell(z)));
    if (!nearby) return false;
    boxes: for (const box of nearby) {
      // Allow flush floor finishes, rugs, paving strips and thresholds.
      if (y + BODY_HEIGHT <= box.y0 || y + .002 >= box.y1 ||
          (box.y1 - box.y0 <= .121 && y + .115 >= box.y1)) continue;
      if (!overlapsRect(x, z, box.x0, box.x1, box.z0, box.z1)) continue;
      if (box.axes) for (const axis of box.axes) {
        const p = axis.a*x + axis.b*(y + BODY_HEIGHT/2) + axis.c*z;
        if (Math.abs(p - axis.projection) >= axis.extent) continue boxes;
      }
      return true;
    }
    return false;
  }
  return { levels() {}, blocksBody };
}
