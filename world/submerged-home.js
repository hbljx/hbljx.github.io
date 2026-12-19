import * as THREE from 'three';
import { BoxBatch } from '@engine/world/blocks.js';
import { BACKDOOR, BASEMENT, BASEMENT_SWIM_EXIT, ENTRANCE, HOUSE, HOUSE_ELEVATOR, LOFT_STAIR_DOOR, SEA_LEVEL } from './layout.js';
import { buildBasementHatch } from './basement-hatch.js';
import { flattenGlazing } from './glazing.js';

const mid = (a, b) => (a + b) / 2;
const HULL = { x0: HOUSE.x0, x1: HOUSE.x1, z0: HOUSE.z0, z1: HOUSE.z1, y0: -.05, y1: HOUSE.height + 1 };
// Pressure enclosure for the existing switchback and its two landings.
const STAIR = {
  x0: HOUSE.x0 - 8.18, x1: HOUSE.x0, z0: LOFT_STAIR_DOOR.z0 - 8.18, z1: LOFT_STAIR_DOOR.z1 + .18,
  y0: LOFT_STAIR_DOOR.y - .26, y1: HOUSE.height + 3.24,
};
const LIFT_LINK = {
  x0: HOUSE.x1, x1: HOUSE_ELEVATOR.x0, z0: HOUSE_ELEVATOR.z0, z1: HOUSE_ELEVATOR.z1,
  y0: -.05, y1: HOUSE.height + 1,
};
const GLASS = { tex: 'glass', glass: true, tint: 0xb4d9da };
const FRAME = { tex: 'steel', tint: 0x658087 };
const SILL = { tex: 'paint', tint: 0x2d4956 };
const LAMP = { tex: 'paint', tint: 0xa0ede1, emissive: .72 };
const NO_SHADOW = { shadow: false };
const LOCK_HEIGHT = 3.22;
const PANEL_HEIGHT = LOCK_HEIGHT - .32;
const PANEL_DEPTH = .13;
const ACTIVATE_RANGE = 1.58;
const DOOR_TIME = .43;
const PRESSURE_TIME = .88;
const SWIM_EXIT_LIFT = .22;
const WALK_POSE = { speed: 2.4, fly: -1 };
const SWIM_POSE = { speed: 0, fly: -1, swim: { pitch: 1.15, roll: 0, stroke: .8, style: 'freestyle', lie: 0 } };
const within = (box, x, z) => x >= box.x0 && x <= box.x1 && z >= box.z0 && z <= box.z1;
const inside = (box, x, y, z) => y >= box.y0 && y < box.y1 && within(box, x, z);
const clamp01 = value => Math.max(0, Math.min(1, value));
const smooth = value => value * value * (3 - 2 * value);

function defineLock(name, x0, x1, front, inner, outer, floor = 0) {
  const direction = Math.sign(outer - front);
  const x = mid(x0, x1);
  return {
    name, x0, x1, x, front, inner, outer, direction, floor,
    y0: floor - .12, y1: floor + LOCK_HEIGHT, z0: Math.min(front, outer), z1: Math.max(front, outer),
    center: mid(inner, outer), dryZ: inner - direction * .68, wetZ: outer + direction * (floor < 0 ? 1.64 : .79),
    yaw: direction > 0 ? 0 : Math.PI,
    flooded: false,
  };
}

