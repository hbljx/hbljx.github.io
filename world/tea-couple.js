import * as THREE from 'three';
import { registerActor } from '@engine/world/actor-collision.js';
import { facetedProfileGeometry } from './faceted-character.js';

const FLOOR = 11;
const TABLE = { x: -11, z: -1.5 };
const MALE_SEAT = { x: -11, z: .45 };
const FEMALE_SEAT = { x: -11, z: -3.45 };
const KETTLE_SPOT = { x: -11.3, z: -.4 };
const MALE_TO_KETTLE = { points: [MALE_SEAT, { x: -11, z: -.32 }, { x: -11.3, z: -.32 }, KETTLE_SPOT], length: 0 };
const MALE_FROM_KETTLE = { points: [...MALE_TO_KETTLE.points].reverse(), length: 0 };
const MALE_TO_MEET = { points: [MALE_SEAT, { x: -11, z: -.35 }, { x: -13.1, z: -.35 }, { x: -14.65, z: -.35 }, { x: -14.65, z: -1.5 }, { x: -15.25, z: -1.5 }], length: 0 };
const FEMALE_TO_MEET = { points: [FEMALE_SEAT, { x: -11, z: -2.65 }, { x: -13.1, z: -2.65 }, { x: -14.65, z: -2.65 }, { x: -14.65, z: -1.5 }, { x: -14.55, z: -1.5 }], length: 0 };
const MALE_FROM_MEET = { points: [...MALE_TO_MEET.points].reverse(), length: 0 };
const FEMALE_FROM_MEET = { points: [...FEMALE_TO_MEET.points].reverse(), length: 0 };
const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const actionBlend = (time, start, end, fade = .5) => smooth((time - start) / fade) * (1 - smooth((time - (end - fade)) / fade));

function routeLength(route) {
  for (let i = 1; i < route.points.length; i++) route.length += Math.hypot(route.points[i].x - route.points[i - 1].x, route.points[i].z - route.points[i - 1].z);
  return route;
}

const section = [
  [-.38, .5], [.38, .5], [.5, .325], [.5, -.325],
  [.38, -.5], [-.38, -.5], [-.5, -.325], [-.5, .325],
];

// The jaw, shoulders and fabric each have their own set of flat planes.
const characterGeometry = {
  trim: new THREE.BoxGeometry(1, 1, 1),
  face: facetedProfileGeometry([
    [-.5, .6, -.39, .31], [-.34, .84, -.43, .43], [-.06, 1, -.5, .5],
    [.31, .96, -.505, .475], [.5, .72, -.43, .35],
  ], section),
  jacket: facetedProfileGeometry([
    [-.5, .9, -.44, .44], [-.27, .86, -.44, .44], [.19, 1, -.5, .5],
    [.37, .98, -.47, .47], [.5, .66, -.36, .36],
  ], section),
  taper: facetedProfileGeometry([
    [-.5, .94, -.46, .46], [-.36, 1, -.5, .5], [.35, .76, -.38, .38], [.5, .64, -.32, .32],
  ], section),
};
const characterMaterial = new THREE.MeshLambertMaterial();

