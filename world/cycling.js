import * as THREE from 'three';

// The crank and both riders share one pedal path, in metres from the saddle.
export const CRANK_RADIUS = .106, AXLE_Y = .60, AXLE_FORWARD = .27, PEDAL_HEIGHT = .07;
const HIP_FORWARD = .065;
const pitch = .41;

export function leanOnBike(body, hip) {
  body.rotation.x = pitch;
  body.position.set(0, hip * (1 - Math.cos(pitch)), HIP_FORWARD - hip * Math.sin(pitch));
}

// Solve a two-link chain in the plane of each pedal. Return unit-box
// transforms in the rider's unpitched local space, with a level shoe.
export function createBikeLeg(width, shoeHeight, hip) {
  const thigh = new THREE.Matrix4(), shin = new THREE.Matrix4(), shoe = new THREE.Matrix4();
  const size = new THREE.Vector3();
  function segment(matrix, x, y, z, dy, dz) {
    matrix.makeRotationX(Math.atan2(-dz, -dy))
      .scale(size.set(width, Math.hypot(dy, dz) + .012, width))
      .setPosition(x, y + dy / 2, z + dz / 2);
  }
  function set(side, angle, baseY) {
    const phase = angle + (side > 0 ? Math.PI : 0);
    const x = side * .235;
    const pedal = AXLE_Y + CRANK_RADIUS * Math.cos(phase) + PEDAL_HEIGHT / 2 - baseY;
    const forward = AXLE_FORWARD + CRANK_RADIUS * Math.sin(phase);
    const dy = pedal + shoeHeight - hip, dz = forward - .035 - HIP_FORWARD;
    const distance = Math.hypot(dy, dz);
    const upper = .31, lower = .26;
    const along = (distance * distance + upper * upper - lower * lower) / (2 * distance);
    const bend = Math.sqrt(Math.max(0, upper * upper - along * along));
    const ky = (along * dy + bend * dz) / distance, kz = (along * dz - bend * dy) / distance;
    segment(thigh, x, hip, HIP_FORWARD, ky, kz);
    segment(shin, x, hip + ky, HIP_FORWARD + kz, dy - ky, dz - kz);
    shoe.makeScale(width, shoeHeight, .26).setPosition(x, pedal + shoeHeight / 2, forward);
  }
  return { set, thigh, shin, shoe };
}

// Reuse the player's leg skin, split at the knee and ankle. Allocate one
// batch on the first ride and restore the ordinary leg meshes on dismount.
export function createCyclingLegs(avatar) {
  const legs = [avatar.legR, avatar.legL];
  const mesh = new THREE.BatchedMesh(6, 6 * 24, 6 * 36, legs[0].children[0].material);
  mesh.name = 'cycling-legs';
  mesh.receiveShadow = true;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .45, .25), 1);
  for (const leg of legs) {
    const source = leg.children[0].geometry.attributes.uv;
    for (const [top, bottom] of [[0, 6], [6, 10], [10, 12]]) {
      const box = new THREE.BoxGeometry(), uv = box.attributes.uv;
      uv.copy(source);
      for (const face of [0, 1, 4, 5]) {
        const start = face * 4, y = source.getY(start), step = (source.getY(start + 2) - y) / 12;
        for (let i = 0; i < 4; i++) uv.setY(start + i, y + step * (i < 2 ? top : bottom));
      }
      mesh.addInstance(mesh.addGeometry(box));
      box.dispose();
    }
  }
  avatar.root.add(mesh);
  const leg = createBikeLeg(.225, .1125, .675);
  return {
    update(angle) {
      mesh.visible = true;
      leanOnBike(avatar.body, .675);
      for (let i = 0; i < 2; i++) {
        legs[i].visible = false;
        leg.set(i * 2 - 1, angle, avatar.root.position.y);
        mesh.setMatrixAt(i * 3, leg.thigh);
        mesh.setMatrixAt(i * 3 + 1, leg.shin);
        mesh.setMatrixAt(i * 3 + 2, leg.shoe);
      }
    },
    hide() { mesh.visible = false; for (const limb of legs) limb.visible = true; },
  };
}
