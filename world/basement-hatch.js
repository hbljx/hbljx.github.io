import * as THREE from 'three';
import { canvasTexture } from '@engine/world/textures.js';

const ATLAS_WIDTH = 512, ATLAS_HEIGHT = 704;
const PANEL = [0, 0, 512, 512];
const EXIT = [0, 520, 420, 78], RETURN = [0, 614, 420, 78];
const LIGHT = [464, 552, 32, 32];
const SEGMENTS = 6;
const TITANIUM = { tex: 'steel', tint: 0x748f9a };
const SEAL = { tex: 'black_metal', tint: 0x36505e };
const RAIL_LIGHT = { tex: 'paint', tint: 0x56d9eb, emissive: .83 };
const STATUS = {
  sealed: new THREE.Color(0x55bdce),
  pressure: new THREE.Color(0xffbd68),
  open: new THREE.Color(0xaaedc5),
  unlit: new THREE.Color(0x263e48),
};

function hatchTexture() {
  return canvasTexture(ATLAS_WIDTH, ATLAS_HEIGHT, c => {
    function polygon(points, fill, stroke, width = 1) {
      c.beginPath();
      c.moveTo(...points[0]);
      for (const point of points.slice(1)) c.lineTo(...point);
      c.closePath();
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
    }
    function chamfer(x, y, w, h, cut, fill, stroke, width) {
      polygon([[x+cut,y],[x+w-cut,y],[x+w,y+cut],[x+w,y+h-cut],[x+w-cut,y+h],
        [x+cut,y+h],[x,y+h-cut],[x,y+cut]], fill, stroke, width);
    }
    function track(points, color, width) {
      c.beginPath();
      c.moveTo(...points[0]);
      for (const point of points.slice(1)) c.lineTo(...point);
      c.strokeStyle = color; c.lineWidth = width; c.stroke();
    }

    // The full face is split between the two moving leaves, including the seal.
    c.fillStyle = '#15252d'; c.fillRect(...PANEL);
    const metal = c.createLinearGradient(28, 0, 486, 512);
    metal.addColorStop(0, '#728c99'); metal.addColorStop(.48, '#526674'); metal.addColorStop(1, '#344d59');
    for (const mirror of [false, true]) {
      c.save();
      if (mirror) { c.translate(512, 0); c.scale(-1, 1); }
      chamfer(10, 10, 241, 492, 24, '#223640', '#90a6af', 4);
      chamfer(20, 22, 225, 467, 30, metal, '#10232b', 4);
      for (let y = 62; y < 459; y += 5) {
        c.fillStyle = '#b0ced41a'; c.fillRect(45, y, 177, 1);
      }
      chamfer(39, 62, 197, 382, 31, '#293f4b', '#82a2af', 4);
      chamfer(49, 71, 181, 364, 26, '#39525f', '#172c37', 3);
      track([[53,199],[53,101],[76,78],[188,78],[215,103],[230,103]], '#14343e', 12);
      track([[53,199],[53,101],[76,78],[188,78],[215,103],[230,103]], '#74e4ec', 5);
      track([[53,317],[53,405],[75,427],[188,427],[215,403],[230,403]], '#18333c', 10);
      track([[53,317],[53,405],[75,427],[188,427],[215,403],[230,403]], '#61bac7', 3);
      for (const y of [123, 134, 145, 361, 372, 383]) {
        chamfer(78, y, 53, 6, 2, '#182e39', '#56737f', 1);
      }
      for (const [x, y] of [[43,44],[210,43],[43,465],[210,465]]) {
        chamfer(x-4, y-4, 8, 8, 2, '#21353e', '#b9ccd2', 1.5);
      }
      for (let x = 161; x <= 215; x += 18) {
        polygon([[x,465],[x+10,465],[x+19,451],[x+9,451]], '#d3a670');
      }
      c.restore();
    }

    chamfer(153, 154, 206, 201, 49, '#1b3039', '#9cb7bd', 5);
    chamfer(165, 166, 182, 177, 43, '#263f4a', '#101f2a', 5);
    chamfer(179, 180, 154, 149, 36, '#142a34', '#6edfe6', 4);
    chamfer(195, 196, 122, 117, 29, '#294753', '#4b6f79', 2);
    polygon([[256,217],[293,254],[256,291],[219,254]], '#38616d', '#81e2e9', 4);
    track([[231,254],[244,254],[256,242],[268,254],[281,254]], '#ccf5f2', 4);
    for (const y of [39, 121, 190, 320, 392, 472]) {
      c.fillStyle = '#a7cad1'; c.fillRect(241, y, 11, 3); c.fillRect(260, y, 11, 3);
    }
    c.fillStyle = '#101e26'; c.fillRect(254, 0, 4, 512);

    for (const [[x, y, w, h], label] of [[EXIT, '海底出口'], [RETURN, '返回观景层']]) {
      c.fillStyle = '#142731'; c.fillRect(x, y, w, h);
      chamfer(x+3, y+3, w-6, h-6, 13, '#152c37', '#76a3af', 2);
      chamfer(x+14, y+12, 77, h-24, 9, '#2e5666', '#64c8d5', 2);
      c.fillStyle = '#dbf7f8'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = 'bold 31px monospace'; c.fillText('B1', x+52, y+h/2+2);
      c.font = 'bold 35px "Microsoft YaHei", sans-serif'; c.fillText(label, x+245, y+h/2+1);
      track([[377,y+32],[389,y+39],[377,y+46]], '#76dbe2', 3);
    }
    c.fillStyle = '#ffffff'; c.fillRect(448, 536, 63, 96);
  }, { pixelated: false });
}

