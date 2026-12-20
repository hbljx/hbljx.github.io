import * as THREE from 'three';
import { HOUSE, LOFT, SECRET, GARAGE, ENTRANCE, BACKDOOR } from './layout.js';
import { frontDoorGeometry, makeFrontDoorMaterial } from './front-door-finish.js';
import { HOUSE_COLORS as colors } from './house-palette.js';
import { canvasTexture } from '@engine/world/textures.js';
import { paintPressureDoor } from './pressure-finish.js';
import { BODY_HEIGHT, BODY_RADIUS, overlapsRect } from '@engine/world/actor-collision.js';

const CLOSE_HOUR = 18, OPEN_HOUR = 7, TRANSITION_SECONDS = 0.48;
const APPROACH_DISTANCE = 2.8, AUTOMATIC_APPROACH_DISTANCE = 3.4, SHUTTER_APPROACH_DISTANCE = 4, JAMB_MARGIN = 0.45;
const solidDoor = new THREE.MeshLambertMaterial({ color: 0xffffff });
// As with the fixed glazing, use one two-sided sheet. Box edges used to
// coincide with the frame when closed and write depth over other panes.
const glassDoor = new THREE.MeshLambertMaterial({
  color: 0xffffff, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false,
});
glassDoor.forceSinglePass = true;

function buildShutter(door) {
  const width = 2 * Math.round(192 * door.width / door.height);
  const map = canvasTexture(2 * width, 384, c => {
    paintPressureDoor(c, width, false, 'garage', true);
    c.translate(width, 0);
    paintPressureDoor(c, width, true, 'garage', true);
  }, { pixelated: false });
  const geometry = new THREE.BoxGeometry(door.width, 1, .105);
  const { normal, uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) {
    const face = normal.getZ(i);
    uv.setX(i, face ? (uv.getX(i) + (face > 0 ? 1 : 0)) / 2 : 0);
  }
  const curtain = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  curtain.rotation.y = Math.PI / 2;
  door.root.add(curtain);
  // Roll the slats under the fixed hood instead of passing through the glass.
  door.syncShutter = () => {
    const remaining = Math.max(0, door.height - door.pose);
    curtain.visible = remaining > 0;
    curtain.position.y = remaining / 2;
    curtain.scale.y = remaining;
    map.repeat.y = remaining / door.height;
  };
  door.syncShutter();
}

function scheduledClosed(timestamp) {
  const hour = Number(new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Shanghai', hour: '2-digit', hourCycle: 'h23',
  }).format(timestamp));
  return hour >= CLOSE_HOUR || hour < OPEN_HOUR;
}

function hinged({ id, controlGroup = id, automatic = false, x, z, y = 0, width, height, closedYaw = 0, openYaw,
  kind = 'hinged', slideDirection = 1, surface = 'solid', color = 0x343b40, level = 0, bounds, interactY = y, onBlockingChange }) {
  const root = new THREE.Object3D();
  root.position.set(x, y, z);
  if (kind === 'hinged') root.rotation.y = closedYaw;
  return { id, controlGroup, automatic, root, kind, width, height, surface, color, closedPose: kind === 'sliding' ? 0 : closedYaw,
    openPose: kind === 'sliding' ? width * slideDirection : openYaw, originX: x, level, interactY, bounds, onBlockingChange, angle: closedYaw };
}

