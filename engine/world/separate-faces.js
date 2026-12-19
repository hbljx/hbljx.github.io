import * as THREE from 'three';

// Work in the batch's local space, once, before uploading instances or baking
// vertices. Inset the backing face, keeping the smaller trim and the opposite
// end of the solid in place. Never move a whole object away from its supports.
export function separateFaces(parts, gap) {
  const planes = new Map(), delta = new THREE.Vector3();
  const key = x => Math.round(x * 1e5);
  for (const part of parts) {
    const { matrix, cylinder } = part;
    const center = new THREE.Vector3().setFromMatrixPosition(matrix);
    const axes = [0, 1, 2].map(i => new THREE.Vector3().setFromMatrixColumn(matrix, i));
    const half = axes.map(axis => axis.length() / 2);
    if (half.some(r => !r)) continue;
    for (const axis of axes) axis.normalize();
    // The cylinder's local Y is its axis. Only the two end caps are flat.
    for (let i = 0; i < 3; i++) {
      if (cylinder && i !== 1) continue;
      const n = axes[i], j = (i + 1) % 3, k = (i + 2) % 3;
      const u = axes[j], v = axes[k], w = half[j], h = half[k];
      for (const sign of [-1, 1]) {
        const distance = sign * n.dot(center) + half[i];
        const id = [key(sign*n.x), key(sign*n.y), key(sign*n.z), key(distance)].join('/');
        let list = planes.get(id);
        if (!list) planes.set(id, list = []);
        list.push({ part, center, i, sign, n, u, v, w, h, length: 2 * half[i], inset: 0 });
      }
    }
  }

  // Separating axes of both rectangles. Shared boundaries, back-to-back
  // joints and disjoint panels on the same wall do not count as overlaps.
  function apart(a, b) {
    return Math.abs(delta.dot(a.u)) >= a.w + b.w * Math.abs(b.u.dot(a.u)) + b.h * Math.abs(b.v.dot(a.u)) - 1e-6
        || Math.abs(delta.dot(a.v)) >= a.h + b.w * Math.abs(b.u.dot(a.v)) + b.h * Math.abs(b.v.dot(a.v)) - 1e-6;
  }
  const adjusted = new Map();
  for (const faces of planes.values()) {
    if (faces.length < 2) continue;
    faces.reverse().sort((a, b) => a.w * a.h - b.w * b.h);
    for (let i = 1; i < faces.length; i++) {
      const a = faces[i];
      for (let j = 0; j < i; j++) {
        const b = faces[j];
        delta.subVectors(a.center, b.center);
        if (apart(a, b) || apart(b, a)) continue;
        a.inset = Math.max(a.inset, b.inset + gap);
      }
      if (!a.inset) continue;
      // Retain at least half the original thickness, even on wafer-thin trim.
      a.inset = Math.min(a.inset, a.length * .25);
      let matrix = adjusted.get(a.part);
      if (!matrix) adjusted.set(a.part, matrix = a.part.matrix.clone());
      const e = matrix.elements;
      for (let k = 0; k < 3; k++) {
        const d = a.n.getComponent(k) * a.inset;
        e[a.i * 4 + k] -= d;
        e[12 + k] -= a.sign * d / 2;
      }
    }
  }
  return adjusted;
}