function makePerson(scene, nav, woman) {
  const colors = woman ? {
    skin: 0xe7b392, skinShade: 0xcf9275, hair: 0x4b3229, hairHi: 0x694939,
    jacket: 0x9e5847, seam: 0x824538, accent: 0xc78469, shirt: 0xe3d6ba,
    trousers: 0x596052, waist: 0x4a5146, shoes: 0x634537, sole: 0x34302e,
    eye: 0x302723, lip: 0x995952, pin: 0xc59f60,
  } : {
    skin: 0xd7a381, skinShade: 0xbd8064, hair: 0x302b29, hairHi: 0x4b4139,
    jacket: 0x3e5a6c, seam: 0x304656, accent: 0x658092, shirt: 0xd4c3a2,
    trousers: 0x393c43, waist: 0x2c3037, shoes: 0x473a32, sole: 0x262626,
    eye: 0x2b2929, lip: 0x8e554c, pin: 0xaf976d,
  };
  const parts = [], groups = new Map();
  const add = (x, y, z, w, h, d, color, group = 'body', shape = 'trim', roll = 0, pitch = 0) => {
    const part = { x, y, z, w, h, d, color, group, roll, pitch };
    parts.push(part);
    if (!groups.has(shape)) groups.set(shape, []);
    groups.get(shape).push(part);
    return part;
  };
  const moving = (color, shape = 'taper') => add(0, 0, 0, 0, 0, 0, color, 'moving', shape);
  const head = (x, y, z, w, h, d, color, shape, roll, pitch) =>
    add(x, y, z, w, h, d, color, 'head', shape, roll, pitch);

  const shoulder = woman ? .177 : .202;
  const topWidth = woman ? .385 : .437;
  add(0, 1.09, 0, topWidth, .55, .277, colors.jacket, 'body', 'jacket');
  add(0, 1.292, .121, woman ? .116 : .119, .132, .028, colors.shirt);
  add(0, 1.397, -.003, .112, .157, .116, colors.skin, 'body', 'taper');
  add(0, .807, -.005, woman ? .360 : .370, .133, .238, colors.waist, 'body', 'jacket');
  add(0, .872, .118, .273, .029, .014, colors.seam);

  if (woman) {
    // A fine cardigan placket and buttons over a light top.
    add(0, 1.063, .136, .027, .249, .011, colors.seam);
    for (const y of [.942, 1.004, 1.066, 1.128, 1.19]) {
      add(.006, y, .145, .013, .012, .009, colors.pin);
    }
    add(-.070, 1.277, .137, .027, .112, .017, colors.accent, 'body', 'trim', -.37);
    add(.070, 1.277, .137, .027, .112, .017, colors.accent, 'body', 'trim', .37);
  } else {
    // Open shirt-jacket and one patch pocket with a stitched opening.
    add(0, 1.10, .130, .070, .348, .025, colors.shirt, 'body', 'taper');
    add(-.074, 1.284, .134, .052, .121, .018, colors.accent, 'body', 'taper', -.45);
    add(.074, 1.284, .134, .052, .121, .018, colors.accent, 'body', 'taper', .45);
    add(-.044, 1.06, .140, .016, .264, .012, colors.seam);
    add(.044, 1.06, .140, .016, .264, .012, colors.seam);
    add(.128, 1.139, .136, .064, .062, .017, colors.seam);
    add(.128, 1.167, .149, .068, .010, .012, colors.accent);
  }

  const faceY = woman ? 1.575 : 1.590;
  const faceW = woman ? .251 : .269;
  head(0, faceY, .009, faceW, woman ? .267 : .282, .248, colors.skin, 'face');
  for (const side of [-1, 1]) {
    head(side * (faceW * .495), faceY - .015, -.023, .039, .061, .037, colors.skin, 'taper');
    head(side * .051, faceY + .026, .134, .040, .016, .009, 0xeae0cf);
    head(side * .051, faceY + .026, .141, .018, .016, .007, colors.eye);
    head(side * .052, faceY + .035, .139, .045, .009, .009, colors.eye, 'trim', side * .08);
    head(side * .052, faceY + .066, .134, .044, .010, .011, colors.hair, 'trim', side * .14);
  }
  head(0, faceY - .013, .142, .030, .051, .030, colors.skin, 'taper', 0, .15);
  head(0, faceY - .036, .152, .034, .017, .024, colors.skinShade, 'taper');
  add(0, faceY - .080, .127, woman ? .057 : .052, .008, .010, colors.lip, 'mouth');

  if (woman) {
    // Jaw-length bob, tucked behind the ear on the clip side.
    head(0, 1.564, -.090, .288, .273, .173, colors.hair, 'jacket');
    head(0, 1.681, -.003, .291, .133, .286, colors.hair, 'taper', -.022, -.34);
    head(-.113, 1.576, .031, .060, .201, .120, colors.hair, 'face', -.055);
    head(.119, 1.601, .015, .060, .158, .139, colors.hair, 'face', .08);
    head(-.055, 1.671, .102, .170, .052, .067, colors.hairHi, 'taper', .24);
    head(.089, 1.676, .094, .103, .042, .077, colors.hair, 'taper', -.39);
    head(.118, 1.646, .083, .048, .008, .010, colors.pin, 'trim', -.37);
    head(.128, 1.526, -.008, .014, .024, .014, colors.pin, 'taper');
  } else {
    // Short hair with a low nape and a broad side-swept front.
    head(0, 1.628, -.091, .280, .188, .169, colors.hair, 'face');
    head(0, 1.698, .002, .296, .122, .284, colors.hair, 'taper', .045, -.30);
    head(-.123, 1.626, -.032, .046, .091, .120, colors.hair, 'taper', -.06);
    head(.123, 1.632, -.036, .048, .088, .128, colors.hair, 'taper', .06);
    head(-.039, 1.696, .108, .205, .049, .068, colors.hair, 'taper', .17);
    head(-.028, 1.713, .134, .140, .016, .012, colors.hairHi, 'trim', .17);
  }

  const arms = [-1, 1].map(side => ({
    side, upper: moving(colors.jacket), lower: moving(colors.jacket), cuff: moving(colors.seam),
    hand: moving(colors.skin), thumb: moving(colors.skinShade),
  }));
  const legs = [-1, 1].map(side => ({
    side, upper: moving(colors.trousers), lower: moving(colors.trousers),
    shoe: moving(colors.shoes), sole: moving(colors.sole), vamp: moving(woman ? 0x825c45 : 0x534237, 'trim'),
  }));

  const root = new THREE.Group(), meshes = [];
  root.name = woman ? 'tea-room-woman' : 'tea-room-man';
  const name = woman ? 'tea-couple-woman' : 'tea-couple-man';
  const tint = new THREE.Color();
  for (const [shape, batch] of groups) {
    const mesh = new THREE.InstancedMesh(characterGeometry[shape], characterMaterial, batch.length);
    mesh.name = shape === 'jacket' ? name : `${name}-${shape}`;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // The bound covers standing, reaching and sitting without recomputing it per frame.
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .94, 0), 1.5);
    batch.forEach((part, index) => {
      part.mesh = mesh;
      part.index = index;
      mesh.setColorAt(index, tint.setHex(part.color));
    });
    meshes.push(mesh);
    root.add(mesh);
  }
  scene.add(root);
  const dummy = new THREE.Object3D(), matrix = new THREE.Matrix4(), bodyMatrix = new THREE.Matrix4(), headMatrix = new THREE.Matrix4();
  const bodyOffset = new THREE.Matrix4(), bodyRotationMatrix = new THREE.Matrix4(), bodyUndo = new THREE.Matrix4();
  const headOffset = new THREE.Matrix4(), headRotationMatrix = new THREE.Matrix4(), headUndo = new THREE.Matrix4();
  const bodyRotation = new THREE.Euler(), headRotation = new THREE.Euler(), bodyQuat = new THREE.Quaternion(), headQuat = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0), direction = new THREE.Vector3();
  const start = new THREE.Vector3(), end = new THREE.Vector3();
  const person = {
    woman, parts, arms, legs, root, meshes, dummy, matrix, bodyMatrix, headMatrix, shoulder, faceY,
    bodyRotation, headRotation, bodyQuat, headQuat, bodyOffset, bodyRotationMatrix, bodyUndo,
    headOffset, headRotationMatrix, headUndo, up, direction, start, end,
    x: woman ? FEMALE_SEAT.x : MALE_SEAT.x, z: woman ? FEMALE_SEAT.z : MALE_SEAT.z,
    yaw: woman ? 0 : Math.PI, seatBlend: 1, mode: 'chat', wristL: { x: -.34, y: 1.08, z: .78 },
    wristR: { x: .34, y: 1.08, z: .78 }, headYaw: 0, headPitch: 0, lean: 0, gait: 0,
  };
  person.collider = { x: person.x, y: FLOOR, z: person.z };
  registerActor(nav, person.collider, .25, 1.88);
  return person;
}