export function createIslandDoors(obstacles, additionalDoors = []) {
  const doors = [], groupsById = new Map();
  const add = door => {
    const key = door.controlGroup ?? door.id;
    let group = groupsById.get(key);
    if (!group) {
      group = { doors: [], nearby: false, automatic: door.automatic };
      groupsById.set(key, group);
    }
    group.doors.push(door);
    door.group = group;
    doors.push(door);
  };

  // The two front leaves close the full entrance together.
  const entranceMid = (ENTRANCE.x0 + ENTRANCE.x1) / 2;
  add(hinged({ id: 'front-left', controlGroup: 'front', x: ENTRANCE.x0, z: HOUSE.z1 + 0.3, y: .02, interactY: 0, width: entranceMid - ENTRANCE.x0,
    height: 2.8, surface: 'wood', color: 0xffffff, openYaw: -Math.PI / 2, bounds: { x0: ENTRANCE.x0, x1: entranceMid, z0: HOUSE.z1 - 0.12, z1: HOUSE.z1 + 0.12 } }));
  const right = hinged({ id: 'front-right', controlGroup: 'front', x: ENTRANCE.x1, z: HOUSE.z1 + 0.3, y: .02, interactY: 0, width: ENTRANCE.x1 - entranceMid,
    height: 2.8, closedYaw: Math.PI, openYaw: 3 * Math.PI / 2,
    surface: 'wood', color: 0xffffff, bounds: { x0: entranceMid, x1: ENTRANCE.x1, z0: HOUSE.z1 - 0.12, z1: HOUSE.z1 + 0.12 } });
  add(right);

  const garageDoorCenter = (GARAGE.door.z0 + GARAGE.door.z1) / 2;
  const garageDoorWidth = GARAGE.door.z1 - GARAGE.door.z0;
  const shutter = new THREE.Object3D();
  shutter.position.set(HOUSE.x1 + 0.2, 0, garageDoorCenter);
  add({ id: 'garage', root: shutter, kind: 'shutter', width: garageDoorWidth - 0.1, height: 4, surface: 'solid', color: 0xb4bec4,
    closedPose: 0, openPose: 4.15, angle: 0, level: 0, interactY: 0,
    bounds: { x0: HOUSE.x1 - 0.16, x1: HOUSE.x1 + 0.16, z0: GARAGE.door.z0, z1: GARAGE.door.z1 } });

  add(hinged({ id: 'garage-side', x: GARAGE.x0 - 0.02, z: GARAGE.glassDoor.z0, y: .07, interactY: 0, width: GARAGE.glassDoor.z1 - GARAGE.glassDoor.z0 - .035,
    height: 2.73, closedYaw: -Math.PI / 2, openYaw: 0, surface: 'glass', color: 0x83aeb4,
    bounds: { x0: GARAGE.x0 - 0.14, x1: GARAGE.x0 + 0.14, z0: GARAGE.glassDoor.z0, z1: GARAGE.glassDoor.z1 } }));

  add(hinged({ id: 'back', x: BACKDOOR.x0 + .1, z: HOUSE.z0 - 0.5, y: .02, interactY: 0, width: BACKDOOR.x1 - BACKDOOR.x0 - .2, height: 2.8,
    openYaw: -Math.PI / 2, surface: 'wood', color: 0xffffff,
    bounds: { x0: BACKDOOR.x0, x1: BACKDOOR.x1, z0: HOUSE.z0 - 1.12, z1: HOUSE.z0 - 0.88 } }));

  add(hinged({ id: 'bedroom', x: -6, z: -3.88, y: LOFT.y, width: 2.9, height: 2.88, kind: 'sliding', slideDirection: -1, surface: 'glass', color: 0x83aeb4, level: 1,
    bounds: { x0: -6, x1: -3.1, z0: -4.12, z1: -3.84 } }));

  // The hidden bookshelf door is part of the same timed and interactive set.
  add(hinged({ id: 'hidden', x: SECRET.x1, z: SECRET.door, y: LOFT.y, width: 1, height: 2,
    closedYaw: -Math.PI / 2, openYaw: Math.PI, color: colors.heather, level: 1,
    bounds: { x0: SECRET.x1 - 0.14, x1: SECRET.x1 + 0.14, z0: SECRET.door, z1: SECRET.door + 1 } }));

  for (const door of additionalDoors) add(hinged(door));
  const groups = [...groupsById.values()];

  const now = Date.now();
  let closedBySchedule = scheduledClosed(now);
  let checkedMinute = Math.floor(now / 60000);
  const bySurface = new Map([['solid', []], ['glass', []], ['wood', []]]);
  for (const door of doors) {
    // A corner of each 10 cm leaf sweeps slightly beyond the centreline
    // during the first few degrees of a double door's swing. Leave a 2 mm
    // reveal per leaf so their top and bottom faces never intersect.
    if (door.kind === 'hinged' && door.group.doors.length === 2) door.width -= .002;
    door.targetOpen = !door.automatic && !closedBySchedule;
    door.pose = door.targetOpen ? door.openPose : door.closedPose;
    if (door.kind === 'shutter') door.root.position.y = door.pose;
    else if (door.kind === 'sliding') door.root.position.x = door.originX + door.pose;
    else door.root.rotation.y = door.pose;
    door.elapsed = TRANSITION_SECONDS;
    door.obstacle = { ...door.bounds, level: door.interactY > LOFT.y ? 2 : door.level };
    door.blocking = !door.targetOpen;
    if (door.blocking) obstacles.push(door.obstacle);
    door.onBlockingChange?.(door.blocking, door.obstacle);
    if (door.kind !== 'shutter') bySurface.get(door.surface).push(door);
  }

  const garage = doors.find(door => door.kind === 'shutter');
  buildShutter(garage);

  const unitBox = new THREE.BoxGeometry(1, 1, 1), instanceMeshes = [];
  const woodDoor = makeFrontDoorMaterial();
  const matrix = new THREE.Matrix4(), center = new THREE.Vector3(), rotation = new THREE.Quaternion(), scale = new THREE.Vector3();
  for (const [surface, members] of bySurface) {
    if (!members.length) continue;
    const material = surface === 'glass' ? glassDoor : surface === 'wood' ? woodDoor : solidDoor;
    const geometry = surface === 'wood' ? frontDoorGeometry(unitBox)
      : surface === 'glass' ? new THREE.PlaneGeometry(1, 1) : unitBox;
    const mesh = new THREE.InstancedMesh(geometry, material, members.length);
    if (surface === 'glass') mesh.renderOrder = 3;
    mesh.castShadow = false; mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    instanceMeshes.push(mesh);
    members.forEach((door, index) => {
      door.instanceMesh = mesh; door.instanceIndex = index;
      mesh.setColorAt(index, new THREE.Color(door.color));
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  function syncMesh(door) {
    if (door.kind === 'shutter') return door.syncShutter();
    if (door.kind === 'sliding') {
      center.set(door.width / 2, door.height / 2, 0).add(door.root.position);
      rotation.identity();
      scale.set(door.width, door.height, 0.1);
    } else {
      center.set(door.width / 2, door.height / 2, 0).applyQuaternion(door.root.quaternion).add(door.root.position);
      rotation.copy(door.root.quaternion);
      scale.set(door.width, door.height, 0.1);
    }
    matrix.compose(center, rotation, scale);
    door.instanceMesh.setMatrixAt(door.instanceIndex, matrix);
  }
  for (const door of doors) if (door.instanceMesh) syncMesh(door);
  for (const mesh of instanceMeshes) mesh.instanceMatrix.needsUpdate = true;
  instanceMeshes.push(garage.root);

  function setBlocking(door, blocked) {
    if (door.blocking === blocked) return false;
    door.blocking = blocked;
    const index = obstacles.indexOf(door.obstacle);
    if (blocked && index < 0) obstacles.push(door.obstacle);
    else if (!blocked && index >= 0) obstacles.splice(index, 1);
    door.onBlockingChange?.(blocked, door.obstacle);
    return true;
  }

  function setOpen(door, open) {
    if (door.targetOpen === open) return;
    door.targetOpen = open;
    door.from = door.pose;
    door.to = open ? door.openPose : door.closedPose;
    door.elapsed = 0;
  }

  // The root is the hinge, not the centre. Transform into leaf coordinates
  // to follow the mesh through the entire swing, even when fully open.
  function touches(door, pose, x, y, z) {
    const base = door.kind === 'shutter' ? 0 : door.root.position.y;
    if (y + BODY_HEIGHT <= base || y >= base + door.height) return false;
    const dz = z - door.root.position.z;
    if (door.kind === 'shutter') {
      const half = door.width / 2;
      return pose < door.height && y + BODY_HEIGHT > pose &&
        overlapsRect(x - door.root.position.x, dz, -.053, .053, -half, half);
    }
    const dx = x - door.originX;
    if (door.kind === 'sliding') return overlapsRect(dx - pose, dz, 0, door.width, -.05, .05);
    if (dx * dx + dz * dz > (door.width + BODY_RADIUS + .05) ** 2) return false;
    const c = Math.cos(pose), s = Math.sin(pose);
    return overlapsRect(dx*c - dz*s, dx*s + dz*c, 0, door.width, -.05, .05);
  }
  function occupied(door, pose, actors) {
    if (!actors?.length) return false;
    const travel = Math.abs(pose - door.pose) * (door.kind === 'hinged' ? door.width : 1);
    const steps = Math.max(1, Math.ceil(travel / .08));
    for (const actor of actors) {
      const { x, z } = actor.pos;
      for (let i = 1; i <= steps; i++) {
        if (touches(door, door.pose + (pose - door.pose)*i/steps, x, actor.floorY, z)) return true;
      }
    }
    return false;
  }
  let planning = false;

  function approaching(door, actor) {
    if (actor.mode !== 'ground' && actor.mode !== 'ladder') return false;
    if (Math.abs(actor.floorY - door.interactY) > 0.85) return false;
    const { x, z } = actor.pos, { x0, x1, z0, z1 } = door.bounds;
    const dx = Math.max(x0 - x, x - x1, 0), dz = Math.max(z0 - z, z - z1, 0);
    const reach = door.automatic ? AUTOMATIC_APPROACH_DISTANCE : door.kind === 'shutter' ? SHUTTER_APPROACH_DISTANCE : APPROACH_DISTANCE;
    return x1 - x0 >= z1 - z0 ? dx <= JAMB_MARGIN && dz <= reach : dz <= JAMB_MARGIN && dx <= reach;
  }

  return {
    roots: instanceMeshes,
    collides(x, y, z) {
      for (const door of doors) {
        if (touches(door, planning ? door.openPose : door.pose, x, y, z)) return true;
        // Hold approaching walkers outside the moving leaf until it passes.
        if (planning || !door.targetOpen || door.elapsed >= TRANSITION_SECONDS || door.kind !== 'hinged') continue;
        const angle = Math.atan2(door.root.position.z - z, x - door.originX);
        const delta = Math.atan2(Math.sin(angle - door.pose), Math.cos(angle - door.pose));
        const remaining = door.openPose - door.pose;
        if (delta * remaining > 0 && Math.abs(delta) < Math.abs(remaining) && touches(door, angle, x, y, z)) return true;
      }
      return false;
    },
    // Plan through doors that will open on approach, while keeping their
    // physical collision closed until the animated leaf has cleared the path.
    walkPath(player, x, z, nav) {
      const start = player.floorY, end = nav.heightAt(x, z);
      const closed = doors.filter(door => door.blocking && door.interactY >= Math.min(start, end) - .85 &&
        door.interactY <= Math.max(start, end) + .85);
      if (!closed.length) return null;
      try {
        planning = true;
        for (const door of closed) setBlocking(door, false);
        nav.rebuild();
        return nav.findPath(player.pos, { x, z });
      } finally {
        planning = false;
        for (const door of closed) setBlocking(door, true);
        nav.rebuild();
      }
    },
    interact(player) {
      if (player.mode !== 'ground') return false;
      const y = player.floorY;
      let nearest = null, distance = 3.1;
      for (const door of doors) {
        if (door.automatic || Math.abs(y - door.interactY) > 1.3) continue;
        const d = Math.hypot(player.pos.x - (door.originX ?? door.root.position.x), player.pos.z - door.root.position.z);
        if (d < distance) { distance = d; nearest = door; }
      }
      if (!nearest) return false;
      const open = !nearest.targetOpen;
      for (const door of nearest.group.doors) setOpen(door, open);
      return true;
    },
    update(dt, nav, actors) {
      let scheduleChanged = false;
      const minute = Math.floor(Date.now() / 60000);
      if (minute !== checkedMinute) {
        checkedMinute = minute;
        const scheduled = scheduledClosed(minute * 60000);
        scheduleChanged = scheduled !== closedBySchedule;
        closedBySchedule = scheduled;
      }
      let navChanged = false;
      for (const group of groups) {
        let nearby = false;
        if (actors) {
          for (const door of group.doors) {
            for (const actor of actors) {
              if (approaching(door, actor)) { nearby = true; break; }
            }
            if (nearby) break;
          }
        }
        // Scheduled doors open on entry so a manual close can hold until the next approach.
        if (group.automatic || scheduleChanged || (nearby && !group.nearby)) {
          const open = nearby || (!group.automatic && !closedBySchedule);
          for (const door of group.doors) setOpen(door, open);
        }
        if (actors) group.nearby = nearby;
      }
      for (const door of doors) {
        if (door.elapsed >= TRANSITION_SECONDS) continue;
        const elapsed = Math.min(TRANSITION_SECONDS, door.elapsed + dt);
        const t = elapsed / TRANSITION_SECONDS, eased = t * t * (3 - 2 * t);
        const pose = door.from + (door.to - door.from) * eased;
        if (occupied(door, pose, actors)) continue;
        door.elapsed = elapsed;
        door.pose = pose;
        if (door.kind === 'shutter') door.root.position.y = door.pose;
        else if (door.kind === 'sliding') door.root.position.x = door.originX + door.pose;
        else door.root.rotation.y = door.pose;
        // Only change the routing grid once the leaf has cleared the doorway.
        if (door.elapsed === TRANSITION_SECONDS) {
          navChanged = setBlocking(door, !door.targetOpen) || navChanged;
        }
        syncMesh(door);
        if (door.instanceMesh) door.instanceMesh.instanceMatrix.needsUpdate = true;
      }
      if (navChanged) nav?.rebuild();
    },
    get states() { return doors.map(({ id, targetOpen, blocking }) => ({ id, open: targetOpen, blocking })); },
  };
}
