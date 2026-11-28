import { drawOpticsGem } from './search-optics-gem.js';

// Lens, iris, and jewel positions are measured against the untrimmed concept artwork.
const TAU = Math.PI * 2;
const LENSES = [
  { x: 216, y: 253, rx: 37, ry: 74, tilt: .15 },
  { x: 373, y: 265, rx: 48, ry: 108, tilt: .13 },
  { x: 503, y: 280, rx: 70, ry: 145, tilt: .12 },
];
const BEAM = [[146, 251], [215, 258], [296, 264], [371, 272], [447, 277], [549, 285]];
const SOCKET = [109, 259];
const SOCKET_RECESS = [[87, 245], [95, 236.5], [130, 237], [130, 280], [95.5, 281], [86.5, 273]];
const SEATED_ANGLE = { yaw: .38, pitch: -.22, roll: -.09 };
const GEMS = {
  baidu: { source: [235, 88], color: '#43f6b2', body: '#098d70', shadow: '#063832', light: '#c8fff1' },
  bing: { source: [268, 111], color: '#55b7ff', body: '#145dc8', shadow: '#142b65', light: '#d7f3ff' },
  google: { source: [347, 77], color: '#d388ff', body: '#8b38c1', shadow: '#381d65', light: '#f3daff' },
  yuanbao: { source: [429, 61], color: '#ffb767', body: '#c2621e', shadow: '#60290e', light: '#fff1c1' },
};

const clamp = value => Math.max(0, Math.min(1, value));
const lerp = (from, to, fraction) => from + (to - from) * fraction;
const easeOut = fraction => 1 - (1 - fraction) ** 3;
const wrap = (value, range) => ((value % range) + range) % range;

function stroke(ctx, color, width, opacity) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = clamp(opacity);
  ctx.stroke();
}

