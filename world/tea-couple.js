import * as THREE from 'three';
import { registerActor } from '@engine/world/actor-collision.js';
import { facetedProfileGeometry, pleatedSection, superellipseSection } from './faceted-character.js';
import { softBoxGeometry } from './soft-box.js';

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

const headSection = superellipseSection(20, 2.25);
const limbSection = superellipseSection(18, 2.25);

const characterGeometry = {
  trim: softBoxGeometry(),
  face: facetedProfileGeometry([
    [-.50, .25, -.15, .23], [-.35, .59, -.33, .41], [-.17, .87, -.44, .48],
    [0, 1.00, -.50, .50], [.20, .98, -.50, .48], [.38, .80, -.43, .40], [.50, .36, -.22, .18],
  ], headSection, { smoothCaps: true }),
  hairCap: facetedProfileGeometry([
    [-.50, .46, -.44, -.12], [-.24, .84, -.49, .06], [.06, 1.00, -.50, .34],
    [.28, .96, -.48, .48], [.42, .76, -.40, .40], [.50, .34, -.20, .18],
  ], headSection, { smoothCaps: true }),
  jacket: facetedProfileGeometry([
    [-.50, .85, -.46, .47], [-.25, .78, -.43, .44], [.10, .95, -.47, .51],
    [.30, 1.00, -.48, .48], [.43, .76, -.40, .40], [.50, .36, -.22, .22],
  ], limbSection, { smoothCaps: true }),
  taper: facetedProfileGeometry([
    [-.50, .45, -.24, .24], [-.36, .98, -.49, .49], [-.14, 1.00, -.50, .50],
    [.28, .80, -.40, .40], [.44, .72, -.35, .35], [.50, .38, -.20, .20],
  ], limbSection, { smoothCaps: true }),
  pleats: facetedProfileGeometry([
    [-.50, 1.00, -.50, .50], [-.12, .88, -.47, .47], [.28, .75, -.42, .41], [.50, .67, -.38, .38],
  ], pleatedSection(14, .024)),
};
const characterMaterial = new THREE.MeshLambertMaterial();

