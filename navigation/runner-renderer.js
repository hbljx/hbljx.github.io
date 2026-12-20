import { runnerEffects } from './runner-effects.js';

// Sky, horizon, far ridge, near ridge, foliage, rim light and turf.
const worlds = [
  ['#26688a','#ffd592','#51788a','#305864','#2d6955','#82bb58','#a1d45e'],
  ['#875272','#ffab68','#ae6061','#674455','#844249','#ee9346','#ffa459'],
  ['#202755','#7855a1','#423e73','#233558','#204258','#519594','#6ed3c6'],
  ['#113962','#40989b','#407498','#25496b','#2b5265','#9ddef2','#d7f6ff'],
];

// Original procedural pixel art. All scenery stays behind the collision plane.
export function createRunnerRenderer(ctx, runner, reduced) {
  const pageGround = getComputedStyle(ctx.canvas.closest('.home-footer') || document.documentElement).backgroundColor;
  let sky, soilFade, paintedHeight = 0, paintedRegion = -1;
  const fx = runnerEffects(ctx, runner, reduced, rect, block);
  function rect(color, x, y, w, h) {
    ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h));
  }
  // Three separately lit faces give the sprites real block volume at pixel scale.
  function block(x, y, w, h, front, top, side, depth = 3) {
    x = Math.round(x); y = Math.round(y);
    rect(front, x, y, w, h);
    ctx.fillStyle = top;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + depth, y - depth);
    ctx.lineTo(x + w + depth, y - depth); ctx.lineTo(x + w, y); ctx.fill();
    ctx.fillStyle = side;
    ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w + depth, y - depth);
    ctx.lineTo(x + w + depth, y + h - depth); ctx.lineTo(x + w, y + h); ctx.fill();
  }
  function tree(x, y, size, palette) {
    rect('#162c24', x - 10 * size, y - 2, 29 * size, 3);
    block(x, y - 39 * size, 7 * size, 40 * size, '#534636', '#716044', '#342e26', 2 * size);
    rect('#776044', x + 2 * size, y - 28 * size, 2 * size, 21 * size);
    block(x - 18 * size, y - 66 * size, 39 * size, 32 * size, palette[4], palette[5], '#18363e', 5 * size);
    block(x - 12 * size, y - 77 * size, 29 * size, 17 * size, palette[4], palette[6], '#274357', 4 * size);
    rect(palette[5], x - 14 * size, y - 60 * size, 8 * size, 8 * size);
    rect('#1324355c', x + 8 * size, y - 54 * size, 9 * size, 7 * size);
    rect(palette[5], x - 8 * size, y - 76 * size, 7 * size, 3 * size);
  }
  function island(x, y, palette, clock) {
    // Stepped rock with a tiny grove and a cascade trailing into the valley.
    for (let i = 0; i < 4; i++) {
      rect(palette[3], x + i * 9, y + i * 7, 72 - i * 19, 7);
      rect(palette[2], x + i * 9, y + i * 7, 39 - i * 10, 7);
    }
    rect(palette[5], x, y - 4, 72, 5);
    tree(x + 20, y - 4, .46, palette);
    tree(x + 36, y - 4, .31, palette);
    rect('#75dbef8c', x + 47, y - 4, 11, 60);
    for (let i = 0; i < 6; i++) rect('#bcffffa6', x + 48 + i % 3 * 3, y + (i * 23 + clock * 47) % 49, 2, 7);
  }
  function portal(x, ground, night) {
    rect('#292a39', x, ground - 73, 44, 73);
    for (let y = ground - 73; y < ground; y += 10) {
      rect('#51415c', x, y, 9, 2); rect('#51415c', x + 35, y, 9, 2);
    }
    rect('#746080', x, ground - 73, 44, 3);
    rect(night ? '#8556b2' : '#765994', x + 9, ground - 64, 26, 60);
    for (let y = 0; y < 7; y++) rect(y % 2 ? '#a37ac5' : '#9263b1', x + 13 + y % 3 * 3, ground - 62 + y * 8, 13, 8);
    for (let i = 0; i < 2; i++) {
      const offset = i ? 55 : -14;
      rect('#735838', x + offset, ground - 23, 3, 23);
      rect('#d69c51', x + offset - 3, ground - 29, 9, 10);
      rect('#ffe8a3', x + offset, ground - 28, 3, 6);
      rect('#a68046', x + offset - 3, ground - 2, 9, 2);
    }
    block(x - 3, ground - 4, 50, 4, '#3e3b48', '#716079', '#252731', 2);
  }
  function dinosaur() {
    const x = Math.round(runner.playerX), foot = Math.round(runner.ground - runner.y);
    const crouching = runner.duck && runner.y === 0;
    const dead = runner.state === 'over';
    const stride = runner.state === 'running' && runner.y === 0 ? Math.floor(runner.elapsed * 12) % 2 : 0;
    const green = dead ? '#737d69' : '#4b9a65';
    const light = dead ? '#9aa58a' : '#9ad284';
    const dark = dead ? '#3b5045' : '#245940';
    const plate = dead ? '#8a967b' : '#73dfb7';
    const shadowWidth = Math.max(22, 49 - runner.y * .12);
    ctx.globalAlpha = Math.max(.12, .4 - runner.y * .002);
    rect('#050d0c', x + 25 - shadowWidth / 2, runner.ground + 1, shadowWidth, 3);
    ctx.globalAlpha = 1;
    if (crouching) {
      block(x - 10, foot - 19, 14, 5, dark, light, '#183c30', 2);
      block(x + 1, foot - 20, 14, 8, green, light, dark);
      block(x + 12, foot - 22, 29, 14, green, light, dark, 4);
      rect('#b6c68a', x + 19, foot - 12, 20, 4);
      for (let i = 0; i < 3; i++) block(x + 9 + i * 9, foot - 27, 5, 5, '#368f77', plate, '#1d584d', 2);
      block(x + 36, foot - 22, 20, 13, green, light, dark, 3);
      rect('#13382e', x + 45, foot - 20, 9, 5);
      rect('#f4c36b', x + 48, foot - 19, 4, 3); rect('#fff1bd', x + 50, foot - 19, 1, 2);
      rect('#182e24', x + 44, foot - 12, 13, 2);
      rect('#e2ddba', x + 49, foot - 12, 2, 3);
      block(x + 14, foot - 8, 7, stride ? 5 : 8, dark, green, '#163e2e', 2);
      block(x + 33, foot - 8, 7, stride ? 8 : 5, green, light, dark, 2);
      rect('#d4d0a5', x + 37, foot - (stride ? 2 : 5), 6, 2);
    } else {
      // Far leg, segmented tail, torso, neck and head are individually shaded.
      block(x + 25, foot - 14, 8, stride ? 9 : 13, dark, green, '#153b2d', 2);
      block(x - 12, foot - 31, 7, 5, dark, light, '#193f30', 2);
      block(x - 7, foot - 28, 10, 7, green, light, dark, 3);
      block(x + 1, foot - 25, 14, 10, green, light, dark, 3);
      block(x + 11, foot - 32, 22, 21, green, light, dark, 4);
      block(x + 24, foot - 39, 11, 18, green, light, dark, 3);
      for (let i = 0; i < 3; i++) block(x + 4 + i * 7, foot - 30 - i * 6, 5, 6, '#31836c', plate, '#1d5149', 2);
      rect('#bbce94', x + 26, foot - 27, 7, 15);
      rect('#8fa874', x + 26, foot - 22, 7, 2); rect('#8fa874', x + 26, foot - 16, 7, 2);
      block(x + 24, foot - 46, 22, 18, green, light, dark, 4);
      rect('#68b278', x + 27, foot - 44, 7, 3);
      rect('#386e4d', x + 27, foot - 34, 6, 3);
      rect('#173b2f', x + 36, foot - 41, 9, 7);
      rect(dead ? '#cf795f' : '#edb85c', x + 38, foot - 40, 5, 4);
      rect('#fff2b9', x + 41, foot - 40, 2, 2);
      rect(dark, x + 35, foot - 43, 11, 3);
      block(x + 34, foot - 33, 13, 6, green, '#85bd75', dark, 3);
      rect('#162e24', x + 35, foot - 29, 12, 2);
      rect('#e5e0bb', x + 38, foot - 29, 2, 3); rect('#e5e0bb', x + 44, foot - 29, 2, 3);
      rect('#1d4432', x + 45, foot - 34, 2, 2);
      block(x + 32, foot - 23, 7, 5, dark, light, '#193b2e', 2);
      rect('#d7d3ad', x + 38, foot - 20, 4, 2);
      block(x + 12, foot - 14, 9, stride ? 13 : 9, green, light, dark, 3);
      block(x + 13, foot - (stride ? 4 : 8), 12, 4, green, '#80b875', dark, 2);
      rect('#dedab3', x + 21, foot - (stride ? 2 : 6), 5, 2);
      rect('#dedab3', x + 31, foot - (stride ? 6 : 2), 5, 2);
      for (let i = 0; i < 4; i++) rect(i % 2 ? '#76b575' : '#326a4b', x + 14 + i % 2 * 6, foot - 29 + Math.floor(i / 2) * 7, 3, 3);
      if (dead) {
        rect('#20362c', x + 38, foot - 40, 2, 2); rect('#20362c', x + 42, foot - 36, 2, 2);
        rect('#20362c', x + 42, foot - 40, 2, 2); rect('#20362c', x + 38, foot - 36, 2, 2);
      }
    }
  }
  function paint(width, height) {
    const night = runner.night, ground = runner.ground, scroll = runner.distance;
    const region = runner.region, palette = worlds[region];
    const backgroundScroll = reduced.matches ? 0 : scroll;
    const clock = reduced.matches ? 0 : runner.elapsed;
    // Both ends use the page's own background; day/night changes the interior.
    if (height !== paintedHeight || region !== paintedRegion) {
      paintedHeight = height; paintedRegion = region;
      sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, pageGround);
      sky.addColorStop(.32, palette[0]);
      sky.addColorStop(.78, palette[1]);
      soilFade = ctx.createLinearGradient(0, height - 22, 0, height);
      soilFade.addColorStop(0, 'transparent'); soilFade.addColorStop(1, pageGround);
    }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, width, height);
    const sun = width * .81, skyY = ground * .36;
    if (region === 3) for (let x = 0; x < width; x += 8) {
      const wave = Math.sin(x * .018 + clock * .6);
      rect('#44ffd62c', x, skyY + wave * 12 - 20, 8, 36 + wave * 15);
      rect('#b0ffe734', x, skyY + wave * 27 + 16, 8, 4);
    }
    rect(night ? '#d4ffff0d' : '#ffe7a313', sun - 25, skyY - 25, 80, 80);
    rect(night ? '#d4ffff1c' : '#ffe7a327', sun - 12, skyY - 12, 54, 54);
    if (night) {
      for (let i = 0; i < 59; i++) rect('#eef3ff', ((i * 73 + 19) % 997) / 997 * width, 38 + (i * 23) % Math.max(40, ground - 110), i % 4 ? 1 : 2, 2);
      rect('#dce6ff', sun, skyY, 30, 30); rect('#afc2d4', sun + 5, skyY + 17, 8, 6);
    } else {
      rect('#fff0af', sun, skyY, 30, 30); rect('#fff9d8', sun, skyY, 25, 25);
      for (let i = 0; i < 5; i++) {
        const x = ((i * 271 - (reduced.matches ? 0 : scroll * .08)) % (width + 120) + width + 120) % (width + 120) - 60;
        const y = skyY - 15 + i % 3 * 22;
        rect('#ffe9d055', x, y, 75, 7); rect('#fff4dc80', x + 14, y - 8, 32, 8);
        rect('#fffad88c', x + 43, y + 9, 60, 3);
      }
    }
    for (let i = 0; i < Math.ceil(width / 590); i++) {
      const x = (i * 590 + width * .21 - backgroundScroll * .055) % (width + 140);
      island(x < -100 ? x + width + 140 : x, ground * .47 - i % 2 * 13, palette, clock);
    }
    for (let layer = 0; layer < 2; layer++) {
      const drift = backgroundScroll * (layer ? .2 : .11);
      for (let x = 0; x < width + 16; x += 16) {
        const sample = x + Math.floor(drift / 16) * 16;
        const ridge = Math.round((Math.sin(sample * .016 + layer * 4) + .65 * Math.sin(sample * .039)) * 4);
        const y = ground - (layer ? 49 : 83) + ridge * (layer ? 4 : 6);
        const left = x - drift % 16;
        rect(palette[layer + 2], left, y, 16, ground - y);
        if (ridge < -3) rect(region === 3 ? '#b7def9' : '#ffedc936', left, y, 16, 7);
      }
    }
    for (let i = -1; i < Math.ceil(width / 360) + 1; i++) {
      const x = i * 360 - backgroundScroll * .33 % 360;
      tree(x + 44, ground, .78, palette); tree(x + 252, ground, .48, palette);
    }
    const portalX = ((width * .9 - backgroundScroll * .33) % (width + 160) + width + 160) % (width + 160) - 60;
    portal(portalX, ground, night);
    for (let i = 0; i < 42; i++) {
      const x = (i * 223 + 71 - backgroundScroll * .24) % width;
      const y = (i * 97 + clock * (region === 3 ? 29 : -9)) % ground;
      rect(region === 3 ? '#e0faffbf' : '#ffde886d', x < 0 ? width + x : x, y < 0 ? ground + y : y, 2, 2);
    }
    rect(night ? '#37392f' : '#424336', 0, ground, width, height - ground);
    rect(night ? '#506c42' : '#60814a', 0, ground, width, 8);
    rect(palette[6], 0, ground, width, 3);
    for (let x = -24; x < width + 24; x += 24) {
      const pos = x - scroll % 24;
      rect('#2c352c', pos + 3, ground + 15, 7, 5);
      rect('#54513a', pos + 15, ground + 25, 5, 5);
      rect('#3c5634', pos + 12, ground + 5, 5, 6);
    }
    ctx.fillStyle = soilFade; ctx.fillRect(0, height - 22, width, 22);
    if (runner.state === 'ready') {
      for (let i = 0; i < 3; i++) fx.crystal(runner.playerX + 80 + i * 34, ground - 20 - i * 12, i);
    }
    for (let i = 0; i < runner.crystals.length; i++) {
      const c = runner.crystals[i];
      if (c.active && c.x < width + 12) fx.crystal(c.x, ground - c.y, i);
    }
    for (const o of runner.obstacles) {
      if (!o.active) continue;
      const y = ground - o.height - o.bottom;
      if (o.kind === 'magma') {
        fx.magma(o.x, y);
      } else if (o.kind === 'cactus') {
        for (let j = 0; j < o.count; j++) {
          const x = o.x + j * 22;
          rect('#244c36', x + 6, y, 13, o.height);
          rect('#559653', x + 7, y + 2, 8, o.height - 2);
          rect('#97bc67', x + 7, y + 2, 3, o.height - 4);
          rect('#356843', x + 1, y + 12, 7, 13); rect('#356843', x + 16, y + 8, 6, 13);
          rect('#78a75b', x + 1, y + 12, 3, 8);
          rect('#ff6851', x + 8, y - 4, 8, 6);
          rect('#ffee8a', x + 10, y - 5, 4, 4);
          for (let k = 6; k < o.height; k += 10) rect('#254d35', x + 12, y + k, 3, 3);
        }
      } else {
        const flap = Math.sin(runner.elapsed * 15) > 0;
        rect('#8c709c', o.x + 11, y + 5, 25, 13);
        rect('#bca6bb', o.x + 29, y + 2, 12, 11);
        rect('#e2c68c', o.x + 40, y + 7, 8, 4);
        rect('#26303b', o.x + 36, y + 4, 2, 2);
        rect('#6a557c', o.x + 17, y + (flap ? -10 : 13), 10, 15);
        rect('#8d73a2', o.x + 9, y + (flap ? -16 : 21), 12, 8);
        rect('#665473', o.x, y + 7, 14, 5);
      }
    }
    fx.trail();
    dinosaur();
    fx.sparks();
  }
  return { paint, emit: fx.emit, reset: fx.reset };
}