function positionPath(person, route, progress) {
  const distance = Math.max(0, Math.min(1, progress)) * route.length;
  let travelled = 0;
  for (let i = 1; i < route.points.length; i++) {
    const a = route.points[i - 1], b = route.points[i], length = Math.hypot(b.x - a.x, b.z - a.z);
    if (distance <= travelled + length || i === route.points.length - 1) {
      const t = smooth(length ? (distance - travelled) / length : 1);
      person.x = a.x + (b.x - a.x) * t; person.z = a.z + (b.z - a.z) * t;
      person.yaw = Math.atan2(b.x - a.x, b.z - a.z);
      return;
    }
    travelled += length;
  }
}

function turnToward(person, yaw, amount) {
  const difference = Math.atan2(Math.sin(yaw - person.yaw), Math.cos(yaw - person.yaw));
  person.yaw += difference * smooth(amount);
}

function applyPerson(person, clock, gesture) {
  const { parts, arms, legs, dummy, bodyMatrix, headMatrix, bodyRotation, headRotation, bodyQuat, headQuat } = person;
  const seated = person.seatBlend;
  const breath = Math.sin(clock * 1.45 + (person.woman ? 1.3 : 0)) * .004;
  bodyRotation.set(person.lean, 0, Math.sin(clock * .7 + (person.woman ? .8 : 0)) * .009);
  bodyQuat.setFromEuler(bodyRotation);
  person.bodyOffset.makeTranslation(0, -.145 * seated + breath, 0);
  person.bodyRotationMatrix.makeRotationFromQuaternion(bodyQuat);
  person.bodyUndo.makeTranslation(0, 1.08, 0);
  bodyMatrix.copy(person.bodyOffset).multiply(person.bodyUndo).multiply(person.bodyRotationMatrix);
  person.bodyUndo.makeTranslation(0, -1.08, 0); bodyMatrix.multiply(person.bodyUndo);
  headRotation.set(person.headPitch, person.headYaw, Math.sin(clock * 1.1 + (person.woman ? .5 : 0)) * .009);
  headQuat.setFromEuler(headRotation);
  person.headOffset.makeTranslation(0, person.faceY, 0);
  person.headRotationMatrix.makeRotationFromQuaternion(headQuat);
  person.headUndo.makeTranslation(0, -person.faceY, 0);
  headMatrix.copy(bodyMatrix).multiply(person.headOffset).multiply(person.headRotationMatrix).multiply(person.headUndo);
  for (const part of parts) {
    if (part.group === 'moving') continue;
    const speaking = part.group === 'mouth' && person.mode === 'chat';
    const mouthH = speaking ? .012 * Math.max(0, Math.sin(clock * 4.4 + (person.woman ? 0 : 2.7))) : 0;
    dummy.position.set(part.x, part.y, part.z);
    dummy.rotation.set(part.pitch, 0, part.roll);
    dummy.scale.set(part.w, part.h + mouthH, part.d);
    writePart(person, part, part.group === 'head' || part.group === 'mouth' ? headMatrix : bodyMatrix);
  }

  const phase = clock * 8.5;
  const walk = person.gait;
  for (const leg of legs) {
    const angle = phase + (leg.side < 0 ? Math.PI : 0);
    const swing = Math.sin(angle) * walk * .205;
    const x = leg.side * (person.woman ? .096 : .102), hipY = .807 - .061 * seated;
    const kneeY = .474 + .205 * seated, kneeZ = .02 + .45 * seated + swing * .42;
    const ankleY = .070 + Math.max(0, Math.cos(angle)) * walk * .052;
    const ankleZ = .02 + .52 * seated + swing;
    setSegment(person, leg.upper, x, hipY, 0, x, kneeY, kneeZ, person.woman ? .157 : .174, .174, null);
    setSegment(person, leg.lower, x, kneeY, kneeZ, x, ankleY, ankleZ, person.woman ? .114 : .131, .134, null);
    const footY = ankleY - .07, footZ = ankleZ + .045, pitch = swing * .14;
    setBox(person, leg.shoe, x, footY + .052, footZ, .129, .074, .228, pitch, 0, null);
    setBox(person, leg.sole, x, footY + .021, footZ - .003, .139, .035, .237, pitch, 0, null);
    setBox(person, leg.vamp, x, footY + .083, footZ + .019, .090, .011, .035, pitch, 0, null);
  }
  for (const arm of arms) {
    const wrist = arm.side < 0 ? person.wristL : person.wristR;
    const gestureLift = gesture && arm.side > 0 ? .102 + .027 * Math.sin(clock * 4) : 0;
    const armSwing = Math.sin(phase + (arm.side < 0 ? Math.PI : 0)) * walk * .135;
    const wristX = wrist.x, wristY = wrist.y + gestureLift + Math.abs(armSwing) * .08, wristZ = wrist.z + armSwing;
    const shoulderX = arm.side * person.shoulder, shoulderY = 1.303, shoulderZ = -.008;
    const bend = walk ? .043 : .109;
    const elbowX = (shoulderX + wristX) * .5 + arm.side * bend;
    const elbowY = (shoulderY + wristY) * .5 - .038;
    const elbowZ = (shoulderZ + wristZ) * .5 - .091;
    const cuffX = wristX * .91 + elbowX * .09, cuffY = wristY * .91 + elbowY * .09;
    const cuffZ = wristZ * .91 + elbowZ * .09;
    setSegment(person, arm.upper, shoulderX, shoulderY, shoulderZ, elbowX, elbowY, elbowZ,
      person.woman ? .132 : .151, person.woman ? .128 : .149, bodyMatrix);
    setSegment(person, arm.lower, elbowX, elbowY, elbowZ, cuffX, cuffY, cuffZ, .109, .115, bodyMatrix);
    setSegment(person, arm.cuff, cuffX, cuffY, cuffZ, wristX, wristY, wristZ, .083, .086, bodyMatrix);
    const handY = wristY - .041 * walk, handZ = wristZ + .035 * (1 - walk);
    setBox(person, arm.hand, wristX, handY, handZ, .075, .053, .094, walk * 1.39, arm.side * -.16, bodyMatrix);
    setBox(person, arm.thumb, wristX - arm.side * .038, handY + .004, handZ - .008,
      .030, .032, .053, walk * 1.39, arm.side * -.32, bodyMatrix);
  }
  for (const mesh of person.meshes) mesh.instanceMatrix.needsUpdate = true;
}

