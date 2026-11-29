import * as THREE from 'three';
import { BACKDOOR, ENTRANCE, GARAGE, HOUSE, HOUSE_ELEVATOR, LOFT_STAIR_DOOR } from './layout.js';
import { HOUSE_COLORS } from './house-palette.js';

// The house sits inside a retained pool. The working harbor and open sea
// keep their own datum, and the glass walls keep each land approach dry.
const WATER_Y = HOUSE.height + 1 - .28;
const EDGE_BOTTOM = -.12;
const outer = { x0: HOUSE.x0 - 4.7, x1: HOUSE.x1 + 4.25, z0: HOUSE.z0 - 4, z1: HOUSE.z1 + 3.25 };
const house = { x0: HOUSE.x0 - .05, x1: HOUSE.x1 + .055, z0: HOUSE.z0 - .05, z1: HOUSE.z1 + .055 };
const dry = [
  house,
  { x0: ENTRANCE.x0 - 1, x1: ENTRANCE.x1 + 1, z0: house.z1, z1: outer.z1 },
  { x0: BACKDOOR.x0 - .72, x1: BACKDOOR.x1 + .72, z0: outer.z0, z1: house.z0 },
  { x0: house.x1, x1: outer.x1, z0: GARAGE.door.z0 - .8, z1: GARAGE.door.z1 + .8 },
  { x0: house.x1, x1: outer.x1, z0: HOUSE_ELEVATOR.z0 - .16, z1: HOUSE_ELEVATOR.z1 + .16 },
  // The existing west switchback stair still connects the loft and terrace.
  { x0: outer.x0, x1: house.x0, z0: LOFT_STAIR_DOOR.z0 - 8.38, z1: LOFT_STAIR_DOOR.z1 + .38 },
  { x0: outer.x0, x1: house.x0, z0: -.45, z1: 4.45 },
];
const inside = (r, x, z) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1;
export function inHouseWater(x, z) {
  if (!inside(outer, x, z)) return false;
  for (const rect of dry) if (inside(rect, x, z)) return false;
  return true;
}

function quad(positions, a, b, c, d) {
  positions.push(...a, ...b, ...c, ...a, ...c, ...d);
}

function waterMaterial(surface, time) {
  const material = new THREE.MeshBasicMaterial({
    color: surface ? 0x259eab : 0x2f8897,
    transparent: true,
    opacity: surface ? .70 : .42,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  const worldPosition = 'varying vec3 vHouseWater;\n';
  const finish = surface ? `
    vec2 p = vHouseWater.xz;
    float wave = sin(dot(p, vec2(.44, .73)) + uHouseWaterTime * 1.18);
    float crossWave = sin(dot(p, vec2(-.67, .32)) - uHouseWaterTime * .76);
    float glint = smoothstep(.54, .97, .50 + .25 * wave + .25 * crossWave);
    vec3 view = normalize(cameraPosition - vHouseWater);
    float grazing = pow(1. - abs(view.y), 2.);
    diffuseColor.rgb *= .85 + glint * .31 + grazing * .35;
    diffuseColor.a *= .86 + .14 * grazing;
  ` : `
    float depth = clamp((${WATER_Y.toFixed(2)} - vHouseWater.y) / ${WATER_Y.toFixed(2)}, 0., 1.);
    float alongWall = vHouseWater.x + vHouseWater.z;
    float ripple = sin(alongWall * .61 + vHouseWater.y * .81 + uHouseWaterTime * .53)
      + .57 * sin(alongWall * .93 - vHouseWater.y * 1.38 - uHouseWaterTime * .38);
    float caustic = (1. - smoothstep(.025, .19, abs(ripple))) * (1. - depth) * (1. - depth);
    float waterline = 1. - smoothstep(.0, .18, abs(vHouseWater.y - ${WATER_Y.toFixed(2)}));
    diffuseColor.rgb *= mix(1.02, .51, depth) + caustic * .25 + waterline * .36;
    diffuseColor.a *= mix(.73, 1.18, depth) + caustic * .12 + waterline * .21;
  `;
  material.onBeforeCompile = shader => {
    shader.uniforms.uHouseWaterTime = time;
    shader.vertexShader = worldPosition + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvHouseWater = (modelMatrix * vec4(position, 1.)).xyz;',
    );
    shader.fragmentShader = worldPosition + 'uniform float uHouseWaterTime;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      finish + '\n#include <opaque_fragment>',
    );
  };
  material.customProgramCacheKey = () => surface ? 'house-water-surface' : 'house-water-retaining-glass';
  return material;
}

function waterMesh(positions, material, name, order) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.renderOrder = order;
  return mesh;
}

