// A sculpted concert performer with articulated hands and two stage outfits.
import * as THREE from 'three';
import { facetedProfileGeometry, pleatedSection, superellipseSection } from './faceted-character.js';
import { softBoxGeometry } from './soft-box.js';
import { MUSIC_FLOOR } from './music-hall.js';

const COLORS = {
  skin: 0xf7d6bf, skinShade: 0xe1ae91, blush: 0xf09da0, lip: 0xd46874,
  sclera: 0xfdf9f4, iris: 0x5c3a2e, pupil: 0x1e161a, lash: 0x2a1c19,
  hair: 0x3a241e, hairShade: 0x4e3229, hairLight: 0x6d473a,
  blue: 0x263e5e, blueLight: 0x45668e, blueDark: 0x1b2d45,
  ivory: 0xfaf2e6, pearl: 0xfefbf6, red: 0xc44558, gold: 0xe5c17b,
  skirt: 0x314664, leg: 0xf3ccb4, sock: 0xf8f0e4,
  shoe: 0x48252e, sole: 0x242329,
};

const PIANIST = { x: 25.1, z: 5.38, yaw: 0 };
const SHOULDER = [0.164, 1.058, 0.006];
const ELBOW = [0.236, 0.842, 0.221];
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

  // Fitted concert bolero jacket with sloped shoulders over a silk ivory blouse.
  shaped('jacket', 0, .922, .002, .346, .465, .228, COLORS.blue, 1);
  shaped('jacket', 0, .978, .084, .132, .312, .072, COLORS.ivory, 1);
  shaped('taper', 0, 1.158, .004, .086, .088, .132, COLORS.skin, 1, -Math.PI / 2);
  shaped('jacket', 0, 1.116, .028, .122, .048, .124, COLORS.ivory, 1);
  for (const side of [-1, 1]) {
    // Crisp folded silk collar wings and tailored blazer lapels.
    part(side * .042, 1.106, .100, .060, .028, .020, COLORS.ivory, 1, -.14, side * .20, side * .24);
    part(side * .066, 1.002, .104, .032, .192, .020, COLORS.blueLight, 1, -.04, side * .18, side * -.25);
    // Ribbon bow loops and delicate trailing ribbons flush against the blouse.
    part(side * .026, 1.066, .117, .044, .022, .014, COLORS.red, 1, -.06, side * .14, side * .22);
    part(side * .017, 1.030, .117, .016, .052, .011, COLORS.red, 1, -.06, 0, side * -.24);
    // Flush pocket piping.
    part(side * .092, .796, .092, .054, .014, .014, COLORS.blueLight, 1, 0, side * .28, side * -.08);
  }
  part(0, 1.067, .122, .018, .018, .014, COLORS.gold, 1);
  part(0, .930, .118, .011, .146, .008, COLORS.pearl, 1);
  for (const y of [.964, .908, .852]) part(0, y, .121, .012, .012, .009, COLORS.gold, 1);

  // High-waisted fluted A-line skirt that covers the thighs cleanly when seated
  // and flares into an evening midi gown for the drum performance.
  const skirt = shaped('pleats', 0, .578, .006, .426, .282, .342, COLORS.skirt, 1);
  skirt.dress = { y: .395, w: .512, h: .635, d: .386 };
  skirt.seated = { y: .562, z: .186, w: .462, h: .202, d: .565 };
  const waistband = shaped('jacket', 0, .708, .003, .278, .044, .216, COLORS.blueDark, 1);
  waistband.dress = { w: .284, d: .224 };
  part(0, .708, .110, .025, .020, .013, COLORS.gold, 1);

  for (const side of [-1, 1]) {
    const x = side * .096;
    const hipTag = side < 0 ? 23 : 24, kneeTag = side < 0 ? 25 : 26, footTag = side < 0 ? 21 : 22;
    segment([x, .56, .005], [x, .41, .34], .118, .112, COLORS.skirt, hipTag, 'taper', .040);
    segment([x, .41, .34], [x, .12, .52], .092, .090, COLORS.leg, kneeTag, 'taper', .032);
    segment([x, .182, .482], [x, .118, .522], .098, .096, COLORS.sock, kneeTag, 'taper', .012);
    shaped('taper', x, .046, .616, .108, .064, .212, COLORS.shoe, footTag);
    part(x, .014, .622, .114, .025, .222, COLORS.sole, footTag);
    part(x, .076, .596, .102, .013, .026, COLORS.shoe, footTag, .14);
    part(x + side * .044, .077, .596, .013, .013, .017, COLORS.gold, footTag);
  }
  for (const detail of parts) detail.costume = true;
  for (const detail of parts) {
    if (detail.color === COLORS.skin || detail.color === COLORS.leg) detail.costume = false;
  }

  // Bright, expressive oval face with lively sparkling eyes and soft blush.
  const HY = 1.308;
  shaped('face', 0, HY, .008, .236, .252, .236, COLORS.skin, 2);
  for (const side of [-1, 1]) {
    shaped('face', side * .118, HY - .011, .006, .028, .050, .038, COLORS.skin, 2, 0, side * -.18, side * -.10);
    part(side * .121, HY - .033, .014, .013, .013, .013, COLORS.pearl, 2);
    // Gentle arched chestnut eyebrows.
    part(side * .049, HY + .043, .1175, .040, .0068, .008, COLORS.hairShade, 2, 0, side * .31, side * .07);
    // Open, bright eyes with clear sclera, warm iris, pupil, and sparkling catchlight.
    part(side * .048, HY + .002, .1205, .038, .025, .008, COLORS.sclera, 2, 0, side * .31);
    part(side * .047, HY + .001, .1235, .024, .024, .007, COLORS.iris, 2, 0, side * .30);
    part(side * .047, HY + .001, .1255, .014, .016, .006, COLORS.pupil, 2, 0, side * .30);
    part(side * .041, HY + .008, .1278, .007, .007, .005, COLORS.pearl, 2, 0, side * .28);
    // Upper lash sitting cleanly along the top eyelid rim so eyes look bright and awake.
    part(side * .049, HY + .016, .1228, .042, .0072, .009, COLORS.lash, 2, 0, side * .31, side * -.05);
    part(side * .067, HY + .014, .1160, .013, .0055, .008, COLORS.lash, 2, 0, side * .42, side * .16);
    // Flush rosy cheek blush.
    part(side * .067, HY - .026, .1015, .025, .0105, .008, COLORS.blush, 2, 0, side * .54);
    part(side * .014, HY - .050, .1182, .010, .0058, .008, COLORS.lip, 2, 0, side * .16, side * .18);
  }
  part(0, HY - .019, .1255, .015, .022, .015, COLORS.skin, 2, -.26);
  part(0, HY - .052, .1198, .027, .0082, .009, COLORS.lip, 2);

  // Seamless sculpted hair cap + silky parted bangs, cheek-framing locks, and side braid.
  shaped('hairCap', 0, HY + .018, -.004, .272, .282, .268, COLORS.hair, 2);
  // Smooth back-nape hair taper centered behind the neck rather than a side bulge.
  shaped('hairCap', 0, HY - .042, -.028, .244, .205, .210, COLORS.hair, 2);
  // Silky parted curtain bangs hugging the forehead without stick blocks.
  shaped('face', -.030, HY + .070, .054, .158, .084, .136, COLORS.hairShade, 2, -.10, -.12, .16);
  shaped('face', .058, HY + .070, .050, .118, .080, .132, COLORS.hair, 2, -.10, .22, -.20);
  // Continuous temple-to-cheek framing side locks.
  for (const side of [-1, 1]) {
    shaped('face', side * .112, HY - .024, .036, .050, .176, .090, COLORS.hair, 2, .04, side * .16, side * -.05);
  }
  // Gold and pearl barrette clip tucked above her left temple.
  part(.107, HY + .048, .086, .034, .009, .011, COLORS.gold, 2, 0, .42, -.30);
  part(.094, HY + .053, .094, .011, .011, .011, COLORS.pearl, 2);

  // Lush woven side braid over the shoulder with a matching costume ribbon bow.
  segment([.074, HY - .005, -.104], [.142, HY - .094, -.062], .102, .088, COLORS.hair, 9, 'taper', .034);
  for (let i = 0; i < 6; i++) {
    const x = .146 + .009 * i, y = (HY - .096) - .042 * i, z = -.060 + .021 * i;
    const width = .078 - .006 * i;
    const roll = i % 2 ? -.28 : .28;
    segment([x - .007, y + .025, z - .010], [x + .008, y - .025, z + .011],
      width, .070 - .005 * i, i % 2 ? COLORS.hair : COLORS.hairShade, 9, 'taper', .016);
    part(x + .014, y, z + .011, .028 - .003 * i, .015, .020, COLORS.hairLight, 9, 0, 0, roll);
  }
  const bowY = HY - .322;
  const hairBowL = part(.192, bowY, .052, .034, .019, .020, COLORS.red, 9, -.22, .12, .26);
  const hairBowR = part(.218, bowY - .004, .048, .034, .019, .020, COLORS.red, 9, -.22, -.12, -.22);
  const hairBowKnot = part(.205, bowY - .002, .056, .015, .015, .017, COLORS.gold, 9);
  hairBowL.costume = hairBowR.costume = hairBowKnot.costume = true;
  segment([.205, bowY - .005, .050], [.216, bowY - .066, .078], .045, .043, COLORS.hairShade, 9, 'taper');

  for (const side of [-1, 1]) {
    const upperTag = side < 0 ? 3 : 6, lowerTag = side < 0 ? 4 : 7, handTag = side < 0 ? 5 : 8;
    const shoulder = [side * SHOULDER[0], SHOULDER[1], SHOULDER[2]];
    const elbow = [side * ELBOW[0], ELBOW[1], ELBOW[2]];
    const wrist = [side * WRIST[0], WRIST[1], WRIST[2]];
    segment(shoulder, elbow, .114, .116, COLORS.blue, upperTag, 'taper', .064).costume = true;
    segment(elbow, wrist, .095, .091, COLORS.blue, lowerTag, 'taper', .036).costume = true;
    const cuff = wrist.map((value, axis) => THREE.MathUtils.lerp(value, elbow[axis], .21));
    segment(cuff, wrist, .078, .074, COLORS.ivory, lowerTag, 'taper', .008).costume = true;
    part(wrist[0] + side * .036, wrist[1] + .015, wrist[2] - .024, .011, .011, .011, COLORS.gold, lowerTag).costume = true;
    const palm = shaped('taper', wrist[0], wrist[1] - .012, wrist[2] + .032, .096, .044, .086, COLORS.skin, handTag, .05);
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
        segment(start, bend, .017, .017, COLORS.skin, tag, 'detail', .008),
        segment(bend, end, .014, .015, COLORS.skin, tag, 'detail', .008),
      ]) { finger.grip = true; finger.finger = true; }
    }
    const thumbX = wrist[0] - side * .046;
    const thumb = segment([thumbX, wrist[1] - .012, wrist[2] + .024],
      [thumbX - side * .022, wrist[1] - .044, wrist[2] + .074], .021, .023, COLORS.skin, handTag);
    thumb.grip = true;
    thumb.finger = true;
    const stick = part(wrist[0], wrist[1] - .021, wrist[2] + .22, .016, .016, .46, 0xb8925e, handTag, .32);
    stick.drumstick = true;
    stick.stickHand = side < 0 ? 0 : 1;
  }

  for (let hand = 0; hand < 2; hand++) {
    for (let finger = 0; finger < 4; finger++) {
      const detail = part(0, 0, 0, finger === 3 ? .042 : .068, .021, .025, COLORS.skin);
      detail.dynamicGrip = true;
      detail.gripHand = hand;
      detail.gripFinger = finger;
    }
  }

  const headSection = superellipseSection(20, 2.25);
  const geometries = {
    detail: softBoxGeometry(),
    jacket: facetedProfileGeometry([
      [-.50, .84, -.46, .47], [-.26, .72, -.42, .43], [.08, .93, -.46, .52],
      [.30, 1.00, -.47, .47], [.43, .76, -.39, .39], [.50, .38, -.22, .22],
    ], undefined, { smoothCaps: true }),
    face: facetedProfileGeometry([
      [-.50, .24, -.14, .22], [-.36, .58, -.32, .40], [-.18, .86, -.44, .48],
      [0, 1.00, -.50, .50], [.20, .98, -.50, .48], [.38, .80, -.43, .40], [.50, .36, -.22, .18],
    ], headSection, { smoothCaps: true }),
    hairCap: facetedProfileGeometry([
      [-.50, .58, -.46, -.04], [-.24, .92, -.50, .18], [.05, 1.00, -.50, .36],
      [.26, .96, -.48, .48], [.42, .76, -.40, .40], [.50, .34, -.20, .18],
    ], headSection, { smoothCaps: true }),
    taper: facetedProfileGeometry([
      [-.50, .46, -.24, .24], [-.36, .98, -.49, .49], [-.12, 1.00, -.50, .50],
      [.28, .84, -.42, .42], [.44, .74, -.37, .37], [.50, .38, -.20, .20],
    ], undefined, { smoothCaps: true }).rotateX(Math.PI / 2),
    pleats: facetedProfileGeometry([
      [-.50, 1.00, -.50, .50], [-.12, .88, -.47, .47], [.30, .74, -.42, .41], [.50, .66, -.38, .38],
    ], pleatedSection(14, .026)),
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
  setPivot(1, 0, 0.68, 0); setPivot(2, 0, 1.182, 0);
  for (const side of [-1, 1]) {
    const upper = side < 0 ? 3 : 6, lower = side < 0 ? 4 : 7, wristTag = side < 0 ? 5 : 8;
    const footX = side * .096;
    setPivot(upper, side * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
    setPivot(lower, side * ELBOW[0], ELBOW[1], ELBOW[2]);
    setPivot(wristTag, side * WRIST[0], WRIST[1], WRIST[2]);
    setPivot(side < 0 ? 21 : 22, footX, .12, .52);
    setPivot(side < 0 ? 23 : 24, footX, .56, .005);
    setPivot(side < 0 ? 25 : 26, footX, .41, .34);
    for (let f = 0; f < FINGERS.length; f++) {
      setPivot((side < 0 ? 11 : 16) + f, side * (WRIST[0] + FINGERS[f][0]), WRIST[1] - .014, WRIST[2] + .064);
    }
  }
  setPivot(9, .074, HY - .005, -.104);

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
    [COLORS.blue]: 0x7d2842,
    [COLORS.blueLight]: 0xc97b8e,
    [COLORS.blueDark]: 0xd8b16a,
    [COLORS.ivory]: 0xfcf2f0,
    [COLORS.red]: 0xe8c47c,
    [COLORS.gold]: 0xf0d28d,
    [COLORS.skirt]: 0x6b2139,
    [COLORS.sock]: 0xf7e6e4,
    [COLORS.shoe]: 0x5c1d31,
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
    const seatDistance = Math.min(Math.hypot(root.position.x - pianoX, root.position.z - homeZ),
      Math.hypot(root.position.x - drumX, root.position.z - drumZ));
    const clothSeated = Math.max(1 - walkBlend, 1 - smooth((seatDistance - .9) / .3));
    pivotMatrix(joints[1], pivots[1], (walking ? 0.042 : 0.016) * Math.sin(phase * 1.15));
    pivotMatrix(joints[2], pivots[2], 0.095 + 0.024 * Math.sin(phase * 1.7), 0.026 * Math.sin(phase * 0.8));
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
        dummy.scale.x = mix(dummy.scale.x, seated.w ?? dummy.scale.x, clothSeated);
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
    const leftBottom = soleBottom(soles[0]), rightBottom = soleBottom(soles[1]);
    if (walkBlend > 0) root.position.y = Math.max(root.position.y, MUSIC_FLOOR - Math.min(leftBottom, rightBottom));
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
