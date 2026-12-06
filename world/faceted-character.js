import * as THREE from 'three';

const OCTAGON = [
  [-.36, .5], [.36, .5], [.5, .29], [.5, -.29],
  [.36, -.5], [-.36, -.5], [-.5, -.29], [-.5, .29],
];

export function facetedProfileGeometry(rings, section = OCTAGON) {
  // Each ring gives the height, width and back/front depths of a cross-section.
  const rows = rings.map(([y, width, back, front]) =>
    section.map(([x, z]) => [x * width, y, (back + front) / 2 + z * (front - back)]));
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
  const capCenter = ([y, , back, front]) => [0, y, (back + front) / 2];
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
