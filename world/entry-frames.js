import { HOUSE, ENTRANCE, BACKDOOR, GARAGE } from './layout.js';
import { HOUSE_COLORS } from './house-palette.js';

const bronze = { tex: 'paint', tint: HOUSE_COLORS.copper, emissive: .3 };
const enamel = { tex: 'paint', tint: HOUSE_COLORS.patina, emissive: .19 };
const ink = { tex: 'paint', tint: 0x19353e, emissive: .18 };
const oak = { tex: 'walnut' };
const warm = { tex: 'paint', tint: 0xffe2a3, emissive: .94 };
const cool = { tex: 'paint', tint: 0x88f1e7, emissive: .84 };
const fitting = { shadow: false };

export function buildEntryFrames(batch, bake) {
  const box = (x, y, z, w, h, d, look) => batch.box(x, y, z, w, h, d, look, fitting);
  for (const opening of [ENTRANCE, BACKDOOR]) {
    const front = opening === ENTRANCE;
    const center = (opening.x0 + opening.x1)/2, z = front ? HOUSE.z1+.3 : HOUSE.z0-.5;
    const half = (opening.x1-opening.x0)/2 - (front ? 0 : .1);
    const depth = front ? .45 : 1.09;
    batch.at(center, 0, z, front ? 0 : Math.PI, () => {
      box(0, 2.84, 0, half*2+.56, .34, depth, ink);
      box(0, 3.09, 0, half*2+.69, .095, depth+.16, bronze);
      box(0, 2.87, 0, half*2-.14, .035, depth+.05, warm);
      box(0, .002, 0, half*2, .013, .42, bronze);
      // Twin lanterns flank the swing on both approaches. Their posts also
      // hide the joints where the glass corridor meets the house glazing.
      for (const sign of [-1, 1]) {
        const x = sign * (half+.152);
        box(x, 0, 0, .25, 2.85, depth, oak);
        box(x, .10, 0, .17, 2.72, depth+.07, enamel);
        for (const y of [.02, 2.58]) {
          box(x, y, 0, .315, .26, depth+.13, ink);
          box(x, y+.10, 0, .33, .056, depth+.15, bronze);
        }
        for (const face of [-1, 1]) {
          const mount = face * (depth/2+.11);
          box(x, 1.71, mount, .165, .49, .16, warm);
          for (const y of [1.64, 2.18]) box(x, y, mount, .24, .08, .24, bronze);
          box(x, 1.94, mount, .188, .035, .19, ink);
          box(sign * (half/2+.13), 2.966, face*(depth/2+.014), half-.44, .039, .035, bronze);
        }
        if (front) bake('entry-sconce', center+x, 1.94, z+.43, .85, 5, [0, -1, .3]);
      }
      box(0, 2.92, 0, .31, .17, depth+.09, enamel);
      batch.box(0, 2.944, 0, .12, .12, depth+.115, warm, { rz: Math.PI/4, shadow: false });
      // A runner with an inset stripe stays below the lower edge of the leaves.
      const span = front ? 3.48 : 1.43;
      for (const side of [-1, 1]) {
        const at = side * (front ? .96 : 1.08);
        box(0, .001, at, span, .009, 1.12, ink);
        box(0, .010, at, span-.1, .003, 1.02, bronze);
        box(0, .013, at, span-.16, .003, .96, enamel);
      }
    });
  }

  // The east garage opens into the glazed road. Keep four metres of headroom
  // all the way to the roller housing, including the tunnel-side fascia.
  const span = GARAGE.door.z1-GARAGE.door.z0;
  const center = (GARAGE.door.z0+GARAGE.door.z1)/2;
  batch.at(HOUSE.x1+.2, 0, center, Math.PI/2, () => {
    box(0, 4, 0, span+.45, 1.48, .78, ink);
    box(0, 5.29, 0, span+.64, .19, .94, enamel);
    box(0, 4.38, 0, span+.33, .81, .825, enamel);
    box(0, 4.25, 0, span+.31, .076, .87, bronze);
    box(0, 4.064, 0, span-.42, .075, .86, cool);
    // Raised ribs, edge lighting and wheel guides remain when the door is up.
    for (const side of [-1, 1]) {
      const x = side * (span/2+.076);
      box(x, 0, 0, .38, 5.29, .73, ink);
      box(x, .07, 0, .25, 4.99, .81, enamel);
      box(x, .68, 0, .075, 2.67, .85, cool);
      for (const y of [.12, 3.62]) {
        box(x, y, 0, .43, .37, .87, ink);
        box(x, y+.13, 0, .45, .10, .9, bronze);
      }
      for (let i = 0; i < 3; i++) box(x-side*.93, 4.56+i*.16, 0, 1.13, .076, .855, ink);
      box(side*2.57, .002, 0, .16, .008, 4.6, ink);
      for (const at of [-1.87, -1.22, -.57, .57, 1.22, 1.87]) {
        box(side*2.57, .01, at, .098, .006, .38, warm);
      }
    }
    for (let i = -2; i <= 2; i++) box(i*.485, 4.72, 0, .36, .104, .85, warm);
  });
}
