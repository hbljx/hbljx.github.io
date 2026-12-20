import * as THREE from 'three';
import { SEA_BRIDGE, SEA_LEVEL, SUBMARINE_ACCESS, SUBMARINE_HOME, SUBMARINE_SCALE } from './layout.js';
import { bridgeHeight } from './sea-bridge.js';
import { canvasTexture } from '@engine/world/textures.js';
import { BODY_HEIGHT, BODY_RADIUS, registerLocalActor } from '@engine/world/actor-collision.js';
import { DEEP_LANDMARKS, seabedAt, installDeepSeaView } from './deep-sea.js';
import { PATROL_BOUNDS, PATROL_LENGTH, samplePatrol, RETURN_ENTRY, RETURN_LENGTH, sampleReturn } from './submarine-path.js';
import { buildPressureGangway } from './pressure-gangway.js';

const HOME = { ...SUBMARINE_HOME, y: SEA_LEVEL + 1.08 }, MODEL_DECK = 4.4;
const hullProfile = [[-65, .04], [-58, .55], [-48, 1], [30, 1], [47, .85], [56, .45], [61, .035]];
const hullCross = [[-5, 8.2], [5, 8.2], [9, 4.8], [10, 0], [7.5, -6.3], [0, -8.2], [-7.5, -6.3], [-10, 0], [-9, 4.8]];

// Interpolate the rendered rings in vessel coordinates. The old deck-only
// test left swimmers free to enter the tapered bow, stern and lower hull.
function hitsHull(x, y, z) {
  const r = BODY_RADIUS / SUBMARINE_SCALE;
  if (Math.abs(x) > 10 + r || z < -65 - r || z > 61 + r) return false;
  const slice = THREE.MathUtils.clamp(z, -65, 61);
  for (let i = 1; i < hullProfile.length; i++) {
    const [a, sa] = hullProfile[i - 1], [b, sb] = hullProfile[i];
    if (slice > b) continue;
    const scale = sa + (sb - sa) * (slice - a) / (b - a);
    const feet = (y / SUBMARINE_SCALE + 3.8) / scale;
    const head = feet + BODY_HEIGHT / (SUBMARINE_SCALE * scale);
    if (feet >= 8.2 - .001 || head <= -8.2) return false;
    const height = Math.max(feet, Math.min(head, 0));
    for (let j = 1; j <= 4; j++) {
      const [w0, y0] = hullCross[j], [w1, y1] = hullCross[j + 1];
      if (height >= y1) return Math.abs(x) < (w0 + (w1 - w0) * (height - y0) / (y1 - y0)) * scale + r;
    }
  }
  return false;
}
const DECK = MODEL_DECK * SUBMARINE_SCALE, DECK_AT_BERTH = HOME.y + DECK, MAX_DEPTH = 320;
// A clear aft-deck berth, ahead of the tail and away from the sail and hatch.
const JET_PAD = { x: 0, y: MODEL_DECK, z: -40.4, heading: 0 };
const PIER = { x0: HOME.x + 5 * SUBMARINE_SCALE, x1: SEA_BRIDGE.x - SEA_BRIDGE.width / 2, z: HOME.z, width: SUBMARINE_ACCESS.width };
const PIER_RUN = PIER.x1 - PIER.x0, PIER_RISE = bridgeHeight(PIER.z) - DECK_AT_BERTH;
const GANGWAY_SECONDS = 2, GANGWAY_THICKNESS = .28;
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = THREE.MathUtils.clamp;
const pierHeight = x => DECK_AT_BERTH + PIER_RISE * clamp((x - PIER.x0) / PIER_RUN, 0, 1);
const PIER_OUTLET = PIER.x0 + PIER_RUN * (SEA_LEVEL + .35 - DECK_AT_BERTH) / PIER_RISE;