function buildStairShell(batch, barriers) {
  const { x0, x1, y0, y1, z0, z1 } = STAIR;
  const w = x1 - x0, d = z1 - z0, postWidth = .13, railHeight = .11;
  const box = (x, y, z, width, height, depth, look) => batch.box(x, y, z, width, height, depth, look, NO_SHADOW);
  const wallAtX = (x, a, b, paneBase, barrierBase = paneBase) => {
    box(x, paneBase, mid(a, b), .064, y1 - paneBase, b - a, GLASS);
    barriers.push({ x0: x - .055, x1: x + .055, z0: a, z1: b, y0: barrierBase, y1 });
  };
  const post = (x, z) => box(x, y0, z, postWidth, y1 - y0, postWidth, FRAME);
  const fitRails = (posts, rail) => {
    for (let i = 1; i < posts.length; i++) {
      const a = posts[i - 1], b = posts[i];
      for (const y of [y0, y1 - railHeight]) rail(mid(a, b), y, b - a - postWidth);
    }
  };
  const sidePosts = [x0, mid(x0, x1), x1];
  for (const z of [z0, z1]) {
    box(mid(x0, x1), y0, z, w, y1 - y0, .064, GLASS);
    barriers.push({ x0, x1, z0: z - .055, z1: z + .055, y0, y1 });
    for (const x of sidePosts) post(x, z);
    fitRails(sidePosts, (x, y, length) => box(x, y, z, length, railHeight, postWidth, FRAME));
  }
  wallAtX(x0, z0, z1, y0);
  // The roof parapet already occupies this plane for the first metre above
  // the roof. Seat the upper pane on its cap and leave the stair exit open.
  const roofY = HOUSE.height + 1;
  wallAtX(x1, z0, LOFT_STAIR_DOOR.z0, roofY + 1, roofY);
  const outerMid = mid(z0, z1);
  post(x0, outerMid);
  fitRails([z0, outerMid, z1], (z, y, length) => box(x0, y, z, postWidth, railHeight, length, FRAME));
  // Carry the sill to the outside of the posts, clear of the wall glass.
  box(mid(x0, x1), y0 -.13, mid(z0, z1), w + postWidth, .13, d + postWidth, SILL);
  box(mid(x0, x1), y1, mid(z0, z1), w + .17, .13, d + .17, SILL);
  barriers.push({ x0, x1, z0, z1, y0: y0 - .13, y1: y0 }, { x0, x1, z0, z1, y0: y1, y1: y1 + .13 });
}

function buildLiftLink(batch, barriers) {
  const { x0, x1, z0, z1, y0, y1 } = LIFT_LINK;
  // The existing south wall and roof slab already close two sides of this
  // link. Only the north pane needs drawing, below the underside of the roof.
  batch.box(mid(x0, x1), y0, z0, x1 - x0, HOUSE.height - .13 - y0, .055, GLASS, NO_SHADOW);
  const jamb = x0 + .07;
  batch.box(mid(jamb, x1), HOUSE.height - .13, z0, x1 - jamb, .13, .11, FRAME, NO_SHADOW);
  for (const z of [z0, z1]) {
    barriers.push({ x0, x1, z0: z - .045, z1: z + .045, y0, y1 });
  }
}

function buildLockShell(batch, lock, barriers, obstacles) {
  const { x0, x1, x, z0, z1, floor, y1: top } = lock;
  const width = x1 - x0, depth = z1 - z0;
  const box = (x, y, z, w, h, d, look) => batch.box(x, y, z, w, h, d, look, NO_SHADOW);
  const barrier = (x0, x1, z0, z1, y0, y1, blockNav = false) => {
    barriers.push({ x0, x1, z0, z1, y0, y1 });
    if (blockNav) obstacles.push({ x0, x1, z0, z1, level: 0, dynamic: true });
  };
  if (floor < 0) {
    box(x, floor - .16, mid(z0, z1), width + .18, .16, depth, SILL);
    barrier(x0, x1, z0, z1, floor - .16, floor);
  }
  for (const side of [x0, x1]) {
    box(side, floor, mid(z0, z1), .055, LOCK_HEIGHT, depth, GLASS);
    box(side, floor - .02, mid(z0, z1), .16, .21, depth, SILL);
    box(side, top - .15, mid(z0, z1), .16, .15, depth, FRAME);
    barrier(side - .07, side + .07, z0, z1, floor, top, floor === 0);
  }
  box(x, top, mid(z0, z1), width + .18, .14, depth + .16, SILL);
  barrier(x0, x1, z0, z1, top, top + .14);
  for (const z of [lock.inner, lock.outer]) {
    if (floor === 0) {
      for (const j of [x0 + .08, x1 - .08]) {
        box(j, floor, z, .2, LOCK_HEIGHT, .23, FRAME);
        box(j, floor + .96, z, .23, .3, .26, SILL);
        box(j, floor + 1.05, z, .25, .09, .28, LAMP);
      }
      // End at the inside faces of the posts, before reaching the glass.
      box(x, top - .32, z, width - .36, .32, .24, SILL);
      box(x, top - .17, z, width - .5, .038, .28, LAMP);
    }
    // NPCs keep out of the pressure chamber. The rider crosses through the
    // matching animated doors while movement is handled by the cycle.
    barrier(x0, x1, z - PANEL_DEPTH / 2, z + PANEL_DEPTH / 2, floor, top, floor === 0);
  }
}

