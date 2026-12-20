import * as THREE from 'three';
import { GYM_PULLUP } from './layout.js';
import { activitySeat } from './seats.js';
import { AXLE_Y, CRANK_RADIUS, PEDAL_HEIGHT, createCyclingLegs } from './cycling.js';

const pullup = GYM_PULLUP;

export const LIFE_SPOTS = [
  { id: 'cooking', title: '厨房 · 做饭', at: [17.6, 6.2], floor: 0, radius: 1.7, anchor: [17.6, 0, 5.45], residentAnchor: [17.91, 0, 5.33], yaw: Math.PI, view: [13.8, 4.2, 8.5], look: [17.6, 1.25, 4.6] },
  { id: 'treadmill', title: '健身区 · 跑步机', at: [-8.3, 11.8], floor: 0, radius: 1.65, anchor: [-8.3, .265, 13.85], yaw: Math.PI, view: [-5, 3.8, 10.2], look: [-8.3, 1.2, 13.6] },
  { ...activitySeat('gym-bike', 'exercise-bike'), title: '健身区 · 动感单车', at: [-10.55, 12.55], floor: 0, radius: 1.35, view: [-8.5, 3.4, 10.2], look: [-11.7, 1, 12.2] },
  { id: 'gym-pullup', title: '健身区 · 引体向上', at: [pullup.x, pullup.z - 1.25], floor: 0, radius: 1.35, anchor: [pullup.x, 0, pullup.z], residentAnchor: [pullup.x, 0, pullup.z + .3], yaw: Math.PI, view: [pullup.x + 3.05, 3.5, pullup.z - 2.3], look: [pullup.x, 1.7, pullup.z] },
  { ...activitySeat('gym-bench', 'gym-bench'), title: '健身区 · 卧推训练凳', at: [-15.6, 11.45], residentAt: [-15.07, 11.95], floor: 0, radius: 1.25, residentAnchor: [-15.07, 0, 12.7], residentYaw: Math.PI / 2, view: [-12.5, 3.4, 10.5], look: [-15.6, .8, 12.7] },
  { id: 'gym-dumbbells', title: '健身区 · 哑铃训练', at: [-15.6, 15.33], floor: 0, radius: 1.1, anchor: [-15.6, .025, 15.33], yaw: 0, residentYaw: Math.PI, view: [-12.5, 3.6, 17.2], look: [-15.6, 1, 14.5] },
  { id: 'gym-cable', title: '健身区 · 拉力器训练', at: [-11.8, 15.36], floor: 0, radius: 1.15, anchor: [-11.8, .025, 15.36], yaw: Math.PI, view: [-8.5, 3.7, 17.2], look: [-11.8, 1.1, 14.4] },
  { id: 'gym-vertec', title: '健身区 · 弹跳摸高', at: [-5.6, 14.05], residentAt: [-5.6, 13.45], floor: 0, radius: 1.3, anchor: [-5.6, .025, 14.5], residentAnchor: [-5.3, .025, 14.53], yaw: Math.PI, view: [-2.7, 3.8, 12.3], look: [-5.6, 2, 14.5] },
];