function createCrew(mesh) {
  // Keep the patrol clear of the east-side boarding route, hatch and the
  // reserved aft-deck berth for the jet car.
  const patrolPoints = [[-3.3, -26], [1.8, -28], [-1.8, -17], [-3.15, -5], [-1.8, 7]];
  const patrolWidth = 1.7, patrolLength = 4.6, crewScale = 1.5;
  const seatPoints = [[-2.3, -12], [-1.15, -12], [0, -12], [1.15, -12], [2.3, -12]];
  const uniforms = [
    [0x284d63, 0x202f40, 0xd8a17b, 0xe2bb67], [0x385b75, 0x26384b, 0xe5b58e, 0xd9e5e8],
    [0x315f59, 0x253943, 0xb98262, 0xc8d8ce], [0x65553f, 0x2c3e50, 0xe0b990, 0xd8bd83],
    [0x4d4d68, 0x303848, 0xc58b6c, 0xd8d1bb],
  ];
  const parts = [], people = [], helper = new THREE.Object3D(), color = new THREE.Color(), matrix = new THREE.Matrix4();
  function add(person, bone, x, y, z, w, h, d, tint, gear = '') {
    helper.position.set(x, y, z); helper.rotation.set(0, 0, 0); helper.scale.set(w, h, d); helper.updateMatrix();
    parts.push({ person, bone, local: helper.matrix.clone(), tint, gear });
  }
  function joint(parent, x, y, z) { const bone = new THREE.Object3D(); bone.position.set(x, y, z); parent.add(bone); return bone; }
  for (let i = 0; i < uniforms.length; i++) {
    const root = new THREE.Object3D(), pelvis = joint(root, 0, .82, 0), torso = joint(pelvis, 0, .1, 0), head = joint(torso, 0, .53, 0);
    root.scale.setScalar(crewScale);
    const left = joint(torso, -.29, .38, 0), right = joint(torso, .29, .38, 0), elbowL = joint(left, 0, -.25, 0), elbowR = joint(right, 0, -.25, 0);
    const hipL = joint(pelvis, -.12, 0, 0), hipR = joint(pelvis, .12, 0, 0), kneeL = joint(hipL, 0, -.39, 0), kneeR = joint(hipR, 0, -.39, 0);
    const ankleL = joint(kneeL, 0, -.34, 0), ankleR = joint(kneeR, 0, -.34, 0);
    const [shirt, pants, skin, helmet] = uniforms[i], vest = color.setHex(shirt).multiplyScalar(.7).getHex();
    const person = { root, pelvis, torso, head, left, right, elbowL, elbowR, hipL, hipR, kneeL, kneeR, ankleL, ankleR,
      x: patrolPoints[i][0], z: patrolPoints[i][1], yaw: 0, routePhase: i * 1.7, time: i * 2.35, first: parts.length, count: 0, duty: i };
    people.push(person);
    const p = (bone, x, y, z, w, h, d, tint, gear = '') => add(person, bone, x, y, z, w, h, d, tint, gear);
    // Navy work suit, flotation vest, reflective tape, pockets and belt kit.
    p(torso, 0, .15, 0, .56, .7, .34, shirt); p(torso, 0, .15, .18, .47, .58, .08, vest);
    p(torso, 0, -.29, .05, .56, .15, .36, pants); p(torso, 0, .15, .229, .025, .52, .018, 0xe6d7a2);
    p(torso, -.17, .02, .235, .15, .15, .05, vest); p(torso, .17, .02, .235, .15, .15, .05, vest);
    p(torso, -.17, .095, .264, .1, .018, .015, 0xe6d7a2); p(torso, .17, .095, .264, .1, .018, .015, 0xe6d7a2);
    p(torso, 0, -.24, .198, .05, .12, .045, 0xc7b77e); p(torso, -.25, -.28, 0, .09, .14, .12, 0x52605c);
    // Helmet, ear cups, broad visor and small headlamp are legible at distance.
    p(head, 0, .02, .015, .34, .37, .34, skin); p(head, 0, .25, -.015, .48, .25, .47, helmet);
    p(head, 0, .16, .218, .4, .105, .06, 0x263b47); p(head, 0, .175, .253, .31, .04, .018, 0x83b9bc);
    p(head, -.25, .015, -.01, .12, .22, .18, vest); p(head, .25, .015, -.01, .12, .22, .18, vest);
    p(head, .1, .355, .115, .09, .055, .08, 0xf2d988);
    for (const side of [-1, 1]) {
      const arm = side < 0 ? left : right, elbow = side < 0 ? elbowL : elbowR, hip = side < 0 ? hipL : hipR;
      const knee = side < 0 ? kneeL : kneeR, ankle = side < 0 ? ankleL : ankleR;
      p(arm, 0, -.11, 0, .19, .27, .21, shirt); p(arm, 0, -.09, .11, .2, .035, .02, 0xe6d7a2);
      p(elbow, 0, -.13, 0, .17, .25, .19, shirt); p(elbow, 0, -.29, .025, .15, .12, .16, skin);
      p(hip, 0, -.19, 0, .2, .4, .27, pants); p(knee, 0, -.18, .02, .19, .36, .25, pants);
      p(knee, 0, -.05, .15, .18, .12, .05, vest); p(ankle, 0, .015, .07, .23, .15, .34, 0x202a33);
    }
    // Handheld items follow the hands and appear only during their matching duty.
    p(elbowR, 0, -.36, .03, .065, .17, .07, 0x27353a, 'radio');
    p(elbowR, 0, -.28, .075, .09, .055, .025, 0x9ac7c4, 'radio');
    p(elbowL, 0, -.31, .065, .25, .34, .045, 0x344e59, 'clipboard');
    p(elbowL, 0, -.31, .094, .21, .28, .014, 0xe1dfcc, 'clipboard');
    p(elbowL, 0, -.4, 0, .3, .22, .18, 0x526b73, 'tool'); p(elbowR, 0, -.4, .05, .06, .25, .06, 0xc4cfcd, 'tool');
    p(head, -.12, .17, .28, .12, .11, .1, 0x263b47, 'binoculars'); p(head, .12, .17, .28, .12, .11, .1, 0x263b47, 'binoculars');
    person.count = parts.length - person.first;
    root.position.set(person.x, MODEL_DECK + .02, person.z);
  }
  const crew = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), parts.length);
  crew.name = 'submarine-deck-crew'; crew.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const group = new THREE.Group(); group.name = 'submarine-deck-crew-root'; group.add(crew);
  for (let i = 0; i < parts.length; i++) crew.setColorAt(i, color.setHex(parts[i].tint));
  const walkTime = new Float64Array(people.length);
  const patrolY = MODEL_DECK + .02;
  function syncColliders() {
    if (!people[0].collider) return;
    group.updateWorldMatrix(true, false);
    for (const person of people) person.collider.sync(person.x, patrolY, person.z);
  }
  function connectActors(nav) {
    const scale = crewScale * SUBMARINE_SCALE;
    for (const person of people) person.collider = registerLocalActor(nav, group, person.root.position, .43 * scale, 1.88 * scale, () => group.visible);
    syncColliders();
  }
  function place(sitting, time, dt = 0) {
    if (!sitting) syncColliders();
    for (let i = 0; i < people.length; i++) {
      const person = people[i], root = person.root, idle = sitting ? 1 : THREE.MathUtils.smoothstep((time + i * 2.35) % 14, 0, .8) * (1 - THREE.MathUtils.smoothstep((time + i * 2.35) % 14, 3.5, 4.3));
      let walking = !sitting && idle < .98;
      const stride = walkTime[i] * 3.8 + i * 2.1;
      if (!sitting) {
        const width = i === 0 ? .55 : i === 3 ? .9 : patrolWidth;
        const phase = person.routePhase + (walking ? dt * (.44 + i * .025) : 0);
        const x = patrolPoints[i][0] + Math.sin(phase * .42) * width;
        const z = patrolPoints[i][1] + Math.cos(phase * .31) * patrolLength;
        if (person.collider?.blocked(x, patrolY, z)) walking = false;
        else { person.routePhase = phase; person.x = x; person.z = z; person.collider?.sync(x, patrolY, z); }
        const yaw = Math.atan2(.42 * width * Math.cos(person.routePhase * .42), -.31 * patrolLength * Math.sin(person.routePhase * .31));
        person.yaw += Math.atan2(Math.sin(yaw - person.yaw), Math.cos(yaw - person.yaw)) * Math.min(1, dt * 4);
        root.position.set(person.x, patrolY, person.z);
      } else { root.position.set(seatPoints[i][0], MODEL_DECK + .2, seatPoints[i][1]); person.yaw = 0; }
      if (walking) walkTime[i] += dt;
      root.rotation.set(0, person.yaw, 0);
      const gait = walking ? Math.sin(stride) * .42 : 0, task = sitting ? 0 : i;
      person.pelvis.position.y = .82 + (walking ? Math.abs(Math.sin(stride * 2)) * .035 : 0) - (task === 3 ? .2 * idle : 0);
      person.pelvis.rotation.set(sitting ? -.08 : 0, 0, 0);
      person.torso.rotation.set(task === 3 ? .42 * idle : 0, Math.sin(time * .65 + i) * .045 * idle, Math.sin(time * .8 + i) * .018);
      person.head.rotation.set(task === 4 ? .18 * idle : 0, Math.sin(time * .7 + i * 1.3) * (task === 0 ? .26 : .13) * idle, 0);
      person.left.rotation.set(walking ? -gait : 0, 0, task === 1 ? -.25 * idle : 0);
      person.right.rotation.set(walking ? gait : 0, 0, task === 1 ? .25 * idle : 0);
      person.elbowL.rotation.set(task === 4 ? -.9 * idle : sitting ? -1.05 : task === 3 ? -.55 * idle : 0, 0, 0);
      person.elbowR.rotation.set(task === 2 ? -1.5 * idle : sitting ? -1.05 : task === 3 ? -.55 * idle : 0, 0, 0);
      person.left.rotation.x += task === 4 ? -1.8 * idle : task === 2 ? -.75 * idle : task === 3 ? -.55 * idle : sitting ? -.5 : 0;
      person.right.rotation.x += task === 2 ? -.65 * idle : task === 3 ? -.6 * idle : sitting ? -.5 : 0;
      person.hipL.rotation.x = sitting ? -1.35 : task === 3 ? -.55 * idle : gait * .75; person.hipR.rotation.x = sitting ? -1.35 : task === 3 ? -.55 * idle : -gait * .75;
      person.kneeL.rotation.x = sitting ? 1.45 : task === 3 ? 1.05 * idle : Math.max(0, -gait) * .75; person.kneeR.rotation.x = sitting ? 1.45 : task === 3 ? 1.05 * idle : Math.max(0, gait) * .75;
      person.ankleL.rotation.x = sitting ? -.1 : -gait * .2; person.ankleR.rotation.x = sitting ? -.1 : gait * .2;
      root.updateMatrixWorld(true);
      for (let j = person.first; j < person.first + person.count; j++) {
        const item = parts[j];
        const showGear = item.gear === '' || (!sitting && ((item.gear === 'radio' && task === 2) || (item.gear === 'clipboard' && task === 4) || (item.gear === 'tool' && task === 3) || (item.gear === 'binoculars' && task === 0)));
        if (showGear) matrix.multiplyMatrices(item.bone.matrixWorld, item.local); else matrix.makeScale(0, 0, 0);
        crew.setMatrixAt(j, matrix);
      }
    }
    crew.instanceMatrix.needsUpdate = true;
  }
  function blocksVehicle(x,z,heading,length,width){
    const forwardX=Math.sin(heading),forwardZ=Math.cos(heading),radius=.65;
    for(const person of people){
      const dx=person.x-x,dz=person.z-z,along=Math.abs(dx*forwardX+dz*forwardZ)-length,side=Math.abs(dx*forwardZ-dz*forwardX)-width;
      if(Math.max(0,along)**2+Math.max(0,side)**2<radius*radius)return true;
    }
    return false;
  }
  const dummy = new THREE.Object3D();
  const console = new THREE.Mesh(new THREE.BoxGeometry(6.2, .55, 1.8), new THREE.MeshLambertMaterial({ color: 0x344c53 }));
  console.name = 'submarine-command-console'; console.position.set(0, MODEL_DECK + .26, -15); mesh.add(console);
  const cabin = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0x526a70 }), 3);
  cabin.name = 'submarine-open-cutaway-cabin';
  for (const [i, x, z, w, h, d] of [[0, -3.35, -13, .22, 3.6, 5.2], [1, 3.35, -13, .22, 3.6, 5.2], [2, 0, -15.6, 6.48, 3.6, .22]]) {
    dummy.position.set(x, MODEL_DECK + 1.77, z); dummy.scale.set(w, h, d); dummy.updateMatrix(); cabin.setMatrixAt(i, dummy.matrix);
  }
  mesh.add(cabin);
  const chairs = new THREE.InstancedMesh(new THREE.BoxGeometry(.9, .35, .8), new THREE.MeshLambertMaterial({ color: 0x263b42 }), 5);
  chairs.name = 'submarine-command-seats';
  // Seat dimensions are already in the geometry. Reusing the wall scale
  // stretched each seat across its neighbours and through the cabin sides.
  dummy.scale.setScalar(1);
  for (let i = 0; i < 5; i++) { dummy.position.set(seatPoints[i][0], MODEL_DECK + .05, seatPoints[i][1]); dummy.updateMatrix(); chairs.setMatrixAt(i, dummy.matrix); }
  mesh.add(chairs);
  let clock = 0, engaged = false;
  group.position.copy(mesh.position); group.rotation.copy(mesh.rotation); group.scale.copy(mesh.scale);
  group.visible = true; console.visible = cabin.visible = chairs.visible = false; place(false, 0);
  function update(dt, active) {
    clock += Math.min(dt, .05);
    if (engaged !== active) { engaged = active; console.visible = cabin.visible = chairs.visible = active; }
    group.position.copy(mesh.position); group.rotation.copy(mesh.rotation); group.scale.copy(mesh.scale);
    group.visible = !active;
    place(active, clock, Math.min(dt, .05));
  }
  return { group, connectActors, update, status: () => ({ active: engaged, patrolCount: engaged ? 0 : uniforms.length, seatedCount: engaged ? uniforms.length : 0 }) };
}