function bloom(ctx, x, y, radius, color, opacity) {
  const halo = ctx.createRadialGradient(x, y, 0, x, y, radius);
  halo.addColorStop(0, color);
  halo.addColorStop(1, 'transparent');
  ctx.globalAlpha = clamp(opacity);
  ctx.fillStyle = halo;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function ellipseArc(ctx, lens, start, end, scale = 1) {
  ctx.beginPath();
  ctx.ellipse(0, 0, lens.rx * scale, lens.ry * scale, 0, start, end);
}

function drawLensCoatings(ctx, state, energy, opacity) {
  const { ink, light, time, reduced, compact, focus, signal, launch, parallaxX } = state;
  const indices = compact ? [0, 2] : [0, 1, 2];
  for (const index of indices) {
    const lens = LENSES[index];
    const turn = reduced ? .9 + index * .91 : time * (.46 + signal * .25) + index * 1.87;
    const settle = reduced || launch === null ? 0 : Math.sin(Math.PI * launch) * (7 - index * 1.4);
    const tilt = reduced ? 0 : Math.max(-1, Math.min(1, parallaxX || 0));
    ctx.save();
    ctx.translate(lens.x - settle, lens.y);
    ctx.rotate(lens.tilt + tilt * .018);

    ellipseArc(ctx, lens, .23, 2.7, .98);
    stroke(ctx, ink, 1.25, opacity * (.17 + energy * .38));
    ellipseArc(ctx, lens, 3.15, 5.53, .985);
    stroke(ctx, light, .85, opacity * (.21 + energy * .24));
    ellipseArc(ctx, lens, turn, turn + .82, .975);
    stroke(ctx, ink, 7, opacity * (.11 + energy * .29));
    stroke(ctx, light, 1.7, opacity * (.37 + energy * .48));

    if (!compact && index === 2) {
      ctx.setLineDash([2, 5]);
      ellipseArc(ctx, lens, .33, 2.56, 1.035);
      stroke(ctx, light, .75, opacity * (.15 + focus * .25));
      ctx.setLineDash([]);
      const rim = wrap(-turn * .67 + .4, TAU);
      ellipseArc(ctx, lens, rim, rim + .36, 1.027);
      stroke(ctx, '#ffe5ac', 1.4, opacity * (.29 + energy * .32));
    }
    ctx.restore();
  }
}

function drawIris(ctx, state, energy, arrival, opacity) {
  const { focus, charge, light, ink, time, reduced } = state;
  const opening = (34 - 9 * focus - 6 * charge - 8 * arrival);
  const twist = reduced ? .22 : time * .35 + focus * .68 + arrival * .46;
  ctx.save();
  ctx.translate(298, 265);
  ctx.rotate(.12);
  ctx.scale(.67, 1);
  ctx.beginPath();
  ctx.arc(0, 0, 53, 0, TAU);
  ctx.clip();
  for (let blade = 0; blade < 6; blade++) {
    ctx.save();
    ctx.rotate(blade * TAU / 6 + twist);
    ctx.beginPath();
    ctx.moveTo(55, -20);
    ctx.quadraticCurveTo(28, -19, opening, 0);
    ctx.quadraticCurveTo(opening * .99, opening * .76, 53, 23);
    ctx.lineTo(61, 12);
    ctx.closePath();
    ctx.fillStyle = '#082b39';
    ctx.globalAlpha = opacity * (.25 + energy * .29);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(53, -19);
    ctx.quadraticCurveTo(28, -19, opening, 0);
    stroke(ctx, ink, 1.15, opacity * (.21 + energy * .43));
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, opening, .36 + twist, 1.63 + twist);
  stroke(ctx, light, 1.15, opacity * (.27 + energy * .52));
  ctx.restore();
}

function beamPoint(fraction) {
  const x = lerp(BEAM[0][0], BEAM.at(-1)[0], fraction);
  for (let index = 1; index < BEAM.length; index++) {
    const [nextX, nextY] = BEAM[index];
    if (x > nextX) continue;
    const [previousX, previousY] = BEAM[index - 1];
    return [x, lerp(previousY, nextY, (x - previousX) / (nextX - previousX))];
  }
  return BEAM.at(-1);
}

function traceBeam(ctx, start, end) {
  const [fromX, fromY] = beamPoint(start);
  const [toX, toY] = beamPoint(end);
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  for (const [x, y] of BEAM) {
    if (x > fromX && x < toX) ctx.lineTo(x, y);
  }
  ctx.lineTo(toX, toY);
  return [toX, toY];
}

function drawBeam(ctx, state, energy, arrival, opacity) {
  const { charge, signal, launch, focus, reduced, time, compact, ink, light } = state;
  const span = launch === null || reduced ? .35 + .65 * charge : easeOut(clamp(launch * 2.4));
  traceBeam(ctx, 0, span);
  stroke(ctx, ink, 13, opacity * (.08 + energy * .27));
  stroke(ctx, ink, 4.8, opacity * (.23 + energy * .5));
  stroke(ctx, light, 1.35, opacity * (.33 + energy * .61));

  if (focus > .02 || signal > .02 || launch !== null) {
    const count = compact ? 1 : 2;
    for (let index = 0; index < count; index++) {
      const fraction = reduced ? .76 - index * .34 : .11 + .89 * wrap(time * (.72 + .43 * signal) + index * .47, 1);
      const end = fraction * span;
      const [x, y] = traceBeam(ctx, Math.max(0, end - .09), end);
      stroke(ctx, ink, 8, opacity * energy * .46);
      stroke(ctx, light, 2, opacity * energy * .95);
      ctx.fillStyle = light;
      ctx.globalAlpha = opacity * energy * .9;
      ctx.fillRect(x - 1.8, y - 1.8, 3.6, 3.6);
    }
  }

  const [focusX, focusY] = BEAM.at(-1);
  bloom(ctx, focusX, focusY, 33 + arrival * 21, ink, opacity * (.12 + energy * .26 + arrival * .21));
  if (arrival <= 0) return;
  ctx.beginPath();
  ctx.moveTo(focusX, focusY);
  ctx.lineTo(522, 259 - arrival * 18);
  ctx.moveTo(focusX, focusY);
  ctx.lineTo(518, 310 + arrival * 15);
  stroke(ctx, ink, 5.6, opacity * arrival * .39);
  stroke(ctx, light, 1.15, opacity * arrival * .85);

  for (let index = 0; index < (compact ? 1 : 3); index++) {
    const phase = (launch - .34 - index * .085) * 2.05;
    if (phase <= 0 || phase >= 1) continue;
    const radius = 5 + phase * 47;
    const x = focusX + phase * 43;
    const y = focusY + phase * 4;
    const fade = Math.sin(phase * Math.PI) * opacity * (1 - index * .17);
    ctx.beginPath();
    ctx.ellipse(x, y, radius * .39, radius, .1, -1.34, 1.23);
    stroke(ctx, ink, 6 - phase * 3, fade * .32);
    stroke(ctx, light, 1.4, fade * .9);
  }
}

function drawSocketRecess(ctx, skin, opacity, power) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...SOCKET_RECESS[0]);
  for (const point of SOCKET_RECESS.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.clip();

  // Replace the painted gem inside the aperture with a dark, recessed seat.
  const well = ctx.createLinearGradient(89, 238, 128, 282);
  well.addColorStop(0, '#041018');
  well.addColorStop(.63, '#081b25');
  well.addColorStop(1, '#17363b');
  ctx.globalAlpha = opacity;
  ctx.fillStyle = well;
  ctx.fillRect(86, 235, 45, 47);
  bloom(ctx, SOCKET[0] + 3, SOCKET[1] + 6, 25, skin.color, opacity * (.09 + power * .34));

  ctx.beginPath();
  ctx.moveTo(91, 249);
  ctx.lineTo(96, 243);
  ctx.lineTo(122, 243);
  ctx.moveTo(91.5, 270);
  ctx.lineTo(98, 276);
  ctx.lineTo(123, 275.5);
  stroke(ctx, '#366066', 1.4, opacity * .55);
  stroke(ctx, skin.light, .62, opacity * (.12 + power * .47));
  ctx.restore();
}

