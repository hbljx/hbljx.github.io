import * as THREE from 'three';

// Draw the gold characters as strokes so the carving is independent of installed fonts.
const SHI_RADICAL = 'M2.7 1.4l1.5 1.5 M1.2 5h5L4.5 7.8 1 11 M3.8 8.5v7 M4.7 8.4l1.6 1.7';
const FRONT_DOOR_GLYPHS = {
  禄: SHI_RADICAL + ' M7.8 1.6h6.6v5.8 M8.1 4.5h6.3 M7.1 7.4h8.4 M11.2 7.4v7q0 1.5-2 1 M7.7 9.2l1.8 1.3 M10.1 11.6l-3.3 2.7 M14.8 9.2l-2.4 1.9q1.3 2 3.4 3.4',
  福: SHI_RADICAL + ' M7.2 1.7h8.1 M8.2 4.2h6.1v3.1H8.2z M7.2 9.7h8.1v5.8H7.2z M11.2 9.7v5.8 M7.2 12.6h8.1',
  寿: 'M3.2 2.9h10.2 M4.1 5.3h8.5 M1.3 7.7h14.2 M8.5 1q-.7 8.1-7.3 12.9 M6.2 10.6h8.7 M12.4 8.7v5.7q0 1.7-2.4 1.1 M7.5 12.4l1.5 1.6',
};

const FINISHES = [
  // Red lacquer and the three blessings
  { palette: ['#581821', '#ad3537', '#ffe5a3'] },
  // Jade ruyi clouds
  { palette: ['#123b32', '#287961', '#ecce83'], step: 18,
    motif: 'M-8 3C-8-1-4-3-1-1C-2-7 7-7 7-2Q10 3 5 4H-6 M-5 1H2Q5 1 4-2' },
  // Indigo seigaiha waves
  { palette: ['#122741', '#285381', '#bcd9eb'], step: 20, stagger: true,
    motif: 'M-10 5a10 10 0 0 1 20 0 M-7 5a7 7 0 0 1 14 0 M-4 5a4 4 0 0 1 8 0 M-1 5a1 1 0 0 1 2 0' },
  // Walnut herringbone
  { palette: ['#372019', '#86533a', '#e9bb80'], step: 20,
    motif: 'M-10-9L0 1 10-9 M-10-5L0 5 10-5 M-10-1L0 9 10-1 M-7 5l4 4 M7 5l-4 4' },
  // Ivory plum blossom
  { palette: ['#806555', '#f0dfc4', '#853e4d'], step: 22, stagger: true,
    motif: 'M0-2C-7-6 1-12 3-5L2-1C9-6 12 2 5 3L2 2C8 9 0 12-2 5L-2 2C-9 6-12-1-5-3L-2-2Z M0-3V3 M-3 0H3' },
  // Graphite Art Deco fan
  { palette: ['#151922', '#414957', '#f7d38d'], step: 22,
    motif: 'M0 10L-10-3-6-6 0-9 6-6 10-3Z M0 10L-6-6 M0 10V-9 M0 10L6-6 M-8 0L0-4 8 0' },
  // Mulberry lotus
  { palette: ['#352139', '#794c73', '#f1b8b3'], step: 22, stagger: true,
    motif: 'M0 7Q-7 2 0-9Q7 2 0 7Q-9 6-10-2Q-5-2-2 3 M0 7Q9 6 10-2Q5-2 2 3 M0-5V4 M-5 9H5' },
  // Copper sunburst
  { palette: ['#502516', '#b1643e', '#ffe0a1'], step: 20,
    motif: 'M4 0a4 4 0 1 0-8 0a4 4 0 1 0 8 0 M0-9v3 M0 6v3 M-9 0h3 M6 0h3 M-6-6l2 2 M4 4l2 2 M6-6L4-4 M-4 4l-2 2' },
  // Teal interlocking lattice
  { palette: ['#102e36', '#276571', '#b9e2d4'], step: 20,
    motif: 'M0-10L10 0 0 10-10 0Z M0-6L6 0 0 6-6 0Z M-10-10v4h4v-4 M10 10V6H6v4 M0-2v4 M-2 0h4' },
  // Moss fern fronds
  { palette: ['#30371c', '#667044', '#f0d69d'], step: 24, stagger: true,
    motif: 'M-8 8Q-1 1 7-9 M-6 6Q-9 1-6-2Q-3 2-6 6 M-2 2Q-6-4-1-6Q1-2-2 2 M2-3Q1-9 5-10Q6-6 2-3 M-6 6Q1 3 3 7Q-2 10-6 6 M-2 2Q4-2 7 2Q2 5-2 2 M2-3Q6-8 10-5Q8-1 2-3' },
];

