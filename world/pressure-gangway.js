import * as THREE from 'three';
import { SEA_LEVEL } from './layout.js';

const CLEARANCE = 4.35;
const frame = { tex: 'black_metal', tint: 0x557582 };
const light = { tex: 'paint', tint: 0xaeedf1, emissive: .65 };

export function buildPressureGangway(batch, name, xs, center, width, deckAt) {
  const positions = [], half = width / 2, z0 = center - half, z1 = center + half;
  const x0 = xs[0], x1 = xs.at(-1);
  const quad = (a, b, c, d) => positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  const crossings = [];
  for (let i = 1; i < xs.length; i++) {
    const a = xs[i - 1], b = xs[i], ya = deckAt(a), yb = deckAt(b);
    quad([a, ya + CLEARANCE, z0], [a, ya + CLEARANCE, z1],
      [b, yb + CLEARANCE, z1], [b, yb + CLEARANCE, z0]);
    // Seat the glass in the frame, clear of both deck fascias and the ends
    // of the roof beams. The water mask and collisions keep the full span.
    for (const z of [z0, z1]) {
      const pane = z + Math.sign(center - z) * .03;
      quad([a, ya - .2, pane], [b, yb - .2, pane], [b, yb + CLEARANCE, pane], [a, ya + CLEARANCE, pane]);
      batch.box((a + b) / 2, (ya + yb) / 2 + CLEARANCE - .15, z,
        Math.hypot(b - a, yb - ya), .12, ya === yb ? .14 : .13, frame, { rz: Math.atan2(yb - ya, b - a), shadow: false });
    }
    if (ya !== yb) {
      for (const y of [SEA_LEVEL - CLEARANCE, SEA_LEVEL]) {
        const ratio = (y - ya) / (yb - ya);
        if (ratio >= 0 && ratio <= 1) crossings.push(THREE.MathUtils.lerp(a, b, ratio));
      }
    }
  }
  const sections = Math.ceil((x1 - x0) / 6);
  for (let i = 0; i <= sections; i++) {
    const x = THREE.MathUtils.lerp(x0, x1, i / sections), y = deckAt(x);
    for (const z of [z0, z1]) {
      batch.box(x, y - .16, z, .14, CLEARANCE + .28, .18, frame, { shadow: false });
      batch.box(x, y + 3.1, z, .36, .08, .23, light, { shadow: false });
    }
    batch.box(x, y + CLEARANCE - .03, center, .12, .14, width, frame, { shadow: false });
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshPhongMaterial({
    color: 0x9dd1d7, specular: 0xcff9ff, shininess: 80,
    opacity: .22, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.renderOrder = 2;
  const waterOpening = new THREE.Vector4(Math.min(...crossings), z0, Math.max(...crossings), z1);
  return {
    mesh,
    maskWater(coast) {
      const material = coast.sea.material, compile = material.onBeforeCompile;
      const key = material.customProgramCacheKey(), uniform = `u_${name.replaceAll('-', '_')}`;
      material.onBeforeCompile = function (shader, renderer) {
        compile.call(this, shader, renderer);
        shader.uniforms[uniform] = { value: waterOpening };
        const token = '#include <clipping_planes_fragment>';
        shader.fragmentShader = `uniform vec4 ${uniform};\n` + shader.fragmentShader.replace(token,
          `${token}\nif(all(greaterThanEqual(vOceanXZ,${uniform}.xy))&&all(lessThanEqual(vOceanXZ,${uniform}.zw)))discard;`);
      };
      material.customProgramCacheKey = () => `${key}-${name}`;
      material.needsUpdate = true;
    },
    dryContains(x, y, z) {
      if (x < x0 || x > x1 || Math.abs(z - center) >= half) return false;
      const ground = deckAt(x);
      return y >= ground - .2 && y < ground + CLEARANCE;
    },
    collides(x, y, z, radius = 0) {
      const side = Math.abs(z - center);
      if (x < x0 || x > x1 || side > half + .09 + radius) return false;
      const ground = deckAt(x), roof = ground + CLEARANCE;
      return y + 1.88 > ground - .2 && y < roof + .07 && (side >= half - .09 - radius || y + 1.88 > roof - .05);
    },
  };
}