function flightPoint(source, t) {
  const [x0, y0] = source;
  const [x3, y3] = SOCKET;
  const x1 = lerp(x0, x3, .24), y1 = y0 - 27;
  const x2 = x3 + 17, y2 = y3 - 61;
  const u = 1 - t;
  return [
    u ** 3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3,
    u ** 3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3,
  ];
}

function drawGemWake(ctx, skin, travel, swing, opacity) {
  const start = Math.max(0, travel - .17);
  const source = skin.source;
  const [x0, y0] = flightPoint(source, start);
  const [x1, y1] = flightPoint(source, travel);
  const trail = ctx.createLinearGradient(x0, y0, x1, y1);
  trail.addColorStop(0, 'transparent');
  trail.addColorStop(.65, skin.color);
  trail.addColorStop(1, skin.light);

  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let step = 1; step <= 7; step++) ctx.lineTo(...flightPoint(source, lerp(start, travel, step / 7)));
  stroke(ctx, trail, 8.5, opacity * swing * .25);
  stroke(ctx, trail, 1.35, opacity * swing * .84);

  for (let mote = 1; mote <= 3; mote++) {
    const t = travel - mote * .055;
    if (t <= 0) break;
    const [x, y] = flightPoint(source, t);
    ctx.globalAlpha = opacity * swing * (.8 - mote * .15);
    ctx.fillStyle = mote === 1 ? skin.light : skin.color;
    ctx.fillRect(x - 1, y + (mote % 2 ? 3 : -6), 2.25, 2.25);
  }
}