function buildPanels(locks) {
  const material = new THREE.MeshPhongMaterial({ color: 0x36515d, specular: 0x7c9da0, shininess: 47 });
  const panels = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, locks.length * 4);
  panels.name = 'residential-pressure-doors';
  panels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), size = new THREE.Vector3(), orientation = new THREE.Quaternion();
  let index = 0;
  for (const lock of locks) {
    lock.gates = {
      inner: { first: index, z: lock.inner, open: -1 },
      outer: { first: index + 2, z: lock.outer, open: -1 },
    };
    index += 4;
  }
  function setDoor(lock, name, value) {
    const gate = lock.gates[name];
    if (gate.open === value) return;
    gate.open = value;
    lock.hatch?.setOpen(name, value);
    const width = (lock.x1 - lock.x0 - .25) * .5;
    const leaf = width * (1 - value);
    for (let side = 0; side < 2; side++) {
      position.set(lock.x + (side ? 1 : -1) * (width - leaf / 2), lock.floor + PANEL_HEIGHT / 2, gate.z);
      size.set(Math.max(.006, leaf - .014), PANEL_HEIGHT - .035, PANEL_DEPTH);
      panels.setMatrixAt(gate.first + side, matrix.compose(position, orientation, size));
    }
    panels.instanceMatrix.needsUpdate = true;
  }
  for (const lock of locks) {
    setDoor(lock, 'inner', 0);
    setDoor(lock, 'outer', 0);
  }
  // Moving leaves stay within their original closed footprint.
  panels.computeBoundingSphere();
  return { panels, setDoor };
}

