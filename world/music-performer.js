// A faceted performer with articulated hands and two concert outfits.
import * as THREE from 'three';
import { facetedProfileGeometry } from './faceted-character.js';
import { MUSIC_FLOOR } from './music-hall.js';

const COLORS = {
  skin: 0xeab99a, skinShade: 0xc58770, blush: 0xb97162,
  hair: 0x392820, hairShade: 0x53392e, hairLight: 0x6e4c39,
  blue: 0x3c596d, blueLight: 0x698295, blueDark: 0x2d404e,
  ivory: 0xe8d9bf, red: 0xa3534d, gold: 0xcb9b63,
  skirt: 0x44414d, tights: 0x373139, shoe: 0x4e352f, sole: 0x242329,
  eye: 0x382820,
};

const PIANIST = { x: 25.1, z: 5.38, yaw: 0 };
const SHOULDER = [0.176, 1.067, 0.008];
const ELBOW = [0.242, 0.843, 0.221];
const WRIST = [0.315, 0.751, 0.386];
const FINGERS = [
  [-.021, .056], [0, .063], [.021, .057], [.04, .044],
];

export function createMusicPerformer() {
  const root = new THREE.Group();
  root.name = 'music-hall-pianist';
  root.position.set(PIANIST.x, 0, PIANIST.z);
  root.rotation.y = PIANIST.yaw;

  const parts = [];
  const part = (x, y, z, w, h, d, color, limb = 0, rx = 0, ry = 0, rz = 0) => {
    const detail = { x, y, z, w, h, d, color, limb, rx, ry, rz, shape: 'detail' };
    parts.push(detail);
    return detail;
  };
  const shaped = (shape, ...dimensions) => {
    const detail = part(...dimensions);
    detail.shape = shape;
    return detail;
  };
  const jointDirection = new THREE.Vector3(), forward = new THREE.Vector3(0, 0, 1);
  const jointOrientation = new THREE.Quaternion(), jointAngles = new THREE.Euler();
  const segment = (a, b, width, thickness, color, limb, shape = 'detail', overlap = 0) => {
    jointDirection.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const length = jointDirection.length();
    jointOrientation.setFromUnitVectors(forward, jointDirection.normalize());
    jointAngles.setFromQuaternion(jointOrientation);
    return shaped(shape, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2,
      width, thickness, length + overlap, color, limb, jointAngles.x, jointAngles.y, jointAngles.z);
  };

  // Narrow shoulders and a fitted waist give the jacket a tailored silhouette.
  shaped('jacket', 0, .895, 0, .356, .435, .241, COLORS.blue, 1);
  part(0, .924, .119, .099, .325, .018, COLORS.ivory, 1);
  shaped('taper', 0, 1.142, .007, .105, .114, .176, COLORS.skin, 1, -Math.PI / 2);
  part(0, 1.082, .087, .121, .056, .054, COLORS.ivory, 1);
  for (const side of [-1, 1]) {
    part(side * .046, 1.068, .119, .082, .041, .027, COLORS.ivory, 1, -.13, 0, side * .32);
    part(side * .069, 1.006, .124, .033, .153, .032, COLORS.blueLight, 1, -.05, 0, side * -.35);
    part(side * .031, 1.019, .147, .066, .033, .022, COLORS.red, 1, 0, 0, side * .28);
    part(side * .091, .794, .121, .068, .014, .023, COLORS.blueLight, 1, 0, side * .12, side * -.1);
  }
  part(0, 1.017, .157, .026, .036, .024, COLORS.red, 1);
  part(0, .942, .134, .016, .057, .012, COLORS.blueDark, 1);
  for (const y of [.887, .828, .773]) part(0, y, .133, .016, .017, .014, COLORS.gold, 1);

  // The pleats are modeled into the skirt surface. The seated cut lies across
  // the thighs, while the standing evening skirt falls below the knees.
  const skirt = shaped('pleats', 0, .581, .006, .399, .249, .32, COLORS.skirt, 1);
  skirt.dress = { y: .378, w: .502, h: .65, d: .357 };
  skirt.seated = { y: .559, z: .178, h: .177, d: .55 };
  const waistband = part(0, .693, .003, .302, .032, .245, COLORS.blueDark, 1);
  waistband.dress = { w: .312, d: .265 };
  for (const side of [-1, 1]) {
    const x = side * .103;
    const hipTag = side < 0 ? 23 : 24, kneeTag = side < 0 ? 25 : 26, footTag = side < 0 ? 21 : 22;
    segment([x, .56, .005], [x, .41, .34], .133, .123, COLORS.tights, hipTag, 'taper', .044);
    segment([x, .41, .34], [x, .12, .52], .103, .1, COLORS.tights, kneeTag, 'taper', .034);
    part(x, .048, .619, .12, .071, .216, COLORS.shoe, footTag);
    part(x, .014, .629, .127, .025, .239, COLORS.sole, footTag);
    part(x, .079, .62, .116, .018, .038, COLORS.shoe, footTag, .13);
    part(x + side * .038, .083, .615, .015, .014, .024, COLORS.gold, footTag);
  }
  for (const detail of parts) detail.costume = true;

  // Broad cheek and forehead planes taper into a small chin. The facial marks
  // sit close to the skin, with a low brow and a restrained, closed smile.
  shaped('face', 0, 1.403, .006, .304, .367, .302, COLORS.skin, 2);
  for (const side of [-1, 1]) {
    part(side * .151, 1.401, .019, .036, .067, .061, COLORS.skin, 2, 0, 0, side * -.13);
    part(side * .059, 1.472, .147, .048, .011, .007, COLORS.hair, 2, 0, side * .06, side * .09);
    part(side * .061, 1.438, .154, .051, .01, .009, COLORS.eye, 2, 0, side * .07, side * -.07);
    part(side * .057, 1.428, .157, .019, .019, .009, COLORS.eye, 2);
    part(side * .054, 1.434, .162, .006, .006, .004, COLORS.ivory, 2);
    part(side * .089, 1.393, .151, .025, .009, .008, COLORS.blush, 2, 0, side * .11);
  }
  part(0, 1.401, .159, .032, .035, .024, COLORS.skin, 2, -.34);
  part(0, 1.381, .162, .023, .007, .014, COLORS.skinShade, 2);
  part(0, 1.349, .149, .04, .007, .008, COLORS.blush, 2);
  part(.02, 1.351, .148, .011, .007, .008, COLORS.blush, 2, 0, 0, .25);

  // A swept fringe and a tied braid break up the outline even from the back.
  shaped('face', 0, 1.521, -.064, .32, .204, .235, COLORS.hair, 2);
  shaped('face', .008, 1.539, .02, .314, .143, .273, COLORS.hair, 2);
  part(-.061, 1.521, .138, .183, .059, .048, COLORS.hairShade, 2, -.12, -.075, .23);
  part(-.085, 1.495, .135, .141, .033, .047, COLORS.hair, 2, -.18, -.15, .38);
  part(.113, 1.498, .12, .069, .055, .057, COLORS.hairShade, 2, 0, .35, -.41);
  part(.142, 1.456, .065, .055, .084, .071, COLORS.hair, 2, -.11, .27, .11);
  part(-.139, 1.458, .065, .052, .082, .087, COLORS.hair, 2, -.14, -.25, -.16);
  part(.145, 1.479, .149, .035, .011, .012, COLORS.gold, 2, 0, .35, -.42);
  segment([.098, 1.473, -.116], [.169, 1.334, -.08], .12, .092, COLORS.hair, 9, 'taper', .042);
  for (let i = 0; i < 5; i++) {
    const x = .175 + .011 * i, y = 1.347 - .048 * i, z = -.086 + .023 * i;
    const width = .077 - .007 * i;
    const roll = i % 2 ? -.32 : .32;
    segment([x - .008, y + .028, z - .011], [x + .009, y - .028, z + .012],
      width, .071 - .006 * i, COLORS.hairShade, 9, 'taper', .015);
    part(x + .019, y, z + .013, .034 - .003 * i, .018, .026, COLORS.hairLight, 9, 0, 0, roll);
  }
  part(.229, 1.127, .029, .053, .023, .056, COLORS.red, 9, -.26, 0, .12);
  segment([.229, 1.127, .03], [.238, 1.063, .064], .05, .049, COLORS.hairShade, 9, 'taper');

  for (const side of [-1, 1]) {
    const upperTag = side < 0 ? 3 : 6, lowerTag = side < 0 ? 4 : 7, handTag = side < 0 ? 5 : 8;
    const shoulder = [side * SHOULDER[0], SHOULDER[1], SHOULDER[2]];
    const elbow = [side * ELBOW[0], ELBOW[1], ELBOW[2]];
    const wrist = [side * WRIST[0], WRIST[1], WRIST[2]];
    segment(shoulder, elbow, .13, .131, COLORS.blue, upperTag, 'taper', .066).costume = true;
    segment(elbow, wrist, .105, .096, COLORS.blue, lowerTag, 'taper', .038).costume = true;
    const cuff = wrist.map((value, axis) => THREE.MathUtils.lerp(value, elbow[axis], .20));
    segment(cuff, wrist, .081, .075, COLORS.ivory, lowerTag, 'taper', .006).costume = true;
    part(wrist[0] + side * .038, wrist[1] + .017, wrist[2] - .025, .011, .014, .014, COLORS.gold, lowerTag).costume = true;
    const palm = shaped('taper', wrist[0], wrist[1] - .012, wrist[2] + .032, .105, .047, .089, COLORS.skin, handTag, .05);
    palm.palm = true;
    palm.handSide = side < 0 ? 0 : 1;
    for (let f = 0; f < FINGERS.length; f++) {
      const [offset, length] = FINGERS[f];
      const fingerX = wrist[0] + side * offset;
      const start = [fingerX, wrist[1] - .014, wrist[2] + .064];
      const bend = [fingerX + side * offset * .06, start[1] - .013, start[2] + length * .61];
      const end = [bend[0], start[1] - .039, start[2] + length];
      const tag = (side < 0 ? 11 : 16) + f;
      for (const finger of [
        segment(start, bend, .018, .018, COLORS.skin, tag, 'detail', .008),
        segment(bend, end, .015, .016, COLORS.skin, tag, 'detail', .008),
      ]) { finger.grip = true; finger.finger = true; }
    }
    const thumbX = wrist[0] - side * .048;
    const thumb = segment([thumbX, wrist[1] - .012, wrist[2] + .024],
      [thumbX - side * .023, wrist[1] - .044, wrist[2] + .075], .023, .025, COLORS.skin, handTag);
    thumb.grip = true;
    thumb.finger = true;
    const stick = part(wrist[0], wrist[1] - .021, wrist[2] + .22, .016, .016, .46, 0xb08b59, handTag, .32);
    stick.drumstick = true;
    stick.stickHand = side < 0 ? 0 : 1;
  }

  // In the drumming pose, replace the open piano fingers with small curled
  // finger pads that sit across each moving stick, plus a thumb over the grip.
  for (let hand = 0; hand < 2; hand++) {
    for (let finger = 0; finger < 4; finger++) {
      const detail = part(0, 0, 0, finger === 3 ? .043 : .071, .021, .026, COLORS.skin);
      detail.dynamicGrip = true;
      detail.gripHand = hand;
      detail.gripFinger = finger;
    }
  }

  const geometries = {
    detail: new THREE.BoxGeometry(1, 1, 1),
    jacket: facetedProfileGeometry([
      [-.5, .79, -.46, .45], [-.29, .76, -.46, .39], [.28, 1, -.5, .5], [.5, .72, -.36, .37],
    ]),
    face: facetedProfileGeometry([
      [-.5, .49, -.25, .33], [-.28, .75, -.43, .45], [-.06, 1, -.5, .5],
      [.15, .97, -.49, .48], [.38, .82, -.42, .42], [.5, .6, -.3, .28],
    ]),
    taper: facetedProfileGeometry([
      [-.5, 1, -.5, .5], [.12, .9, -.46, .46], [.5, .69, -.37, .37],
    ]).rotateX(Math.PI / 2),
    pleats: facetedProfileGeometry([
      [-.5, 1, -.5, .5], [-.17, .94, -.5, .49], [.5, .72, -.39, .37],
    ], [
      [-.43, .39], [-.32, .48], [-.21, .42], [-.11, .50], [0, .44],
      [.11, .50], [.21, .42], [.32, .48], [.43, .39], [.5, .17], [.48, -.31],
      [.35, -.5], [-.35, -.5], [-.48, -.31], [-.5, .17],
    ]),
  };
  const material = new THREE.MeshLambertMaterial();
  const meshes = [];
  for (const [shape, geometry] of Object.entries(geometries)) {
    const instances = parts.filter(detail => detail.shape === shape);
    const mesh = new THREE.InstancedMesh(geometry, material, instances.length);
    mesh.name = 'pianist-voxel-' + shape;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.05, 0), 2.2);
    for (let slot = 0; slot < instances.length; slot++) {
      instances[slot].mesh = mesh;
      instances[slot].slot = slot;
    }
    meshes.push(mesh);
    root.add(mesh);
  }
  const dummy = new THREE.Object3D(), matrix = new THREE.Matrix4();
  const joints = Array.from({ length: 27 }, () => new THREE.Matrix4());
  const pivots = Array.from({ length: 27 }, () => new THREE.Vector3());
  const euler = new THREE.Euler(), translate = new THREE.Matrix4(), rotation = new THREE.Matrix4(), inverse = new THREE.Matrix4();
  const setPivot = (index, x, y, z) => pivots[index].set(x, y, z);
  setPivot(1, 0, 0.68, 0); setPivot(2, 0, 1.21, 0);
  for (const side of [-1, 1]) {
    const upper = side < 0 ? 3 : 6, lower = side < 0 ? 4 : 7, wristTag = side < 0 ? 5 : 8;
    setPivot(upper, side * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
    setPivot(lower, side * ELBOW[0], ELBOW[1], ELBOW[2]);
    setPivot(wristTag, side * WRIST[0], WRIST[1], WRIST[2]);
    setPivot(side < 0 ? 21 : 22, side * .103, .12, .52);
    setPivot(side < 0 ? 23 : 24, side * .103, .56, .005);
    setPivot(side < 0 ? 25 : 26, side * .103, .41, .34);
    for (let f = 0; f < FINGERS.length; f++) {
      setPivot((side < 0 ? 11 : 16) + f, side * (WRIST[0] + FINGERS[f][0]), WRIST[1] - .014, WRIST[2] + .064);
    }
  }
  setPivot(9, .098, 1.473, -.116);

  const chains = Array.from({ length: 27 }, () => null);
  chains[1] = [1]; chains[2] = [1, 2];
  chains[3] = [1, 3]; chains[4] = [1, 3, 4]; chains[5] = [1, 3, 4, 5];
  chains[6] = [1, 6]; chains[7] = [1, 6, 7]; chains[8] = [1, 6, 7, 8];
  chains[9] = [1, 2, 9];
  for (let f = 0; f < FINGERS.length; f++) {
    chains[11 + f] = [1, 3, 4, 5, 11 + f];
    chains[16 + f] = [1, 6, 7, 8, 16 + f];
  }
  chains[21] = [23, 25, 21]; chains[22] = [24, 26, 22];
  chains[23] = [23]; chains[24] = [24]; chains[25] = [23, 25]; chains[26] = [24, 26];
  const dressPalette = {
    [COLORS.blue]: 0x3d2b38, [COLORS.blueLight]: 0x644859, [COLORS.blueDark]: 0x30232d,
    [COLORS.ivory]: 0xcba4a2, [COLORS.red]: 0x815968, [COLORS.gold]: 0xb48d60,
    [COLORS.skirt]: 0x352733, [COLORS.tights]: 0x2b252d, [COLORS.shoe]: 0x33272c,
  };
  const color = new THREE.Color();
  for (const p of parts) {
    p.chain = chains[p.limb];
    p.uniformColor = new THREE.Color(p.color);
    p.dressColor = new THREE.Color(dressPalette[p.color] ?? p.color);
    p.mesh.setColorAt(p.slot, p.uniformColor);
  }
  for (const mesh of meshes) mesh.instanceColor.needsUpdate = true;

  let phase = 0, state = 'piano', stateTime = 0, outfit = 0, lastOutfit = -1;
  const pianoX = PIANIST.x, drumX = 25.1, homeZ = PIANIST.z, drumZ = 11.45, aisleX = 27.8;
  const drumTargets = [
    new THREE.Vector3(-0.7, 0.776, 0.8),
    new THREE.Vector3(0.48, 0.956, 0.95),
  ];
  const cymbalTargets = [
    new THREE.Vector3(-0.7, 1.34, 0.87),
    new THREE.Vector3(0.7, 1.28, 0.85),
  ];
  const handGrips = [new THREE.Vector3(), new THREE.Vector3()];
  const gripTargets = [new THREE.Vector3(), new THREE.Vector3()];
  const gripDirections = [new THREE.Vector3(), new THREE.Vector3()];
  const gripAcross = [new THREE.Vector3(), new THREE.Vector3()];
  const gripUps = [new THREE.Vector3(), new THREE.Vector3()];
  const gripBases = [new THREE.Matrix4(), new THREE.Matrix4()];
  const stickForward = new THREE.Vector3(0, 0, 1);
  const cymbalHits = [0, 0];
  const gripOffsets = [.035, .065, .092, .055];
  const feet = [21, 22].map(tag => parts.filter(part => part.limb === tag));
  const soles = feet.map(foot => foot.find(part => part.color === COLORS.sole));
  const routeToDrums = [
    { x: aisleX, z: homeZ, yaw: Math.PI / 2 },
    { x: aisleX, z: drumZ, yaw: 0 },
    { x: drumX, z: drumZ, yaw: -Math.PI / 2 },
  ];
  const routeToPiano = [
    { x: aisleX, z: drumZ, yaw: Math.PI / 2 },
    { x: aisleX, z: homeZ, yaw: -Math.PI },
    { x: pianoX, z: homeZ, yaw: -Math.PI / 2 },
  ];
  const clamp01 = value => Math.max(0, Math.min(1, value));
  const smooth = value => { const t = clamp01(value); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const mixAngle = (a, b, t) => {
    const delta = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    return a + delta * t;
  };
  function routePose(start, startYaw, points, progress) {
    const segments = [];
    let total = 0, from = start;
    for (const point of points) {
      const length = Math.hypot(point.x - from.x, point.z - from.z);
      segments.push({ from, to: point, length }); total += length; from = point;
    }
    let distance = clamp01(progress) * total, previousYaw = startYaw;
    for (const segment of segments) {
      const u = segment.length ? Math.min(1, distance / segment.length) : 1;
      if (distance <= segment.length) {
        const turn = smooth(clamp01(u / 0.22));
        return {
          x: mix(segment.from.x, segment.to.x, smooth(u)),
          z: mix(segment.from.z, segment.to.z, smooth(u)),
          yaw: mixAngle(previousYaw, segment.to.yaw, turn),
        };
      }
      distance -= segment.length;
      previousYaw = segment.to.yaw;
    }
    const last = points[points.length - 1];
    return { x: last.x, z: last.z, yaw: last.yaw };
  }
  function duration(name) {
    switch (name) {
      case 'piano': case 'drums': return 60;
      case 'standPiano': case 'sitDrums': case 'standDrums': case 'sitPiano': return 0.65;
      case 'turnToDrums': case 'faceDrums': return 0.5;
      case 'walkToDrums': case 'walkToPiano': return 5.8;
      case 'changeToDress': case 'changeToUniform': return 2.4;
      default: return 60;
    }
  }
  function next(name) {
    switch (name) {
      case 'piano': return 'standPiano';
      case 'standPiano': return 'turnToDrums';
      case 'turnToDrums': return 'walkToDrums';
      case 'walkToDrums': return 'faceDrums';
      case 'faceDrums': return 'sitDrums';
      case 'sitDrums': return 'changeToDress';
      case 'changeToDress': return 'drums';
      case 'drums': return 'standDrums';
      case 'standDrums': return 'walkToPiano';
      case 'walkToPiano': return 'sitPiano';
      case 'sitPiano': return 'changeToUniform';
      case 'changeToUniform': return 'piano';
      default: return 'piano';
    }
  }
  function pivotMatrix(out, pivot, rx, ry = 0, rz = 0) {
    translate.makeTranslation(pivot.x, pivot.y, pivot.z);
    euler.set(rx, ry, rz);
    rotation.makeRotationFromEuler(euler);
    inverse.makeTranslation(-pivot.x, -pivot.y, -pivot.z);
    out.copy(translate).multiply(rotation).multiply(inverse);
  }
  function soleBottom(sole) {
    sole.mesh.getMatrixAt(sole.slot, matrix);
    const e = matrix.elements;
    return e[13] - .5 * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9]));
  }
  function update(dt) {
    phase += dt; stateTime += dt;
    let hops = 0;
    while (stateTime >= duration(state) && hops++ < 24) {
      stateTime -= duration(state); state = next(state);
    }
    const t = stateTime / duration(state);
    const walking = state === 'walkToDrums' || state === 'walkToPiano';
    cymbalHits[0] = cymbalHits[1] = 0;
    let walkBlend = 0, restBlend = 0, drumMode = state === 'drums', yaw = PIANIST.yaw;
    root.position.z = homeZ; root.position.y = 0;
    switch (state) {
      case 'standPiano':
        walkBlend = smooth(t); restBlend = walkBlend; root.position.x = pianoX; break;
      case 'turnToDrums':
        walkBlend = restBlend = 1; yaw = mixAngle(PIANIST.yaw, Math.PI / 2, smooth(t)); root.position.x = pianoX; break;
      case 'walkToDrums':
        {
          walkBlend = restBlend = 1;
          const pose = routePose({ x: pianoX, z: homeZ }, Math.PI / 2, routeToDrums, t);
          root.position.x = pose.x; root.position.z = pose.z; yaw = pose.yaw;
        }
        break;
      case 'faceDrums':
        walkBlend = restBlend = 1; yaw = mixAngle(-Math.PI / 2, -Math.PI, smooth(t)); root.position.x = drumX; root.position.z = drumZ; break;
      case 'sitDrums':
        walkBlend = restBlend = 1 - smooth(t); yaw = -Math.PI; root.position.x = drumX; root.position.z = drumZ; break;
      case 'changeToDress':
        outfit = smooth(t); restBlend = 1; root.position.x = drumX; root.position.z = drumZ; yaw = -Math.PI; break;
      case 'drums':
        outfit = 1; root.position.x = drumX; root.position.z = drumZ; yaw = -Math.PI; break;
      case 'standDrums':
        outfit = 1; walkBlend = restBlend = smooth(t); root.position.x = drumX; root.position.z = drumZ; yaw = -Math.PI; break;
      case 'walkToPiano':
        {
          outfit = 1; walkBlend = restBlend = 1;
          const pose = routePose({ x: drumX, z: drumZ }, -Math.PI, routeToPiano, t);
          root.position.x = pose.x; root.position.z = pose.z; yaw = pose.yaw;
        }
        break;
      case 'sitPiano':
        outfit = 1; walkBlend = restBlend = 1 - smooth(t); root.position.x = pianoX; root.position.z = homeZ; yaw = mixAngle(-Math.PI / 2, PIANIST.yaw, smooth(t)); break;
      case 'changeToUniform':
        outfit = 1 - smooth(t); restBlend = 1; root.position.x = pianoX; root.position.z = homeZ; yaw = PIANIST.yaw; break;
      default:
        outfit = 0; root.position.x = pianoX; root.position.z = homeZ; yaw = PIANIST.yaw; break;
    }
    const atDrums = ['sitDrums', 'changeToDress', 'drums', 'standDrums'].includes(state);
    const seatLift = (atDrums ? .083 : 0) * (1 - walkBlend);
    root.position.y = MUSIC_FLOOR + .048 + seatLift + 0.16 * walkBlend + (walking ? 0.025 * (1 - Math.cos(phase * 14.6)) : 0);
    root.rotation.y = yaw;
    // Keep the hem folded until the performer clears either seat on departure,
    // and gather it before approaching a seat on the return route.
    const seatDistance = Math.min(Math.hypot(root.position.x - pianoX, root.position.z - homeZ),
      Math.hypot(root.position.x - drumX, root.position.z - drumZ));
    const clothSeated = Math.max(1 - walkBlend, 1 - smooth((seatDistance - .9) / .3));
    pivotMatrix(joints[1], pivots[1], (walking ? 0.045 : 0.018) * Math.sin(phase * 1.15));
    pivotMatrix(joints[2], pivots[2], 0.11 + 0.025 * Math.sin(phase * 1.7), 0.025 * Math.sin(phase * 0.8));
    for (let side = -1; side <= 1; side += 2) {
      const upper = side < 0 ? 3 : 6, lower = side < 0 ? 4 : 7, wristTag = side < 0 ? 5 : 8;
      const offset = side < 0 ? 0 : Math.PI;
      let upperAngle = 0.018 * Math.sin(phase * 2.2 + offset), elbowAngle = 0.055 * Math.sin(phase * 6.1 + offset);
      let wristAngle = 0.08 * Math.sin(phase * 8.2 + offset), upperYaw = 0;
      if (drumMode) {
        const strike = Math.max(0, Math.sin(phase * 5.2 + offset));
        const cymbalWave = Math.max(0, Math.sin(phase * 0.78 + (side < 0 ? 0 : Math.PI)));
        const cymbal = Math.pow(cymbalWave, 7);
        cymbalHits[side < 0 ? 0 : 1] = cymbal;
        upperAngle = mix(-0.78 + 0.3 * strike, -1.48 + 0.24 * strike, cymbal);
        elbowAngle = mix(-0.4 + 0.22 * strike, -0.62 + 0.18 * strike, cymbal);
        upperYaw = side * mix(0.05, 0.72, cymbal);
        wristAngle = 0.1 * Math.sin(phase * 8.4 + offset) + cymbal * (0.08 + 0.13 * strike);
      } else if (walking) {
        // Arms swing opposite the legs instead of staying held out in front.
        const gait = Math.sin(phase * 7.3 + (side < 0 ? Math.PI : 0));
        upperAngle = 0.48 + 0.34 * gait;
        elbowAngle = -0.12 + 0.2 * Math.max(0, -gait);
        wristAngle = 0.08 * Math.sin(phase * 7.3 + (side < 0 ? Math.PI : 0.7));
      } else if (restBlend > 0) {
        upperAngle += 0.76 * restBlend + 0.12 * restBlend * Math.sin(phase * 6 + offset);
        elbowAngle -= 0.25 * restBlend;
        wristAngle *= 1 - restBlend;
      }
      pivotMatrix(joints[upper], pivots[upper], upperAngle, upperYaw, side * 0.012 * Math.sin(phase * 1.4));
      pivotMatrix(joints[lower], pivots[lower], elbowAngle);
      pivotMatrix(joints[wristTag], pivots[wristTag], wristAngle);
      for (let f = 0; f < FINGERS.length; f++) {
        const tag = (side < 0 ? 11 : 16) + f;
        const fingerAngle = drumMode
          ? 0.38 + 0.1 * Math.sin(phase * 8 + f * 0.8 + offset)
          : walking ? 0.06 * Math.sin(phase * 7.3 + f * 0.4 + offset)
            : 0.13 * Math.sin(phase * 8.8 + f * 0.82 + offset);
        pivotMatrix(joints[tag], pivots[tag], fingerAngle);
      }
      const footTag = side < 0 ? 21 : 22;
      const hipTag = side < 0 ? 23 : 24, kneeTag = side < 0 ? 25 : 26;
      const step = Math.sin(phase * 7.3 + (side > 0 ? Math.PI : 0));
      const hipAngle = walkBlend * (1.15 + step * 0.43);
      const kneeAngle = walkBlend * (-0.61 + Math.max(0, step) * 0.82);
      const footAngle = walkBlend * (-0.54 - step * 0.31) + (drumMode ? (side < 0 ? 0.15 : 0.2) * Math.sin(phase * (side < 0 ? 5.9 : 7.4) + offset) : state === 'piano' && side > 0 ? 0.035 * Math.sin(phase * 2.1) : 0);
      pivotMatrix(joints[hipTag], pivots[hipTag], hipAngle);
      pivotMatrix(joints[kneeTag], pivots[kneeTag], kneeAngle);
      pivotMatrix(joints[footTag], pivots[footTag], footAngle);
    }
    const braidSway = walking ? .065 : .022;
    pivotMatrix(joints[9], pivots[9], braidSway * Math.sin(phase * 2.1), braidSway * Math.sin(phase * 1.7));
    if (Math.abs(outfit - lastOutfit) > 0.0005) {
      for (const p of parts) {
        if (!p.costume) continue;
        color.copy(p.uniformColor).lerp(p.dressColor, outfit);
        p.mesh.setColorAt(p.slot, color);
      }
      for (const mesh of meshes) mesh.instanceColor.needsUpdate = true;
      lastOutfit = outfit;
    }
    for (const p of parts) {
      const { dress, seated, mesh, slot } = p;
      const blend = p.costume ? outfit : 0;
      dummy.position.set(mix(p.x, dress?.x ?? p.x, blend), mix(p.y, dress?.y ?? p.y, blend), mix(p.z, dress?.z ?? p.z, blend));
      if (walking && (p.limb === 21 || p.limb === 22)) {
        const footPhase = phase * 7.3 + (p.limb === 22 ? Math.PI : 0);
        dummy.position.y += Math.max(0, Math.sin(footPhase)) * 0.065;
      }
      if (drumMode && p.grip) dummy.position.y += 0.035;
      dummy.scale.set(mix(p.w, dress?.w ?? p.w, blend), mix(p.h, dress?.h ?? p.h, blend), mix(p.d, dress?.d ?? p.d, blend));
      if (seated) {
        dummy.position.y = mix(dummy.position.y, seated.y, clothSeated);
        dummy.position.z = mix(dummy.position.z, seated.z, clothSeated);
        dummy.scale.y = mix(dummy.scale.y, seated.h, clothSeated);
        dummy.scale.z = mix(dummy.scale.z, seated.d, clothSeated);
      }
      if (p.drumstick && !drumMode) dummy.scale.set(0, 0, 0);
      if (drumMode && p.finger) dummy.scale.set(0, 0, 0);
      dummy.rotation.set(p.rx, p.ry, p.rz);
      if (p.drumstick && drumMode) dummy.rotation.x = mix(0.32, 0.08, cymbalHits[p.stickHand] || 0);
      dummy.updateMatrix();
      matrix.copy(dummy.matrix);
      if (p.chain) for (let j = p.chain.length - 1; j >= 0; j--) matrix.premultiply(joints[p.chain[j]]);
      if (p.palm) handGrips[p.handSide].setFromMatrixPosition(matrix);
      if (p.dynamicGrip) {
        if (!drumMode) {
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(slot, dummy.matrix);
          continue;
        }
        const side = p.gripHand;
        const target = gripTargets[side].copy(drumTargets[side]).lerp(cymbalTargets[side], cymbalHits[side]);
        const grip = handGrips[side];
        const direction = gripDirections[side].copy(target).sub(grip).normalize();
        const across = gripAcross[side].set(direction.z, 0, -direction.x).normalize();
        const up = gripUps[side].crossVectors(direction, across).normalize();
        const along = gripOffsets[p.gripFinger];
        const acrossOffset = p.gripFinger === 3 ? .022 : 0;
        const upOffset = p.gripFinger === 3 ? .022 : .01;
        dummy.position.copy(grip).addScaledVector(direction, along)
          .addScaledVector(across, acrossOffset).addScaledVector(up, upOffset);
        dummy.quaternion.setFromRotationMatrix(gripBases[side].makeBasis(across, up, direction));
        dummy.updateMatrix();
        mesh.setMatrixAt(slot, dummy.matrix);
        continue;
      }
      if (p.drumstick && drumMode) {
        const side = p.stickHand;
        const target = gripTargets[side].copy(drumTargets[side]).lerp(cymbalTargets[side], cymbalHits[side]);
        const grip = handGrips[side];
        const direction = gripDirections[side].copy(target).sub(grip);
        const stickLength = direction.length();
        dummy.position.copy(grip).add(target).multiplyScalar(0.5);
        dummy.scale.set(0.016, 0.016, stickLength);
        dummy.rotation.set(0, 0, 0);
        dummy.quaternion.setFromUnitVectors(stickForward, direction.normalize());
        dummy.updateMatrix();
        mesh.setMatrixAt(slot, dummy.matrix);
        continue;
      }
      mesh.setMatrixAt(slot, matrix);
    }
    // Ground the complete pose from the transformed soles, including gait
    // and pedal rotation. Bounds include the rug rather than world y=0.
    const leftBottom = soleBottom(soles[0]), rightBottom = soleBottom(soles[1]);
    if (walkBlend > 0) root.position.y = Math.max(root.position.y, MUSIC_FLOOR - Math.min(leftBottom, rightBottom));
    // While seated, lift both shoe assemblies together without moving the hip.
    const contact = MUSIC_FLOOR + (drumMode ? .025 : 0);
    for (let i = 0; i < feet.length; i++) {
      const needed = contact - root.position.y - (i === 0 ? leftBottom : rightBottom);
      const lift = walkBlend > 0 ? Math.max(0, needed) : needed;
      if (lift) for (const { mesh, slot } of feet[i]) {
        mesh.getMatrixAt(slot, matrix);
        matrix.elements[13] += lift;
        mesh.setMatrixAt(slot, matrix);
      }
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { group: root, update };
}