function drawEngineSocket(ctx, state, energy, opacity) {
  const { engine, previousEngine, engineProgress, reduced, focus, parallaxX, parallaxY } = state;
  const skin = GEMS[engine] || GEMS.baidu;
  const previous = GEMS[previousEngine] || GEMS.baidu;
  const changing = !reduced && skin !== previous && engineProgress < 1;
  const progress = changing ? engineProgress : 1;
  const entrance = clamp((progress - .10) / .90);
  const travel = 1 - (1 - entrance) ** 1.25;
  const swing = Math.sin(Math.PI * travel);
  const contact = changing ? Math.sin(Math.PI * clamp((progress - .76) / .24)) : 0;
  const socketSkin = progress < .48 ? previous : skin;
  const [socketX, socketY] = SOCKET;
  bloom(ctx, socketX, socketY, 24 + contact * 9, socketSkin.color, opacity * (.11 + energy * .13 + contact * .24));
  drawSocketRecess(ctx, socketSkin, opacity, (.21 + energy * .64) * (changing ? .57 + travel * .43 : 1));

  if (!changing) {
    drawOpticsGem(ctx, {
      x: socketX, y: socketY, size: 16, skin, opacity, energy,
      yaw: SEATED_ANGLE.yaw + (reduced ? 0 : parallaxX * focus * .11),
      pitch: SEATED_ANGLE.pitch + (reduced ? 0 : parallaxY * focus * .08),
      roll: SEATED_ANGLE.roll,
    });
    return;
  }

  const leaving = clamp(progress / .27);
  if (leaving < 1) {
    drawOpticsGem(ctx, {
      x: socketX + leaving * 2, y: socketY + leaving * 2, size: lerp(16, 10, leaving),
      skin: previous, opacity: opacity * (1 - leaving), energy: energy * (1 - leaving),
      yaw: SEATED_ANGLE.yaw - leaving * .43, pitch: SEATED_ANGLE.pitch + leaving * .21, roll: SEATED_ANGLE.roll,
    });
  }
  if (travel <= 0) return;

  const [x, y] = flightPoint(skin.source, travel);
  const alpha = opacity * clamp(entrance * 8);
  drawGemWake(ctx, skin, travel, swing, alpha);
  bloom(ctx, x, y, 17 + swing * 13, skin.color, alpha * (.26 * swing + .13 * contact));
  drawOpticsGem(ctx, {
    x, y, size: lerp(12, 16, travel) + swing * 6.5,
    skin, opacity: alpha, energy: clamp(energy + .24 * swing + .31 * contact),
    yaw: SEATED_ANGLE.yaw + (1 - travel) ** 1.18 * TAU * .81,
    pitch: SEATED_ANGLE.pitch + swing * .76,
    roll: SEATED_ANGLE.roll + swing * Math.cos(travel * Math.PI) * .49,
  });

  if (contact > .01) {
    ctx.beginPath();
    ctx.moveTo(125, 241);
    ctx.lineTo(134, 237 - contact * 5);
    ctx.moveTo(127, 275);
    ctx.lineTo(135, 278 + contact * 4);
    stroke(ctx, skin.color, 3.9, opacity * contact * .24);
    stroke(ctx, skin.light, 1, opacity * contact * .78);
  }
}
export function drawOptics(ctx, state, drawArtwork) {
  const { focus, charge, signal, launch, reduced } = state;
  const arrival = reduced || launch === null ? 0 : clamp(1 - Math.abs(launch - .43) / .35);
  const energy = clamp(.17 + .26 * focus + .37 * charge + .21 * signal + .43 * arrival);
  ctx.save();
  const opacity = state.entrance;
  drawArtwork();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  drawIris(ctx, state, energy, arrival, opacity);
  drawBeam(ctx, state, energy, arrival, opacity);
  drawLensCoatings(ctx, state, energy, opacity);
  drawEngineSocket(ctx, state, energy, opacity);
  ctx.restore();
}