// This 126 m pressure hull shares the existing fleet's vertex-colored draw.
function createSubmarineMesh() {
  const positions = [], colors = [], parts = [], pivots = [], tint = new THREE.Color();
  let propeller = 0;
  function append(g, color) {
    const flat = g.index ? g.toNonIndexed() : g; tint.setHex(color);
    for (let i = 0; i < flat.attributes.position.count; i++) {
      positions.push(flat.attributes.position.getX(i), flat.attributes.position.getY(i), flat.attributes.position.getZ(i));
      colors.push(tint.r, tint.g, tint.b); parts.push(propeller); pivots.push(0, -3.8, -66);
    }
    if (flat !== g) flat.dispose(); g.dispose();
  }
  function box(x, y, z, w, h, d, color, rz = 0, pitch = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (pitch) g.rotateY(pitch);
    g.rotateZ(rz); g.translate(x, y, z); append(g, color);
  }
  function quad(a, b, c, d, color) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); append(g, color);
  }
  const dark = 0x273941, steel = 0x526874, light = 0x91a8ac, gold = 0xd7b56b, glow = 0x8ae4dc;
  const profile = hullProfile, cross = hullCross;
  const rings = profile.map(([z, s]) => cross.map(([x, y]) => [x * s, -3.8 + y * s, z]));
  for (let i = 1; i < rings.length; i++) for (let j = 0; j < cross.length; j++) {
    const k = (j + 1) % cross.length;
    quad(rings[i - 1][j], rings[i][j], rings[i][k], rings[i - 1][k], j >= 3 && j <= 5 ? 0x423b42 : j === 0 ? steel : dark);
  }
  for (const r of [rings[0], rings.at(-1)]) for (let j = 1; j < r.length - 1; j++) quad(r[0], r[j], r[j + 1], r[0], dark);
  // The hull's flat upper face is the deck; no coplanar overlay.
  for (let z = -44; z < 30; z += 3) {
    for (const x of [-4.6, 4.6]) box(x, MODEL_DECK + .04, z, .13, .05, 1.6, gold);
    if (z < 5) box(0, MODEL_DECK + .03, z, .15, .04, 1.1, light);
  }
  // Sail, diving planes, periscope and a conspicuous boarding hatch.
  box(0, 7.88, 16, 4.8, 7.04, 16, dark); box(0, 11.5, 16, 4.2, .3, 15, steel);
  box(0, 13.4, 16, .42, 3.6, .42, light); box(0, 15.1, 16.6, .5, .45, 1.5, dark);
  box(1.1, 13, 11.6, .16, 3, .16, light);
  for (const side of [-1, 1]) {
    box(side * 5.5, 7.5, 18, 7, .45, 3.4, steel);
    box(side * 6.5, -3.8, -55, 12, .6, 8, steel);
    for (let z = 12; z < 22; z += 2) box(side * 2.41, 10.6, z, .04, .4, 1.2, glow);
  }
  box(0, -.1, -55, .6, 12, 9, steel);
  box(0, MODEL_DECK + .1, -10, 2.6, .28, 3, gold); box(0, MODEL_DECK + .26, -10, 2, .08, 2.4, dark);
  box(0, MODEL_DECK + .34, -10, 1.1, .1, .12, light); box(0, MODEL_DECK + .34, -10, .12, .12, 1.1, light);
  for (const side of [-1, 1]) {
    box(side * 1.7, MODEL_DECK + .48, -10, .12, 1.04, .12, glow);
    box(side * 4.6, MODEL_DECK + .2, 29, .25, .3, .6, glow);
  }
  for (let z = -42; z < -15; z += 5) for (const side of [-1, 1]) {
    box(side * 2.7, MODEL_DECK + .025, z, 2.5, .06, 3.4, dark);
    box(side * 2.7, MODEL_DECK + .065, z + 1.4, 1.9, .04, .1, light);
  }
  const glyphs = ['11101', '10101', '10101', '10101', '11101'];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) if (glyphs[r][c] === '1')
    box(2.41, 9.8 - r * .35, 13 + c * .35, .06, .28, .28, light);
  for (const x of [-1.6, 1.6]) box(x, 0, 56, .65, .35, .6, light);
  box(0, 5.98, -55, .55, .24, .55, light);
  box(0, -3.8, -65.8, 1.5, 1.5, 3, gold); propeller = 1;
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7;
    // Pitch each blade around its own long axis before placing it on the
    // hub, keeping adjacent roots off the same plane as the shaft turns.
    box(Math.sin(a) * 2.3, -3.8 + Math.cos(a) * 2.3, -66, 1, 4, .35, gold, -a + .3, .3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute('propellerPart', new THREE.Float32BufferAttribute(parts, 1)); g.setAttribute('propellerPivot', new THREE.Float32BufferAttribute(pivots, 3));
  g.computeVertexNormals(); g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'territory-nuclear-submarine';
  // Local positions sit just outside the hull or the existing lamp housings.
  mesh.userData.navigationLights = [
    [4.6, MODEL_DECK + .39, 29, 0xff484b, 3.6, 0],
    [-4.6, MODEL_DECK + .39, 29, 0x4effa2, 3.6, 0],
    [-1.7, MODEL_DECK + 1.06, -10, 0xa6eaff, 2.5, 0],
    [1.7, MODEL_DECK + 1.06, -10, 0xa6eaff, 2.5, 0],
    [-1.6, .21, 56, 0xd4f4ff, 3.4, 0],
    [1.6, .21, 56, 0xd4f4ff, 3.4, 0],
    [0, 6.14, -55, 0xffe9c4, 3.4, 0],
    [0, 15.45, 16.6, 0xff7545, 5, .45],
  ];
  mesh.position.set(HOME.x, HOME.y, HOME.z); mesh.scale.setScalar(SUBMARINE_SCALE); mesh.updateMatrixWorld(true); return mesh;
}

