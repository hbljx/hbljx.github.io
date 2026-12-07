const ivory = { tex: 'paint', tint: 0xf3dec0, emissive: .12 };
const paleBone = { tex: 'paint', tint: 0xffecd1, emissive: .15 };
const shadedBone = { tex: 'paint', tint: 0xd9bc92, emissive: .1 };
const hanger = { tex: 'paint', tint: 0x46575b };

// Head points toward the north windows (-z). All positions below are local to
// the spine so the exhibit stays aligned with the south aisle if the hall moves.
export function addBasementWhale(B, room) {
  const x = (room.x0 + room.x1) / 2;
  const y = room.y + 7.4;
  const z = room.z1 - 12;
  const ceiling = room.ceiling - y - .12;

  function boneBetween(a, b, width, height = width, look = ivory) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const run = Math.hypot(dx, dz);
    B.box((a[0] + b[0]) / 2, (a[1] + b[1] - height) / 2, (a[2] + b[2]) / 2,
      width, height, Math.hypot(run, dy) + .04, look,
      { rx: -Math.atan2(dy, run), ry: Math.atan2(dx, dz), order: 'YXZ' });
  }

  B.at(x, y, z, 0, () => {
    // The broad back of the skull steps down to a long, shallow rostrum.
    B.box(0, -.4, -2.34, 1.56, .91, 1.27, ivory);
    B.box(0, .42, -2.48, .98, .24, .78, paleBone);
    B.box(0, -.34, -3.1, 1.29, .65, 1.22, paleBone);
    B.box(0, -.3, -3.86, .94, .44, 1.07, ivory);
    B.box(0, -.26, -4.56, .66, .32, .81, ivory);
    B.box(0, -.22, -5.03, .4, .21, .42, paleBone);

    // Keep the jaw open, with a visible gap between its paired mandibles.
    for (const side of [-1, 1]) {
      B.box(side * .73, -.23, -2.56, .36, .33, .61, shadedBone);
      const jaw = [[.8, -.22, -2.15], [1.06, -.69, -2.83], [1, -.94, -3.76],
        [.72, -1, -4.53], [.23, -.91, -5.16]].map(([x, y, z]) => [side * x, y, z]);
      for (let i = 1; i < jaw.length; i++) {
        boneBetween(jaw[i - 1], jaw[i], .3 - i * .034, .29 - i * .034, paleBone);
      }
    }

    // Individual vertebrae and their transverse processes taper into the tail.
    for (let i = 0; i < 22; i++) {
      const progress = i / 21;
      const vertebraZ = -1.89 + 7.02 * progress;
      const lift = .51 * progress ** 3;
      const size = .39 - .26 * progress;
      B.box(0, lift - size / 2, vertebraZ, size * 1.15, size, .26 - .03 * progress, ivory);
      B.box(0, lift - .03, vertebraZ, size * 2.35, size * .37, .15, shadedBone);
      B.box(0, lift + size * .26, vertebraZ, size * .5, size * .65, .13, paleBone);
    }

    // Successive ribs widen behind the skull and taper back toward the tail.
    const ribs = [
      [-1.61, .88, 1.08], [-1.21, 1.09, 1.23], [-.79, 1.29, 1.34],
      [-.35, 1.42, 1.36], [.1, 1.49, 1.28], [.55, 1.47, 1.14],
      [1, 1.35, .98], [1.44, 1.17, .8], [1.85, .93, .6],
    ];
    for (const [ribZ, width, drop] of ribs) {
      for (const side of [-1, 1]) {
        const rib = [[.13, .01, 0], [width * .71, -.16 * drop, .06],
          [width, -.54 * drop, .19], [width * .87, -.88 * drop, .32],
          [width * .51, -drop, .4]].map(([x, y, z]) => [side * x, y, ribZ + z]);
        for (let i = 1; i < rib.length; i++) {
          boneBetween(rib[i - 1], rib[i], .18 - i * .022, .19 - i * .024);
        }
      }
    }
    B.box(0, -1.16, -1.21, .42, .16, .39, shadedBone);
    for (const side of [-1, 1]) {
      boneBetween([side * .16, -1.08, -1.23], [side * .47, -1.08, -1.24], .13);

      // Shoulder, forearm and separate rows of finger bones form each flipper.
      const shoulder = [side * .83, -.19, -1.49];
      const elbow = [side * 1.5, -.46, -.93];
      const wrist = [side * 2.19, -.64, -.28];
      boneBetween([side * .35, -.05, -1.03], shoulder, .44, .2, shadedBone);
      boneBetween(shoulder, elbow, .3, .23, paleBone);
      boneBetween(elbow, wrist, .19, .16);
      boneBetween([side * 1.47, -.49, -.8], [side * 2.11, -.66, -.13], .13, .14);
      B.box(wrist[0], wrist[1] - .07, wrist[2], .25, .14, .24, shadedBone);
      for (const [offset, reach] of [[-.17, .61], [0, .84], [.17, .68], [.32, .42]]) {
        const knuckle = [side * 2.23, -.65, wrist[2] + offset];
        const joint = [side * (2.23 + reach * .57), -.75, knuckle[2] + reach * .4];
        const tip = [side * (2.23 + reach), -.81, knuckle[2] + reach * .78];
        boneBetween(knuckle, joint, .118, .125);
        boneBetween(joint, tip, .092, .105, paleBone);
      }
    }

    for (const [anchorZ, bottom] of [[-2.48, .64], [.116, .28], [3.46, .35]]) {
      B.box(0, bottom, anchorZ, .031, ceiling - bottom, .031, hanger, { shadow: false });
      B.box(0, ceiling - .065, anchorZ, .22, .065, .22, hanger, { shadow: false });
    }
  });
}