const FINISH_COUNT = FINISHES.length;
const FINISH_KEY = 'homecraft-front-door-finish';
let lastFinish = -1;

function nextFinish() {
  let previous = lastFinish;
  try {
    const stored = localStorage.getItem(FINISH_KEY);
    if (stored !== null) previous = Number(stored);
  } catch {}
  lastFinish = Number.isInteger(previous) && previous >= 0 && previous < FINISH_COUNT
    ? (previous + 1) % FINISH_COUNT
    : Math.floor(Math.random() * FINISH_COUNT);
  try { localStorage.setItem(FINISH_KEY, String(lastFinish)); } catch {}
  return lastFinish;
}

// A matched pair of marquetry panels. The two normal directions of each
// hinged leaf become left and right as seen by a visitor on either side.
function paintHarbour(c, lighthouse, brass) {
  const frame = new Path2D('M40 192V104a78 78 0 0 1 156 0v88l-9 9H49Z');
  c.save();
  c.strokeStyle = '#251c1b'; c.lineWidth = 13; c.stroke(frame);
  c.strokeStyle = brass; c.lineWidth = 8; c.stroke(frame);
  c.strokeStyle = '#5a3825'; c.lineWidth = 3; c.stroke(frame);
  c.clip(frame);
  const sky = c.createLinearGradient(0, 35, 0, 142);
  sky.addColorStop(0, '#13435a'); sky.addColorStop(.56, '#469398'); sky.addColorStop(1, '#f6ce83');
  c.fillStyle = sky; c.fillRect(36, 21, 165, 184);
  function shape(path, fill, stroke, width = 1.4) {
    const p = new Path2D(path);
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(p); }
  }
  const ink = '#142e36', pearl = '#fff0be', gold = '#e4aa58';
  // Gilded rays, drifting clouds and distant headlands.
  c.save(); c.translate(148, 93);
  for (let i = 0; i < 24; i++) {
    c.fillStyle = '#ffe18370'; c.fillRect(-.5, -150, 1, 122); c.rotate(Math.PI / 12);
  }
  c.beginPath(); c.arc(0, 0, 23, 0, Math.PI * 2); c.fillStyle = '#ffe194'; c.fill();
  c.strokeStyle = pearl; c.lineWidth = 1.5; c.stroke();
  c.restore();
  shape('M41 106h33m-17 -5h36m23 -36h45m-67 -5h38m37 29h27M77 77h16', null, pearl);
  shape('M37 124l27 -17 29 16 18 -8 25 13 28 -18 30 9 8 38H37Z', '#49767a', '#f4d491');
  shape('M36 122l22 -4 43 19 40 -8 23 -1 28 -17 15 34H36Z', '#23505a', gold);
  shape('M35 137H201V210H35Z', '#367e82', pearl);
  for (let i = 0; i < 5; i++) {
    c.fillStyle = '#ffd57f'; c.fillRect(125 + i%2 * 8, 141+i*5, 38-i*4, 1.8);
  }
  if (lighthouse) {
    shape('M40 154l24 -14 30 -11 24 7 9 13 22 5 8 22H35Z', ink, gold);
    shape('M76 137l10 -50h16l11 49-20 -3Z', pearl, ink, 2);
    shape('M82 104h24l2 10H80Z M86 87h17l1 8H84Z', '#b95c34');
    shape('M95 125v8M94 99v3', null, ink, 3);
    shape('M79 82h30v6H79Z M83 70h22v12H83Z M79 70l15 -11 15 11Z', '#c4793d', ink, 2);
    shape('M87 73h14v7H87Z', '#fff5a4');
    shape('M94 52v9 M94 73v8 M77 77v6h34v-6', null, ink, 2);
  } else {
    shape('M101 56v100 M62 145h82', null, ink, 2.6);
    shape('M96 72Q87 109 57 141L96 138Z', '#e3974f', ink, 2);
    shape('M106 77Q146 114 146 141L106 137Z', pearl, ink, 2);
    shape('M57 149H151L134 163H78Z', ink, gold, 2);
    shape('M101 57l-19 5 19 5Z', '#f8bd55');
    shape('M106 81l26 57M96 79l-20 60', null, '#b57942');
  }
  shape('M59 93q4 -3 9 1 1 -6 7 -7 M112 84q3 -1 6 1 1 -4 5 -5', null, ink, 2);
  for (let i = 0; i < 5; i++) {
    c.save(); c.translate(i%2 * -27, 156+i*10);
    shape('M30 0q20 -8 44 0t44 0 44 0 44 0 44 0v58H30Z',
      ['#14636a','#247d7d','#185259','#17404b','#072933'][i], i%2 ? '#7ec5ad' : '#fbd383', 1.7);
    c.restore();
  }
  c.restore();
  c.strokeStyle = brass; c.lineWidth = 1.25; c.stroke(frame);
}