function createGangway() {
  const run = PIER_OUTLET - PIER.x0, rise = pierHeight(PIER_OUTLET) - DECK_AT_BERTH;
  const length = Math.hypot(run, rise), posts = Math.ceil(length / 4);
  const gangway = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), 7 + posts * 2);
  gangway.name = 'submarine-boarding-gangway';
  gangway.position.set(PIER_OUTLET, pierHeight(PIER_OUTLET), PIER.z);
  gangway.rotation.z = Math.atan2(rise, run);
  const part = new THREE.Object3D(), color = new THREE.Color();
  let index = 0;
  function box(x, y, z, w, h, d, tint) {
    part.position.set(x - length, y, z); part.scale.set(w, h, d); part.updateMatrix();
    gangway.setMatrixAt(index, part.matrix); gangway.setColorAt(index++, color.setHex(tint));
  }
  box(length / 2, -GANGWAY_THICKNESS / 2, 0, length, GANGWAY_THICKNESS, PIER.width, 0x879c9a);
  for (const x of [1, length - 1]) box(x, .012, 0, .28, .024, PIER.width - .4, 0xd7b56b);
  for (const side of [-1, 1]) {
    const z = side * (PIER.width / 2 - .1);
    for (const y of [.5, 1.05]) box(length / 2, y, z, length, .09, .09, 0xb4c9c6);
    for (let i = 0; i < posts; i++) box((i + .5) * length / posts, .54, z, .12, 1.08, .12, 0xb4c9c6);
  }
  return gangway;
}

