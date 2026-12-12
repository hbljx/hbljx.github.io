const SIDE = Math.PI / 2;
const TAU = Math.PI * 2;
const INK = 0x192338;
const STEEL = 0x90a8bf;
const HIGHLIGHT = 0xe7f8ff;
const PAVEMENT = .14;
const FONT = '"Yu Gothic", "Hiragino Sans", "Microsoft YaHei", sans-serif';

function disc(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

function lettering(ctx, text, x, y, size, color) {
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 ' + size + 'px ' + FONT;
  ctx.fillText(text, x, y);
}

function vendingMachine({ box, rod, panel, glow, shadow }) {
  const x = -4.32, z = 1.62;
  const red = 0xf13750;
  shadow(x, PAVEMENT, z, 1.74, 1.1, .85);
  for (const dx of [-.39, .39]) box(x + dx, .14, z, .19, .105, .7, INK);
  box(x, .228, z, 1.12, 1.83, .71, 0xb11b40, 0, true);
  box(x, .265, z + .346, 1.10, 1.773, .066, red);
  box(x, 2.045, z, 1.133, .035, .726, 0xff7580);
  box(x + .534, .284, 2.004, .016, 1.74, .017, 0xff998e);
  // Recessed light box, three staggered rows of drinks and selection keys.
  box(x, 1.064, 2.008, 1.02, .915, .03, 0x591937);
  box(x, 1.087, 2.028, .973, .87, .014, 0xe4fdff);
  const flavors = [0xfa5d33, 0xffcd22, 0x429def, 0xfd4671, 0x45c99b, 0x763c3e, 0x243886];
  for (let row = 0; row < 3; row++) {
    const base = 1.09 + row * .284;
    box(x, base, 2.053, .974, .053, .074, 0x5677a9);
    box(x, base + .046, 2.092, .971, .014, .01, 0xa6efff);
    for (let col = 0; col < 9; col++) {
      const cx = x + (col - 4) * .104;
      const label = flavors[(col * 3 + row * 2) % flavors.length];
      const bottle = row === 2 || (row === 1 && col % 3 === 1);
      const h = bottle ? .145 : .115;
      const y = base + .058;
      box(cx, y, 2.057, .077, h, .067, label);
      box(cx, y + h * .43, 2.092, .076, .031, .008, 0xfff6db);
      box(cx - .022, y + .018, 2.096, .009, h * .71, .004, 0xfffce5);
      if (bottle) box(cx, y + h, 2.054, .041, .032, .035, 0xc2e2f3);
      box(cx, y + h + (bottle ? .032 : 0), 2.057, bottle ? .042 : .074,
        .013, .043, bottle ? label : STEEL);
      box(cx, base + .016, 2.094, .062, .018, .019, row ? 0x71faff : 0xffb267);
    }
  }
  glow(x, 1.53, 2.14, 2.1, 0x7be5ff, .24);
  // Coin return, contactless pad and a deep rubber delivery flap.
  box(x + .34, .68, 2.01, .274, .339, .075, INK, 0, true);
  box(x + .337, .863, 2.051, .219, .104, .01, 0x4c6585);
  box(x + .285, .89, 2.06, .082, .037, .008, 0x74ffcb);
  rod([x + .393, .911, 2.05], [x + .393, .911, 2.083], .048, 0xe8aa4b);
  rod([x + .393, .911, 2.08], [x + .393, .911, 2.086], .024, INK);
  box(x + .336, .739, 2.057, .209, .059, .029, 0xcad4dd);
  box(x + .336, .751, 2.076, .167, .02, .013, INK);
  box(x - .025, .357, 2.011, .728, .203, .068, 0x70233c);
  box(x - .025, .374, 2.046, .676, .155, .019, INK);
  box(x - .025, .433, 2.06, .652, .08, .017, 0x425377);
  box(x - .025, .513, 2.067, .664, .018, .016, 0xf9ac9b);
  panel(x - .139, .801, 2.024, .695, .343, 0, 256, 128, ctx => {
    disc(ctx, 51, 49, 43, '#fff5ad');
    disc(ctx, 67, 32, 35, '#f13750');
    for (const [cx, cy, r] of [[75, 49, 8], [61, 26, 6], [89, 15, 5]]) disc(ctx, cx, cy, r, '#fff');
    lettering(ctx, 'ツキ', 158, 31, 42, '#fff9dd');
    lettering(ctx, 'ソーダ', 171, 77, 48, '#fff9dd');
    lettering(ctx, 'T S U K I   S O D A', 125, 115, 16, '#ffdeb6');
  });
  panel(x + .565, 1.215, z, .637, 1.482, SIDE, 128, 300, ctx => {
    ctx.fillStyle = '#d72748';
    ctx.fillRect(0, 0, 128, 300);
    for (const [cx, cy, r] of [[25, 226, 19], [43, 200, 6], [96, 65, 13], [87, 29, 7]]) {
      disc(ctx, cx, cy, r, '#fb7883');
      disc(ctx, cx - r * .27, cy - r * .24, r * .26, '#fff3db');
    }
    ctx.save();
    ctx.translate(56, 148);
    ctx.rotate(SIDE);
    lettering(ctx, 'TSUKI', 0, 0, 61, '#fff5db');
    lettering(ctx, 'ソ ー ダ', 0, -39, 22, '#ffd8ba');
    ctx.restore();
  });
}

function recycling({ box, rod, panel, shadow }) {
  for (const [x, band, label, color] of [
    [-3.475, 0x289fd1, '缶・ビン', '#1275a9'], [-3.025, 0x28af92, 'ペット', '#0b856f'],
  ]) {
    shadow(x, PAVEMENT, 1.544, .648, .777);
    box(x, .14, 1.546, .373, .083, .4, INK);
    box(x, .217, 1.539, .416, .70, .48, 0xbccbcf, 0, true);
    box(x, .75, 1.542, .421, .109, .487, band);
    box(x, .864, 1.543, .425, .223, .5, 0xf2f4e7);
    box(x, 1.086, 1.54, .442, .036, .515, band);
    rod([x, .973, 1.79], [x, .973, 1.803], .091, 0x698599, 12);
    rod([x, .973, 1.802], [x, .973, 1.81], .074, INK, 12);
    panel(x, .803, 1.789, .362, .098, 0, 120, 32, (ctx, w, h) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, w, h);
      lettering(ctx, label, w / 2, h / 2, 23, '#fff');
    });
    box(x, .30, 1.783, .32, .018, .01, STEEL);
  }
}