export function buildHouseWater(batch, obstacles) {
  const group = new THREE.Group();
  group.name = 'house-water';
  const time = { value: 0 };
  const xCuts = [...new Set([outer.x0, outer.x1, ...dry.flatMap(r => [r.x0, r.x1])])].sort((a, b) => a - b);
  const zCuts = [...new Set([outer.z0, outer.z1, ...dry.flatMap(r => [r.z0, r.z1])])].sort((a, b) => a - b);
  const surface = [];
  const walls = [];
  const edges = new Map();
  const retain = (axis, fixed, start, end) => {
    const key = `${axis}:${fixed}`;
    if (!edges.has(key)) edges.set(key, { axis, fixed, spans: [] });
    const { spans } = edges.get(key);
    const tail = spans.at(-1);
    if (tail?.end === start) tail.end = end;
    else spans.push({ start, end });
  };
  const cell = (ix, iz) => {
    if (ix < 0 || iz < 0 || ix >= xCuts.length - 1 || iz >= zCuts.length - 1) return 'dry';
    const x = (xCuts[ix] + xCuts[ix + 1]) / 2;
    const z = (zCuts[iz] + zCuts[iz + 1]) / 2;
    return inside(house, x, z) ? 'house' : inHouseWater(x, z) ? 'wet' : 'dry';
  };
  for (let iz = 0; iz < zCuts.length - 1; iz++) {
    const z0 = zCuts[iz], z1 = zCuts[iz + 1];
    let walkBlock = null;
    for (let ix = 0; ix < xCuts.length - 1; ix++) {
      if (cell(ix, iz) !== 'wet') { walkBlock = null; continue; }
      const x0 = xCuts[ix], x1 = xCuts[ix + 1];
      if (walkBlock) walkBlock.x1 = x1;
      // This volume blocks ground routes without casting a furniture blob shadow.
      else obstacles.push(walkBlock = { x0, x1, z0, z1, level: 0, dynamic: true });
      quad(surface, [x0, 0, z0], [x0, 0, z1], [x1, 0, z1], [x1, 0, z0]);
      // The house's glazing closes the inside edges. Add glass retention
      // only where the tank meets the shore or one of the dry passages.
      if (cell(ix - 1, iz) === 'dry') retain('z', x0, z0, z1);
      if (cell(ix + 1, iz) === 'dry') retain('z', x1, z0, z1);
      if (cell(ix, iz - 1) === 'dry') retain('x', z0, x0, x1);
      if (cell(ix, iz + 1) === 'dry') retain('x', z1, x0, x1);
    }
  }

  const trim = { tex: 'paint', tint: HOUSE_COLORS.trim };
  const sill = { tex: 'travertine', tint: 0x9daab1 };
  const edgeTop = WATER_Y + .085;
  for (const { axis, fixed, spans } of edges.values()) {
    for (const { start, end } of spans) {
      const alongX = axis === 'x';
      const point = (position, y) => alongX ? [position, y, fixed] : [fixed, y, position];
      quad(walls, point(start, EDGE_BOTTOM), point(end, EDGE_BOTTOM), point(end, edgeTop), point(start, edgeTop));
      const frame = (at, y, length, height, depth, finish) => {
        const [x, , z] = point(at, y);
        batch.box(x, y, z, alongX ? length : depth, height, alongX ? depth : length, finish, { shadow: false });
      };
      const length = end - start;
      frame((start + end) / 2, -.12, length, .38, .34, sill);
      frame((start + end) / 2, edgeTop - .075, length, .14, .23, trim);
      const sections = Math.ceil(length / 7);
      for (let section = 0; section < sections; section++) {
        frame(start + length * (section + .5) / sections, .13, .12, edgeTop - .13, .18, trim);
      }
    }
  }

  const surfaceMaterial = waterMaterial(true, time);
  const wallMaterial = waterMaterial(false, time);
  const top = waterMesh(surface, surfaceMaterial, 'house-water-surface', 2);
  top.position.y = WATER_Y;
  group.add(waterMesh(walls, wallMaterial, 'house-water-retaining-glass', 1), top);

  const aqua = new THREE.Color(0x2f858c);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let coast;
  return {
    group,
    waterY: WATER_Y,
    contains: inHouseWater,
    levels() {},
    obstructed(x, z, feet) {
      return feet >= 0 && feet < WATER_Y + .15 && inHouseWater(x, z);
    },
    collides(x, feet, z) {
      if (feet >= WATER_Y + .15 || feet + 1.8 <= EDGE_BOTTOM || x < outer.x0 - .29 || x > outer.x1 + .29 ||
        z < outer.z0 - .29 || z > outer.z1 + .29) return false;
      return inHouseWater(x, z) || inHouseWater(x - .28, z) || inHouseWater(x + .28, z) ||
        inHouseWater(x, z - .28) || inHouseWater(x, z + .28);
    },
    installView(stage, ocean) {
      coast = ocean.sea.material.color;
      const { scene, sky } = stage;
      const before = scene.onBeforeRender, after = scene.onAfterRender;
      const waterFog = new THREE.Color(0x255662);
      const savedFog = new THREE.Color();
      let active = false, background, near, far, skyVisible;
      scene.onBeforeRender = function (renderer, current, camera) {
        before?.call(this, renderer, current, camera);
        const { x, y, z } = camera.position;
        if (camera !== stage.camera || y < EDGE_BOTTOM || y >= WATER_Y || !inHouseWater(x, z)) return;
        active = true;
        background = scene.background;
        near = scene.fog.near; far = scene.fog.far;
        skyVisible = sky.visible;
        savedFog.copy(scene.fog.color);
        scene.background = waterFog;
        scene.fog.color.copy(waterFog);
        scene.fog.near = 8; scene.fog.far = 58;
        sky.visible = false;
      };
      scene.onAfterRender = function (renderer, current, camera) {
        if (active && camera === stage.camera) {
          active = false;
          scene.background = background;
          scene.fog.color.copy(savedFog);
          scene.fog.near = near; scene.fog.far = far;
          sky.visible = skyVisible;
        }
        after?.call(this, renderer, current, camera);
      };
    },
    update(dt) {
      if (!reducedMotion.matches) time.value += dt;
      if (!coast) return;
      surfaceMaterial.color.copy(coast).lerp(aqua, .53);
      wallMaterial.color.copy(surfaceMaterial.color).multiplyScalar(.75);
    },
  };
}
