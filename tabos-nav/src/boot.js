// Called by the host or by a standalone desktop, never by both for the same visit.
export async function finishLiquidBoot() {
  const screen = document.getElementById('liquid-boot');
  if (!screen || screen.dataset.closing) return;
  screen.dataset.closing = '1';
  const fill = screen.querySelector('.boot-fill');
  // A prewarmed desktop can finish while another style is still on screen.
  if (!fill?.animate || !screen.getClientRects().length ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    screen.remove();
    return;
  }

  try {
    const start = getComputedStyle(fill).transform;
    fill.animate([{ transform: start }, { transform: 'translateX(0)' }], {
      duration: 80, easing: 'ease-out', fill: 'forwards',
    });
    await screen.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 110, easing: 'ease-out', fill: 'forwards',
    }).finished;
  } catch {
  } finally {
    screen.remove();
  }
}
