// The front and east windows look down the aisles from different angles.
const EAST = Math.PI / 2;
const ivory = 0xfff4cb, porcelain = 0xfffdea, steel = 0x65717a, ink = 0x393649;
const mint = 0x30c4a6, scarlet = 0xfa5539, honey = 0xffbf38;

function title(ctx, text, x, y, size, color) {
  ctx.fillStyle = color;
  ctx.font = `900 ${size}px "Yu Gothic", "Microsoft YaHei", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function sign(text, paper, color) {
  return (ctx, w, h) => {
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, w, h);
    title(ctx, text, w / 2, h * .53, Math.min(h * .79, w * .91 / text.length), color);
  };
}

function oval(ctx, x, y, radius, height, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, radius, height, 0, 0, 2 * Math.PI);
  ctx.fill();
}

// Illustrated seasonal specials for the counter and aisle ends.
function menu(coffee) {
  return ctx => {
    ctx.fillStyle = coffee ? '#1a706a' : '#ec4525';
    ctx.fillRect(0, 0, 144, 176);
    title(ctx, coffee ? '月見珈琲' : 'おでん', 72, 28, 30, '#fff9d6');
    oval(ctx, 74, 107, 49, 49, '#ffbe44');
    oval(ctx, 73, 144, 54, 7, '#932f20');
    ctx.strokeStyle = '#fffce2';
    ctx.lineWidth = 5;
    if (coffee) {
      ctx.strokeRect(96, 93, 23, 25);
      ctx.fillStyle = '#fffce2';
      ctx.fillRect(39, 86, 63, 44);
      oval(ctx, 70, 128, 31, 11, '#fffce2');
      oval(ctx, 70, 86, 32, 11, '#fffce2');
      oval(ctx, 70, 87, 27, 8, '#653126');
      oval(ctx, 69, 87, 15, 4, '#f9d38e');
    } else {
      oval(ctx, 72, 106, 50, 36, '#892525');
      oval(ctx, 72, 101, 51, 22, '#fffce2');
      oval(ctx, 72, 101, 48, 18, '#b44a17');
      oval(ctx, 50, 98, 19, 15, '#fffce2');
      oval(ctx, 50, 98, 10, 9, '#ffad1c');
      ctx.beginPath();
      ctx.moveTo(87, 106); ctx.lineTo(134, 52); ctx.stroke();
      for (let i = 0; i < 3; i++) oval(ctx, 82 + i * 12, 103 - i * 14, 12, 11, i === 1 ? '#aa5d34' : '#ffe8a2');
    }
    for (const x of [56, 74]) {
      ctx.beginPath(); ctx.moveTo(x, 70);
      ctx.bezierCurveTo(x - 12, 61, x + 8, 57, x, 49); ctx.stroke();
    }
  };
}

function coolers({box, panel}) {
  // A lit back wall with five refrigerator doors, grouped by drink family.
  const drinks = [0xffbc3d, 0xea5741, 0xb3d538, 0x34cbb4, 0x50c6fa, 0x5884e8, 0xf5897c];
  box(-.55, .18, -4.31, 5.4, 2.36, .24, steel, 0, true);
  box(-.55, .18, -4.06, 5.4, .22, .68, ivory);
  box(-.55, 2.24, -4.06, 5.4, .3, .68, porcelain);
  box(-.55, 2.45, -3.71, 5.4, .055, .03, mint);
  for (let i = 0; i < 5; i++) {
    const cx = -2.71 + 1.08 * i;
    box(cx, .39, -4.16, 1.04, 1.85, .04, 0xfaffee);
    for (let row = 0; row < 5; row++) {
      const y = .4 + row * .365;
      box(cx, y, -3.95, 1.04, .045, .42, 0xc6eced);
      const tall = row < 2;
      for (let j = 0; j < 7; j++) {
        const x = cx + (j - 3) * .136;
        const color = drinks[(i + row + (j > 3 ? 2 : 0)) % drinks.length];
        box(x, y + .045, -3.88, .112, tall ? .24 : .19, .12, color);
        box(x, y + .11, -3.88, .116, .065, .126, i === 1 ? ink : porcelain);
        if (tall) box(x, y + .285, -3.88, .069, .046, .07, color);
      }
    }
    for (const side of [-1, 1]) {
      box(cx + side * .52, .39, -3.72, .038, 1.86, .09, steel);
      box(cx + side * .485, .4, -3.72, .023, 1.83, .08, porcelain);
    }
    box(cx + .435, 1, -3.65, .045, .59, .075, ink);
  }
  panel(-.55, 2.345, -3.709, 1.9, .18, 0, 300, 32, sign('冷たいドリンク', '#fffdea', '#088578'));
}

function checkout({box, rod, panel}) {
  box(-3.46, .18, -.52, 2.34, .89, .72, 0xd08245, 0, true);
  for (let i = 0; i < 21; i++) box(-4.56 + i * .11, .24, -.156, .085, .81, .018, 0xffb96b);
  box(-3.46, 1.07, -.52, 2.43, .095, .8, porcelain, 0, true);
  box(-3.46, 1.032, -.133, 2.4, .04, .05, mint);
  for (const x of [-4.19, -2.72]) {
    panel(x, .637, -.132, .56, .685, 0, 144, 176, menu(x < -3));
  }

  // Espresso machine, paper cups and till.
  box(-4.22, 1.165, -.565, .56, .77, .49, ink, 0, true);
  box(-4.22, 1.24, -.31, .43, .37, .035, steel);
  box(-4.22, 1.65, -.3, .51, .225, .085, 0x664036);
  panel(-4.22, 1.76, -.25, .46, .13, 0, 104, 30, sign('COFFEE', '#653627', '#fff1ab'));
  for (const x of [-4.32, -4.12]) {
    rod([x, 1.165, -.245], [x, 1.34, -.245], .065, porcelain);
    rod([x, 1.565, -.25], [x, 1.65, -.25], .036, ink);
    box(x, 1.605, -.28, .115, .028, .11, honey);
  }
  box(-3.48, 1.165, -.53, .56, .12, .48, steel);
  box(-3.48, 1.285, -.53, .11, .26, .11, ivory);
  box(-3.48, 1.42, -.52, .52, .335, .09, ink, 0, true);
  box(-3.48, 1.46, -.466, .45, .26, .025, 0x287f8d);
  box(-3.48, 1.66, -.449, .45, .057, .012, 0x9effcc);
  box(-3.57, 1.52, -.449, .21, .04, .012, ivory);
  box(-3.35, 1.5, -.449, .108, .106, .012, honey);

  // Open oden warmer with divided broth pans under a small canopy.
  box(-2.73, 1.165, -.51, .72, .165, .475, steel, 0, true);
  for (const x of [-3.05, -2.41]) rod([x, 1.33, -.68], [x, 1.9, -.68], .017, steel);
  for (const x of [-2.95, -2.73, -2.51]) {
    for (const z of [-.4, -.62]) {
      box(x, 1.33, z, .204, .018, .2, 0xaa4c1e);
      rod([x, 1.347, z], [x, 1.43, z], .077, z === -.4 ? 0xffc462 : ivory);
    }
  }
  box(-2.73, 1.79, -.51, .73, .1, .46, porcelain);
  panel(-2.73, 1.826, -.274, .73, .165, 0, 160, 36, sign('おでん', '#ed4624', '#fff9c0'));
}

function magazines({box, panel}, z) {
  const covers = ['#ff4b48', '#236bd1', '#1aa475', '#ff8a37'];
  const names = ['旅', '海', '山', '食'];
  box(1.84, .18, z, .34, .24, .71, 0x87523b);
  for (let row = 0; row < 3; row++) {
    const x = 1.93 - .088 * row, y = .42 + .32 * row;
    box(x - .08, y, z, .04, .33, .71, 0xd4965f);
    box(x, y, z, .17, .048, .73, ivory);
    for (let j = 0; j < 3; j++) box(x, y + .048, z + (j - 1) * .23, .11, .29, .21, 0xffe6af);
    panel(x + .06, y + .193, z, .69, .29, EAST, 207, 87, ctx => {
      for (let i = 0; i < 3; i++) {
        const n = (row + i) % 4, left = i * 69 + 3;
        ctx.fillStyle = covers[n]; ctx.fillRect(left, 0, 63, 87);
        oval(ctx, left + 45, 43, 12, 12, '#ffdc60');
        ctx.fillStyle = '#163966'; ctx.beginPath();
        ctx.moveTo(left, 76); ctx.lineTo(left + 22, 40); ctx.lineTo(left + 63, 75); ctx.fill();
        title(ctx, names[n], left + 23, 25, 36, '#fffde5');
        ctx.fillStyle = '#fffde5'; ctx.fillRect(left + 5, 78, 40, 4);
      }
    });
  }
}

function display({box, panel}, z, food) {
  const colors = [scarlet, honey, mint, 0x6a72cb, 0xf87f56, 0x88bb29];
  const rows = food ? 4 : 5, top = .36 + .303 * rows;
  box(.74, .18, z, 1.88, .18, .75, 0x87523b);
  box(.74, .36, z, 1.87, top - .36, .065, 0xffcf7b);
  for (const x of [-.18, 1.66]) box(x, .24, z, .045, top - .24, .73, ivory);
  for (let row = 0; row < rows; row++) {
    const y = .36 + .303 * row;
    box(.74, y, z, 1.88, .048, .76, ivory);
    box(.74, y, z + .377, 1.88, .032, .018, honey);
    for (let j = 0; j < 5; j++) box(.02 + j * .36, y, z + .39, .145, .048, .016, porcelain);
    if (food && row < 2) {
      // Two rows of bento with a red lacquer rim and white paper belly band.
      for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
        const x = .74 + (i - 2) * .352, depth = z + side * .195;
        box(x, y + .048, depth, .322, .074, .267, 0x68302b);
        box(x, y + .122, depth, .33, .019, .276, scarlet);
        box(x - .082, y + .14, depth, .145, .056, .23, porcelain);
        box(x + .07, y + .14, depth, .12, .071, .18, i % 2 ? honey : 0xb76321);
        box(x, y + .115, depth, .055, .1, .28, ivory);
      }
    } else if (food) {
      panel(.74, y + .164, z + .31, 1.76, .232, 0, 352, 46, ctx => {
        for (let i = 0; i < 8; i++) {
          const x = 22 + i * 44;
          ctx.fillStyle = '#303a3b'; ctx.beginPath();
          ctx.moveTo(x - 20, 46); ctx.lineTo(x, 3); ctx.lineTo(x + 20, 46); ctx.fill();
          ctx.fillStyle = '#fffdf2'; ctx.fillRect(x - 9, 24, 18, 20);
          ctx.fillStyle = row === 2 ? '#f2582f' : '#14886a'; ctx.fillRect(x - 9, 24, 18, 6);
          ctx.fillRect(x - 5, 35, 10, 3);
        }
      });
      for (let i = 0; i < 8; i++) {
        const x = .74 + (i - 3.5) * .22;
        box(x, y + .048, z + .185, .148, .089, .22, ink);
        box(x, y + .137, z + .185, .075, .082, .22, ink);
      }
    } else {
      for (const side of [-1, 1]) for (let i = 0; i < 10; i++) {
        const x = .74 + (i - 4.5) * .177;
        const color = colors[(row + Math.floor(i / 3)) % colors.length];
        box(x, y + .048, z + side * .235, .16, .219, .16, color);
        box(x, y + .138, z + side * .318, .125, .052, .014, porcelain);
        box(x, y + .255, z + side * .235, .17, .024, .08, color);
      }
    }
  }
  box(.74, top, z, 1.91, .055, .79, porcelain, 0, true);
  panel(.74, top + .029, z + .402, 1.91, .16, 0, 320, 30,
    food ? sign('お弁当 ・ おにぎり', '#e84928', '#fffdcd') : sign('お菓子 ・ スナック', '#089681', '#fffceb'));
}

export function buildInterior(parts) {
  const {box, rod, panel} = parts;
  coolers(parts);
  checkout(parts);
  display(parts, .03, true);
  display(parts, -1.97, false);
  magazines(parts, .03);
  panel(1.69, 1.13, -1.97, .67, .82, EAST, 144, 176, menu(true));

  // Staff room, illuminated valance and chest freezer on the service side.
  box(-4, .18, -4.393, 1.17, 2.26, .083, steel);
  box(-4, .18, -4.34, 1.05, 2.19, .043, 0xb7c8bc);
  box(-4, 1.63, -4.31, .39, .46, .026, ink);
  box(-3.6, 1.12, -4.29, .05, .3, .064, porcelain);
  panel(-4, 1.435, -4.312, .71, .16, 0, 144, 32, sign('STAFF ONLY', '#12495b', '#fffef0'));
  box(-1.28, 2.57, -4.35, 6.92, .24, .13, 0xffbb5c);
  box(-4.71, 2.57, -1.65, .13, .24, 5.47, 0xffbb5c);
  box(-4.31, .18, -2.31, .82, .82, 1.56, 0x84e7e5, 0, true);
  box(-4.31, 1, -2.31, .86, .09, 1.61, porcelain);
  for (const z of [-2.68, -1.94]) box(-4.31, 1.09, z, .7, .018, .68, 0x4a9cac);
  panel(-3.895, .62, -2.31, 1.12, .36, EAST, 180, 56, sign('アイス', '#278bb8', '#fffde5'));
  for (const z of [-2.8, -1.76]) panel(-4.768, 1.93, z, .75, .92, EAST, 144, 176, menu(z < -2));

  // Checkout lightbox and floor markings keep the central aisle legible.
  for (const x of [-3.85, -3.05]) rod([x, 2.44, -.31], [x, 3.1, -.31], .012, steel);
  box(-3.45, 2.14, -.31, 1.25, .363, .15, ivory, 0, true);
  panel(-3.45, 2.32, -.228, 1.17, .303, 0, 216, 56, sign('レジ  01', '#088c78', '#fffcd5'));
  for (const z of [.39, -.57, -1.53]) {
    for (const side of [-1, 1]) box(-1.18 + side * .095, .182, z, .26, .005, .06, mint, -side * .63);
  }
}
