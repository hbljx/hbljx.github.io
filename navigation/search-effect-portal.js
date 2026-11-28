// The portal surfaces are registered to the untrimmed 640 × 533 concept image.
const TAU = Math.PI * 2;
const APERTURE = [
  [204, 158], [226, 173], [292, 153], [352, 145], [352, 169], [369, 177],
  [382, 176], [382, 193], [399, 202], [399, 224], [413, 230], [407, 407],
  [402, 419], [383, 431], [382, 459], [368, 471], [331, 463], [313, 445],
  [307, 433], [274, 430], [248, 439], [219, 442], [183, 457], [184, 417],
  [173, 409], [174, 322], [185, 301], [185, 268], [198, 263], [198, 246],
  [206, 242], [206, 219], [214, 210], [215, 194], [204, 184],
];
const LOCKS = [[282, 103, 16], [157, 249, 7], [433, 230, 8]];

const clamp = value => Math.max(0, Math.min(1, value));
const mix = (from, to, amount) => from + (to - from) * amount;
const smooth = value => value * value * (3 - 2 * value);

function stroke(ctx, color, width, alpha) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = clamp(alpha);
  ctx.stroke();
}

function halo(ctx, x, y, radius, color, alpha) {
  const light = ctx.createRadialGradient(x, y, 1, x, y, radius);
  light.addColorStop(0, color);
  light.addColorStop(1, 'transparent');
  ctx.fillStyle = light;
  ctx.globalAlpha = clamp(alpha);
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function polygon(ctx, vertices) {
  ctx.beginPath();
  ctx.moveTo(...vertices[0]);
  for (let index = 1; index < vertices.length; index++) ctx.lineTo(...vertices[index]);
  ctx.closePath();
}

function depthArch(ctx, x, y, width, height) {
  ctx.beginPath();
  ctx.moveTo(x - width, y + height);
  ctx.lineTo(x - width, y - height * .41);
  ctx.lineTo(x - width * .76, y - height * .41);
  ctx.lineTo(x - width * .76, y - height * .7);
  ctx.lineTo(x - width * .48, y - height * .7);
  ctx.lineTo(x - width * .48, y - height * .93);
  ctx.lineTo(x + width * .46, y - height);
  ctx.lineTo(x + width * .46, y - height * .76);
  ctx.lineTo(x + width * .76, y - height * .76);
  ctx.lineTo(x + width * .76, y - height * .5);
  ctx.lineTo(x + width, y - height * .5);
  ctx.lineTo(x + width, y + height * .83);
}

function drawDepth(ctx, state, opening, flash, opacity) {
  const { compact, time, reduced, ink, light } = state;
  const depthCount = compact ? 3 : 5;
  halo(ctx, 326, 338, 95, ink, opacity * (.09 + opening * .25 + flash * .16));
  for (let index = 0; index < depthCount; index++) {
    const depth = index / (depthCount - 1);
    const tick = reduced ? .45 : .55 + .45 * Math.sin(time * 2 - depth * 8);
    const scale = mix(.32, 1, depth);
    const x = mix(334, 296, depth) + (reduced ? 0 : (state.parallaxX || 0) * depth * 4);
    const y = mix(326, 315, depth);
    depthArch(ctx, x, y, 88 * scale, 111 * scale);
    stroke(ctx, ink, 8 * scale, opacity * (.035 + opening * .13 + flash * .13));
    stroke(ctx, light, 1.25 * scale, opacity * (.055 + opening * .19) * tick * (1 - depth * .24));
  }
}

function foldX(side, row, opening, strength, time) {
  const seam = 291 - 10 * Math.sin(row * Math.PI) + row * 13;
  const swell = Math.sin(Math.PI * row) ** .75;
  const spread = opening * (12 + 73 * swell + 38 * row);
  const flutter = strength * (2 + 4 * swell) * Math.sin(row * 11 - time * 2.8 + side * .78);
  return seam + side * (spread + flutter);
}

function foldLine(ctx, side, opening, strength, time, offset = 0) {
  for (let step = 0; step <= 16; step++) {
    const row = step / 16;
    const x = foldX(side, row, opening, strength, time) + offset * (1 - row * .23);
    const y = mix(151, 480, row);
    if (step === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
}

function traceTexture(ctx, point, vertices) {
  ctx.moveTo(...point(...vertices[0]));
  for (let index = 1; index < vertices.length; index++) {
    ctx.lineTo(...point(...vertices[index]));
  }
}

function drawSteppedLattice(ctx, point, phase, compact, opacity) {
  const count = compact ? 5 : 8;
  const drift = Math.sin(phase * .8) * .024;
  ctx.beginPath();
  for (let index = 0; index < count; index++) {
    const row = .13 + index / count * .74 + drift;
    const turn = index % 2 ? .55 : .35;
    traceTexture(ctx, point, [[.06, row], [turn, row], [turn, row - .035], [.94, row - .035]]);
    traceTexture(ctx, point, [[turn, row], [turn, row + .043], [turn + .15, row + .043]]);
  }
  stroke(ctx, '#97f9d2', 1.5, opacity * .78);
  ctx.beginPath();
  traceTexture(ctx, point, [[.18, .08], [.18, .36], [.27, .36], [.27, .64], [.18, .64], [.18, .91]]);
  traceTexture(ctx, point, [[.75, .11], [.75, .42], [.64, .42], [.64, .68], [.75, .68], [.75, .94]]);
  stroke(ctx, '#60e6bb', .9, opacity * .54);
}

function drawDoubleStream(ctx, point, phase, compact, opacity) {
  const segments = compact ? 14 : 20;
  ctx.beginPath();
  for (let band = 0; band < 2; band++) {
    for (let step = 0; step <= segments; step++) {
      const row = mix(.08, .95, step / segments);
      const wave = Math.sin(row * 11 - phase * 1.9 + band * 2.2);
      const [x, y] = point(.36 + band * .30 + wave * .13, row);
      if (step === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }
  stroke(ctx, '#4997ff', 6.8, opacity * .25);
  stroke(ctx, '#b3e8ff', 1.65, opacity * .90);
}

function drawPrismTexture(ctx, point, phase, compact, opacity) {
  const count = compact ? 3 : 5;
  const colors = ['#d1abff', '#a4e4ff', '#ffa8dc'];
  for (let tint = 0; tint < colors.length; tint++) {
    ctx.beginPath();
    for (let index = 0; index < count; index++) {
      const row = .23 + index / count * .60;
      const center = .5 + Math.sin(phase * .84 - index * .75) * .095;
      const offset = (tint - 1) * .08;
      traceTexture(ctx, point, [
        [center - .28 + offset, row + .048], [center + offset, row - .086],
        [center + .28 + offset, row + .048], [center - .28 + offset, row + .048],
      ]);
    }
    stroke(ctx, colors[tint], tint === 0 ? 1.5 : .95, opacity * (tint === 0 ? .81 : .47));
  }
}

function drawAmberRipples(ctx, point, phase, compact, opacity) {
  const count = compact ? 3 : 5;
  for (let index = 0; index < count; index++) {
    const radius = (index / count + .08 + phase * .075) % 1;
    const width = mix(.06, .48, radius), height = mix(.046, .32, radius);
    const y = .57;
    const edge = .5 - width, far = .5 + width;
    ctx.beginPath();
    traceTexture(ctx, point, [
      [edge, y - height * .72], [edge + width * .32, y - height],
      [far - width * .32, y - height], [far, y - height * .72],
      [far, y + height * .72], [far - width * .32, y + height],
      [edge + width * .32, y + height], [edge, y + height * .72], [edge, y - height * .72],
    ]);
    stroke(ctx, '#ffb164', 4.2, opacity * Math.sin(radius * Math.PI) * .22);
    stroke(ctx, '#ffdaad', 1.55, opacity * Math.sin(radius * Math.PI) * .90);
  }
}

const TEXTURES = {
  baidu: drawSteppedLattice,
  bing: drawDoubleStream,
  google: drawPrismTexture,
  yuanbao: drawAmberRipples,
};

function drawCurtainTexture(ctx, side, outer, state, opening, strength, phase, energy, opacity) {
  const { compact, engine, previousEngine, engineProgress, reduced } = state;
  const point = (across, row) => [
    mix(outer, foldX(side, row, opening, strength, phase), across),
    mix(151, 480, row) + side * (1 - across) * 5,
  ];
  const amount = opacity * (.36 + energy * .43) * (1 - opening * .47);
  const current = TEXTURES[engine] || TEXTURES.baidu;
  const previous = TEXTURES[previousEngine];
  const blend = !reduced && previous && previous !== current ? clamp(engineProgress) : 1;
  if (blend < 1) previous(ctx, point, phase, compact, amount * (1 - blend));
  if (blend > 0) current(ctx, point, phase, compact, amount * blend);
}

function drawCurtain(ctx, side, state, opening, energy, opacity) {
  const { time, reduced, compact, ink, light } = state;
  const phase = reduced ? 0 : time;
  const strength = reduced ? 0 : .25 + energy * .75;
  const outer = side === -1 ? 154 : 428;
  const mid = foldX(side, .52, opening, strength, phase);
  const membrane = ctx.createLinearGradient(outer, 0, mid, 0);
  membrane.addColorStop(0, '#102133');
  membrane.addColorStop(.62, '#221847');
  membrane.addColorStop(.91, '#362863');
  membrane.addColorStop(1, ink);

  ctx.save();
  ctx.beginPath();
  foldLine(ctx, side, opening, strength, phase);
  ctx.lineTo(outer, 480);
  ctx.lineTo(outer, 151);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#0d122c';
  ctx.globalAlpha = opacity * (.77 - opening * .28);
  ctx.fillRect(156, 149, 276, 332);
  ctx.fillStyle = membrane;
  ctx.globalAlpha = opacity * (.43 + energy * .18);
  ctx.fillRect(156, 149, 276, 332);

  for (let rib = 1; rib <= (compact ? 3 : 6); rib++) {
    ctx.beginPath();
    foldLine(ctx, side, opening, strength, phase, side * rib * 8);
    const ripple = reduced ? .65 : .55 + .45 * Math.sin(phase * 2.4 - rib * .82);
    stroke(ctx, rib % 3 ? ink : light, rib % 3 ? .9 : 1.25, opacity * (.10 + .23 * energy) * ripple);
  }

  const segmentCount = compact ? 7 : 11;
  for (let index = 1; index < segmentCount; index++) {
    const row = index / segmentCount;
    const edge = foldX(side, row, opening, strength, phase);
    const y = mix(151, 480, row);
    const steps = 1 + index % 3;
    ctx.beginPath();
    ctx.moveTo(edge, y);
    ctx.lineTo(edge + side * 15, y + 2);
    ctx.lineTo(edge + side * 15, y + steps * 3);
    ctx.lineTo(edge + side * 72, y + steps * 3 + 6);
    stroke(ctx, light, .74, opacity * (.09 + energy * .16));
  }
  drawCurtainTexture(ctx, side, outer, state, opening, strength, phase, energy, opacity);
  ctx.restore();

  ctx.beginPath();
  foldLine(ctx, side, opening, strength, phase);
  stroke(ctx, ink, 13, opacity * (.11 + energy * .25));
  stroke(ctx, ink, 4.1, opacity * (.24 + energy * .49));
  stroke(ctx, light, 1.28, opacity * (.31 + energy * .57));
}

function cube(ctx, x, y, size, ink, light, opacity) {
  const lift = size * .48;
  polygon(ctx, [[x - size, y], [x, y - lift], [x + size, y], [x, y + lift]]);
  ctx.fillStyle = light;
  ctx.globalAlpha = opacity * .58;
  ctx.fill();
  polygon(ctx, [[x - size, y], [x, y + lift], [x, y + lift + size], [x - size, y + size]]);
  ctx.fillStyle = ink;
  ctx.globalAlpha = opacity * .65;
  ctx.fill();
  polygon(ctx, [[x, y + lift], [x + size, y], [x + size, y + size], [x, y + lift + size]]);
  ctx.fillStyle = '#251d60';
  ctx.globalAlpha = opacity * .73;
  ctx.fill();
  stroke(ctx, light, .72, opacity * .83);
}

function drawPixels(ctx, state, opening, flash, opacity, foreground = false) {
  const { time, compact, launch, reduced, ink, light, signal } = state;
  const count = compact ? 7 : 16;
  const source = reduced ? .39 : time * (.24 + signal * .17 + flash * .85);
  for (let index = 0; index < count; index++) {
    const depth = (source + index * .618) % 1;
    if ((depth > .76) !== foreground) continue;
    const wobble = Math.sin(index * 2.4 + depth * 5) * (3 + depth * (7 + opening * 25));
    const x = mix(333, 228, depth) + wobble;
    const y = mix(320, 478, depth) + Math.cos(index * 1.6) * (4 + depth * 16);
    const fade = Math.sin(Math.PI * depth) * opacity * (.29 + opening * .37 + flash * .33);
    const size = 1.2 + depth * (3.3 + opening * 3);
    if (foreground && (reduced || launch === null || opening < .37)) continue;
    if (!compact && fade > .24 && index % 4 === 0) halo(ctx, x, y, size * 4.8, ink, fade * .36);
    cube(ctx, x, y, size, ink, light, fade);
  }
}

function drawLocks(ctx, state, energy, flash, opacity) {
  const { time, ink, light, engineProgress, reduced, charge } = state;
  const pulse = reduced ? .6 : .66 + .34 * Math.sin(time * 2.7);
  const changing = Math.sin(clamp(engineProgress) * Math.PI);
  for (let index = 0; index < LOCKS.length; index++) {
    const [x, y, radius] = LOCKS[index];
    const arrival = clamp(charge * 2.2 - index * .31 + energy * .33 + flash * .46);
    const strength = opacity * (.16 + arrival * .43 + changing * .24);
    halo(ctx, x, y, radius * (2 + pulse * .35), ink, strength * .61);
    polygon(ctx, [[x, y - radius], [x + radius * .66, y - radius * .43],
      [x + radius * .61, y + radius * .48], [x - 1, y + radius], [x - radius * .66, y + radius * .35], [x - radius * .6, y - radius * .38]]);
    ctx.fillStyle = ink;
    ctx.globalAlpha = strength * (.43 + changing * .3);
    ctx.fill();
    stroke(ctx, light, index === 0 ? 1.25 : .8, strength * .93);
  }
}

export function drawPortal(ctx, state, drawArtwork) {
  const { time, light, ink, focus, charge, signal, launch, reduced } = state;
  const activeLaunch = !reduced && launch !== null;
  const release = activeLaunch ? smooth(clamp(launch / .33)) * (1 - smooth(clamp((launch - .71) / .29))) : 0;
  const opening = mix(.055 + focus * .12 + charge * .51, 1, release);
  const flash = activeLaunch ? Math.sin(Math.PI * clamp((launch - .03) / .85)) : 0;
  const energy = clamp(.18 + focus * .23 + charge * .26 + signal * .24 + flash * .35);
  ctx.save();
  const opacity = state.entrance;
  drawArtwork();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.save();
  polygon(ctx, APERTURE);
  ctx.clip();
  drawDepth(ctx, state, opening, flash, opacity);
  drawPixels(ctx, state, opening, flash, opacity);
  drawCurtain(ctx, -1, state, opening, energy, opacity);
  drawCurtain(ctx, 1, state, opening, energy, opacity);
  if (flash > 0) {
    const swell = 1 + .27 * (reduced ? 0 : Math.sin(time * 4));
    halo(ctx, 329, 337, 79 * swell, ink, opacity * flash * .34);
    depthArch(ctx, 324, 325, 54 + 29 * release, 79 + 32 * release);
    stroke(ctx, ink, 8, opacity * flash * .14);
    stroke(ctx, light, 1.45, opacity * flash * .69);
  }
  ctx.restore();

  drawLocks(ctx, state, energy, flash, opacity);
  drawPixels(ctx, state, opening, flash, opacity, true);
  ctx.restore();
}