function umbrellas({ box, rod, shadow }) {
  const x = -2.47, z = 1.55;
  shadow(x, PAVEMENT, z, .805, .6);
  box(x, .15, z, .495, .063, .295, 0x465675, 0, true);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      box(x + side * .234, .145, z + end * .132, .03, .543, .03, STEEL);
    }
    box(x, .662, z + side * .132, .506, .036, .032, 0xd3dcef);
  }
  for (let i = -2; i <= 2; i++) box(x + .117 * i, .658, z, .028, .03, .27, STEEL);
  for (const [dx, dz, length, color] of [
    [-.17, .045, .82, 0x64ced5], [-.058, -.034, .71, 0xffaf30],
    [.058, .035, .85, 0xff5373], [.173, -.037, .79, 0x9fa7f5],
  ]) {
    const point = t => [x + dx * (.74 + t * .43), .21 + t * length, z + dz * (1 + .7 * t)];
    rod(point(0), point(1), .012, INK);
    rod(point(.13), point(.35), .023, color);
    rod(point(.34), point(.64), .039, color);
    rod(point(.56), point(.61), .042, INK);
    rod(point(.64), point(.82), .053, color);
    const [cx, cy, cz] = point(1);
    const hook = a => [cx, cy + .052 * Math.sin(a), cz + .052 * (1 - Math.cos(a))];
    for (let k = 0; k < 7; k++) rod(hook(k * .53), hook((k + 1) * .53), .014, 0xffebc4, 6);
  }
}