function writePart(person, part, parentMatrix) {
  const { dummy, matrix } = person;
  dummy.updateMatrix();
  matrix.copy(dummy.matrix);
  if (parentMatrix) matrix.premultiply(parentMatrix);
  part.mesh.setMatrixAt(part.index, matrix);
}

function setBox(person, part, x, y, z, w, h, d, pitch, yaw, parentMatrix) {
  const { dummy } = person;
  dummy.position.set(x, y, z);
  dummy.rotation.set(pitch, yaw, 0);
  dummy.scale.set(w, h, d);
  writePart(person, part, parentMatrix);
}

function setSegment(person, part, ax, ay, az, bx, by, bz, width, depth, parentMatrix) {
  const { dummy, start, end, direction, up } = person;
  start.set(ax, ay, az);
  end.set(bx, by, bz);
  direction.subVectors(end, start);
  const length = direction.length();
  direction.normalize();
  dummy.position.copy(start).add(end).multiplyScalar(.5);
  dummy.quaternion.setFromUnitVectors(up, direction);
  dummy.scale.set(width, length + .037, depth);
  writePart(person, part, parentMatrix);
}

function setWrist(person, side, x, y, z) {
  const wrist = side < 0 ? person.wristL : person.wristR;
  wrist.x = x; wrist.y = y; wrist.z = z;
}

