// Coordinates in the simulation are heights above the track. Effects stay at
// the point of impact on screen and advance on the same clock as the player.
export function runnerEffects(ctx, game, reduced, rect, block) {
  const colors = { gem:'#86faff', dash:'#ffdb69', break:'#ffac54', shield:'#84dfff', shatter:'#82dfff', land:'#b8ca85' };
  const bursts = Array.from({ length: 14 }, () => ({ at: -1 }));
  let cursor = 0;
  function emit(type, x, y, points) {
    const b = bursts[cursor++ % bursts.length];
    b.at = game.elapsed;
    b.type = type;
    b.x = x;
    b.y = y;
    b.label = points ? '+' + points : type === 'shield' ? '护盾 +1' : type === 'shatter' ? '护盾破碎' : '';
  }
  function reset() { for (const b of bursts) b.at = -1; }

  function crystal(x, y, index) {
    const phase = reduced.matches ? 0 : game.elapsed * 5 + index;
    y += 2 * Math.sin(phase);
    const w = Math.round(6 + Math.cos(phase));
    rect('#5cfdfa29', x - 12, y - 11, 24, 22);
    rect('#053d50', x - w - 2, y - 6, w * 2 + 4, 12);
    rect('#053d50', x - 4, y - 10, 8, 20);
    rect('#0aa9ce', x - w, y - 5, w * 2, 10);
    rect('#5afbe7', x - w, y - 5, w, 10);
    rect('#b3ffff', x - 3, y - 8, 6, 3);
    rect('#168fb3', x - 3, y + 5, 6, 3);
    rect('#fff', x - w + 1, y - 4, 3, 5);
    if (Math.cos(phase) > .5) {
      rect('#fffed7', x + 7, y - 13, 2, 8);
      rect('#fffed7', x + 4, y - 10, 8, 2);
    }
  }

  function magma(x, y) {
    const heat = !reduced.matches && Math.sin(game.elapsed * 8) > 0 ? '#fff1a0' : '#ffc155';
    rect('#ff6c242e', x - 8, y - 8, 56, 48);
    block(x, y + 4, 36, 36, '#7e3031', '#ffb246', '#422637', 4);
    rect('#ff652f', x + 2, y + 6, 32, 31);
    for (let i = 0; i < 4; i++) {
      const dx = x + 2 + i % 2 * 19, dy = y + 6 + (i >> 1) * 18;
      block(dx, dy + 2, 12, 11, '#4f3640', '#a74e36', '#361e32', 2);
      rect('#925045', dx + 3, dy + 5, 5, 3);
    }
    rect(heat, x + 16, y + 9, 3, 26);
    rect(heat, x + 6, y + 20, 24, 3);
    if (!reduced.matches) for (let i = 0; i < 4; i++) {
      const rise = (game.elapsed * 29 + i * 13) % 28;
      rect(i % 2 ? heat : '#ff713e', x + 5 + i * 9, y - rise, 3, 3);
    }
  }
  function ring(x, y, radius, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let j = 0; j <= 12; j++) {
      const a = j * Math.PI / 6;
      ctx.lineTo(Math.round(x + Math.cos(a) * radius), Math.round(y + Math.sin(a) * radius));
    }
    ctx.stroke();
  }
  function trail() {
    const x = game.playerX + 21, y = game.ground - game.y - (game.duck ? 14 : 23);
    if (game.shield) {
      const r = 36 + (reduced.matches ? 0 : 2 * Math.sin(game.elapsed * 6));
      ring(x, y, r, '#93faff');
      ctx.fillStyle = '#67e4ff30'; ctx.fill();
      ring(x, y, r - 3, '#41abddaa');
      rect('#e7ffff', x + 12, y - r + 2, 8, 3);
    }
    if (game.dashTime > 0) {
      ring(x + 3, y, 31, '#ffe47b');
      if (!reduced.matches) for (let i = 0; i < 12; i++) {
        const w = (game.elapsed * 370 + i * 17) % 95;
        rect(i % 3 ? '#ffb535bb' : '#fff0a7', x - w, y - 20 + i * 4, w, 3);
      }
    } else if (!reduced.matches && game.state === 'running' && !game.y) {
      for (let i = 0; i < 5; i++) {
        const p = (game.elapsed * 3 + i * .2) % 1;
        rect('#d8e69989', x - 10 - p * 45, game.ground - Math.sin(p * Math.PI) * (i + 4), 5 - p * 4, 3);
      }
    }
  }

  function sparks() {
    for (const b of bursts) {
      const t = game.elapsed - b.at;
      if (b.at < 0 || t < 0 || t > .58) continue;
      const color = colors[b.type], y = game.ground - b.y;
      const dust = b.type === 'land', big = b.type === 'break' || b.type === 'shatter';
      ctx.globalAlpha = Math.min(1, (.58 - t) * 4);
      if (!reduced.matches) {
        if (big && t < .27) ring(b.x, y, 12 + t * 132, color);
        for (let j = 0; j < (big ? 18 : 8); j++) {
          const angle = j * 2.4, span = t * (big ? 135 : 68), size = (big ? 7 : 4) * (1 - t * 1.5);
          const dy = dust ? -Math.abs(Math.sin(angle)) * span : Math.sin(angle) * span;
          rect(j % 3 ? color : '#fffadc', b.x + Math.cos(angle) * span, y + dy - t * 36 + 115 * t * t, size, size);
        }
      }
      if (b.label) {
        ctx.font = 'bold 13px Consolas, "Microsoft YaHei", monospace';
        ctx.textAlign = 'center';
        const x = b.x + (big ? 30 : 12), top = Math.max(52, y - (b.type === 'gem' ? 16 : 44) - (reduced.matches ? 0 : 53 * t));
        ctx.fillStyle = '#0b2134'; ctx.fillText(b.label, x + 1, top + 2);
        ctx.fillStyle = color; ctx.fillText(b.label, x, top);
      }
      ctx.globalAlpha = 1;
    }
  }
  return { emit, reset, crystal, magma, trail, sparks };
}