export function buildSubmergedHome({ layer, materials, obstacles }) {
  const group = new THREE.Group();
  group.name = 'submerged-home-access';
  const exit = BASEMENT_SWIM_EXIT;
  const swimExit = defineLock('海底出口', exit.x0, exit.x1, exit.z, exit.z, exit.z + 3.45, BASEMENT.y);
  const locks = [
    defineLock('南侧气闸', ENTRANCE.x0 - .32, ENTRANCE.x1 + .32, HOUSE.z1 - .02, HOUSE.z1 + 3.43, HOUSE.z1 + 5.97),
    defineLock('北侧气闸', BACKDOOR.x0 - .31, BACKDOOR.x1 + .31, HOUSE.z0 + .02, HOUSE.z0 - 2.52, HOUSE.z0 - 5.15),
    swimExit,
  ];
  const batch = new BoxBatch(layer), barriers = [];
  buildStairShell(batch, barriers);
  buildLiftLink(batch, barriers);
  for (const lock of locks) buildLockShell(batch, lock, barriers, obstacles);
  swimExit.hatch = buildBasementHatch(batch, swimExit, PANEL_HEIGHT, PANEL_DEPTH);
  for (const mesh of batch.build(materials)) {
    flattenGlazing(mesh, materials.boxGlass);
    group.add(mesh);
  }
  const { panels, setDoor } = buildPanels(locks);
  group.add(panels, swimExit.hatch.mesh);
  const chamber = new THREE.Box3(
    new THREE.Vector3(swimExit.x0, swimExit.y0, swimExit.z0),
    new THREE.Vector3(swimExit.x1, swimExit.y1 + .14, swimExit.z1),
  );
  const viewRay = new THREE.Ray(), viewHit = new THREE.Vector3();

  function solidAt(x, y, z, radius) {
    for (const b of barriers) {
      if (y < b.y1 && y + 1.8 > b.y0 && x > b.x0 - radius && x < b.x1 + radius &&
          z > b.z0 - radius && z < b.z1 + radius) return true;
    }
    return false;
  }

  return {
    group, locks, stair: STAIR,
    levels() {},
    dryContains(x, y, z) {
      if (inside(HULL, x, y, z) || inside(STAIR, x, y, z) || inside(LIFT_LINK, x, y, z)) return true;
      for (const lock of locks) {
        if (!inside(lock, x, y, z)) continue;
        return !lock.flooded || (z - lock.inner) * lock.direction < 0;
      }
      return false;
    },
    obstructed(x, z, y) { return solidAt(x, y, z, 0); },
    collides(x, y, z) { return solidAt(x, y, z, .28); },
    viewBlock(origin, direction, far) {
      if (chamber.distanceToPoint(origin) > far) return Infinity;
      return viewRay.set(origin, direction).intersectBox(chamber, viewHit) ? viewHit.distanceTo(origin) : Infinity;
    },
    maskWater(coast) {
      const material = coast.sea.material, compile = material.onBeforeCompile;
      const key = material.customProgramCacheKey();
      const limits = [HULL, STAIR, LIFT_LINK].map(p => SEA_LEVEL >= p.y0 && SEA_LEVEL < p.y1
        ? new THREE.Vector4(p.x0, p.z0, p.x1, p.z1) : new THREE.Vector4(1, 1, -1, -1));
      material.onBeforeCompile = function (shader, renderer) {
        compile.call(this, shader, renderer);
        shader.uniforms.uHabitatDry = { value: limits };
        shader.fragmentShader = 'uniform vec4 uHabitatDry[3];\n' + shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\nfor(int i=0;i<3;i++){vec4 r=uHabitatDry[i];if(all(greaterThanEqual(vOceanXZ,r.xy))&&all(lessThanEqual(vOceanXZ,r.zw)))discard;}',
        );
      };
      material.customProgramCacheKey = () => key + '-residential-pressure-hull';
      material.needsUpdate = true;
    },
    createAccess(app, available) { return mountAccess(app, locks, setDoor, available); },
  };
}