export function buildBasementHatch(batch, lock, panelHeight, panelDepth) {
  const { x, x0, x1, floor, inner, outer } = lock;
  const leafWidth = (x1 - x0 - .25) / 2;
  const top = floor + panelHeight;
  const box = (x, y, z, w, h, d, look) => batch.box(x, y, z, w, h, d, look, { shadow: false });
  for (const z of [inner, outer]) {
    // The seal wraps below the wooden lintel, clear of its underside.
    box(x, top-.015, z, x1-x0+.20, .705, .39, SEAL);
    box(x, top+.61, z, x1-x0+.28, .09, .47, TITANIUM);
    box(x, floor-.025, z, x1-x0+.20, .043, .56, TITANIUM);
    for (const side of [-1, 1]) {
      const post = x + side * (leafWidth + .067);
      box(post, floor+.018, z, .255, panelHeight+.282, .38, TITANIUM);
      box(post+side*.085, floor+.26, z, .16, panelHeight-.50, .43, SEAL);
      box(post+side*.084, floor+.46, z, .027, panelHeight-1.01, .45, RAIL_LIGHT);
      for (const y of [floor+.10, top-.33]) box(post+side*.035, y, z, .25, .22, .48, TITANIUM);
    }
  }

  // Both faces of both gates share the same atlas and a single draw call.
  const quadCount = 4 * (3 + SEGMENTS), vertexCount = quadCount * 4;
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const uvs = new THREE.BufferAttribute(new Float32Array(vertexCount * 2), 2).setUsage(THREE.DynamicDrawUsage);
  const colors = new THREE.BufferAttribute(new Float32Array(vertexCount * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
  const indices = [];
  for (let q = 0; q < quadCount; q++) {
    const i = q * 4;
    indices.push(i, i+1, i+2, i, i+2, i+3);
  }
  geometry.setAttribute('position', positions);
  geometry.setAttribute('uv', uvs);
  geometry.setAttribute('color', colors);
  geometry.setIndex(indices);

  function quad(index, a, b, low, high, z, rect, u0 = 0, u1 = 1) {
    const i = index * 4, [tx, ty, tw, th] = rect;
    const u = (tx + u0*tw) / ATLAS_WIDTH, v = (tx + u1*tw) / ATLAS_WIDTH;
    const bottom = 1 - (ty+th) / ATLAS_HEIGHT, top = 1 - ty / ATLAS_HEIGHT;
    positions.setXYZ(i, a, low, z); positions.setXYZ(i+1, b, low, z);
    positions.setXYZ(i+2, b, high, z); positions.setXYZ(i+3, a, high, z);
    uvs.setXY(i, u, bottom); uvs.setXY(i+1, v, bottom);
    uvs.setXY(i+2, v, top); uvs.setXY(i+3, u, top);
  }

  let nextQuad = 0;
  const gates = {};
  for (const [id, z] of [['inner', inner], ['outer', outer]]) {
    const faces = [];
    for (const side of [-1, 1]) {
      const first = nextQuad, flip = side < 0;
      const faceGap = .012;
      faces.push({ first, flip, z: z + side * (panelDepth / 2 + faceGap) });
      const fascia = z + side * (.39 / 2 + faceGap);
      quad(first+2, x-1.24, x+1.24, top+.17, top+.60, fascia, flip ? EXIT : RETURN, flip ? 1 : 0, flip ? 0 : 1);
      for (let i = 0; i < SEGMENTS; i++) {
        const a = x - .585 + (flip ? SEGMENTS-1-i : i) * .20;
        quad(first+3+i, a, a+.17, top+.066, top+.103, fascia, LIGHT);
      }
      nextQuad += 3 + SEGMENTS;
    }
    gates[id] = { faces, open: 0, status: null, lit: -1 };
  }

  let pressure = null;
  function showStatus(gate) {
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

  function setOpen(id, value) {
    const gate = gates[id];
    gate.open = value;
    const slide = value * leafWidth, gap = .007 * (1-value);
    for (const { first, flip, z } of gate.faces) {
      // The UVs crop with the panel, so the rigid leaves slide behind the jambs.
      quad(first, x-leafWidth+gap, x-slide-gap, floor+.018, top-.018, z, PANEL,
        flip ? 1-value/2 : value/2, .5);
      quad(first+1, x+slide+gap, x+leafWidth-gap, floor+.018, top-.018, z, PANEL,
        .5, flip ? value/2 : 1-value/2);
    }
    positions.needsUpdate = uvs.needsUpdate = true;
    showStatus(gate);
  }

  setOpen('inner', 0);
  setOpen('outer', 0);
  geometry.computeBoundingSphere();
  const material = new THREE.MeshBasicMaterial({ map: hatchTexture(), vertexColors: true, side: THREE.DoubleSide, toneMapped: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'basement-pressure-hatch';
  return {
    mesh, setOpen,
    setPressure(value) {
      pressure = value;
      showStatus(gates.inner);
      showStatus(gates.outer);
    },
  };
}