function configurePose(person, clock, mode, phase) {
  person.mode = mode; person.gait = 0; person.lean = 0; person.headPitch = 0;
  const chat = Math.sin(clock * .95 + (person.woman ? 1.2 : 0));
  person.headYaw = (person.woman ? -.13 : .13) + Math.sin(clock * .6 + (person.woman ? 0 : 1)) * .045;
  setWrist(person, -1, -.16, .965, .37);
  setWrist(person, 1, .19, .974, .42);
  let gesture = false;
  if (mode === 'walk') {
    person.gait = 1; person.lean = .025 + Math.sin(clock * 4.25) * .012;
    person.headYaw = Math.sin(clock * 2 + (person.woman ? 1 : 0)) * .06;
    person.headPitch = Math.sin(clock * 4.25 + (person.woman ? 0 : Math.PI)) * .025;
    setWrist(person, -1, -.225, .807, .04); setWrist(person, 1, .225, .807, .04);
  } else if (mode === 'watch') {
    person.headYaw = person.woman ? -.20 : .16;
    setWrist(person, 1, .198, .979, .42 + Math.sin(phase * 2) * .012);
  } else if (mode === 'pour') {
    person.headYaw = -.19; person.headPitch = .12; person.lean = .12;
    setWrist(person, -1, -.27, .93, .19);
    setWrist(person, 1, .01, 1.2 + Math.sin(phase * 1.4) * .025, .91);
  } else if (mode === 'sip') {
    person.headYaw = person.woman ? -.11 : .11;
    const sip = actionBlend(phase, person.woman ? 43 : 38, person.woman ? 46 : 41);
    person.headPitch = -.15 * sip + Math.sin(phase * 2) * .012 * sip;
    setWrist(person, 1, .19 - .070 * sip,
      .974 + (person.faceY - .115 - .974) * sip, .42 - .228 * sip);
  } else if (mode === 'kiss') {
    person.headYaw = person.woman ? -.22 : .22; person.headPitch = .18; person.lean = .12;
    setWrist(person, -1, -.26, 1.36, .45); setWrist(person, 1, .27, 1.31, .48);
  } else if (mode === 'hug') {
    person.headYaw = person.woman ? -.2 : .2; person.headPitch = .06; person.lean = .06;
    setWrist(person, -1, -.24, 1.29, .53); setWrist(person, 1, .24, 1.30, .54);
  } else {
    gesture = Math.sin(clock * .73 + (person.woman ? .8 : 0)) > .72;
    setWrist(person, -1, -.16, .965 + chat * .009, .37);
    setWrist(person, 1, .19 + .063 * gesture, .974 + chat * .015, .42 + .102 * gesture);
    person.headPitch = Math.sin(clock * 1.1 + (person.woman ? 1.2 : 0)) * .035;
  }
  return gesture;
}