function mountAccess({ player, avatar, rig, sound }, locks, setDoor, available) {
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'habitat-airlock-control';
  button.hidden = true;
  document.body.append(button);
  const coarsePointer = matchMedia('(pointer:coarse)');
  let near = null, cycle = null;

  function findAccess() {
    if (rig.introActive) return null;
    const { x, z } = player.pos;
    const incoming = player.oceanSwimming;
    if (!incoming && player.mode !== 'ground') return null;
    for (const lock of locks) {
      if (player.y < lock.floor - .25 || player.y > lock.floor + 1.65) continue;
      const distance = Math.hypot(x - lock.x, z - (incoming ? lock.wetZ : lock.dryZ));
      const side = (z - lock.outer) * lock.direction;
      if (distance < ACTIVATE_RANGE && (!incoming || side > .11) && available() &&
          !document.querySelector('dialog[open],#weatherMenu:not([hidden])')) return lock;
    }
    return null;
  }

  function sync() {
    const hidden = !near && !cycle, disabled = !!cycle;
    if (button.hidden !== hidden) button.hidden = hidden;
    if (button.disabled !== disabled) button.disabled = disabled;
    button.classList.toggle('south-airlock', (cycle?.lock ?? near)?.direction === 1);
    const action = near?.floor < 0 ? (player.oceanSwimming ? '返回地下观景层' : '打开海底出口') :
      near && `${near.name} · ${player.oceanSwimming ? '进屋' : '下潜'}`;
    const label = cycle ? (cycle.step === 'equalize' || cycle.step === 'match-first' ? '气闸调节水压中' : '气闸通行中') :
      action ? `${action}${coarsePointer.matches ? '' : ' E'}` : '';
    if (button.textContent !== label) button.textContent = label;
  }

  function next(step, duration) {
    cycle.step = step;
    cycle.duration = duration;
    cycle.time = 0;
    cycle.lock.hatch?.setPressure(step === 'match-first' || step === 'equalize' ? 0 : null);
    sync();
  }

  function open() {
    if (cycle) return false;
    const lock = findAccess();
    if (!lock) return false;
    const incoming = player.oceanSwimming;
    cycle = {
      lock, incoming, first: incoming ? 'outer' : 'inner', last: incoming ? 'inner' : 'outer',
      startX: player.pos.x, startY: player.y, startZ: player.pos.z, angle: incoming ? lock.yaw + Math.PI : lock.yaw,
    };
    player.cancel();
    sound.effect('click');
    next('match-first', lock.flooded === incoming ? .15 : PRESSURE_TIME);
    return true;
  }

  function moveThrough(x, y, z, dt, swimming) {
    player.moveAnchor(x, y, z, cycle.angle);
    avatar.root.position.set(player.pos.x, player.y, player.pos.z);
    avatar.root.rotation.set(0, cycle.angle, 0);
    avatar.update(dt, swimming ? SWIM_POSE : WALK_POSE);
  }

  function update(dt) {
    if (!cycle) { near = findAccess(); sync(); return; }
    const { lock, incoming, first, last, startX, startY, startZ, angle } = cycle;
    const { floor } = lock, atBasement = floor < 0;
    cycle.time = Math.min(cycle.duration, cycle.time + dt);
    const p = smooth(clamp01(cycle.time / cycle.duration));
    switch (cycle.step) {
      case 'match-first':
        lock.hatch?.setPressure(p);
        if (p === 1) { lock.flooded = incoming; next('open-first', DOOR_TIME); }
        break;
      case 'open-first':
        setDoor(lock, first, p);
        if (p === 1) next('enter', .85 + .25 * Math.abs(startZ - lock.center));
        break;
      case 'enter':
        moveThrough(THREE.MathUtils.lerp(startX, lock.x, p), THREE.MathUtils.lerp(startY, floor, p),
          THREE.MathUtils.lerp(startZ, lock.center, p), dt, atBasement && incoming);
        if (p === 1) next('close-first', DOOR_TIME);
        break;
      case 'close-first':
        setDoor(lock, first, 1 - p);
        if (p === 1) next('equalize', PRESSURE_TIME);
        break;
      case 'equalize':
        lock.hatch?.setPressure(p);
        if (p === 1) { lock.flooded = !incoming; next('open-last', DOOR_TIME); }
        break;
      case 'open-last':
        setDoor(lock, last, p);
        if (p === 1) next('exit', 1.15);
        break;
      case 'exit': {
        const z = incoming ? lock.dryZ : lock.wetZ;
        const swimming = atBasement && !incoming;
        moveThrough(lock.x, floor + (swimming ? SWIM_EXIT_LIFT * p : 0), THREE.MathUtils.lerp(lock.center, z, p), dt, swimming);
        if (p === 1) {
          if (incoming) player.restore(lock.x, floor, z, angle) ||
            player.restore(lock.x, floor, z - .72 * lock.direction, angle);
          else if (!player.swimAt(lock.x, floor + (swimming ? SWIM_EXIT_LIFT : .06), z, angle) &&
                   !player.swimAt(lock.x, floor + .55, z, angle)) {
            if (atBasement) player.restore(lock.x, floor, lock.dryZ, angle + Math.PI);
            else player.startFlying();
          }
          if (swimming && player.oceanSwimming) rig.recenter(player, true);
          next('close-last', DOOR_TIME);
        }
        break;
      }
      case 'close-last':
        setDoor(lock, last, 1 - p);
        if (p === 1) { cycle = null; near = findAccess(); sync(); }
        break;
    }
  }

  button.addEventListener('click', open);
  return {
    open, update,
    get locked() { return !!cycle; },
    keyDown(event) {
      if (event.key.toLowerCase() !== 'e') return false;
      if (cycle) return true;
      return !event.repeat && open();
    },
    status: () => cycle ? { name: cycle.lock.name, incoming: cycle.incoming, phase: cycle.step } : null,
  };
}