function makePerson(groups, nav, woman) {
  const colors = woman ? {
    skin: 0xf8d8c2, skinShade: 0xe2af93, blush: 0xf09da0,
    sclera: 0xfdf9f4, iris: 0x5a382c, pupil: 0x1e161a, lash: 0x281b18,
    hair: 0x38241e, hairMid: 0x4c3128,
    jacket: 0xe9d9c3, seam: 0xd1bca2, accent: 0x58887c, shirt: 0xfefcf8,
    trousers: 0x568075, waist: 0x44675e, shoes: 0x7c5343, sole: 0x2c2524,
    lip: 0xcf6670, pin: 0xe3bf78, jade: 0x7eb8a9, pearl: 0xfefbf6,
  } : {
    skin: 0xebc0a0, skinShade: 0xd09d7c,
    sclera: 0xfbf7f0, iris: 0x3b2f2c, pupil: 0x1a1517, lash: 0x241d1b,
    hair: 0x26201e, hairMid: 0x352c29,
    jacket: 0x2b4257, seam: 0x1f3243, accent: 0x43627d, shirt: 0xf7f0e6,
    trousers: 0x343944, waist: 0x262221, shoes: 0x3e2c24, sole: 0x211f21,
    lip: 0xad6a62, pin: 0xcba76d, pearl: 0xfaf5ec,
  };
  const parts = [];
  const add = (x, y, z, w, h, d, color, group = 'body', shape = 'trim', roll = 0, pitch = 0, yaw = 0) => {
    const part = { x, y, z, w, h, d, color, group, roll, pitch, yaw };
    parts.push(part);
    if (!groups.has(shape)) groups.set(shape, []);
    groups.get(shape).push(part);
    return part;
  };
  const moving = (color, shape = 'taper') => add(0, 0, 0, 0, 0, 0, color, 'moving', shape);
  const head = (x, y, z, w, h, d, color, shape = 'trim', roll = 0, pitch = 0, yaw = 0) =>
    add(x, y, z, w, h, d, color, 'head', shape, roll, pitch, yaw);

  const shoulder = woman ? .164 : .198;
  const topWidth = woman ? .348 : .430;
  add(0, woman ? 1.142 : 1.112, 0, topWidth, woman ? .506 : .565, .246, colors.jacket, 'body', 'jacket');
  add(0, woman ? 1.404 : 1.410, -.002, woman ? .086 : .112, .148, woman ? .088 : .114, colors.skin, 'body', 'taper');
  add(0, woman ? .864 : .830, -.002, woman ? .312 : .350, woman ? .058 : .088, woman ? .228 : .222, colors.waist, 'body', 'jacket');

  if (woman) {
    // Champagne-silk tea cardigan over a continuous pearl-ivory blouse with celadon collar & rose frog-clasp.
    add(0, 1.225, .098, .132, .295, .076, colors.shirt, 'body', 'jacket');
    add(0, 1.358, .026, .116, .048, .118, colors.shirt, 'body', 'jacket');
    for (const side of [-1, 1]) {
      add(side * .055, 1.246, .122, .028, .206, .018, colors.accent, 'body', 'trim', side * -.25, -.08, side * .18);
      add(side * .088, .948, .106, .052, .014, .015, colors.seam, 'body', 'trim', side * -.06, 0, side * .26);
    }
    add(0, 1.045, .122, .015, .200, .010, colors.seam);
    add(-.017, 1.136, .128, .024, .010, .010, colors.lip, 'body', 'trim', .12);
    add(.017, 1.136, .128, .024, .010, .010, colors.lip, 'body', 'trim', -.12);
    add(0, 1.136, .132, .013, .013, .012, colors.pin);
    for (const y of [.980, 1.032, 1.084]) {
      add(.004, y, .128, .011, .011, .009, colors.pin);
    }
    add(0, .864, .115, .030, .020, .012, colors.pin);
  } else {
    // Tailored deep-navy casual blazer over a crisp warm-ivory open-collar linen shirt.
    add(0, 1.158, .098, .136, .372, .076, colors.shirt, 'body', 'jacket');
    add(0, 1.368, .024, .136, .050, .136, colors.shirt, 'body', 'jacket');
    for (const side of [-1, 1]) {
      add(side * .046, 1.356, .110, .052, .034, .018, colors.shirt, 'body', 'trim', side * .22, -.12, side * .20);
      add(side * .075, 1.216, .122, .038, .246, .020, colors.accent, 'body', 'trim', side * -.22, -.07, side * .18);
    }
    add(0, .948, .124, .013, .150, .010, colors.seam);
    for (const y of [1.008, .934]) add(.010, y, .129, .013, .013, .010, colors.pin);
    // Breast welt pocket with a folded ivory pocket square.
    add(.114, 1.202, .114, .060, .050, .015, colors.seam, 'body', 'trim', 0, 0, .20);
    add(.114, 1.233, .117, .044, .018, .011, colors.pearl, 'body', 'trim', -.08, 0, .20);
    add(0, .834, .113, .032, .022, .012, colors.pin);
  }

  const faceY = woman ? 1.522 : 1.548;
  const faceW = woman ? .232 : .246;
  const faceH = woman ? .248 : .260;
  const faceD = woman ? .232 : .242;
  head(0, faceY, .008, faceW, faceH, faceD, colors.skin, 'face');
  for (const side of [-1, 1]) {
    head(side * (faceW * .50), faceY - .010, .004, .027, .048, .036, colors.skin, 'face', side * -.10, 0, side * -.18);
    if (woman) {
      head(side * .120, faceY - .032, .012, .013, .013, .013, colors.pearl);
      head(side * .047, faceY + .002, .1188, .037, .024, .008, colors.sclera, 'trim', 0, 0, side * .31);
      head(side * .046, faceY + .001, .1216, .023, .023, .007, colors.iris, 'trim', 0, 0, side * .30);
      head(side * .046, faceY + .001, .1236, .013, .015, .006, colors.pupil, 'trim', 0, 0, side * .30);
      head(side * .040, faceY + .008, .1258, .0065, .0065, .005, colors.pearl, 'trim', 0, 0, side * .28);
      head(side * .048, faceY + .016, .1212, .041, .0072, .009, colors.lash, 'trim', side * -.05, 0, side * .31);
      head(side * .066, faceY + .014, .1145, .013, .0055, .008, colors.lash, 'trim', side * .16, 0, side * .42);
      head(side * .048, faceY + .042, .1162, .040, .0068, .008, colors.hairMid, 'trim', side * .07, 0, side * .31);
      head(side * .065, faceY - .026, .0998, .025, .0105, .008, colors.blush, 'trim', 0, 0, side * .54);
      head(side * .014, faceY - .050, .1162, .009, .0058, .008, colors.lip, 'trim', side * .18, 0, side * .16);
    } else {
      head(side * .050, faceY + .004, .1235, .039, .022, .008, colors.sclera, 'trim', 0, 0, side * .30);
      head(side * .049, faceY + .004, .1262, .022, .021, .007, colors.iris, 'trim', 0, 0, side * .29);
      head(side * .049, faceY + .004, .1282, .012, .014, .006, colors.pupil, 'trim', 0, 0, side * .29);
      head(side * .044, faceY + .010, .1302, .006, .006, .005, colors.pearl, 'trim', 0, 0, side * .27);
      head(side * .050, faceY + .016, .1258, .042, .0065, .008, colors.lash, 'trim', side * -.03, 0, side * .30);
      head(side * .051, faceY + .041, .1216, .044, .0085, .009, colors.hairMid, 'trim', side * .04, 0, side * .30);
      head(side * .016, faceY - .055, .1200, .009, .0055, .008, colors.lip, 'trim', side * .14, 0, side * .15);
    }
  }
  head(0, faceY - (woman ? .018 : .016), woman ? .124 : .129, woman ? .015 : .018, woman ? .022 : .028, woman ? .015 : .018, colors.skin, 'trim', 0, -.23);
  add(0, faceY - (woman ? .052 : .057), woman ? .118 : .122, woman ? .027 : .033, .0082, .009, colors.lip, 'mouth');

  if (woman) {
    // Seamless sculpted hair cap + flowing shoulder-length chestnut locks, soft bangs, and jade hairpin.
    head(0, faceY + .022, -.004, .268, .268, .264, colors.hair, 'hairCap');
    head(0, faceY - .112, -.084, .248, .232, .126, colors.hair, 'face', 0, .08);
    head(0, faceY - .198, -.096, .222, .124, .102, colors.hairMid, 'face', 0, .14);
    head(0, faceY - .032, -.134, .094, .080, .062, colors.hairMid, 'face');
    head(.010, faceY - .022, -.146, .130, .010, .011, colors.pin, 'trim', .22);
    head(.076, faceY - .008, -.144, .019, .019, .018, colors.jade, 'face');
    // Smooth curved bangs hugging the forehead without stick bars.
    head(-.028, faceY + .068, .052, .154, .082, .132, colors.hairMid, 'face', .16, -.10, -.12);
    head(.056, faceY + .068, .048, .114, .078, .128, colors.hair, 'face', -.20, -.10, .22);
    for (const side of [-1, 1]) {
      head(side * .109, faceY - .026, .036, .048, .172, .086, colors.hair, 'face', side * -.05, .04, side * .16);
    }
    head(.104, faceY + .046, .084, .032, .009, .010, colors.pin, 'trim', -.28, 0, .42);
    head(.092, faceY + .051, .092, .011, .011, .011, colors.jade);
  } else {
    // Clean, short tapered modern men's haircut stopping neatly above the collar with seamless temple sideburns.
    head(0, faceY + .048, -.006, .272, .222, .266, colors.hair, 'hairCap');
    for (const side of [-1, 1]) {
      head(side * .119, faceY + .022, .012, .020, .056, .046, colors.hair, 'face', 0, .12, side * .10);
    }
    head(-.026, faceY + .082, .056, .160, .074, .134, colors.hairMid, 'face', .14, -.12, -.10);
    head(.062, faceY + .080, .050, .114, .070, .128, colors.hair, 'face', -.18, -.10, .20);
  }

  const arms = [-1, 1].map(side => ({
    side,
    upper: moving(colors.jacket),
    lower: moving(colors.jacket),
    cuff: moving(woman ? colors.seam : colors.shirt),
    hand: moving(colors.skin),
    thumb: moving(colors.skinShade),
  }));
  const skirt = woman ? moving(colors.trousers, 'pleats') : null;
  const legs = [-1, 1].map(side => ({
    side,
    upper: moving(colors.trousers),
    lower: moving(woman ? colors.skin : colors.trousers),
    shoe: moving(colors.shoes),
    sole: moving(colors.sole, 'trim'),
    vamp: moving(woman ? colors.pin : 0x5c4438, 'trim'),
  }));

  const dummy = new THREE.Object3D(), matrix = new THREE.Matrix4(), rootMatrix = new THREE.Matrix4();
  const bodyMatrix = new THREE.Matrix4(), headMatrix = new THREE.Matrix4();
  const bodyOffset = new THREE.Matrix4(), bodyRotationMatrix = new THREE.Matrix4(), bodyUndo = new THREE.Matrix4();
  const headOffset = new THREE.Matrix4(), headRotationMatrix = new THREE.Matrix4(), headUndo = new THREE.Matrix4();
  const bodyRotation = new THREE.Euler(), headRotation = new THREE.Euler(), bodyQuat = new THREE.Quaternion(), headQuat = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0), direction = new THREE.Vector3();
  const start = new THREE.Vector3(), end = new THREE.Vector3();
  const person = {
    woman, parts, arms, legs, skirt, dummy, matrix, rootMatrix, bodyMatrix, headMatrix, shoulder, faceY,
    bodyRotation, headRotation, bodyQuat, headQuat, bodyOffset, bodyRotationMatrix, bodyUndo,
    headOffset, headRotationMatrix, headUndo, up, direction, start, end,
    x: woman ? FEMALE_SEAT.x : MALE_SEAT.x, z: woman ? FEMALE_SEAT.z : MALE_SEAT.z,
    yaw: woman ? 0 : Math.PI, y: FLOOR, seatBlend: 1, mode: 'chat', wristL: { x: -.34, y: 1.08, z: .78 },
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
  const { parts, arms, legs, skirt, dummy, rootMatrix, bodyMatrix, headMatrix, bodyRotation, headRotation, bodyQuat, headQuat } = person;
  rootMatrix.makeRotationY(person.yaw);
  rootMatrix.setPosition(person.x, person.y, person.z);
  const seated = person.seatBlend;
  const breath = Math.sin(clock * 1.45 + (person.woman ? 1.3 : 0)) * .004;
  bodyRotation.set(person.lean, 0, Math.sin(clock * .7 + (person.woman ? .8 : 0)) * .009);
  bodyQuat.setFromEuler(bodyRotation);
  person.bodyOffset.makeTranslation(0, -.145 * seated + breath, 0);
  person.bodyRotationMatrix.makeRotationFromQuaternion(bodyQuat);
  person.bodyUndo.makeTranslation(0, 1.08, 0);
  bodyMatrix.copy(rootMatrix).multiply(person.bodyOffset).multiply(person.bodyUndo).multiply(person.bodyRotationMatrix);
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
    const mouthH = speaking ? .010 * Math.max(0, Math.sin(clock * 4.4 + (person.woman ? 0 : 2.7))) : 0;
    dummy.position.set(part.x, part.y, part.z);
    dummy.rotation.set(part.pitch, part.yaw, part.roll);
    dummy.scale.set(part.w, part.h + mouthH, part.d);
    writePart(person, part, part.group === 'head' || part.group === 'mouth' ? headMatrix : bodyMatrix);
  }

  const phase = clock * 8.5;
  const walk = person.gait;
  if (skirt) {
    const skirtY = .602 * (1 - seated) + .648 * seated;
    const skirtZ = .010 * (1 - seated) + .245 * seated;
    const skirtH = .485 * (1 - seated) + .235 * seated;
    const skirtD = .360 * (1 - seated) + .605 * seated;
    const skirtW = .430 * (1 - seated) + .455 * seated;
    const skirtPitch = walk * Math.sin(phase) * .035 * (1 - seated) + .06 * seated;
    setBox(person, skirt, 0, skirtY, skirtZ, skirtW, skirtH, skirtD, skirtPitch, 0, rootMatrix);
  }
  for (const leg of legs) {
    const angle = phase + (leg.side < 0 ? Math.PI : 0);
    const swing = Math.sin(angle) * walk * .205;
    const x = leg.side * (person.woman ? .086 : .102), hipY = .807 - .061 * seated;
    const kneeY = .474 + (person.woman ? .085 : .205) * seated;
    const kneeZ = .02 + (person.woman ? .37 : .45) * seated + swing * .42;
    const ankleY = .070 + Math.max(0, Math.cos(angle)) * walk * .052;
    const ankleZ = .02 + (person.woman ? .47 : .52) * seated + swing;
    setSegment(person, leg.upper, x, hipY, 0, x, kneeY, kneeZ, person.woman ? .128 : .168, person.woman ? .134 : .170, rootMatrix);
    setSegment(person, leg.lower, x, kneeY, kneeZ, x, ankleY, ankleZ, person.woman ? .086 : .126, person.woman ? .088 : .130, rootMatrix);
    const footY = ankleY - .07, footZ = ankleZ + .045, pitch = swing * .14;
    const shoeW = person.woman ? .104 : .124, shoeD = person.woman ? .208 : .228;
    setBox(person, leg.shoe, x, footY + .050, footZ, shoeW, .066, shoeD, pitch, 0, rootMatrix);
    setBox(person, leg.sole, x, footY + .018, footZ - .002, shoeW + .008, .028, shoeD + .010, pitch, 0, rootMatrix);
    setBox(person, leg.vamp, x, footY + .078, footZ + (person.woman ? -.005 : .018), person.woman ? .096 : .088, .012, .026, pitch, 0, rootMatrix);
  }
  for (const arm of arms) {
    const wrist = arm.side < 0 ? person.wristL : person.wristR;
    const gestureLift = gesture && arm.side > 0 ? .102 + .027 * Math.sin(clock * 4) : 0;
    const armSwing = Math.sin(phase + (arm.side < 0 ? Math.PI : 0)) * walk * .135;
    const wristX = wrist.x, wristY = wrist.y + gestureLift + Math.abs(armSwing) * .08, wristZ = wrist.z + armSwing;
    const shoulderX = arm.side * person.shoulder, shoulderY = person.woman ? 1.296 : 1.303, shoulderZ = -.008;
    const bend = walk ? .043 : .109;
    const elbowX = (shoulderX + wristX) * .5 + arm.side * bend;
    const elbowY = (shoulderY + wristY) * .5 - .038;
    const elbowZ = (shoulderZ + wristZ) * .5 - .091;
    const cuffX = wristX * .88 + elbowX * .12, cuffY = wristY * .88 + elbowY * .12;
    const cuffZ = wristZ * .88 + elbowZ * .12;
    setSegment(person, arm.upper, shoulderX, shoulderY, shoulderZ, elbowX, elbowY, elbowZ,
      person.woman ? .116 : .146, person.woman ? .114 : .144, bodyMatrix);
    setSegment(person, arm.lower, elbowX, elbowY, elbowZ, cuffX, cuffY, cuffZ, person.woman ? .096 : .112, person.woman ? .098 : .114, bodyMatrix);
    setSegment(person, arm.cuff, cuffX, cuffY, cuffZ, wristX, wristY, wristZ, person.woman ? .080 : .088, person.woman ? .082 : .090, bodyMatrix);
    const handY = wristY - .041 * walk, handZ = wristZ + .035 * (1 - walk);
    setBox(person, arm.hand, wristX, handY, handZ, person.woman ? .068 : .074, .048, .090, walk * 1.39, arm.side * -.16, bodyMatrix);
    setBox(person, arm.thumb, wristX - arm.side * .036, handY + .004, handZ - .008,
      .026, .028, .050, walk * 1.39, arm.side * -.32, bodyMatrix);
  }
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
      .974 + (person.faceY - .105 - .974) * sip, .42 - .228 * sip);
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
  const sharedGroups = new Map();
  const male = makePerson(sharedGroups, nav, false), female = makePerson(sharedGroups, nav, true);
  const coupleRoot = new THREE.Group(), sharedMeshes = [], tint = new THREE.Color();
  coupleRoot.name = 'tea-room-couple';
  for (const [shape, batch] of sharedGroups) {
    const mesh = new THREE.InstancedMesh(characterGeometry[shape], characterMaterial, batch.length);
    mesh.name = `tea-couple-${shape}`;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(-12.8, FLOOR + 1, -1.5), 5.5);
    batch.forEach((part, index) => {
      part.mesh = mesh;
      part.index = index;
      mesh.setColorAt(index, tint.setHex(part.color));
    });
    sharedMeshes.push(mesh);
    coupleRoot.add(mesh);
  }
  scene.add(coupleRoot);
  routeLength(MALE_TO_KETTLE); routeLength(MALE_FROM_KETTLE);
  routeLength(MALE_TO_MEET); routeLength(FEMALE_TO_MEET);
  routeLength(MALE_FROM_MEET); routeLength(FEMALE_FROM_MEET);
  const teaParts = [], teaColors = [];
  const addTeaBox = (kind, x, y, z, w, h, d, color) => { teaParts.push({ kind, x, y, z, w, h, d, color }); teaColors.push(color); return teaParts.length - 1; };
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
    male.y = FLOOR + Math.abs(Math.sin(elapsed * 8.5)) * male.gait * .014;
    female.y = FLOOR + Math.abs(Math.sin(elapsed * 8.5 + Math.PI)) * female.gait * .014;
    male.collider.x = male.x; male.collider.y = FLOOR; male.collider.z = male.z;
    female.collider.x = female.x; female.collider.y = FLOOR; female.collider.z = female.z;
    applyPerson(male, elapsed, maleGesture); applyPerson(female, elapsed, femaleGesture);
    for (const mesh of sharedMeshes) mesh.instanceMatrix.needsUpdate = true;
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
  update(0);
  return { update };
}
