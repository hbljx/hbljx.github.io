import { drawOpticsGem } from './search-optics-gem.js';

// Lens, iris, and jewel positions are measured against the untrimmed concept artwork.
const TAU = Math.PI * 2;
const LENSES = [
  { x: 216, y: 253, rx: 37, ry: 74, tilt: .15 },
  { x: 373, y: 265, rx: 48, ry: 108, tilt: .13 },
  { x: 503, y: 280, rx: 70, ry: 145, tilt: .12 },
];
const LENS_INDICES = [0, 1, 2];
const COMPACT_LENS_INDICES = [0, 2];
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
const wrap = (value, range) => ((value % range) + range) % range;

function smooth(fraction) {
  const progress = clamp(fraction);
  return progress ** 2 * (3 - 2 * progress);
}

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
  const { ink, light, time, motionTime = time, reduced, compact, focus, parallaxX } = state;
  const indices = compact ? COMPACT_LENS_INDICES : LENS_INDICES;
  for (const index of indices) {
    const lens = LENSES[index];
    const turn = reduced ? .9 + index * .91 : .9 + motionTime * .4 - index * .42;
    const reflection = reduced ? .38 : (.5 + .5 * Math.cos(motionTime * 1.45 - index * 1.12 - .5)) ** 2;
    const tilt = reduced ? 0 : Math.max(-1, Math.min(1, parallaxX || 0));
    ctx.save();
    ctx.translate(lens.x, lens.y);
    ctx.rotate(lens.tilt + tilt * .018);

    ellipseArc(ctx, lens, .23, 2.7, .98);
    stroke(ctx, ink, 1.15, opacity * (.13 + energy * .28));
    ellipseArc(ctx, lens, 3.15, 5.53, .985);
    stroke(ctx, light, .85, opacity * (.17 + energy * .19));

    const end = turn + .88;
    const sheen = ctx.createLinearGradient(
      Math.cos(turn) * lens.rx, Math.sin(turn) * lens.ry,
      Math.cos(end) * lens.rx, Math.sin(end) * lens.ry,
    );
    sheen.addColorStop(0, 'transparent');
    sheen.addColorStop(.29, ink);
    sheen.addColorStop(.58, light);
    sheen.addColorStop(1, 'transparent');
    ellipseArc(ctx, lens, turn, end, .975);
    stroke(ctx, sheen, 4.8, opacity * reflection * (.17 + energy * .18));
    stroke(ctx, sheen, 1.35, opacity * reflection * (.4 + energy * .37));

    if (!compact && index === 2) {
      ctx.setLineDash([2, 5]);
      ellipseArc(ctx, lens, .33, 2.56, 1.035);
      stroke(ctx, light, .75, opacity * (.1 + focus * .16));
      ctx.setLineDash([]);
      const rim = wrap(-turn * .67 + .4, TAU);
      ellipseArc(ctx, lens, rim, rim + .36, 1.027);
      stroke(ctx, '#e9d6a9', 1.2, opacity * reflection * (.19 + energy * .26));
    }
    ctx.restore();
  }
}

