// The portal surfaces are registered to the untrimmed 640 × 533 concept image.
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
const easeBetween = (start, end, value) => smooth(clamp((value - start) / (end - start)));
const pulse = (value, start, rise, fall, end) =>
  easeBetween(start, rise, value) * (1 - easeBetween(fall, end, value));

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

function drawDepth(ctx, state, opening, bloom, opacity) {
  const { compact, reduced, ink, light, motionTime = state.time } = state;
  const depthCount = compact ? 3 : 5;
  halo(ctx, 326, 338, 95, ink, opacity * (.05 + opening * .20 + bloom * .13));
  for (let index = 0; index < depthCount; index++) {
    const depth = index / (depthCount - 1);
    const tick = reduced ? .55 : .57 + .23 * Math.sin(motionTime * 1.32 - depth * 6);
    const scale = mix(.32, 1, depth);
    const x = mix(334, 296, depth) + (reduced ? 0 : (state.parallaxX || 0) * depth * 4);
    const y = mix(326, 315, depth);
    depthArch(ctx, x, y, 88 * scale, 111 * scale);
    stroke(ctx, ink, 8 * scale, opacity * (.025 + opening * .12 + bloom * .08));
    stroke(ctx, light, 1.1 * scale, opacity * (.04 + opening * .18) * tick * (1 - depth * .24));
  }
}

const seamX = row => 291 - 10 * Math.sin(row * Math.PI) + row * 13;

