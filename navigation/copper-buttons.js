const ARROWS = { down: '↓', right: '→', diagonal: '↘' };
const SPARKS = [
  [-24, -17, 3, -95, 12], [-13, -30, 3, 84, 0], [4, -34, 4, 106, 16],
  [19, -22, 3, -120, 20], [32, -9, 4, 113, 6], [24, 12, 3, -96, 25],
  [8, 22, 2, 68, 18], [-22, 9, 2, -75, 29],
];
const escape = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

export function copperSceneLink({ href, icon, label, tone, direction = 'down', next = false }) {
  const kind = tone === 'primary' ? 'scene-enter' : 'scene-next';
  const title = next
    ? `<span class="copper-prefix">下一站 ·</span> <strong class="copper-destination">${escape(label)}</strong>`
    : escape(label);
  return `<a class="${kind} copper-button" href="${escape(href)}" data-tone="${tone}" data-direction="${direction}">
    <span class="copper-icon"><img src="assets/bookmark-icons/${icon}.webp" width="22" height="22" alt="" loading="lazy" decoding="async"></span>
    <span class="copper-label">${title}</span>
    <span class="scene-action-arrow copper-arrow" aria-hidden="true">${ARROWS[direction]}</span>
  </a>`;
}

export function mountCopperButtons(root) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function spark(event) {
    if (event.defaultPrevented || reduced.matches) return;
    const pointer = event.type === 'pointerdown';
    if (pointer ? event.button !== 0 || !event.isPrimary : event.key !== 'Enter' || event.repeat) return;
    const button = event.target.closest?.('.copper-button');
    if (!button || !root.contains(button)) return;

    const { left, top, width, height } = button.getBoundingClientRect();
    const x = pointer ? event.clientX - left : width - 30;
    const y = pointer ? event.clientY - top : height / 2;
    const burst = document.createElement('span');
    burst.className = 'copper-sparks';
    burst.setAttribute('aria-hidden', 'true');
    burst.style.setProperty('--spark-x', `${Math.max(4, Math.min(width - 4, x))}px`);
    burst.style.setProperty('--spark-y', `${Math.max(4, Math.min(height - 4, y))}px`);

    for (const [dx, dy, size, spin, delay] of SPARKS) {
      const mote = document.createElement('i');
      mote.style.cssText = `--dx:${dx}px;--dy:${dy}px;--size:${size}px;--spin:${spin}deg;--delay:${delay}ms`;
      burst.append(mote);
    }
    button.querySelector(':scope > .copper-sparks')?.remove();
    button.append(burst);
    setTimeout(() => burst.remove(), 520);
  }

  root.addEventListener('pointerdown', spark, { passive: true });
  root.addEventListener('keydown', spark);
}