function paintLeaf(c, right, finish) {
  const { palette: [base, wood, metal], step, stagger, motif } = finish;
  const lacquer = c.createLinearGradient(0, 0, 240, 288);
  lacquer.addColorStop(0, wood); lacquer.addColorStop(.56, base); lacquer.addColorStop(1, wood);
  const brass = c.createLinearGradient(45, 0, 98, 288);
  for (const [stop, tint] of [[0, '#ffd899'], [.23, '#ab6539'], [.53, '#ffde91'], [.83, '#b47e44'], [1, '#fbd799']]) {
    brass.addColorStop(stop, tint);
  }
  c.save();
  if (right) { c.translate(256, 0); c.scale(-1, 1); }
  c.fillStyle = lacquer; c.fillRect(0, 0, 256, 288);
  for (let x = 0; x < 256; x += 2) {
    c.fillStyle = x % 6 ? '#150d0922' : '#ffe8bd15';
    c.fillRect(x, 0, .5, 288);
  }
  c.lineWidth = 6; c.strokeStyle = '#281913b3'; c.strokeRect(7, 7, 242, 274);
  c.lineWidth = 2; c.strokeStyle = brass; c.strokeRect(9, 9, 238, 270);
  c.lineWidth = 1; c.strokeRect(16, 16, 224, 256);
  const inlay = new Path2D('M-14 0H0V14M-10 4h6v6h-6Z');
  for (const x of [24, 232]) for (const y of [24, 264]) {
    c.save(); c.translate(x, y); c.scale(x < 100 ? -1 : 1, y < 100 ? 1 : -1);
    c.lineWidth = 2; c.stroke(inlay); c.restore();
  }
  c.fillStyle = brass;
  for (let y = 49; y < 265; y += 22) {
    c.save(); c.translate(26, y);
    c.fill(new Path2D('M-3 0L0 -4 3 0 0 4Z')); c.restore();
  }
  paintHarbour(c, right, brass);
  // Escutcheon behind the projecting bar pull.
  c.fillStyle = '#1b3336';
  c.fillRect(212, 92, 20, 102);
  c.lineWidth = 2; c.strokeStyle = brass; c.strokeRect(212, 92, 20, 102);
  c.fillStyle = brass;
  for (const y of [65, 218]) {
    c.save(); c.translate(222, y); c.fill(new Path2D('M-6 0L0 -13 6 0 0 13Z')); c.restore();
  }
  c.fillStyle = base; c.fillRect(36, 216, 164, 42);
  c.strokeStyle = brass; c.strokeRect(36, 216, 164, 42);
  c.save();
  c.beginPath(); c.rect(40, 220, 156, 34); c.clip();
  c.strokeStyle = metal; c.lineWidth = 1;
  if (motif) {
    const tile = new Path2D(motif);
    for (const row of [-1, 0, 1]) for (let i = -5; i <= 5; i++) {
      c.save(); c.translate(118 + (i + (stagger && row ? .5 : 0))*step, 237 + row*step);
      c.stroke(tile); c.restore();
    }
  } else {
    // Undo reflection for the three carved seals, even on the opposite face.
    c.translate(118, 237);
    if (right) c.scale(-1, 1);
    for (const [glyph, dx] of [['福', -49], ['禄', 0], ['寿', 49]]) {
      c.save(); c.translate(dx, 0);
      c.beginPath(); c.arc(0, 0, 15, 0, 2*Math.PI); c.stroke();
      c.translate(-10, -10); c.scale(1.2, 1.2); c.lineWidth = 1.35;
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.stroke(new Path2D(FRONT_DOOR_GLYPHS[glyph])); c.restore();
    }
  }
  c.restore(); c.restore();
}