function foldX(side, row, opening, strength, time) {
  const swell = Math.sin(Math.PI * row) ** .75;
  const spread = opening * (12 + 73 * swell + 38 * row);
  const flutter = strength * (1.5 + 3 * swell) * Math.sin(row * 9 - time * 2 + side * .78);
  return seamX(row) + side * (spread + flutter);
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

function drawSeam(ctx, state, strength, opacity) {
  const { ink, light } = state;
  const gradient = ctx.createLinearGradient(0, 151, 0, 480);
  gradient.addColorStop(0, 'transparent');
  gradient.addColorStop(.20, ink);
  gradient.addColorStop(.56, light);
  gradient.addColorStop(.82, ink);
  gradient.addColorStop(1, 'transparent');
  ctx.beginPath();
  foldLine(ctx, 0, 0, 0, 0);
  stroke(ctx, gradient, 17, opacity * strength * .24);
  stroke(ctx, gradient, 5.5, opacity * strength * .52);
  stroke(ctx, gradient, 1.6, opacity * strength);
}

function switchCast(ctx, { reduced, engineProgress: progress, engineAccent: accent }) {
  if (reduced || progress <= 0 || progress >= 1) return null;

  const head = mix(146, 486, easeBetween(.045, .84, progress));
  const seam = ctx.createLinearGradient(0, head - 100, 0, head + 8);
  seam.addColorStop(0, 'transparent');
  seam.addColorStop(.63, accent);
  seam.addColorStop(.88, '#edf1ff');
  seam.addColorStop(.95, accent);
  seam.addColorStop(1, 'transparent');

  // The reflected color trails the seam light and falls off across the folds.
  const folds = ctx.createLinearGradient(0, head - 153, 0, head - 11);
  folds.addColorStop(0, 'transparent');
  folds.addColorStop(.55, accent);
  folds.addColorStop(1, 'transparent');
  return {
    accent, seam, folds,
    crownFlash: pulse(progress, 0, .075, .15, .52),
    seamStrength: pulse(progress, .035, .14, .80, 1),
    foldStrength: pulse(progress, .13, .34, .76, 1),
  };
}

function drawSwitchSeam(ctx, cast, opacity) {
  ctx.save();
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  let x = seamX(0);
  ctx.moveTo(x, 151);
  for (let step = 1; step <= 24; step++) {
    const row = step / 24;
    const y = mix(151, 480, row);
    ctx.lineTo(x, y);
    x = Math.round(seamX(row) / 3) * 3;
    ctx.lineTo(x, y);
  }
  stroke(ctx, cast.seam, 11, opacity * cast.seamStrength * .19);
  stroke(ctx, cast.seam, 4.2, opacity * cast.seamStrength * .60);
  stroke(ctx, cast.seam, 1.7, opacity * cast.seamStrength);
  ctx.restore();
}

function drawCurtain(ctx, side, state, opening, energy, opacity, cast) {
  const { reduced, compact, ink, light, motionTime = state.time } = state;
  const phase = reduced ? 0 : motionTime;
  const strength = reduced ? 0 : .18 + energy * .52;
  const outer = side === -1 ? 154 : 428;
  const mid = foldX(side, .52, opening, strength, phase);
  const membrane = ctx.createLinearGradient(outer, 0, mid, 0);
  membrane.addColorStop(0, '#11182b');
  membrane.addColorStop(.35, '#302347');
  membrane.addColorStop(.49, '#1b1537');
  membrane.addColorStop(.76, '#3d2c5d');
  membrane.addColorStop(.90, '#241c42');
  membrane.addColorStop(1, '#4d3c6d');

  ctx.save();
  ctx.beginPath();
  foldLine(ctx, side, opening, strength, phase);
  ctx.lineTo(outer, 480);
  ctx.lineTo(outer, 151);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#0d122c';
  ctx.globalAlpha = opacity * (.73 - opening * .26);
  ctx.fillRect(156, 149, 276, 332);
  ctx.fillStyle = membrane;
  ctx.globalAlpha = opacity * (.52 + energy * .16);
  ctx.fillRect(156, 149, 276, 332);

  for (let rib = 1; rib <= (compact ? 4 : 6); rib++) {
    ctx.beginPath();
    foldLine(ctx, side, opening, strength, phase, side * rib * (compact ? 18 : 13));
    stroke(ctx, '#110e28', 7, opacity * .19);
    stroke(ctx, '#baa6e4', 2.4, opacity * (.05 + energy * .08));
    ctx.setLineDash([2, 6 + rib]);
    stroke(ctx, '#d4c5f0', .9, opacity * .15);
    ctx.setLineDash([]);
    if (cast?.foldStrength && rib <= 4) {
      const glint = opacity * cast.foldStrength * (1 - opening) * (1 - (rib - 1) * .19);
      stroke(ctx, cast.folds, 7, glint * .18);
      stroke(ctx, cast.folds, 2, glint * .45);
    }
  }
  ctx.restore();

  ctx.beginPath();
  foldLine(ctx, side, opening, strength, phase);
  stroke(ctx, ink, 9, opacity * (.045 + energy * .16));
  stroke(ctx, ink, 3, opacity * (.13 + energy * .32));
  stroke(ctx, light, 1.15, opacity * (.16 + energy * .38));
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

function drawPixels(ctx, state, opening, bloom, opacity, foreground = false) {
  const { compact, reduced, ink, light, motionTime = state.time } = state;
  const foregroundStrength = bloom * easeBetween(.33, .65, opening);
  if (foreground && foregroundStrength <= 0) return;
  const count = compact ? 6 : 12;
  const source = reduced ? .39 : motionTime * .24;
  for (let index = 0; index < count; index++) {
    const depth = (source + index * .618) % 1;
    const near = easeBetween(.63, .86, depth);
    const layer = foreground ? near * foregroundStrength : 1 - near;
    const life = Math.sin(Math.PI * depth) ** 2;
    const fade = life * layer * opacity * (.19 + opening * .27 + bloom * .26);
    if (fade <= .001) continue;
    const wobble = Math.sin(index * 2.4 + depth * 5) * (3 + depth * (7 + opening * 25));
    const x = mix(333, 228, depth) + wobble;
    const y = mix(320, 478, depth) + Math.cos(index * 1.6) * (4 + depth * 16);
    const size = .9 + depth * (3 + opening * 2.7);
    if (!compact && index % 4 === 0) halo(ctx, x, y, size * 4.4, ink, fade * .29);
    cube(ctx, x, y, size, ink, light, fade);
  }
}

function drawLocks(ctx, state, energy, ignition, opacity, cast) {
  const { ink, light, reduced, charge, motionTime = state.time } = state;
  for (let index = 0; index < LOCKS.length; index++) {
    const [x, y, radius] = LOCKS[index];
    const flicker = reduced ? .65 : .68 + .17 * Math.sin(motionTime * 1.35 - index * .72);
    const arrival = smooth(clamp(charge * 1.9 - index * .30 + energy * .30 + ignition * .37));
    const strength = opacity * (.12 + arrival * .33) * flicker;
    const flash = index === 0 ? cast?.crownFlash ?? 0 : 0;
    halo(ctx, x, y, radius * (2 + flicker * .30), ink, strength * .58);
    if (flash) halo(ctx, x, y, radius * 2.2, cast.accent, opacity * flash * .38);
    polygon(ctx, [[x, y - radius], [x + radius * .66, y - radius * .43],
      [x + radius * .61, y + radius * .48], [x - 1, y + radius], [x - radius * .66, y + radius * .35], [x - radius * .6, y - radius * .38]]);
    if (index === 0) {
      // Recolor the illustrated facets while preserving their individual values.
      ctx.save();
      ctx.globalCompositeOperation = 'color';
      ctx.fillStyle = ink;
      ctx.globalAlpha = opacity * .90;
      ctx.fill();
      if (flash) {
        ctx.fillStyle = cast.accent;
        ctx.globalAlpha = opacity * flash * .90;
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = strength * .34 + opacity * flash * .20;
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = ink;
      ctx.globalAlpha = strength * .43;
      ctx.fill();
    }
    stroke(ctx, light, index === 0 ? 1.15 : .8, strength * .85 + opacity * flash * .24);
  }
}

export function drawClick(ctx, { ink, light }, x, y, progress) {
  if (progress >= 1) return;
  const fade = (1 - progress) ** 1.45;
  const radius = mix(9, 86, 1 - (1 - progress) ** 2.6);
  const spin = -.45 + progress * 3.8;
  const violet = '#b48bf5';

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-.24);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  halo(ctx, 0, 0, 13 + radius * .42, violet, fade * .53);

  ctx.beginPath();
  ctx.ellipse(0, 0, radius, radius * .65, 0, spin, spin + Math.PI * 1.52);
  stroke(ctx, violet, 8, fade * .30);
  stroke(ctx, light, 2, fade * .86);

  ctx.beginPath();
  ctx.ellipse(0, 0, radius * .76, radius * .49, 0, spin + Math.PI, spin + Math.PI * 2.66);
  stroke(ctx, ink, 4, fade * .31);
  stroke(ctx, violet, 1.5, fade * .78);

  ctx.beginPath();
  for (let arm = 0; arm < 2; arm++) {
    for (let step = 0; step <= 12; step++) {
      const distance = step / 12;
      const angle = spin + arm * Math.PI + distance * 2.8;
      const orbit = radius * (.09 + distance * .67);
      const trailX = Math.cos(angle) * orbit;
      const trailY = Math.sin(angle) * orbit * .65;
      if (step === 0) ctx.moveTo(trailX, trailY);
      else ctx.lineTo(trailX, trailY);
    }
  }
  stroke(ctx, violet, 6, fade * .25);
  stroke(ctx, ink, 1.6, fade * .88);

  ctx.fillStyle = light;
  ctx.globalAlpha = fade * .88;
  for (let index = 0; index < 5; index++) {
    const angle = spin * 1.35 + index * 2.4;
    const orbit = radius * (.63 + index * .09);
    const size = (index % 2 ? 2.4 : 3.6) * (1 - progress * .58);
    ctx.fillRect(Math.cos(angle) * orbit - size / 2, Math.sin(angle) * orbit * .65 - size / 2, size, size);
  }
  ctx.restore();
}

export function drawPortal(ctx, state, drawArtwork) {
  const { light, ink, focus, charge, signal, launch, reduced, breath = .5 } = state;
  const launchProgress = reduced ? 0 : launch ?? 0;
  const ignition = pulse(launchProgress, 0, .13, .25, .48);
  const bloom = pulse(launchProgress, .23, .46, .60, .96);
  const idleOpening = .048 + breath * .012;
  const left = mix(idleOpening, .98, pulse(launchProgress, .09, .32, .64, .93));
  const right = mix(idleOpening, .98, pulse(launchProgress, .16, .40, .69, 1));
  const opening = (left + right) * .5;
  const energy = clamp(.13 + breath * .10 + focus * .18 + charge * .23 + signal * .14 + bloom * .22);
  const seamLight = (.12 + breath * .13 + focus * .14 + charge * .11) *
    (1 - easeBetween(.14, .53, opening)) + ignition * .52;
  ctx.save();
  const opacity = state.entrance;
  drawArtwork();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.save();
  polygon(ctx, APERTURE);
  ctx.clip();
  const cast = switchCast(ctx, state);
  drawDepth(ctx, state, opening, bloom, opacity);
  if (bloom > 0) {
    halo(ctx, 329, 337, 72 + 15 * opening, ink, opacity * bloom * .23);
    depthArch(ctx, 324, 325, 54 + 29 * opening, 79 + 32 * opening);
    stroke(ctx, ink, 7, opacity * bloom * .12);
    stroke(ctx, light, 1.25, opacity * bloom * .48);
  }
  drawPixels(ctx, state, opening, bloom, opacity);
  drawCurtain(ctx, -1, state, left, energy, opacity, cast);
  drawCurtain(ctx, 1, state, right, energy, opacity, cast);
  drawSeam(ctx, state, seamLight, opacity);
  if (cast?.seamStrength) drawSwitchSeam(ctx, cast, opacity * (1 - easeBetween(.13, .43, opening)));
  ctx.restore();

  drawLocks(ctx, state, energy, ignition, opacity, cast);
  drawPixels(ctx, state, opening, bloom, opacity, true);
  ctx.restore();
}
