import { drawOpticsGem } from './search-optics-gem.js?v=20261129-optics-switch';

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
const SWITCH_TURN = Math.PI / 15;
const GEMS = {
  baidu: {
    source: [235, 88], radius: 15,
    color: [67, 246, 178], body: [9, 141, 112], shadow: [6, 56, 50], light: [200, 255, 241],
  },
  bing: {
    source: [268, 111], radius: 23,
    color: [85, 183, 255], body: [20, 93, 200], shadow: [20, 43, 101], light: [215, 243, 255],
  },
  google: {
    source: [347, 77], radius: 23,
    color: [211, 136, 255], body: [139, 56, 193], shadow: [56, 29, 101], light: [243, 218, 255],
  },
  yuanbao: {
    source: [429, 61], radius: 23,
    color: [255, 183, 103], body: [194, 98, 30], shadow: [96, 41, 14], light: [255, 241, 193],
  },
};

const clamp = value => Math.max(0, Math.min(1, value));
const lerp = (from, to, fraction) => from + (to - from) * fraction;
const wrap = (value, range) => ((value % range) + range) % range;
const rgb = color => `rgb(${color.map(Math.round).join(',')})`;

function smooth(fraction) {
  const progress = clamp(fraction);
  return progress ** 2 * (3 - 2 * progress);
}

const ease = (from, to, progress) => smooth((progress - from) / (to - from));
const pulse = (progress, start, rise, fall, end) =>
  ease(start, rise, progress) * (1 - ease(fall, end, progress));

function mixSkins(from, to, amount) {
  if (amount <= 0) return from;
  if (amount >= 1) return to;
  const channels = (left, right) => left.map((value, index) => lerp(value, right[index], amount));
  return {
    color: channels(from.color, to.color),
    body: channels(from.body, to.body),
    shadow: channels(from.shadow, to.shadow),
    light: channels(from.light, to.light),
  };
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

function drawSourceFlash(ctx, gem, ink, light, opacity) {
  const [x, y] = gem.source;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  bloom(ctx, x, y, gem.radius, ink, opacity * .62);
  bloom(ctx, x - 2, y - 3, gem.radius * .46, light, opacity * .49);
  ctx.restore();
}

function drawSwitchBeam(ctx, progress, ink, light, opacity) {
  const head = (progress - .46) / .46;
  const strength = opacity * pulse(progress, .46, .53, .90, 1);
  if (strength <= 0) return;
  const start = clamp(head - .20);
  const end = clamp(head);
  const [endX, endY] = traceBeam(ctx, start, end);
  const beam = ctx.createLinearGradient(...beamPoint(start), endX, endY);
  beam.addColorStop(0, 'transparent');
  beam.addColorStop(.62, ink);
  beam.addColorStop(1, light);

  ctx.save();
  // Tint the mint ray baked into the illustration under the moving highlight.
  ctx.globalCompositeOperation = 'color';
  stroke(ctx, beam, 7, strength * .86);
  ctx.restore();
  stroke(ctx, beam, 5, strength * .28);
  stroke(ctx, beam, 1.65, strength * .94);

  const firstX = BEAM[0][0], lastX = BEAM.at(-1)[0];
  for (const lens of LENSES) {
    const center = (lens.x - firstX) / (lastX - firstX);
    const intensity = strength * (1 - smooth(Math.abs(head - center - .045) / .16));
    if (intensity <= .001) continue;

    ctx.save();
    ctx.translate(lens.x, lens.y);
    ctx.rotate(lens.tilt);
    ctx.save();
    ellipseArc(ctx, lens, 0, TAU, .975);
    ctx.clip();
    bloom(ctx, 0, 5, lens.rx * .83, ink, intensity * .48);
    ctx.restore();

    ellipseArc(ctx, lens, -.47, .52, .98);
    const rim = ctx.createLinearGradient(0, -lens.ry * .49, 0, lens.ry * .52);
    rim.addColorStop(0, 'transparent');
    rim.addColorStop(.40, ink);
    rim.addColorStop(.60, light);
    rim.addColorStop(1, 'transparent');
    stroke(ctx, rim, 5, intensity * .35);
    stroke(ctx, rim, 1.3, intensity * .90);
    ctx.restore();
  }
}

function drawEngineSocket(ctx, state, energy, opacity, skin, turn, sweep) {
  const { ink, light, reduced, focus, parallaxX, parallaxY } = state;
  const [x, y] = SOCKET;
  const yaw = SEATED_ANGLE.yaw + turn + (reduced ? 0 : parallaxX * focus * .11);
  const pitch = SEATED_ANGLE.pitch + (reduced ? 0 : parallaxY * focus * .08);
  bloom(ctx, x, y, 24, ink, opacity * (.09 + energy * .11));
  drawSocketRecess(ctx, ink, light, opacity, .21 + energy * .64);
  drawOpticsGem(ctx, {
    x, y, size: 16, skin, opacity, energy, yaw, pitch, roll: SEATED_ANGLE.roll, sweep,
    crownLight: 1 - smooth(turn / SWITCH_TURN) * .78,
  });
}

export function createOpticsEffect() {
  let skin, skinFrom;
  let turn = 0, turnFrom = 0;
  return {
    engineChanged() {
      // Interruptions start at the color and angle in the last painted frame.
      skinFrom = skin;
      turnFrom = turn;
    },
    draw(ctx, state, drawArtwork) {
      const { focus, charge, signal, launch, reduced, breath = .5 } = state;
      const target = GEMS[state.engine] || GEMS.baidu;
      const progress = reduced ? 1 : state.engineTime;
      const arrival = reduced || launch === null ? 0 : pulse(launch, .1, .37, .46, 1);
      const energy = clamp(.13 + .07 * breath + .19 * focus + .29 * charge + .13 * signal + .36 * arrival);
      const opacity = state.entrance;
      skin = mixSkins(skinFrom || GEMS[state.previousEngine] || target, target, ease(.15, .51, progress));
      turn = lerp(turnFrom, SWITCH_TURN, ease(.11, .36, progress)) * (1 - ease(.40, .70, progress));
      const shine = pulse(progress, .12, .24, .40, .57);
      const sweep = shine ? { position: lerp(-1.18, 1.18, clamp((progress - .12) / .43)), strength: shine } : null;

      ctx.save();
      drawArtwork(.94);
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      drawIris(ctx, state, energy, arrival, opacity);
      drawBeam(ctx, state, energy, arrival, opacity);
      drawLensCoatings(ctx, state, energy, opacity);
      if (progress < 1) {
        const ink = rgb(target.color), light = rgb(target.light);
        const flash = pulse(progress, 0, .065, .12, .29);
        if (flash) drawSourceFlash(ctx, target, ink, light, opacity * flash);
        drawSwitchBeam(ctx, progress, ink, light, opacity);
      }
      drawEngineSocket(ctx, state, energy, opacity, skin, turn, sweep);
      ctx.restore();
    },
    drawClick,
  };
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