// Each multi-colour prop is a single mesh. Everything is hidden outside its
// activity, with no lights, downloads or allocations in the animation methods.
function boxes(parts) {
  const positions = [], normals = [], colors = [];
  for (const [x, y, z, w, h, d, hex] of parts) {
    const source = new THREE.BoxGeometry(w, h, d), g = source.toNonIndexed();
    source.dispose(); g.translate(x, y, z);
    positions.push(...g.attributes.position.array); normals.push(...g.attributes.normal.array);
    const color = new THREE.Color(hex);
    for (let i = 0; i < g.attributes.position.count; i++) colors.push(color.r, color.g, color.b);
    g.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
}

export function createLifeVisuals(scene, avatar) {
  const all = [];
  const add = (mesh, parent = scene) => { mesh.visible = false; parent.add(mesh); all.push(mesh); return mesh; };
  const gripPos = new THREE.Vector3();

  const pot = add(boxes([
    [0, .1, 0, .56, .2, .5, 0x506b70], [0, .22, 0, .61, .045, .55, 0x98aaaa],
    [0, .245, 0, .5, .015, .44, 0x9e613c], [-.39, .13, 0, .24, .055, .11, 0x263337], [.39, .13, 0, .24, .055, .11, 0x263337],
    [-.12, .26, -.08, .12, .025, .1, 0x83a95b], [.13, .26, .1, .13, .025, .12, 0xd7ac59], [.13, .26, -.12, .08, .025, .11, 0xc95838],
  ])); pot.position.set(17.6, 1.015, 4.57);
  const board = add(boxes([
    [0, 0, 0, .7, .045, .45, 0xba8e53], [-.18, .045, .03, .11, .06, .17, 0x72a14e], [0, .045, .03, .12, .06, .17, 0x72a14e], [.18, .045, .03, .12, .06, .17, 0xd4914b],
  ])); board.position.set(16.82, .985, 4.6);
  const utensil = add(boxes([[0, 0, .15, .035, .035, .33, 0xa77d4d], [0, 0, .36, .13, .025, .12, 0xabb6ae]]), avatar.body);
  utensil.position.set(-.3, 1.08, .48);
  const steam = add(boxes([[-.14, .1, -.08, .09, .17, .09, 0xe2e7dc], [.12, .28, .07, .11, .2, .11, 0xe2e7dc], [-.03, .47, -.04, .12, .17, .12, 0xe2e7dc]]));
  steam.position.set(17.6, 1.28, 4.57);
  const food = add(boxes([[0, 0, 0, .6, .025, .5, 0xeee5cf], [-.12, .05, 0, .2, .075, .28, 0x82a451], [.13, .07, 0, .23, .12, .27, 0xce9355]]));
  food.position.set(16.82, 1.02, 4.6);

  const beltCanvas = Object.assign(document.createElement('canvas'), { width: 32, height: 64 });
  const beltContext = beltCanvas.getContext('2d'); beltContext.fillStyle = '#26302f'; beltContext.fillRect(0, 0, 32, 64);
  beltContext.fillStyle = '#53645e'; for (let y = 0; y < 64; y += 16) beltContext.fillRect(1, y, 30, 2);
  const beltTexture = new THREE.CanvasTexture(beltCanvas); beltTexture.colorSpace = THREE.SRGBColorSpace;
  beltTexture.wrapT = THREE.RepeatWrapping; beltTexture.magFilter = THREE.NearestFilter; beltTexture.generateMipmaps = false; beltTexture.minFilter = THREE.LinearFilter;
  const belt = add(new THREE.Mesh(new THREE.PlaneGeometry(.8, 1.64), new THREE.MeshLambertMaterial({ map: beltTexture })));
  belt.rotation.x = -Math.PI / 2; belt.position.set(-8.3, .27, 13.85);

  const crank = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), 5);
  crank.name = 'gym-bike-crank'; scene.add(crank);
  crank.boundingSphere = new THREE.Sphere(new THREE.Vector3(-11.7, .6, 12.26), .39);
  const axle = new THREE.Object3D();
  for (let i = 0; i < 5; i++) crank.setColorAt(i, new THREE.Color(i > 2 ? 0x242a2d : 0x747d80));
  function crankBox(i, x, y, z, w, h, d, pitch = 0) {
    axle.position.set(x, y, z); axle.rotation.x = pitch; axle.scale.set(w, h, d); axle.updateMatrix();
    crank.setMatrixAt(i, axle.matrix);
  }
  // Crank arms run inside the shoes. Only the platforms extend under them.
  crankBox(0, -11.7, AXLE_Y, 12.26, .20, .045, .045);
  function bike(angle) {
    for (let i = 0; i < 2; i++) {
      const side = 1 - i * 2, phase = angle + i * Math.PI;
      const y = Math.cos(phase) * CRANK_RADIUS, z = -Math.sin(phase) * CRANK_RADIUS;
      crankBox(i + 1, -11.7 + side * .09, AXLE_Y + y / 2, 12.26 + z / 2, .04, CRANK_RADIUS, .04, -phase);
      crankBox(i + 3, -11.7 + side * .21, AXLE_Y + y, 12.26 + z, .24, PEDAL_HEIGHT, .19);
    }
    crank.instanceMatrix.needsUpdate = true;
  }
  bike(0);

  let cycling;
  function pedal(angle) {
    bike(angle);
    cycling ??= createCyclingLegs(avatar);
    cycling.update(angle);
  }
  function hide() { cycling?.hide(); for (const mesh of all) mesh.visible = false; }
  function cooking(time, phase = 'prep', progress = 0) {
    pot.visible = true; board.visible = phase === 'prep'; food.visible = phase === 'ready'; utensil.visible = phase !== 'ready'; steam.visible = phase !== 'prep';
    avatar.root.updateMatrixWorld(true);
    gripPos.set(0, -11.5 * 1.8 / 32, 0); avatar.armL.localToWorld(gripPos);
    avatar.body.worldToLocal(gripPos); utensil.position.copy(gripPos);
    utensil.rotation.y = phase === 'prep' ? .55 : -.6 + Math.sin(time * 5) * .2;
    utensil.rotation.x = phase === 'prep' ? 0 : .08;
    steam.position.y = 1.3 + (time * .18 % .22); steam.scale.setScalar(.8 + Math.sin(time * 2) * .1);
    pot.rotation.z = phase === 'cooking' ? Math.sin(time * 12) * .007 * Math.min(1, progress + .2) : 0;
  }
  function treadmill(time, speed = 1) { belt.visible = true; beltTexture.offset.y = -(time * speed * .9 % 1); }
  return { hide, cooking, treadmill, bike, pedal, pot, belt };
}