export function buildSubmarine(B, planes) {
  const mesh = createSubmarineMesh(), crew = createCrew(mesh), gangway = createGangway();
  const foot = { x: PIER.x1 + .5, y: bridgeHeight(PIER.z), z: PIER.z };
  const pressure = buildPressureGangway(B, 'submarine-pressure-gangway', [PIER_OUTLET, PIER.x1 - .14], PIER.z, PIER.width, pierHeight);
  const fixedRun = PIER.x1 - PIER_OUTLET, fixedRise = foot.y - pierHeight(PIER_OUTLET);
  const slope = Math.atan2(fixedRise, fixedRun), thickness = GANGWAY_THICKNESS;
  B.box((PIER_OUTLET + PIER.x1 + thickness * Math.sin(slope)) / 2,
    (foot.y + pierHeight(PIER_OUTLET) - thickness * (1 + Math.cos(slope))) / 2, PIER.z,
    Math.hypot(fixedRun, fixedRise), thickness, PIER.width, { tex: 'steel', tint: 0x879c9a }, { rz: slope });
  const signZ = PIER.z - PIER.width / 2 - 2.5;
  B.box(PIER.x1, foot.y, signZ, .2, 2.3, .2, { tex: 'paint', tint: 0xb4c9c6 });
  B.box(PIER.x1, foot.y + 2.3, signZ, .18, 1.1, 4.5, { tex: 'paint', tint: 0x173d49 });
  const texture = canvasTexture(256, 64, (c, w, h) => {
    c.fillStyle = '#173d49'; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.fillStyle = '#adfff0'; c.font = 'bold 23px sans-serif';
    c.fillText('← 核潜艇 · 深海巡视', w / 2, 28); c.font = '14px sans-serif'; c.fillText('甲板展开后登艇 · 舱盖旁按 E', w / 2, 51);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.36, .98), new THREE.MeshBasicMaterial({ map: texture }));
  sign.name = 'submarine-patrol-sign'; sign.rotation.y = Math.PI / 2;
  sign.position.set(PIER.x1 + .1, foot.y + 2.85, signZ); planes.push(sign);

  const joints = [{ x: PIER.x1, y: foot.y, z: PIER.z }, { x: PIER.x0, y: DECK_AT_BERTH, z: PIER.z }];
  const hit = new THREE.Vector3(), deckPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -DECK_AT_BERTH);
  const rampPlane = new THREE.Plane(new THREE.Vector3(-PIER_RISE / PIER_RUN, 1, 0), PIER_RISE / PIER_RUN * PIER.x0 - DECK_AT_BERTH).normalize();
  const docked = () => Math.hypot(mesh.position.x - HOME.x, mesh.position.y - HOME.y, mesh.position.z - HOME.z) < .05 && Math.abs(angle(mesh.rotation.y)) < .005;
  let gangwayProgress = 1;
  const gangwayReady = () => gangwayProgress === 1 && docked();
  function updateGangway(dt, extend) {
    const next = docked() ? clamp(gangwayProgress + (extend ? dt : -dt) / GANGWAY_SECONDS, 0, 1) : 0;
    if (next === gangwayProgress) return;
    gangwayProgress = next; gangway.scale.x = next; gangway.visible = next > 0;
  }
  const onPier = (x, z, margin = 0) => x >= PIER.x0 && x <= PIER.x1 && Math.abs(z - PIER.z) <= PIER.width / 2 - margin;
  const onDeck = (x, z) => Math.abs(x - HOME.x) <= 5 * SUBMARINE_SCALE && z >= HOME.z - 48 * SUBMARINE_SCALE && z <= HOME.z + 30 * SUBMARINE_SCALE;
  const deckLocalScratch={x:0,z:0};
  const toDeckLocal = (x,z) => {
    const dx=x-mesh.position.x,dz=z-mesh.position.z,c=Math.cos(mesh.rotation.y),s=Math.sin(mesh.rotation.y);
    deckLocalScratch.x=(dx*c-dz*s)/SUBMARINE_SCALE;deckLocalScratch.z=(dx*s+dz*c)/SUBMARINE_SCALE;
    return deckLocalScratch;
  };
  function driveHeight(x,z,margin=0){
    if(mesh.position.y<HOME.y-.5)return null;
    const p=toDeckLocal(x,z),m=margin/SUBMARINE_SCALE;
    if(Math.abs(p.x)>5-m||p.z< -48+m||p.z>30-m)return null;
    return mesh.position.y+DECK;
  }
  function blocksVehicle(x,z,heading,length,width){
    const y=driveHeight(x,z);if(y===null)return false;
    const p=toDeckLocal(x,z),localHeading=heading-mesh.rotation.y;
    return this.obstructed(x,z,y)||crew.blocksVehicle(p.x,p.z,localHeading,length/SUBMARINE_SCALE,width/SUBMARINE_SCALE);
  }
  const board = { x: HOME.x, y: DECK_AT_BERTH, z: HOME.z - 10 * SUBMARINE_SCALE };
  function route(ax, ay, az, bx, by, bz) {
    if (!gangwayReady()) return [];
    const from = onDeck(ax, az), to = onDeck(bx, bz);
    const points = [], start = from ? HOME.x : ax, end = to ? HOME.x : bx;
    if (from) points.push({ x: HOME.x + 3.6 * SUBMARINE_SCALE, y: DECK_AT_BERTH, z: az }, { x: HOME.x + 3.6 * SUBMARINE_SCALE, y: DECK_AT_BERTH, z: HOME.z });
    points.push({ x: start, y: pierHeight(start), z: HOME.z });
    const middle = joints.filter(p => p.x > Math.min(start, end) && p.x < Math.max(start, end));
    if (start < end) middle.reverse(); points.push(...middle, { x: end, y: pierHeight(end), z: HOME.z });
    if (to) points.push({ x: HOME.x + 3.6 * SUBMARINE_SCALE, y: DECK_AT_BERTH, z: HOME.z }, { x: HOME.x + 3.6 * SUBMARINE_SCALE, y: DECK_AT_BERTH, z: bz });
    points.push({ x: bx, y: by, z: bz }); return points;
  }
  return { mesh, crew, gangway, home: HOME, foot, board, pier: PIER, docked, route, maxDepth: MAX_DEPTH, landmarks: DEEP_LANDMARKS, jetPad: JET_PAD,
    pressureRamp: pressure.mesh, maskWater: pressure.maskWater, dryContains: pressure.dryContains,
    gangwayReady, updateGangway, get gangwayProgress() { return gangwayProgress; },
    driveHeight,isDeck:(x,z)=>driveHeight(x,z)!==null,blocksVehicle,
    canBoard: p => gangwayReady() && Math.abs(p.y - DECK_AT_BERTH) < .7 * SUBMARINE_SCALE && Math.hypot(p.pos.x - board.x, p.pos.z - board.z) < 2.2 * SUBMARINE_SCALE,
    levels(x, z, out) {
      if ((x >= PIER_OUTLET || gangwayReady()) && onPier(x, z)) out.push({ y: pierHeight(x), site: 'submarine' });
      const deck=driveHeight(x,z);
      if(deck!==null)out.push({y:deck,site:'submarine'});
    },
    obstructed(x, z, y, radius = 0) {
      const p = toDeckLocal(x, z), localY = (y - mesh.position.y) / SUBMARINE_SCALE;
      const head = localY + BODY_HEIGHT / SUBMARINE_SCALE;
      const pad = radius / SUBMARINE_SCALE;
      return pressure.collides(x, y, z, radius) ||
        (head > MODEL_DECK && localY < 15.85 && Math.abs(p.x) < 2.65 + pad && p.z > 7.7 - pad && p.z < 24.3 + pad) ||
        (head > 7.275 && localY < 7.725 && Math.abs(p.x) < 9 + pad && Math.abs(p.z - 18) < 1.7 + pad);
    },
    collides(x, y, z) {
      const p = toDeckLocal(x, z);
      if (hitsHull(p.x, y - mesh.position.y, p.z)) return true;
      return onPier(x, z) && x >= PIER_OUTLET - (PIER_OUTLET - PIER.x0) * gangwayProgress &&
        y < pierHeight(x) - .02 && y + BODY_HEIGHT > pierHeight(x) - GANGWAY_THICKNESS || this.obstructed(x, z, y, BODY_RADIUS);
    },
    pick(ray) {
      let best = null;
      if (ray.intersectPlane(rampPlane, hit) && onPier(hit.x, hit.z, .3) && (hit.x >= PIER_OUTLET || gangwayReady())) best = { t: hit.distanceTo(ray.origin), point: hit.clone(), site: 'submarine' };
      if (gangwayReady() && ray.intersectPlane(deckPlane, hit) && onDeck(hit.x, hit.z)) { const t = hit.distanceTo(ray.origin); if (!best || t < best.t) best = { t, point: hit.clone(), site: 'submarine' }; }
      return best;
    },
    spots: () => [board],
  };
}