export function createTeaCouple(scene, nav) {
  const male = makePerson(scene, nav, false), female = makePerson(scene, nav, true);
  routeLength(MALE_TO_KETTLE); routeLength(MALE_FROM_KETTLE);
  routeLength(MALE_TO_MEET); routeLength(FEMALE_TO_MEET);
  routeLength(MALE_FROM_MEET); routeLength(FEMALE_FROM_MEET);
  const teaParts = [], teaColors = [];
  const addTeaBox = (kind, x, y, z, w, h, d, color) => { teaParts.push({ kind, x, y, z, w, h, d, color }); teaColors.push(color); return teaParts.length - 1; };
  // A ceramic kettle, warming stand, two hand-painted cups and tea leaves are
  // built from the same crisp voxel forms used by the tea pavilion furniture.
  addTeaBox('static', -.30, 1.035, 0, .42, .075, .39, 0x384746);
  addTeaBox('static', -.30, 1.08, 0, .29, .04, .28, 0xd18c51);
  addTeaBox('kettle', -.30, 1.20, 0, .34, .245, .32, 0x668c86);
  addTeaBox('kettle', -.30, 1.335, 0, .22, .035, .23, 0x9fb1a1);
  addTeaBox('kettle', -.30, 1.366, 0, .075, .035, .08, 0xdbc794);
  addTeaBox('kettle', -.30, 1.195, -.247, .11, .09, .20, 0x668c86);
  addTeaBox('kettle', -.30, 1.195, -.34, .065, .065, .08, 0xc7d0bd);
  addTeaBox('kettle', -.50, 1.20, .025, .055, .22, .07, 0x9fb1a1);
  addTeaBox('kettle', -.45, 1.20, .04, .08, .055, .07, 0x9fb1a1);
  const cup = (which, liquid, handleX) => {
    addTeaBox(which, 0, 0, 0, .16, .13, .15, 0xf0e8d7);
    addTeaBox(liquid, 0, .068, 0, .12, .012, .105, 0xb8814d);
    addTeaBox(which, handleX, .005, .015, .055, .075, .045, 0xe8deca);
  };
  cup('maleCup', 'maleLiquid', -.103); cup('femaleCup', 'femaleLiquid', .103);
  addTeaBox('stream', -.30, 1.20, -.43, .035, .18, .035, 0xc58446);
  const teaMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), teaParts.length);
  teaMesh.name = 'tea-room-kettle-and-cups'; teaMesh.castShadow = false; teaMesh.receiveShadow = false;
  teaMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .8, 0), 2.4);
  for (let i = 0; i < teaParts.length; i++) teaMesh.setColorAt(i, new THREE.Color(teaColors[i]));
  teaMesh.instanceColor.needsUpdate = true;
  const teaRoot = new THREE.Group(); teaRoot.name = 'tea-room-teaware'; teaRoot.position.set(TABLE.x, FLOOR, TABLE.z); teaRoot.add(teaMesh); scene.add(teaRoot);
  const steamMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xf1eee2, transparent: true, opacity: .28, depthWrite: false }), 4);
  steamMesh.name = 'tea-kettle-steam'; steamMesh.castShadow = false; steamMesh.receiveShadow = false; teaRoot.add(steamMesh);
  steamMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.8, 0), 1);
  const teaDummy = new THREE.Object3D(), teaMatrix = new THREE.Matrix4(), kettleTurn = new THREE.Matrix4(), kettleRot = new THREE.Matrix4();
  const kettleToPivot = new THREE.Matrix4(), kettleFromPivot = new THREE.Matrix4();
  const cupRotate = new THREE.Matrix4(), cupTranslate = new THREE.Matrix4();
  const maleCupTransform = new THREE.Matrix4(), femaleCupTransform = new THREE.Matrix4();
  const streamDirection = new THREE.Vector3(0, 1, 0), streamUp = new THREE.Vector3(0, 1, 0);
  const streamStart = new THREE.Vector3(), streamEnd = new THREE.Vector3();
  const kettlePivot = new THREE.Vector3(-.30, 1.20, -.05);

  let elapsed = 0;
  const duration = 78;
  function moveProps(time) {
    const pouring = time >= 21 && time < 33;
    const tilt = pouring ? -.47 * smooth(Math.min(1, (time - 21) / 1.5)) * (1 - smooth(Math.max(0, (time - 31) / 1.5))) : 0;
    kettleRot.makeRotationX(tilt);
    kettleToPivot.makeTranslation(kettlePivot.x, kettlePivot.y, kettlePivot.z);
    kettleFromPivot.makeTranslation(-kettlePivot.x, -kettlePivot.y, -kettlePivot.z);
    kettleTurn.copy(kettleToPivot).multiply(kettleRot).multiply(kettleFromPivot);
    const maleSip = actionBlend(time, 38, 41);
    const femaleSip = actionBlend(time, 43, 46);
    cupCenter(maleSip, male, teaPosition, -.45, .68);
    cupCenter(femaleSip, female, teaPosition2, .48, -.66);
    const brewed = time >= 29 || time < 16 || time >= 35;
    cupTranslate.makeTranslation(teaPosition.x, teaPosition.y, teaPosition.z);
    cupRotate.makeRotationX(-.12 * maleSip);
    maleCupTransform.copy(cupTranslate).multiply(cupRotate);
    cupTranslate.makeTranslation(teaPosition2.x, teaPosition2.y, teaPosition2.z);
    cupRotate.makeRotationX(-.12 * femaleSip);
    femaleCupTransform.copy(cupTranslate).multiply(cupRotate);
    const pourBlend = actionBlend(time, 22.5, 32, .45);
    streamStart.set(-.30, 1.195, -.39).applyMatrix4(kettleTurn);
    streamEnd.set(-.45, 1.075, .68);
    streamDirection.subVectors(streamEnd, streamStart);
    const streamLength = streamDirection.length();
    streamDirection.normalize();
    for (let i = 0; i < teaParts.length; i++) {
      const p = teaParts[i];
      if (p.kind === 'stream') {
        teaDummy.position.copy(streamStart).add(streamEnd).multiplyScalar(.5);
        teaDummy.quaternion.setFromUnitVectors(streamUp, streamDirection);
        const flow = .7 + Math.sin(time * 9) * .15;
        teaDummy.scale.set(.001 + .026 * flow * pourBlend, .001 + streamLength * pourBlend, .001 + .026 * flow * pourBlend);
        teaDummy.updateMatrix(); teaMesh.setMatrixAt(i, teaDummy.matrix); continue;
      }
      if (p.kind === 'maleCup' || p.kind === 'maleLiquid') {
        teaDummy.position.set(p.x, p.kind === 'maleLiquid' && !brewed ? -2 : p.y, p.z);
        teaDummy.rotation.set(0, 0, 0); teaDummy.scale.set(p.w, p.h, p.d); teaDummy.updateMatrix();
        teaMatrix.copy(teaDummy.matrix).premultiply(maleCupTransform); teaMesh.setMatrixAt(i, teaMatrix); continue;
      }
      if (p.kind === 'femaleCup' || p.kind === 'femaleLiquid') {
        teaDummy.position.set(p.x, p.kind === 'femaleLiquid' && !brewed ? -2 : p.y, p.z);
        teaDummy.rotation.set(0, 0, 0); teaDummy.scale.set(p.w, p.h, p.d); teaDummy.updateMatrix();
        teaMatrix.copy(teaDummy.matrix).premultiply(femaleCupTransform); teaMesh.setMatrixAt(i, teaMatrix); continue;
      }
      teaDummy.position.set(p.x, p.y, p.z); teaDummy.rotation.set(0, 0, 0);
      teaDummy.scale.set(p.w, p.h, p.d); teaDummy.updateMatrix(); teaMatrix.copy(teaDummy.matrix);
      if (p.kind === 'kettle') teaMatrix.premultiply(kettleTurn);
      teaMesh.setMatrixAt(i, teaMatrix);
    }
    teaMesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 4; i++) {
      const float = (time * .21 + i * .24) % .84;
      const drift = Math.sin(time * 1.7 + i * 1.6) * .035;
      teaDummy.position.set(-.30 + drift, 1.39 + float, -.02 + Math.cos(time * 1.3 + i) * .025);
      teaDummy.rotation.set(0, 0, Math.sin(time * 1.4 + i) * .12);
      teaDummy.scale.set(.035 - float * .014, .055 + float * .02, .035 - float * .014);
      teaDummy.updateMatrix(); steamMesh.setMatrixAt(i, teaDummy.matrix);
    }
    steamMesh.instanceMatrix.needsUpdate = true;
  }

  function update(dt) {
    elapsed += dt;
    const t = elapsed % duration;
    let maleMode = 'chat', femaleMode = 'chat';
    male.seatBlend = 1; female.seatBlend = 1;
    male.x = MALE_SEAT.x; male.z = MALE_SEAT.z; male.yaw = Math.PI;
    female.x = FEMALE_SEAT.x; female.z = FEMALE_SEAT.z; female.yaw = 0;
    if (t >= 16 && t < 17) {
      // Stand clear of the cushion before walking out through the chair's open front.
      male.seatBlend = 1 - smooth(t - 16); maleMode = 'chat';
    } else if (t >= 17 && t < 19) {
      male.seatBlend = 0; maleMode = 'walk'; positionPath(male, MALE_TO_KETTLE, (t - 17) / 2);
    } else if (t >= 19 && t < 21) { male.seatBlend = 0; male.x = KETTLE_SPOT.x; male.z = KETTLE_SPOT.z; male.yaw = Math.PI; maleMode = 'pour'; femaleMode = 'watch'; }
    else if (t >= 21 && t < 33) { male.seatBlend = 0; male.x = KETTLE_SPOT.x; male.z = KETTLE_SPOT.z; male.yaw = Math.PI; maleMode = 'pour'; femaleMode = 'watch'; }
    else if (t >= 33 && t < 35) {
      const progress = (t - 33) / 2;
      male.seatBlend = 0; maleMode = 'walk'; positionPath(male, MALE_FROM_KETTLE, progress);
      if (progress > .82) turnToward(male, Math.PI, (progress - .82) / .18);
    } else if (t >= 35 && t < 37) {
      male.seatBlend = smooth((t - 35) / 2); maleMode = 'chat';
    } else if (t >= 38 && t < 41) maleMode = 'sip';
    else if (t >= 43 && t < 46) femaleMode = 'sip';
    else if (t >= 51 && t < 52) {
      male.seatBlend = female.seatBlend = 1 - smooth(t - 51);
      maleMode = femaleMode = 'chat';
    } else if (t >= 52 && t < 57) {
      male.seatBlend = female.seatBlend = 0;
      maleMode = femaleMode = 'walk';
      positionPath(male, MALE_TO_MEET, (t - 52) / 5); positionPath(female, FEMALE_TO_MEET, (t - 52) / 5);
      if (t >= 56.8) { male.yaw = Math.PI / 2; female.yaw = -Math.PI / 2; }
    } else if (t >= 57 && t < 65) {
      male.seatBlend = female.seatBlend = 0;
      male.x = MALE_TO_MEET.points.at(-1).x; male.z = MALE_TO_MEET.points.at(-1).z; male.yaw = Math.PI / 2;
      female.x = FEMALE_TO_MEET.points.at(-1).x; female.z = FEMALE_TO_MEET.points.at(-1).z; female.yaw = -Math.PI / 2;
      maleMode = femaleMode = t < 60 ? 'kiss' : 'hug';
    } else if (t >= 65 && t < 70) {
      const progress = (t - 65) / 5;
      male.seatBlend = female.seatBlend = 0;
      maleMode = femaleMode = 'walk'; positionPath(male, MALE_FROM_MEET, progress); positionPath(female, FEMALE_FROM_MEET, progress);
      if (progress > .85) { turnToward(male, Math.PI, (progress - .85) / .15); turnToward(female, 0, (progress - .85) / .15); }
    } else if (t >= 70 && t < 72) {
      male.seatBlend = female.seatBlend = smooth((t - 70) / 2); maleMode = femaleMode = 'chat';
    }
    const maleGesture = configurePose(male, elapsed, maleMode, t);
    const femaleGesture = configurePose(female, elapsed, femaleMode, t);
    male.root.position.set(male.x, FLOOR + Math.abs(Math.sin(elapsed * 8.5)) * male.gait * .014, male.z);
    female.root.position.set(female.x, FLOOR + Math.abs(Math.sin(elapsed * 8.5 + Math.PI)) * female.gait * .014, female.z);
    male.collider.x = male.x; male.collider.y = FLOOR; male.collider.z = male.z;
    female.collider.x = female.x; female.collider.y = FLOOR; female.collider.z = female.z;
    male.root.rotation.set(0, male.yaw, 0); female.root.rotation.set(0, female.yaw, 0);
    applyPerson(male, elapsed, maleGesture); applyPerson(female, elapsed, femaleGesture);
    moveProps(t);
  }

  const teaPosition = { x: 0, y: 0, z: 0 }, teaPosition2 = { x: 0, y: 0, z: 0 };
  function cupCenter(sip, person, out, restX, restZ) {
    const wrist = person.wristR, yaw = person.yaw, x = wrist.x - .10;
    const y = wrist.y - .145 * person.seatBlend, z = wrist.z + .06;
    const handX = person.x + x * Math.cos(yaw) + z * Math.sin(yaw) - TABLE.x;
    const handZ = person.z - x * Math.sin(yaw) + z * Math.cos(yaw) - TABLE.z;
    out.x = restX + (handX - restX) * sip;
    out.y = 1.075 + (y - .02 - 1.075) * sip;
    out.z = restZ + (handZ - restZ) * sip;
  }
  // Write a complete, correctly bounded pose before the first render.
  update(0);
  return { update };
}