// The bicycle faces down the alley toward +z. The two wheels share the same profile.
function bicycle({ box, rod, shadow }) {
  const x = 2.793, paint = 0x33bfc3, tire = 0x101628;
  const rear = -.79, front = .29;
  shadow(x, PAVEMENT, -.25, .74, 2.38, .68);
  for (const z of [rear, front]) {
    shadow(x, PAVEMENT, z, .207, .634, .84);
    const point = (r, i) => [x, .465 + r * Math.sin(i * TAU / 28), z + r * Math.cos(i * TAU / 28)];
    for (let i = 0; i < 28; i++) {
      rod(point(.3, i), point(.3, i + 1), .026, tire, 6);
      rod(point(.272, i), point(.272, i + 1), .009, HIGHLIGHT, 5);
      if (!(i % 2)) rod([x + (i % 4 ? .025 : -.025), .465, z], point(.27, i), .0037, STEEL, 4);
      if (i >= 3 && i < 13) rod(point(.345, i), point(.345, i + 1), .022, 0x6186a3, 6);
    }
    rod([x - .071, .465, z], [x + .071, .465, z], .034, INK);
    box(x + .011, .425, z + .198, .009, .057, .017, 0xffb447);
  }
  const crank = [x, .435, -.381], seat = [x, .863, -.511];
  const neck = [x, .823, .148], stem = [x, .996, .095];
  for (const side of [-1, 1]) {
    const forkX = x + side * .046;
    const axle = [forkX, .465, rear];
    rod(axle, seat, .016, paint);
    rod(axle, crank, .017, paint);
    rod([forkX, .465, front], [forkX, .585, .231], .018, paint);
    rod([forkX, .585, .231], neck, .02, paint);
    rod(axle, [forkX, .86, -.943], .011, INK);
    // Curved handlebars with brown grips and silver brake levers.
    const bend = [x + side * .163, 1.25, .094];
    const end = [x + side * .248, 1.237, -.063];
    rod([x, 1.223, .072], bend, .018, HIGHLIGHT);
    rod(bend, end, .02, INK);
    rod([x + side * .202, 1.245, .022], end, .027, 0x813b32);
    rod(bend, [x + side * .261, 1.196, .014], .009, STEEL);
  }
  rod(crank, seat, .027, paint);
  rod(crank, neck, .03, paint);
  rod([x, .613, -.432], [x, .925, .12], .019, paint);
  rod(neck, stem, .028, paint);
  rod(stem, [x, 1.223, .072], .017, STEEL);
  rod(seat, [x, 1.004, -.553], .019, INK);
  box(x, .987, -.575, .177, .07, .171, 0x783831, 0, true);
  box(x, 1.011, -.475, .091, .045, .124, 0xbe6c42);
  box(x, .852, -.823, .164, .027, .383, INK);
  box(x, .817, -1.007, .089, .053, .046, 0xff4258);
  rod([x + .037, .435, -.381], [x + .062, .435, -.381], .101, INK, 16);
  rod([x + .062, .435, -.381], [x + .072, .435, -.381], .065, STEEL, 12);
  rod([x - .084, .435, -.381], [x + .084, .435, -.381], .026, INK);
  for (const sign of [-1, 1]) {
    const px = x + sign * .084;
    rod([x + .055, .465 + sign * .045, rear], [x + .055, .435 + sign * .096, -.381], .009, INK);
    rod([px, .435, -.381], [px, .435 + sign * .126, -.381 + sign * .08], .013, STEEL);
    box(px + sign * .035, .42 + sign * .126, -.381 + sign * .08, .09, .028, .057, tire);
  }
  rod([x, .45, -.614], [x + .17, .15, -.715], .012, INK);
  // Tapered wire shopping basket and a small headlamp.
  box(x, .892, .345, .267, .024, .226, 0x26344d);
  rod([x, .937, .222], [x, .918, .126], .019, INK);
  for (const side of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      rod([x + side * .131, .905, .345 + .037 * i], [x + side * .184, 1.157, .345 + .051 * i], .007, INK, 4);
      rod([x + .044 * i, .905, .345 + side * .111], [x + .061 * i, 1.157, .345 + side * .153], .007, INK, 4);
    }
    for (let i = 1; i <= 3; i++) {
      const w = .131 + .018 * i, d = .111 + .014 * i, y = .905 + .084 * i;
      rod([x + side * w, y, .345 - d], [x + side * w, y, .345 + d], .009, INK);
      rod([x - w, y, .345 + side * d], [x + w, y, .345 + side * d], .009, INK);
    }
  }
  rod([x, .856, .405], [x, .856, .471], .04, INK);
  rod([x, .856, .47], [x, .856, .478], .031, 0xffdc8d);
}