export function createDive({ world, player, stage }) {
  const sub = world.submarine, mesh = sub.mesh, visited = new Set();
  let active = false, mode = 'manual', route = [], speed = 0, distance = 0, exitPending = false, message = '已靠港 · 舱门开启', lap = 0, patrolDistance = 0, patrolling = false, returnDistance = -1;
  const returnPoint = sampleReturn(0, {});
  const patrolPoint = samplePatrol(0, {}), entry = { ...patrolPoint };
  const samples = [];
  for (let z = -65; z <= 61; z += 6) for (const x of [-13, 0, 13]) samples.push([x * SUBMARINE_SCALE, z * SUBMARINE_SCALE]);
  installDeepSeaView(stage, () => active, world.oceanLife.deepGroup);
  function canSail(x, y, z, yaw) {
    if (x < -750 || x > HOME.x + .01 || z < HOME.z - .01 || z > 600 || y > HOME.y + .001 || y < HOME.y - MAX_DEPTH) return false;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const [lx, lz] of samples) {
      const px = x + lx * c + lz * s, pz = z - lx * s + lz * c;
      if (y - 13 * SUBMARINE_SCALE < seabedAt(px, pz) + 2) return false;
      if (px > HOME.x + 16 && px < PIER.x1 && Math.abs(pz - HOME.z) < PIER.width / 2 + .5 && y > pierHeight(px) - 18 * SUBMARINE_SCALE) return false;
    }
    return true;
  }
  const anchor = () => player.anchor(mesh.position.x, mesh.position.y + SUBMARINE_SCALE, mesh.position.z, mesh.rotation.y);
  function takeOver() { returnDistance = -1; route = []; mode = 'manual'; patrolling = false; exitPending = false; message = '手动航行'; }
  function leaveBasin() {
    // Reach the upper transit depth in open water. The metro crossing stays
    // below the rails; the boat surfaces at the berth after clearing them.
    const p = mesh.position, y = -18.5, z = Math.max(p.z, 260), x = Math.min(p.x, HOME.x - 55);
    return [{ x: p.x, y, z: p.z, yaw: mesh.rotation.y },
      { x: p.x, y, z, yaw: mesh.rotation.y }, { x, y, z, yaw: 0 }, { x, y: 0, z, yaw: 0 }];
  }
  function returnHome(leaving = false) {
    exitPending ||= leaving;
    if (mode === 'return') return;
    if (sub.docked()) { route = []; mode = 'manual'; patrolling = false; speed = 0; message = '已靠港 · 可以下艇'; return; }
    speed = 0; mode = 'return'; patrolling = false; message = '自动上浮返港';
    returnDistance = -1; sampleReturn(0, returnPoint);
    route = [...leaveBasin(), { x: RETURN_ENTRY.x, y: 0, z: 260 },
      { ...RETURN_ENTRY, yaw: undefined, stage: 'bridge-approach' },
      { ...RETURN_ENTRY, enterHarbor: true, stage: 'bridge-approach' },
      { ...HOME, yaw: 0, reverse: true, maxSpeed: 3, stage: 'docking' }];
  }
  function togglePatrol() {
    if (mode === 'patrol') { takeOver(); speed = 0; message = '巡视已暂停 · 保持当前深度'; return; }
    returnDistance = -1; exitPending = false; mode = 'patrol'; patrolling = false; speed = 0; patrolDistance = 0; message = '离港前往深海巡视';
    const p = mesh.position;
    route = p.x > PATROL_BOUNDS.x1 || p.z < 110 ? [...leaveBasin(),
      { x: entry.x, y: 0, z: entry.z }, { ...entry },
    ] : [{ x: p.x, y: entry.y, z: p.z, yaw: mesh.rotation.y },
      { x: entry.x, y: entry.y, z: entry.z }, { ...entry }];
  }
  function recoverRoute() {
    // Preserve both the command and deferred exit; recover through the open
    // harbor corridor instead of silently abandoning the requested action.
    const returning = mode === 'return', leaving = exitPending;
    mode = 'manual';
    if (returning) returnHome(leaving); else togglePatrol();
    message = '正在调整安全航线';
  }
  function update(dt, keys) {
    sub.crew.update(dt, active);
    if (!active) return; dt = Math.min(dt, .05);
    const p = mesh.position;
    const throttle = Number(keys.has('w') || keys.has('arrowup')) - Number(keys.has('s') || keys.has('arrowdown'));
    const vertical = Number(keys.has(' ')) - Number(keys.has('c'));
    const atBerth = sub.docked(), previousGangway = sub.gangwayProgress;
    const departing = mode === 'patrol' || mode === 'manual' && !exitPending && (throttle > 0 || vertical < 0);
    const extend = atBerth && mode !== 'return' && !departing;
    sub.updateGangway(dt, extend);
    // Complete stowage before handing control to either sailing path.
    if (atBerth && (extend || previousGangway > 0)) {
      speed = 0;
      if (!extend) message = '正在收回登艇甲板';
      else if (!sub.gangwayReady()) message = '正在展开登艇甲板';
      else if (previousGangway < 1) message = '已靠港 · 可以下艇';
      return;
    }
    if (patrolling && mode === 'patrol') {
      speed = Math.min(18, speed + 5 * dt);
      const step = speed * dt, next = patrolDistance + step;
      samplePatrol(next, patrolPoint);
      if (canSail(patrolPoint.x, patrolPoint.y, patrolPoint.z, patrolPoint.yaw)) {
        if (next >= PATROL_LENGTH) { lap++; message = '椭圆连续巡视 · 第 ' + (lap + 1) + ' 圈'; }
        patrolDistance = next % PATROL_LENGTH; distance += step;
        p.set(patrolPoint.x, patrolPoint.y, patrolPoint.z); mesh.rotation.y = patrolPoint.yaw;
      } else recoverRoute();
    } else if (returnDistance >= 0 && mode === 'return') {
      sampleReturn(returnDistance, returnPoint);
      const remaining = RETURN_LENGTH - returnDistance;
      const targetSpeed = Math.min(returnPoint.speed, Math.sqrt(2 * remaining));
      speed += clamp(targetSpeed - speed, -3 * dt, 3 * dt);
      const step = Math.min(remaining, Math.max(.02, speed) * dt);
      sampleReturn(returnDistance + step, returnPoint);
      if (canSail(returnPoint.x, returnPoint.y, returnPoint.z, returnPoint.yaw)) {
        returnDistance += step; distance += step;
        p.set(returnPoint.x, returnPoint.y, returnPoint.z); mesh.rotation.y = returnPoint.yaw;
        message = returnPoint.stage === 'bridge-crossing' ? '自动返港 · 斜穿桥洞' : '自动返港 · 缓慢转向调正身位';
        if (remaining <= step) { returnDistance = -1; speed = 0; }
      } else recoverRoute();
    } else if (route.length) {
      const target = route[0], dx = target.x - p.x, dz = target.z - p.z, horizontal = Math.hypot(dx, dz), dy = target.y - p.y;
      const yaw = target.yaw ?? (horizontal > .001 ? Math.atan2(dx, dz) : mesh.rotation.y);
      const delta = angle(yaw - mesh.rotation.y), nextYaw = mesh.rotation.y + clamp(delta, -.42 * dt, .42 * dt);
      if (Math.abs(delta) > .002) {
        speed = 0;
        message = mode === 'return' ? '返港航线 · 正在调整航向' : '前往巡视区 · 正在调整航向';
        if (canSail(p.x, p.y, p.z, nextYaw)) mesh.rotation.y = nextYaw;
        else recoverRoute();
      } else if (horizontal > .001 || Math.abs(dy) > .001) {
        const limit = target.maxSpeed ?? 18;
        const wanted = target.reverse ? Math.min(limit, Math.sqrt(6 * horizontal)) : limit;
        const magnitude = Math.abs(speed) + clamp(wanted - Math.abs(speed), -3 * dt, 5 * dt);
        speed = target.reverse ? -magnitude : magnitude;
        const step = Math.min(horizontal, Math.max(.02, magnitude) * dt);
        const x = p.x + (horizontal ? dx / horizontal * step : 0), z = p.z + (horizontal ? dz / horizontal * step : 0);
        const y = p.y + clamp(dy, -9 * dt, 9 * dt);
        message = mode === 'return' ? (target.reverse ? '自动返港 · 已对正泊位，低速靠泊' : dy > .01 ? '自动返港 · 正在上浮' : '自动返港 · 沿安全航道靠港')
          : (dy < -.01 ? '正在下潜至巡视深度' : '正在前往椭圆巡视航线');
        if (canSail(x, y, z, yaw)) { p.set(x, y, z); distance += step; mesh.rotation.y = yaw; }
        else recoverRoute();
      } else {
        p.set(target.x, target.y, target.z); mesh.rotation.y = yaw; route.shift(); speed = 0;
        if (target.enterHarbor) returnDistance = 0;
        if (!route.length && mode === 'return') { p.set(HOME.x, HOME.y, HOME.z); mesh.rotation.y = 0; mode = 'manual'; message = '已靠港 · 舱门开启'; }
        else if (!route.length && mode === 'patrol') {
          patrolling = true; patrolDistance = 0; message = '椭圆连续巡视 · 第 ' + (lap + 1) + ' 圈';
        }
      }
    } else {
      const turn = Number(keys.has('a') || keys.has('arrowleft')) - Number(keys.has('d') || keys.has('arrowright'));
      const target = throttle > 0 ? 18 : throttle < 0 ? -7 : 0; speed += clamp(target - speed, -5 * dt, 5 * dt);
      let yaw = mesh.rotation.y + turn * .38 * dt * (speed < -.1 ? -1 : 1);
      if (p.x > -180 && p.z < 220 && p.y > HOME.y - 18 && turn) { yaw = mesh.rotation.y; message = '先按 W 直线驶出港区，再转向'; }
      if (!canSail(p.x, p.y, p.z, yaw)) yaw = mesh.rotation.y;
      const x = p.x + Math.sin(yaw) * speed * dt, z = p.z + Math.cos(yaw) * speed * dt;
      const y = clamp(p.y + vertical * 9 * dt, HOME.y - MAX_DEPTH, HOME.y);
      if (canSail(x, p.y, z, yaw)) { p.set(x, p.y, z); distance += Math.abs(speed * dt); mesh.rotation.y = yaw; }
      else if (speed) { speed = 0; message = '接近领地边界或浅滩 · 请转向'; }
      if (canSail(p.x, y, p.z, mesh.rotation.y)) p.y = y;
      else if (vertical < 0) message = '距海床过近 · 请向西驶入深水区';
    }
    for (let i = 0; i < DEEP_LANDMARKS.length; i++) {
      const site = DEEP_LANDMARKS[i];
      if (p.y < -180 && Math.hypot(p.x - site.x, p.z - site.z) < 85) visited.add(i);
    }
    mesh.userData.wheelAngle = (mesh.userData.wheelAngle || 0) + speed * dt * .8; mesh.updateMatrixWorld(true); anchor();
  }
  return {
    start() { active = true; sub.crew.update(0, true); takeOver(); speed = 0; message = '已靠港 · 按 P 开始深海巡视'; anchor(); },
    stop() { if (!sub.gangwayReady()) { returnHome(true); return null; } active = false; sub.crew.update(0, false); route = []; speed = 0; mode = 'manual'; message = '已靠港 · 舱门开启'; exitPending = false; return { ...sub.board, heading: Math.PI / 2 }; },
    update, togglePatrol, returnHome, takeOver, canSail,
    pause() { takeOver(); speed = 0; message = '航行暂停 · 保持深度'; },
    releaseControls() { if (mode === 'manual') speed = 0; },
    get automatic() { return mode !== 'manual'; }, get readyToExit() { return exitPending && sub.gangwayReady(); },
    status: () => ({ x: mesh.position.x, z: mesh.position.z, depth: HOME.y - mesh.position.y, heading: mesh.rotation.y, speed, distance, maxDepth: MAX_DEPTH, crew: sub.crew.status(),
      mode, message, returnStage: mode !== 'return' ? 'idle' : returnDistance >= 0 ? returnPoint.stage : route[0]?.stage || 'approach', docked: sub.docked(), gangwayReady: sub.gangwayReady(), exitPending, visited: [...visited], lap, patrolling }),
  };
}
