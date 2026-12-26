import { mountWebSearch } from './web-search.js';
import { mountIntroTypewriter } from './intro-typewriter.js';
import { mountScenes } from './home-scenes.js';
import { mountAboutScene } from './about-scene.js';
import { mountCopperButtons } from './copper-buttons.js';
import { mountPixelImages } from './pixel-images.js';
import { mountAboutEffects } from './about-effects.js';
import { mountGardenArrival } from './garden-arrival.js';
import { mountHeaderEffects } from './header-effects.js';
import { mountCraftDetails } from './craft-details.js';
import { mountFooterEffects } from './footer-effects.js';
import { mountIslandMap } from './island-map.js';
import { mountMusicPlayer } from './music-player.js';
import { mountBusinessPortal } from './business-portal.js';

let mounted = false;

export function ensureFlatHome() {
  if (mounted) return;
  mounted = true;

  const backToTop = document.querySelector('#back-to-top');
  const footerTop = document.querySelector('.home-footer .footer-top');
  const homeLink = document.querySelector('.site-header .brand');
  let footerTopVisible = false;
  const updateBackToTop = () => {
    const hidden = window.scrollY <= window.innerHeight || footerTopVisible;
    if (backToTop.hidden !== hidden) backToTop.hidden = hidden;
  };
  if (footerTop) {
    new IntersectionObserver(([entry]) => {
      footerTopVisible = entry.isIntersecting;
      updateBackToTop();
    }).observe(footerTop);
  }
  window.addEventListener('scroll', updateBackToTop, { passive: true });
  window.addEventListener('resize', updateBackToTop);
  window.addEventListener('pageshow', updateBackToTop);
  backToTop.addEventListener('click', () => {
    if (document.activeElement === backToTop) homeLink?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  });
  updateBackToTop();

  mountWebSearch();
  mountIntroTypewriter();
  mountScenes();
  mountAboutScene();
  mountCopperButtons(document.querySelector('#flat-home'));
  mountPixelImages();
  mountAboutEffects();
  mountGardenArrival();
  // Touch-only browsers do not need the full-screen pointer effects canvas.
  const mouse = matchMedia('(hover:hover) and (pointer:fine)');
  function loadPointers() {
    import('./scene-pointers.js').then(module => module.mountScenePointers())
      .catch(() => {}); // A failed decoration must not interrupt navigation.
  }
  if (mouse.matches) loadPointers();
  else mouse.addEventListener('change', loadPointers, { once: true });
  mountHeaderEffects();
  mountCraftDetails();
  mountFooterEffects();
  mountIslandMap();
  const musicPlayer = mountMusicPlayer(document.querySelector('#flat-home'));
  mountBusinessPortal();

  const hero = document.querySelector('.hero');
  const stage = document.querySelector('.hero-stage');
  const opening = document.querySelector('.hero-copy');
  const bottom = document.querySelector('.hero-bottom');
  const closing = document.querySelector('.stage-copy');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0, progress = -1, visible = true, scrollRange = 1;
  const clamp = value => Math.min(1, Math.max(0, value));
  const ease = value => value * value * (3 - 2 * value);

  function updateScene() {
    const shrink = ease(clamp(progress / .83));
    const reveal = ease(clamp((progress - .42) / .45));
    const fade = 1 - ease(clamp(progress / .45));
    stage.style.setProperty('--progress', progress);
    stage.style.setProperty('--shrink', shrink);
    stage.style.setProperty('--fade', fade);
    stage.style.setProperty('--reveal', reveal);
    opening.inert = bottom.inert = !reduced.matches && fade < .05;
    opening.setAttribute('aria-hidden', String(opening.inert));
    bottom.setAttribute('aria-hidden', String(bottom.inert));
    closing.inert = reveal < .1;
    closing.toggleAttribute('data-visible', !closing.inert);
    const map = stage.querySelector('.island-map');
    if (map) map.inert = reveal < .85;
    stage.classList.toggle('explore-ready', reveal >= .85);
  }
  function render() {
    frame = 0;
    if (!visible || document.hidden || document.documentElement.dataset.siteStyle !== 'craft') return;
    const next = reduced.matches ? 1 : clamp(scrollY / scrollRange);
    if (next !== progress) {
      progress = next;
      updateScene();
    }
  }
  function start() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(render);
  }
  const resize = () => {
    if (!hero.offsetHeight) return;
    scrollRange = Math.max(1, hero.offsetHeight - stage.offsetHeight);
    progress = -1;
    start();
  };
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    start();
  }).observe(hero);
  document.addEventListener('visibilitychange', start);
  window.addEventListener('scroll', start, { passive: true });
  reduced.addEventListener('change', resize);
  window.addEventListener('li-style-change', ({ detail }) => {
    if (detail.style === 'liquid') musicPlayer?.pause();
    if (detail.style !== 'craft') return;
    // The switch has scrolled to the top. Reset the scene before the snapshot,
    // while IntersectionObserver still considers the hidden hero offscreen.
    progress = reduced.matches ? 1 : 0;
    updateScene();
    resize();
  });
  resize();
}
