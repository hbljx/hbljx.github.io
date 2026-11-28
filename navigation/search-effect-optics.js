// Lens, iris, and jewel positions are measured against the untrimmed concept artwork.
const TAU = Math.PI * 2;
const LENSES = [
  { x: 216, y: 253, rx: 37, ry: 74, tilt: .15 },
  { x: 373, y: 265, rx: 48, ry: 108, tilt: .13 },
  { x: 503, y: 280, rx: 70, ry: 145, tilt: .12 },
];
const BEAM = [[146, 251], [215, 258], [296, 264], [371, 272], [447, 277], [549, 285]];
const SOCKET = [108, 260];
const GEMS = {
  baidu: { source: [235, 88], color: '#43f6b2', shadow: '#0a765b' },
  bing: { source: [268, 111], color: '#55b7ff', shadow: '#1848aa' },
  google: { source: [347, 77], color: '#d388ff', shadow: '#6d32aa' },
  yuanbao: { source: [429, 61], color: '#ffc174', shadow: '#b65c27' },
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

function gem(ctx, x, y, size, style, opacity) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.moveTo(-.3, -1);
  ctx.lineTo(.36, -1);
  ctx.lineTo(.36, -.72);
  ctx.lineTo(.7, -.72);
  ctx.lineTo(.7, -.4);
  ctx.lineTo(1, -.4);
  ctx.lineTo(1, .4);
  ctx.lineTo(.69, .4);
  ctx.lineTo(.69, .72);
  ctx.lineTo(.3, .72);
  ctx.lineTo(.3, 1);
  ctx.lineTo(-.38, 1);
  ctx.lineTo(-.38, .69);
  ctx.lineTo(-.72, .69);
  ctx.lineTo(-.72, .39);
  ctx.lineTo(-.99, .39);
  ctx.lineTo(-.99, -.35);
  ctx.lineTo(-.69, -.35);
  ctx.lineTo(-.69, -.71);
  ctx.lineTo(-.3, -.71);
  ctx.closePath();
  const tint = ctx.createLinearGradient(-1, -1, .9, .86);
  tint.addColorStop(0, '#f6ffeb');
  tint.addColorStop(.4, style.color);
  tint.addColorStop(1, style.shadow);
  ctx.globalAlpha = opacity;
  ctx.fillStyle = tint;
  ctx.fill();
  stroke(ctx, style.color, .055, opacity);
  ctx.beginPath();
  ctx.moveTo(-.74, -.35);
  ctx.lineTo(-.43, -.54);
  ctx.lineTo(.44, -.54);
  ctx.lineTo(.67, -.29);
  ctx.moveTo(-.42, .52);
  ctx.lineTo(.44, .52);
  stroke(ctx, '#fffbe9', .075, opacity * .79);
  ctx.restore();
}

function drawEngineSocket(ctx, state, energy, opacity) {
  const { engine, previousEngine, engineProgress, reduced } = state;
  const style = GEMS[engine] || GEMS.baidu;
  const previous = GEMS[previousEngine] || GEMS.baidu;
  const changing = !reduced && style !== previous && engineProgress < 1;
  const docking = changing ? easeOut(clamp((engineProgress - .06) / .86)) : 1;
  const [socketX, socketY] = SOCKET;
  const hue = docking < .75 ? previous : style;
  bloom(ctx, socketX, socketY, 29 + energy * 9, hue.color, opacity * (.18 + energy * .24));
  if (hue !== GEMS.baidu) gem(ctx, socketX, socketY, 13.8, hue, opacity * .97);
  if (!changing || docking <= 0 || docking >= 1) return;

  const [fromX, fromY] = style.source;
  const at = phase => [lerp(fromX, socketX, phase), lerp(fromY, socketY, phase) - Math.sin(Math.PI * phase) * 27];
  const [x, y] = at(docking);
  const [trailX, trailY] = at(Math.max(0, docking - .24));
  const fade = opacity * Math.min(1, docking * 8, (1 - docking) * 10);
  ctx.beginPath();
  ctx.moveTo(trailX, trailY);
  ctx.quadraticCurveTo(lerp(trailX, x, .53), lerp(trailY, y, .53) - 4, x, y);
  stroke(ctx, style.color, 7, fade * .2);
  stroke(ctx, style.color, 1.8, fade * .93);
  bloom(ctx, x, y, 28, style.color, fade * .68);
  gem(ctx, x, y, 11.5, style, fade);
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
