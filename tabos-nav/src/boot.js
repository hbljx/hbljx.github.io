// Called by the host or by a standalone desktop, never by both for the same visit.
export async function finishLiquidBoot() {
  const screen = document.getElementById('liquid-boot');
  if (!screen) return;
  const fill = screen.querySelector('.boot-fill');
  const progress = fill.getAnimations()[0];
  // A prewarmed desktop can finish while another style is still on screen.
  if (!progress || !screen.getClientRects().length) {
    screen.remove();
    return;
  }

  try {
    // Allow a short first pass even on a cache hit. Slow loads already spent this time.
    const remaining = 800 - progress.currentTime;
    if (remaining > 0) await new Promise(resolve => setTimeout(resolve, remaining));
    const start = getComputedStyle(fill).transform;
    await fill.animate([{ transform: start }, { transform: 'translateX(0)' }], {
      duration: 320, easing: 'ease-out', fill: 'forwards',
    }).finished;
    await screen.animate([{ opacity: 1 }, { opacity: 0 }], {
      delay: 90, duration: 250, easing: 'ease-in-out', fill: 'forwards',
    }).finished;
  } finally {
    screen.remove();
  }
}