function drawIris(ctx, state, energy, arrival, opacity) {
  const { focus, charge, light, ink, time, motionTime = time, reduced } = state;
  const opening = 34 - 7 * focus - 5 * charge - 6 * arrival;
  const twist = reduced ? .22 : motionTime * .24 + focus * .35 + arrival * .27;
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
    ctx.globalAlpha = opacity * (.2 + energy * .25);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(53, -19);
    ctx.quadraticCurveTo(28, -19, opening, 0);
    stroke(ctx, ink, 1.05, opacity * (.16 + energy * .32));
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, opening, .36 + twist, 1.63 + twist);
  stroke(ctx, light, 1.05, opacity * (.19 + energy * .4));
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
  const { charge, signal, launch, focus, reduced, time, motionTime = time, compact, ink, light } = state;
  const reach = reduced || launch === null ? 0 : smooth(launch / .3) * (1 - smooth((launch - .57) / .43));
  const span = lerp(.35 + .65 * charge, 1, reach);
  const [endX, endY] = traceBeam(ctx, 0, span);
  const beam = ctx.createLinearGradient(...BEAM[0], endX, endY);
  beam.addColorStop(0, 'transparent');
  beam.addColorStop(.15, ink);
  beam.addColorStop(.72, light);
  beam.addColorStop(1, 'transparent');
  stroke(ctx, beam, 9, opacity * (.055 + energy * .2));
  stroke(ctx, beam, 3.4, opacity * (.115 + energy * .29));
  stroke(ctx, beam, 1.05, opacity * (.16 + energy * .35));

  if (!reduced) {
    const count = compact ? 1 : 2;
    const intensity = .07 + .18 * focus + .14 * signal + .19 * charge + .24 * arrival;
    for (let index = 0; index < count; index++) {
      const progress = wrap(motionTime * .49 + index * .5 + .14, 1);
      const fade = smooth(progress / .2) * (1 - smooth((progress - .72) / .28));
      const end = progress * span;
      const [x, y] = traceBeam(ctx, Math.max(0, end - .09), end);
      stroke(ctx, ink, 5.4, opacity * intensity * fade * .39);
      stroke(ctx, light, 1.35, opacity * intensity * fade * .88);
      ctx.fillStyle = light;
      ctx.globalAlpha = opacity * intensity * fade * .8;
      ctx.fillRect(x - 1.35, y - 1.35, 2.7, 2.7);
    }
  }

  const [focusX, focusY] = BEAM.at(-1);
  bloom(ctx, focusX, focusY, 28 + arrival * 16, ink, opacity * (.055 + energy * .16 + arrival * .16));
  if (arrival <= 0) return;
  ctx.beginPath();
  ctx.moveTo(focusX, focusY);
  ctx.lineTo(522, 259 - arrival * 18);
  ctx.moveTo(focusX, focusY);
  ctx.lineTo(518, 310 + arrival * 15);
  stroke(ctx, ink, 4.5, opacity * arrival * .24);
  stroke(ctx, light, 1.15, opacity * arrival * .62);

  for (let index = 0; index < (compact ? 1 : 2); index++) {
    const phase = (launch - .34 - index * .085) * 2.05;
    if (phase <= 0 || phase >= 1) continue;
    const radius = 5 + phase * 47;
    const x = focusX + phase * 43;
    const y = focusY + phase * 4;
    const fade = Math.sin(phase * Math.PI) * opacity * (1 - index * .17);
    ctx.beginPath();
    ctx.ellipse(x, y, radius * .39, radius, .1, -1.34, 1.23);
    stroke(ctx, ink, 5 - phase * 2.6, fade * .22);
    stroke(ctx, light, 1.25, fade * .62);
  }
}