function posterArt(ctx, w, h) {
  ctx.fillStyle = '#987365';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#36445e';
  ctx.fillRect(0, 0, w, 42);
  lettering(ctx, '町 の お 知 ら せ', w / 2, 21, 22, '#fff4d3');
  // A moon-viewing print pinned alongside a hot-food flyer.
  ctx.fillStyle = '#fff1c9';
  ctx.fillRect(17, 55, 170, 219);
  ctx.fillStyle = '#255393';
  ctx.fillRect(23, 61, 158, 176);
  disc(ctx, 98, 135, 51, '#ffdb73');
  for (let i = 0; i < 13; i++) disc(ctx, 34 + i * 11, 71 + i * 57 % 83, 1.7, '#fff9bd');
  ctx.fillStyle = '#15274e';
  ctx.fillRect(23, 199, 158, 38);
  for (let i = 0; i < 13; i++) {
    const x = 24 + i * 12;
    const y = 194 - i * 17 % 39;
    ctx.fillStyle = '#15274e';
    ctx.fillRect(x, y, 12, 11 + 194 - y);
    for (let j = y + 4; j < 213; j += 9) {
      ctx.fillStyle = j % 2 ? '#ef9372' : '#fff3bb';
      ctx.fillRect(x + 3, j, 6, 3);
    }
  }
  lettering(ctx, '月見の夕べ', 102, 254, 25, '#263665');
  ctx.save();
  ctx.translate(208, 57);
  ctx.rotate(.035);
  ctx.fillStyle = '#fff3d3';
  ctx.fillRect(0, 0, 157, 211);
  ctx.fillStyle = '#d93c34';
  ctx.fillRect(5, 5, 147, 201);
  lettering(ctx, 'あ つ あ つ', 78, 26, 17, '#ffdf8a');
  lettering(ctx, 'おでん', 78, 58, 40, '#fffadc');
  disc(ctx, 78, 137, 55, '#882d30');
  disc(ctx, 78, 132, 55, '#ffdd83');
  disc(ctx, 78, 132, 49, '#a44e26');
  disc(ctx, 62, 112, 21, '#fff9c9');
  disc(ctx, 62, 112, 12, '#ffa623');
  disc(ctx, 97, 148, 23, '#e4823d');
  disc(ctx, 97, 143, 22, '#ffd579');
  ctx.rotate(-.35);
  ctx.fillStyle = '#f1a052';
  ctx.fillRect(-11, 150, 31, 21);
  ctx.fillStyle = '#fff2c0';
  ctx.fillRect(-12, 150, 6, 21);
  ctx.fillRect(16, 150, 6, 21);
  ctx.restore();
  for (const x of [99, 284]) disc(ctx, x, 65, 5, '#aef1ed');
}

function noticeBoard({ box, panel, glow }) {
  const z = -3.608;
  box(2.399, 1.102, z, .124, 1.168, 1.48, 0x39445d, 0, true);
  panel(2.466, 1.69, z, 1.386, 1.055, SIDE, 384, 292, posterArt);
  box(2.47, 2.248, z, .251, .068, 1.572, 0x657996);
  box(2.553, 2.211, z, .062, .037, 1.257, 0xffedab);
  glow(2.616, 2.178, z, 1.494, 0xffbc57, .19);
}

function fan(ctx, w, h) {
  ctx.save();
  ctx.translate(w / 2, h / 2);
  disc(ctx, 0, 0, 93, '#6c88a5');
  disc(ctx, 0, 0, 87, '#17243c');
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = '#516485';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(24, -82, 55, -69, 77, -30);
    ctx.bezierCurveTo(92, 20, 32, -22, 0, 0);
    ctx.fill();
    ctx.rotate(SIDE);
  }
  ctx.strokeStyle = '#8aa3b9';
  ctx.lineWidth = 2;
  for (let r = 27; r < 86; r += 11) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    ctx.rotate(TAU / 12);
    ctx.fillStyle = '#738da9';
    ctx.fillRect(-1.7, -90, 3.4, 180);
  }
  disc(ctx, 0, 0, 21, '#688099');
  disc(ctx, 0, 0, 14, '#afc7d8');
  ctx.restore();
}

