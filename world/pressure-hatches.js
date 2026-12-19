import * as THREE from 'three';
import { canvasTexture } from '@engine/world/textures.js';
import { paintPressureDoor } from './pressure-finish.js';

const SEGMENTS = 6, PANEL = 384, ROW = PANEL + 8;
const EXIT = [0, ROW * 2, 420, 78], RETURN = [432, ROW * 2, 420, 78];
const LIGHT = [882, ROW * 2 + 20, 32, 32], SEAL = [946, ROW * 2 + 20, 32, 32];
const STATUS = {
  sealed: new THREE.Color(0x6de6e4),
  pressure: new THREE.Color(0xffbd68),
  open: new THREE.Color(0xaaedc5),
  unlit: new THREE.Color(0x263e48),
};

function hatchTexture(locks, height) {
  let width = 0;
  for (const lock of locks) {
    lock.leaf = (lock.x1 - lock.x0 - .25) / 2;
    const w = 2 * Math.round(PANEL * lock.leaf / height);
    lock.dryFace = [width + 4, 4, w, PANEL];
    lock.wetFace = [width + 4, ROW + 4, w, PANEL];
    width += w + 8;
  }
  return canvasTexture(Math.max(width, 1024), ROW * 2 + 84, c => {
    c.fillStyle = '#112936'; c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    for (const lock of locks) for (const face of [lock.dryFace, lock.wetFace]) {
      c.save();
      c.translate(face[0], face[1]);
      paintPressureDoor(c, face[2], face === lock.wetFace, lock.emblem);
      c.restore();
    }
    for (const [[x, y, w, h], label] of [[EXIT, '海底出口'], [RETURN, '返回观景层']]) {
      c.save(); c.translate(x, y);
      c.lineWidth = 2; c.strokeStyle = '#76a3af'; c.strokeRect(3, 3, w-6, h-6);
      c.fillStyle = '#2e5666'; c.fillRect(14, 12, 77, h-24);
      c.fillStyle = '#dbf7f8'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = 'bold 31px monospace'; c.fillText('B1', 52, h/2+2);
      c.font = 'bold 35px "Microsoft YaHei", sans-serif'; c.fillText(label, 239, h/2+1);
      c.strokeStyle = '#76dbe2'; c.lineWidth = 4; c.stroke(new Path2D('M375 30l10 9-10 9'));
      c.restore();
    }
    c.fillStyle = '#ffffff'; c.fillRect(868, ROW * 2 + 4, 60, 68);
  }, { pixelated: false });
}

// Share a single draw for both faces, leading edges and indicator lamps of
// every moving gate. Only the active chamber writes to the buffers.
export function buildPressureHatches(locks, height, depth) {
  const map = hatchTexture(locks, height);
  const stride = 3 + SEGMENTS; // two face panels and one leading edge per side
  const quadCount = locks.length * 4 * stride + 4; // four fixed B1 signs
  const geometry = new THREE.BufferGeometry();
  const attribute = (name, size) => {
    const data = new THREE.BufferAttribute(new Float32Array(quadCount * 4 * size), size);
    geometry.setAttribute(name, data.setUsage(THREE.DynamicDrawUsage));
    return data;
  };
  const positions = attribute('position', 3), uvs = attribute('uv', 2), colors = attribute('color', 3);
  colors.array.fill(1);
  const indices = [];
  for (let i = 0; i < quadCount * 4; i += 4) indices.push(i, i+1, i+2, i, i+2, i+3);
  geometry.setIndex(indices);

  function quad(index, a, b, low, high, z, rect, u0 = 0, u1 = 1, endZ = z) {
    const i = index * 4, [tx, ty, tw, th] = rect;
    const u = (tx + u0*tw) / map.image.width, v = (tx + u1*tw) / map.image.width;
    const bottom = 1 - (ty+th) / map.image.height, top = 1 - ty / map.image.height;
    positions.setXYZ(i, a, low, z); positions.setXYZ(i+1, b, low, endZ);
    positions.setXYZ(i+2, b, high, endZ); positions.setXYZ(i+3, a, high, z);
    uvs.setXY(i, u, bottom); uvs.setXY(i+1, v, bottom);
    uvs.setXY(i+2, v, top); uvs.setXY(i+3, u, top);
  }

  let next = 0;
  function gateAt(lock, z) {
    const { x, direction, floor } = lock;
    const top = floor + height, faces = [];
    for (const side of [-1, 1]) {
      const wet = side === direction;
      const fascia = z + side * .225;
      if (floor < 0) quad(next++, x-side*1.24, x+side*1.24, top+.17, top+.60, fascia, wet ? RETURN : EXIT);
      faces.push({ first: next, side, z: z + side * depth/2, panel: wet ? lock.wetFace : lock.dryFace });
      for (let i = 0; i < SEGMENTS; i++) {
        const a = x + side * (i * .20 - .585);
        quad(next+3+i, a, a+side*.17, top+.07, top+.126, fascia, LIGHT);
      }
      next += stride;
    }
    return { z, faces, open: -1, status: null, lit: -1 };
  }

  function showStatus(gate, pressure) {
    const status = pressure !== null ? 'pressure' : gate.open > 0 ? 'open' : 'sealed';
    const lit = pressure !== null ? 1 + Math.round(pressure * (SEGMENTS-1)) : SEGMENTS;
    if (gate.status === status && gate.lit === lit) return;
    gate.status = status; gate.lit = lit;
    for (const { first } of gate.faces) for (let i = 0; i < SEGMENTS; i++) {
      const tint = STATUS[i < lit ? status : 'unlit'];
      const vertex = (first+3+i)*4;
      for (let k = 0; k < 4; k++) colors.setXYZ(vertex+k, tint.r, tint.g, tint.b);
    }
    colors.needsUpdate = true;
  }

  function setDoor(lock, name, value) {
    const gate = lock.gates[name];
    if (gate.open === value) return;
    gate.open = value;
    const { x, floor, leaf } = lock, low = floor+.014, high = floor+height-.008;
    for (const { first, side, z, panel } of gate.faces) {
      // Opposite winding makes each side readable. Crop the concealed part of
      // the artwork at the jamb rather than scaling it with the opening.
      const reach = side * leaf, slide = reach * value;
      quad(first, x-reach, x-slide, low, high, z, panel, value/2, .5);
      quad(first+1, x+slide, x+reach, low, high, z, panel, .5, 1-value/2);
      quad(first+2, x-slide, x-slide, low, high, z, SEAL, 0, 1, z-side*depth);
    }
    positions.needsUpdate = uvs.needsUpdate = true;
    showStatus(gate, null);
  }

  for (const lock of locks) {
    lock.gates = { inner: gateAt(lock, lock.inner), outer: gateAt(lock, lock.outer) };
    lock.setPressure = value => {
      showStatus(lock.gates.inner, value);
      showStatus(lock.gates.outer, value);
    };
    setDoor(lock, 'inner', 0);
    setDoor(lock, 'outer', 0);
  }
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, vertexColors: true, toneMapped: false }));
  mesh.name = 'residential-pressure-doors';
  return { mesh, setDoor };
}
