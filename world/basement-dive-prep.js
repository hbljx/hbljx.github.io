const FRAME = { tex: 'black_metal', tint: 0x36545a };
const TRIM = { tex: 'steel', tint: 0x829da2 };
const WOOD = { tex: 'maple', tint: 0xe6c89d };
const RUBBER = { tex: 'rubber', tint: 0x293840 };
const TEAL = { tex: 'paint', tint: 0x53b8bd };
const GOLD = { tex: 'paint', tint: 0xe6ad66 };
const LENS = { tex: 'paint', tint: 0x9bdee6, emissive: .12 };
const GUIDE = { tex: 'paint', tint: 0x6bcfda, emissive: .45 };
const GUIDE_ARROW = { tex: 'paint', tint: 0xa4eceb, emissive: .65 };

export function addBasementDivePrep(B, room, swimExit, barriers) {
  const rackX = swimExit.x0 - 4.12;
  const rackZ = room.z1 - 1.09;
  const width = 4.35, depth = 1.02;

  B.at(rackX, room.y, rackZ, 0, () => {
    for (const x of [-2.1, 2.1]) {
      B.box(x, 0, 0, .14, .12, depth, FRAME);
      B.box(x, .10, .38, .11, 1.32, .11, FRAME);
    }
    B.box(0, .12, 0, width, .11, depth, WOOD);
    B.box(0, .105, -.48, width, .055, .055, TRIM);
    B.box(0, 1.38, .39, width, .09, .16, FRAME);
    B.box(0, .66, .39, width, .13, .09, FRAME);

    // Two pairs of fins hang heel up, with stepped blades and raised ribs.
    for (const [center, finish] of [[-1.52, TEAL], [-.69, GOLD]]) {
      for (const side of [-1, 1]) {
        B.at(center + side * .185, .69, .12, 0, () => {
          B.box(0, .43, .13, .12, .07, .27, TRIM);
          B.box(0, .32, 0, .18, .24, .14, RUBBER);
          B.box(0, .47, -.075, .12, .048, .048, TRIM);
          B.box(0, .16, 0, .23, .21, .09, finish);
          B.box(0, 0, 0, .30, .19, .085, finish);
          B.box(0, -.05, .006, .25, .075, .07, finish);
          for (const x of [-.085, .085]) B.box(x, .03, -.050, .026, .235, .029, RUBBER);
        });
      }
    }

    const maskX = .22;
    B.box(maskX, .96, .24, .06, .16, .33, TRIM);
    B.box(maskX, .93, .07, .57, .095, .18, RUBBER);
    B.box(maskX, .86, -.10, .50, .25, .19, TEAL);
    B.box(maskX, .94, -.211, .49, .135, .036, RUBBER);
    for (const side of [-1, 1]) {
      B.box(maskX + side * .12, .966, -.234, .171, .084, .022, LENS);
    }
    B.box(maskX, .853, -.225, .104, .111, .079, RUBBER);

    // Stepped cylinders and bands keep the diving gear readable at a distance.
    for (const [x, collar] of [[1.02, TEAL], [1.61, GOLD]]) {
      B.at(x, .23, .01, 0, () => {
        B.box(0, 0, 0, .36, .10, .31, RUBBER);
        B.box(0, .09, 0, .40, .75, .27, TRIM);
        B.box(0, .09, 0, .29, .75, .36, TRIM);
        B.box(0, .83, 0, .32, .095, .29, TRIM);
        B.box(0, .91, 0, .21, .063, .20, collar);
        B.box(0, .97, 0, .08, .11, .09, FRAME);
        B.box(.025, 1.03, -.015, .20, .045, .103, TRIM);
        B.box(0, .64, 0, .41, .085, .32, RUBBER);
        B.box(0, .33, .12, .14, .19, .13, FRAME);
      });
    }

    // A folded suit below the hooks, clear of the aisle.
    B.box(-1.16, .23, -.04, 1.17, .13, .58, RUBBER);
    B.box(-1.18, .35, -.03, .86, .07, .51, FRAME);
    B.box(-1.18, .354, -.24, .65, .074, .08, TEAL);
    B.box(-.75, .355, -.11, .09, .075, .18, GOLD);
  });

  barriers.push({
    x0: rackX - width / 2 - .07, x1: rackX + width / 2 + .07,
    z0: rackZ - depth / 2 - .07, z1: rackZ + depth / 2 + .07,
    y0: room.y, y1: room.y + 1.50,
  });

  const lightY = room.y + .008;
  const hatchX = (swimExit.x0 + swimExit.x1) / 2;
  const approachZ = swimExit.z - 1.62;
  for (const [x, z, length] of [
    [room.x1 - 2.45, approachZ, .63], [room.x1 - 3.65, approachZ, .63],
    [room.x1 - 4.85, approachZ, .63], [hatchX + 3.62, approachZ, .63],
    [hatchX + 2.50, approachZ + .18, .54], [hatchX + 1.46, approachZ + .49, .54],
  ]) {
    for (const side of [-1, 1]) {
      B.box(x, lightY, z + side * .45, length, .014, .11, GUIDE);
    }
  }

  // The final arrow points through the airlock, after the turn from the elevator.
  B.at(hatchX, lightY, swimExit.z - .99, 0, () => {
    for (const side of [-1, 1]) {
      B.box(side * .14, 0, 0, .105, .014, .41, GUIDE_ARROW, { ry: -side * .80 });
      B.box(side * 1.04, 0, -.01, .11, .014, .52, GUIDE);
    }
  });
}