function compressors({ box, panel, shadow, rod }) {
  function unit(x, y, z, face) {
    shadow(x, y, z, 1.74, .98, .77);
    for (const dx of [-.325, .325]) {
      box(x + dx, y, z, .135, .086, .53, 0x33405e);
      for (let i = 0; i < 6; i++) {
        box(x + Math.sign(dx) * .493, y + .172, z + (i - 2.5) * .055, .019, .391, .025, 0x394c69);
      }
    }
    box(x, y + .085, z, .984, .629, .446, STEEL, 0, true);
    box(x, y + .713, z, 1.015, .039, .471, 0xbcd2e1);
    box(x, y + .081, z, .998, .047, .459, 0x5e6f8b);
    const front = z + face * .23;
    panel(x - face * .125, y + .421, front, .58, .58, face > 0 ? 0 : Math.PI, 192, 192, fan);
    box(x + face * .208, y + .125, front, .014, .579, .015, 0x4b6184);
    box(x + face * .342, y + .574, front, .169, .058, .02, 0x395285);
    box(x + face * .344, y + .548, front, .17, .021, .02, 0x59c0d2);
    for (let i = 0; i < 4; i++) box(x + face * .34, y + .189 + i * .047, front, .15, .023, .021, 0x577192);
  }
  unit(-3.45, 3.97, -3.28, 1);
  unit(-2.23, 3.97, -3.28, 1);
  unit(-3.45, PAVEMENT, -4.9, -1);
  for (const [x, color] of [[-3.45, STEEL], [-2.23, 0x728cac]]) {
    const pipeX = x + .587;
    rod([x + .464, 4.285, -3.36], [pipeX, 4.285, -3.36], .047, color);
    rod([pipeX, 4.285, -3.36], [pipeX, 4.03, -3.36], .047, color);
    rod([pipeX, 4.03, -3.36], [pipeX, 4.03, -4.12], .047, color);
    box(pipeX, 3.97, -4.129, .222, .135, .218, 0x4a5a7b);
  }
  for (const dx of [0, .094]) {
    const x = -4.104 - dx;
    rod([x, .461 + dx, -4.89], [-3.93, .461 + dx, -4.89], .039, STEEL);
    rod([x, .461 + dx, -4.89], [x, .697, -4.631], .039, STEEL);
    rod([x, .697, -4.631], [x, 2.759, -4.631], .039, STEEL);
    rod([x, 2.759, -4.631], [x, 2.759, -4.525], .039, STEEL);
  }
  for (const y of [.9, 2.48]) box(-4.151, y, -4.623, .241, .04, .141, 0x435773);
}

function hydrangeas({ box, shadow, rod }, x, z, accent) {
  shadow(x, PAVEMENT, z, .87, .81);
  box(x, .14, z, .386, .277, .366, 0x9a4e48, 0, true);
  box(x, .342, z, .435, .092, .41, 0xd87859);
  box(x, .434, z, .374, .016, .357, 0x463444);
  const leaves = [0x21656c, 0x308870, 0x4ca780, 0x9ccd80];
  for (let i = 0; i < 20; i++) {
    const a = i * 2.4, r = .16 + (i * 7 % 11) * .017;
    const y = .55 + (i % 4) * .056, dx = r * Math.cos(a), dz = r * Math.sin(a);
    rod([x, .445, z], [x + dx * .74, y, z + dz * .74], .056, leaves[i % 3], 5);
    rod([x + dx * .665, y, z + dz * .665], [x + dx, y + .039, z + dz], .038, leaves[i % 4], 4);
  }
  for (const [dx, dy, dz] of [[-.12, .77, .025], [.11, .72, .106], [.03, .827, -.091]]) {
    rod([x + dx, dy - .105, z + dz], [x + dx, dy + .03, z + dz], .108, 0x5b63bd, 7);
    for (let i = 0; i < 9; i++) {
      const px = x + dx + .083 * Math.cos(i * TAU / 9), pz = z + dz + .083 * Math.sin(i * TAU / 9);
      rod([px, dy - .036, pz], [px, dy + .053, pz], .042, i % 3 ? accent : 0xd8c4ff, 5);
    }
    rod([x + dx, dy, z + dz], [x + dx, dy + .076, z + dz], .062, accent, 6);
  }
}

export function buildProps(api) {
  vendingMachine(api);
  recycling(api);
  umbrellas(api);
  bicycle(api);
  noticeBoard(api);
  compressors(api);
  hydrangeas(api, 1.97, 1.56, 0xb894ff);
  hydrangeas(api, 2.73, -2.29, 0x6eaeff);
}
