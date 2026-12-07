import * as THREE from 'three';

export function superellipseSection(segments = 18, exponent = 2.25) {
  const power = 2 / exponent;
  return Array.from({ length: segments }, (_, i) => {
    const angle = (i / segments) * Math.PI * 2;
    const s = Math.sin(angle), c = Math.cos(angle);
    return [
      0.5 * Math.sign(s) * (Math.abs(s) ** power),
      0.5 * Math.sign(c) * (Math.abs(c) ** power),
    ];
  });
}

export function pleatedSection(pleats = 12, depth = 0.028, exponent = 2.2) {
  const segments = pleats * 4;
  const power = 2 / exponent;
  return Array.from({ length: segments }, (_, i) => {
    const angle = (i / segments) * Math.PI * 2;
    const s = Math.sin(angle), c = Math.cos(angle);
    const ripple = 1 - depth * (1 - Math.cos(angle * pleats));
    return [
      0.5 * ripple * Math.sign(s) * (Math.abs(s) ** power),
      0.5 * ripple * Math.sign(c) * (Math.abs(c) ** power),
    ];
  });
}

export const SMOOTH_SECTION = superellipseSection(18, 2.25);

export function facetedProfileGeometry(rings, section = SMOOTH_SECTION, { smooth = true, smoothCaps = false } = {}) {
  // Each ring gives [y, width, back, front] of a horizontal cross-section.
  const rows = rings.map(([y, width, back, front]) =>
    section.map(([x, z]) => [x * width, y, (back + front) / 2 + z * (front - back)]));
  const capCenter = ([y, , back, front]) => [0, y, (back + front) / 2];

  if (!smooth) {
    const positions = [];
    const triangle = (a, b, c) => positions.push(...a, ...b, ...c);
    for (let row = 1; row < rows.length; row++) {
      const lower = rows[row - 1], upper = rows[row];
      for (let i = 0; i < section.length; i++) {
        const next = (i + 1) % section.length;
        triangle(lower[i], lower[next], upper[next]);
        triangle(lower[i], upper[next], upper[i]);
      }
    }
    const bottom = rows[0], top = rows.at(-1);
    const bottomCenter = capCenter(rings[0]), topCenter = capCenter(rings.at(-1));
    for (let i = 0; i < section.length; i++) {
      const next = (i + 1) % section.length;
      triangle(bottomCenter, bottom[next], bottom[i]);
      triangle(topCenter, top[i], top[next]);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    return geometry;
  }

  const positions = [];
  const indices = [];
  const count = section.length;
  for (const row of rows) {
    for (const vertex of row) positions.push(vertex[0], vertex[1], vertex[2]);
  }
  for (let row = 1; row < rows.length; row++) {
    const lowerOffset = (row - 1) * count;
    const upperOffset = row * count;
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      indices.push(
        lowerOffset + i, lowerOffset + next, upperOffset + next,
        lowerOffset + i, upperOffset + next, upperOffset + i,
      );
    }
  }

  const bottomCenter = capCenter(rings[0]);
  const topCenter = capCenter(rings.at(-1));
  if (smoothCaps) {
    const bottomIndex = positions.length / 3;
    positions.push(...bottomCenter);
    const topIndex = positions.length / 3;
    positions.push(...topCenter);
    const topRowOffset = (rows.length - 1) * count;
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      indices.push(bottomIndex, next, i);
      indices.push(topIndex, topRowOffset + i, topRowOffset + next);
    }
  } else {
    const bottomCenterIndex = positions.length / 3;
    positions.push(...bottomCenter);
    const bottomRimOffset = positions.length / 3;
    for (const vertex of rows[0]) positions.push(vertex[0], vertex[1], vertex[2]);
    const topCenterIndex = positions.length / 3;
    positions.push(...topCenter);
    const topRimOffset = positions.length / 3;
    for (const vertex of rows.at(-1)) positions.push(vertex[0], vertex[1], vertex[2]);
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      indices.push(bottomCenterIndex, bottomRimOffset + next, bottomRimOffset + i);
      indices.push(topCenterIndex, topRimOffset + i, topRimOffset + next);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
