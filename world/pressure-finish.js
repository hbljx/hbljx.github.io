// Draw at a common height so the compass, rivets and seals keep their proportions
// on the narrow garage hatch, the double entry and the wide vehicle shutter.
function gradient(c, start, end, colors) {
  const g = c.createLinearGradient(0, start, 0, end);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function plate(c, x, y, w, h, cut, fill, edge, line = 2) {
  c.beginPath();
  c.moveTo(x + cut, y);
  c.lineTo(x + w - cut, y); c.lineTo(x + w, y + cut);
  c.lineTo(x + w, y + h - cut); c.lineTo(x + w - cut, y + h);
  c.lineTo(x + cut, y + h); c.lineTo(x, y + h - cut);
  c.lineTo(x, y + cut); c.closePath();
  c.fillStyle = fill; c.fill();
  if (edge) { c.strokeStyle = edge; c.lineWidth = line; c.stroke(); }
}

function medallion(c, x, y, radius, outside, emblem) {
  c.save();
  c.translate(x, y); c.scale(radius / 100, radius / 100);
  const circle = (r, color) => {
    c.fillStyle = color;
    c.beginPath(); c.arc(0, 0, r, 0, 2 * Math.PI); c.fill();
  };
  circle(100, '#102530');
  circle(96, gradient(c, -96, 96, ['#f7e8b5', '#c58648', '#7c462a', '#f0bd76']));
  circle(85, '#0e2630');
  circle(81, outside ? '#81fff2' : '#fcd794');
  circle(78, gradient(c, -78, 78, ['#123441', '#1c5c65']));
  c.fillStyle = '#9bdada';
  for (let i = 0; i < 48; i++) {
    c.fillRect(-1, -75, 2, i % 3 ? 4 : 9);
    c.rotate(Math.PI / 24);
  }
  for (let i = 0; i < 8; i++) {
    c.save(); c.translate(0, -90);
    circle(4, '#ffe8b6'); circle(2.6, '#59382d');
    c.restore();
    c.rotate(Math.PI / 4);
  }
  if (emblem === 'garage') {
    // A steering wheel identifies both garage entrances from the water.
    circle(58, '#efb465'); circle(49, '#132d39');
    c.fillStyle = '#f9ce85';
    c.fill(new Path2D('M-53 -14H53V-1L24 8 14 19 8 53H-8L-14 19 -24 8 -53 -1Z'));
    circle(19, '#18404b'); circle(12, '#ffdbae');
  } else if (emblem === 'dive') {
    c.fillStyle = '#ffdea2';
    c.fill(new Path2D('M0 21C-7 -21 -46 0 -55 -42Q-16 -42 0 -22Q16 -42 55 -42C46 0 7 -21 0 21Z'));
    c.strokeStyle = '#84e8e4'; c.lineWidth = 5;
    c.stroke(new Path2D('M-52 25q13 -10 26 0t26 0 26 0 26 0 M-31 40q15 -10 31 0t31 0'));
  } else {
    for (let i = 0; i < 8; i++) {
      const length = i % 2 ? 47 : 72;
      for (const sign of [-1, 1]) {
        c.fillStyle = i % 2 ? (sign < 0 ? '#85d5ce' : '#358893') : (sign < 0 ? '#fff1c6' : '#f2a550');
        c.beginPath(); c.moveTo(0, 0); c.lineTo(sign * 13, -16); c.lineTo(0, -length); c.fill();
      }
      c.rotate(Math.PI / 4);
    }
    circle(16, '#0f2c36'); circle(12, '#e6a565'); circle(7, '#fff2bf');
  }
  c.restore();
}

function port(c, x, y, w, h, outside) {
  plate(c, x - 4, y - 4, w + 8, h + 8, 14, '#0e2430', '#9dbbbe');
  plate(c, x, y, w, h, 11, gradient(c, y, y + h, ['#092936', '#15536a', '#318c96']), '#366173');
  c.save(); c.clip();
  c.fillStyle = '#c1ffff30';
  for (const dx of [w * .24, w * .24 + 30, w * .76]) {
    c.beginPath();
    c.moveTo(x + dx, y); c.lineTo(x + dx + 17, y);
    c.lineTo(x + dx - 18, y + h); c.lineTo(x + dx - 35, y + h); c.fill();
  }
  c.fillStyle = outside ? '#63efe6' : '#ffe5a0';
  c.fillRect(x + 12, y + 4, w - 24, 3);
  c.fillStyle = '#bcecec';
  for (let i = 0; i < w - 20; i += 14) c.fillRect(x + 11 + i, y + h - 7, 6, 2);
  c.restore();
}

export function paintPressureDoor(c, width, outside, emblem, shutter = false) {
  const half = width / 2;
  const dark = '#112936', edge = outside ? '#7197ac' : '#a4c4bc';
  const stripe = outside ? '#66f6ec' : '#ffe1a2';
  const shell = gradient(c, 0, 384, outside
    ? ['#789aaa', '#375b72', '#203c53', '#355a72']
    : ['#f6edd5', '#c3d8cf', '#89aea8', '#5b8987']);
  const enamel = gradient(c, 60, 324, outside
    ? ['#2e5869', '#152e42', '#193c50'] : ['#407a79', '#1a4b53', '#21606a']);
  c.fillStyle = dark; c.fillRect(0, 0, width, 384);
  for (const right of [false, true]) {
    c.save();
    if (right) { c.translate(width, 0); c.scale(-1, 1); }
    const end = half - (shutter ? 0 : 4);
    plate(c, 4, 5, end - 4, 374, 12, '#243e48', edge);
    plate(c, 11, 12, end - 13, 360, 18, shell, dark, 3);
    plate(c, 24, 44, end - 22, 293, 24, dark, edge, 3);
    plate(c, 30, 50, end - 29, 281, 21, enamel, '#4b797f');
    // Pinstriping turns the corners of the enamel recess.
    c.strokeStyle = stripe; c.lineWidth = 3;
    c.stroke(new Path2D(`M37 157V75L55 57H${end - 25}l16 16 M37 228v80l16 16H${end - 25}l16 -16`));
    for (const x of [31, end - 24]) for (const y of [28, 356]) {
      plate(c, x-5, y-5, 10, 10, 3, dark, '#d7e2d5', 1.5);
      c.fillStyle = '#789a9b'; c.fillRect(x-3, y-2, 6, 3);
    }
    for (const y of [134, 192, 250]) {
      plate(c, 8, y - 11, 21, 22, 4, '#1d3745', edge);
      c.fillStyle = '#e5ae68'; c.fillRect(9, y - 5, 15, 10);
    }
    // Broad doors have two side ports. The narrow gates carry the same
    // instruments above the handwheel, clear of its bezel.
    const wide = half > 260, portWidth = wide ? half - 166 : half - 73;
    if (shutter) {
      const pane = (portWidth - 22)/2;
      for (const x of [52, 74 + pane]) port(c, x, 93, pane, 66, outside);
    } else port(c, 52, wide ? 101 : 72, portWidth, wide ? 66 : 42, outside);
    if (wide) {
      for (let i = 0; i < 4; i++) {
        const y = 220 + i * 13;
        plate(c, 57, y, portWidth * .56, 7, 3, '#0e2b37', '#598384', 1.4);
      }
      for (const dx of [0, 19, 38]) {
        c.fillStyle = stripe;
        c.fill(new Path2D(shutter ? `M${half-145} ${222-dx}l20 -16 20 16v10l-20 -16 -20 16Z` :
          `M${half - 100 - dx} 179l-16 13 16 13h-9l-16 -13 16 -13Z`));
      }
    }
    for (let x = 51; x < half - 49; x += 18) {
      c.fillStyle = '#203741';
      c.fill(new Path2D(`M${x} 362l9 -14h11l-9 14Z`));
    }
    c.fillStyle = '#d59853';
    c.fillRect(48, 290, half - 48, 5);
    c.fillStyle = stripe;
    c.fillRect(48, 301, half - 76, 2);
    c.restore();
  }
  medallion(c, half, 196, half > 260 ? 89 : 75, outside, emblem);
  if (shutter) {
    // The pressure-rated roller is a continuous curtain, with slats that
    // disappear one by one under the hood as it rolls up.
    for (let y = 0; y < 384; y += 24) {
      c.fillStyle = '#b6ebec40'; c.fillRect(0, y, width, 2);
      c.fillStyle = '#041b29ae'; c.fillRect(0, y + 21, width, 3);
    }
  } else {
    c.fillStyle = '#0b1b23'; c.fillRect(half - 2, 0, 4, 384);
  }
}