function drawSocketRecess(ctx, ink, light, opacity, power) {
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
  bloom(ctx, SOCKET[0] + 3, SOCKET[1] + 6, 25, ink, opacity * (.075 + power * .27));

  ctx.beginPath();
  ctx.moveTo(91, 249);
  ctx.lineTo(96, 243);
  ctx.lineTo(122, 243);
  ctx.moveTo(91.5, 270);
  ctx.lineTo(98, 276);
  ctx.lineTo(123, 275.5);
  stroke(ctx, '#366066', 1.4, opacity * .55);
  stroke(ctx, light, .62, opacity * (.1 + power * .38));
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
  const { engine, previousEngine, engineProgress, ink, light, reduced, focus, parallaxX, parallaxY } = state;
  const skin = GEMS[engine] || GEMS.baidu;
  const previous = GEMS[previousEngine] || GEMS.baidu;
  const changing = !reduced && skin !== previous && engineProgress < 1;
  const progress = changing ? engineProgress : 1;
  const entrance = clamp((progress - .10) / .90);
  const travel = 1 - (1 - entrance) ** 1.25;
  const swing = Math.sin(Math.PI * travel);
  const contact = changing ? Math.sin(Math.PI * clamp((progress - .76) / .24)) ** 2 : 0;
  const [socketX, socketY] = SOCKET;
  const yaw = SEATED_ANGLE.yaw + (reduced ? 0 : parallaxX * focus * .11);
  const pitch = SEATED_ANGLE.pitch + (reduced ? 0 : parallaxY * focus * .08);
  bloom(ctx, socketX, socketY, 24 + contact * 7, ink, opacity * (.09 + energy * .11 + contact * .16));
  drawSocketRecess(ctx, ink, light, opacity, (.21 + energy * .64) * (changing ? 1 - .35 * swing : 1));

  if (!changing) {
    drawOpticsGem(ctx, {
      x: socketX, y: socketY, size: 16, skin, opacity, energy,
      yaw, pitch,
      roll: SEATED_ANGLE.roll,
    });
    return;
  }

  const leaving = smooth(progress / .31);
  if (leaving < 1) {
    drawOpticsGem(ctx, {
      x: socketX + leaving * 2, y: socketY + leaving * 2, size: lerp(16, 10, leaving),
      skin: previous, opacity: opacity * (1 - leaving), energy: energy * (1 - leaving),
      yaw: SEATED_ANGLE.yaw - leaving * .43, pitch: SEATED_ANGLE.pitch + leaving * .21, roll: SEATED_ANGLE.roll,
    });
  }
  if (travel <= 0) return;

  const [x, y] = flightPoint(skin.source, travel);
  const alpha = opacity * smooth(entrance * 6);
  drawGemWake(ctx, skin, travel, swing, alpha);
  bloom(ctx, x, y, 17 + swing * 11, skin.color, alpha * (.17 * swing + .10 * contact));
  drawOpticsGem(ctx, {
    x, y, size: lerp(12, 16, travel) + swing * 5,
    skin, opacity: alpha, energy: clamp(energy + .17 * swing + .24 * contact),
    yaw: yaw + (1 - travel) ** 1.18 * TAU * .67,
    pitch: pitch + swing * .61,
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
  const { focus, charge, signal, launch, reduced, breath = .5 } = state;
  const arrival = reduced || launch === null ? 0 : smooth((launch - .1) / .27) * (1 - smooth((launch - .46) / .54));
  const energy = clamp(.13 + .07 * breath + .19 * focus + .29 * charge + .13 * signal + .36 * arrival);
  ctx.save();
  const opacity = state.entrance;
  drawArtwork(.94);
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  drawIris(ctx, state, energy, arrival, opacity);
  drawBeam(ctx, state, energy, arrival, opacity);
  drawLensCoatings(ctx, state, energy, opacity);
  drawEngineSocket(ctx, state, energy, opacity);
  ctx.restore();
}

const REFRACTED_RAYS = [-.46, -.22, 0, .24, .51];

export function drawClick(ctx, { ink, light }, x, y, progress) {
  const flash = 1 - smooth(progress / .48);
  const sweep = 1 - (1 - progress) ** 3;
  const fade = 1 - smooth(progress);
  const reach = 15 + sweep * 108;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(.1);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  if (flash > 0) {
    bloom(ctx, 0, 0, 27 + sweep * 16, ink, flash * .45);
    ctx.beginPath();
    ctx.moveTo(-38 - sweep * 62, 0);
    ctx.lineTo(0, 0);
    stroke(ctx, ink, 7, flash * .26);
    stroke(ctx, light, 2.2, flash * .88);
  }

  ctx.beginPath();
  for (const slope of REFRACTED_RAYS) {
    const tip = reach * (1 - Math.abs(slope) * .36);
    const tail = tip * smooth((progress - .22) / .78);
    ctx.moveTo(tail, tail * slope);
    ctx.lineTo(tip, tip * slope);
  }
  stroke(ctx, ink, 7, fade * .27);
  stroke(ctx, light, 1.8, fade * .93);

  const prism = 8 + sweep * 4;
  ctx.beginPath();
  ctx.moveTo(-prism, 0);
  ctx.lineTo(0, -prism * 1.35);
  ctx.lineTo(prism, 0);
  ctx.lineTo(0, prism * 1.35);
  ctx.closePath();
  stroke(ctx, light, 2, fade ** 2 * .92);
  ctx.restore();
}