// The door, relief mouldings and both handles share one instanced geometry.
// The two narrow strips beside the painted faces supply brass and edge colours.
export function frontDoorGeometry(unitBox) {
  const { position, normal, uv } = unitBox.attributes;
  const points = [], normals = [], uvs = [], indices = [];
  function box(x, y, z, w, h, d, leaf = false) {
    const offset = points.length / 3;
    for (let i = 0; i < position.count; i++) {
      points.push(x + position.getX(i)*w, y + position.getY(i)*h, z + position.getZ(i)*d);
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      const side = normal.getZ(i);
      if (leaf && side) uvs.push(((side < 0 ? 256 : 0) + uv.getX(i)*256) / 544, uv.getY(i));
      else uvs.push((leaf ? 536 : 515 + 10*uv.getX(i)) / 544, .1 + .8*uv.getY(i));
    }
    for (const index of unitBox.index.array) indices.push(index + offset);
  }
  box(0, 0, 0, 1, 1, 1, true);
  for (const side of [-1, 1]) {
    const pull = 222/256 - .5;
    for (const y of [-.116, .116]) box(pull, y, side*.91, .053, .037, .84);
    box(pull, 0, side*1.5, .028, .29, .52);
    for (const y of [-.46, .46]) box(0, y, side*.57, .94, .012, .16);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

export function makeFrontDoorMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = 1088; canvas.height = 576;
  const c = canvas.getContext('2d');
  c.scale(2, 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  function redraw() {
    const finish = FINISHES[nextFinish()];
    paintLeaf(c, false, finish);
    c.save(); c.translate(256, 0); paintLeaf(c, true, finish); c.restore();
    const pull = c.createLinearGradient(512, 0, 528, 0);
    pull.addColorStop(0, '#9c5320'); pull.addColorStop(.5, '#ffedb2'); pull.addColorStop(1, '#bf7430');
    c.fillStyle = pull; c.fillRect(512, 0, 16, 288);
    c.fillStyle = finish.palette[0]; c.fillRect(528, 0, 16, 288);
    texture.needsUpdate = true;
  }
  redraw();
  addEventListener('pageshow', event => { if (event.persisted) redraw(); });
  return new THREE.MeshLambertMaterial({ map: texture, emissiveMap: texture, emissive: 0x858585 });
}
