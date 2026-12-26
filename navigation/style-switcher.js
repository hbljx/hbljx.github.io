import { prepareLiquidPortal, clearLiquidWarming } from './liquid-portal.js';

let flatPreparer = null;
export function registerFlatPreparer(fn) {
  flatPreparer = fn;
}

const STYLE_KEY = 'li-site-style';
const BIZ_THEME_KEY = 'li-biz-theme';
const EFFECT_KEY = 'li-style-effects';
const EFFECTS = ['pixels', 'iris', 'fold', 'ribbon', 'blinds'];
let effectOrder;
let activeTransition;
let switchSeq = 0;

// Shuffle once per tab, then rotate so any five consecutive switches are distinct.
function nextStyleEffect() {
  if (!effectOrder) {
    let saved;
    try { saved = sessionStorage.getItem(EFFECT_KEY)?.split(','); } catch {}
    if (saved?.length === EFFECTS.length && EFFECTS.every(id => saved.includes(id))) {
      effectOrder = saved;
    } else {
      effectOrder = [...EFFECTS];
      for (let i = effectOrder.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [effectOrder[i], effectOrder[j]] = [effectOrder[j], effectOrder[i]];
      }
    }
  }
  const effect = effectOrder.shift();
  effectOrder.push(effect);
  try { sessionStorage.setItem(EFFECT_KEY, effectOrder.join(',')); } catch {}
  return effect;
}

const META = {
  craft: {
    title: 'Li+ 像素导航',
    themeLight: '#233d49',
    themeDark: '#233d49',
  },
  business: {
    title: 'Li+ 世界观察',
    themeLight: '#ffffff',
    themeDark: '#101a2d',
  },
  liquid: {
    title: 'Mac OS · 液态玻璃导航',
    themeLight: '#0f172a',
    themeDark: '#0f172a',
  },
};

function normalizeStyle(value) {
  return value === 'business' || value === 'liquid' ? value : 'craft';
}

export function getSiteStyle() {
  return normalizeStyle(document.documentElement.dataset.siteStyle);
}

export function getBizTheme() {
  return document.documentElement.dataset.bizTheme === 'dark' ? 'dark' : 'light';
}

function syncDocumentMeta(style, bizTheme) {
  if (document.documentElement.classList.contains('world-mode')) return;
  const info = META[style] || META.craft;
  document.title = info.title;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', bizTheme === 'dark' ? info.themeDark : info.themeLight);
  }
}

let toastNode = null;
let toastTimer = 0;

export function showStyleToast(text) {
  if (!toastNode) {
    toastNode = document.createElement('div');
    toastNode.className = 'li-style-toast';
    toastNode.setAttribute('role', 'status');
    toastNode.setAttribute('aria-live', 'polite');
    document.body.append(toastNode);
  }
  toastNode.textContent = text;
  toastNode.dataset.open = 'true';
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    if (toastNode) delete toastNode.dataset.open;
  }, 2400);
}

export function setBizTheme(nextTheme, { silent = false } = {}) {
  const theme = nextTheme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.bizTheme = theme;
  try { localStorage.setItem(BIZ_THEME_KEY, theme); } catch {}
  syncDocumentMeta(getSiteStyle(), theme);
  window.dispatchEvent(new CustomEvent('li-biz-theme-change', { detail: { theme } }));
  if (!silent) {
    showStyleToast(theme === 'dark' ? '已开启深色模式' : '已开启浅色模式');
  }
}

function setIrisOrigin(root, triggerEvent) {
  let originX = window.innerWidth - 64;
  let originY = 36;
  const button = triggerEvent?.target?.closest?.('[data-switch-style]') ?? triggerEvent?.currentTarget;
  if (triggerEvent && typeof triggerEvent.clientX === 'number' && (triggerEvent.clientX || triggerEvent.clientY)) {
    originX = triggerEvent.clientX;
    originY = triggerEvent.clientY;
  } else if (button instanceof Element) {
    const rect = button.getBoundingClientRect();
    originX = rect.left + rect.width / 2;
    originY = rect.top + rect.height / 2;
  }
  const radius = Math.hypot(
    Math.max(originX, window.innerWidth - originX),
    Math.max(originY, window.innerHeight - originY),
  );
  root.style.setProperty('--vt-origin', `${originX}px ${originY}px`);
  root.style.setProperty('--vt-radius', `${Math.ceil(radius)}px`);
}

export function switchSiteStyle(targetStyle, triggerEvent = null) {
  const next = normalizeStyle(targetStyle);
  if (next === getSiteStyle()) return;
  const seq = ++switchSeq;

  const applyChange = () => {
    clearLiquidWarming();
    document.documentElement.dataset.siteStyle = next;
    if (next !== 'craft') {
      delete document.documentElement.dataset.aboutPointer;
    }
    try { localStorage.setItem(STYLE_KEY, next); } catch {}
    const url = new URL(location.href);
    if (url.searchParams.has('style') || url.hash) {
      if (url.searchParams.has('style')) url.searchParams.set('style', next);
      url.hash = '';
      history.replaceState(history.state, '', url);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    syncDocumentMeta(next, getBizTheme());
    window.dispatchEvent(new CustomEvent('li-style-change', { detail: { style: next } }));
    requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
      window.dispatchEvent(new Event('scroll'));
    });
  };

  const runTransition = () => {
    if (seq !== switchSeq) {
      clearLiquidWarming();
      return;
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || typeof document.startViewTransition !== 'function') {
      applyChange();
      return;
    }

    const root = document.documentElement;
    const effect = nextStyleEffect();
    if (effect === 'iris') setIrisOrigin(root, triggerEvent);
    root.dataset.styleEffect = effect;
    root.classList.add('style-transitioning');
    // Reversing before the first snapshot is ready aborts its ready promise.
    activeTransition?.ready.catch(() => {});
    const transition = document.startViewTransition(applyChange);
    activeTransition = transition;
    const cleanup = () => {
      // A quick reverse click starts a new transition before this one finishes.
      if (activeTransition !== transition) return;
      activeTransition = null;
      root.classList.remove('style-transitioning');
      delete root.dataset.styleEffect;
      root.style.removeProperty('--vt-origin');
      root.style.removeProperty('--vt-radius');
    };
    transition.finished.then(cleanup, cleanup);
  };

  if (next === 'liquid') {
    prepareLiquidPortal().then(runTransition, runTransition);
  } else if (flatPreparer) {
    flatPreparer().then(runTransition, runTransition);
  } else {
    runTransition();
  }
}

export function mountStyleSwitcher() {
  syncDocumentMeta(getSiteStyle(), getBizTheme());
  window.__liSwitchSiteStyle = (style, coords) => switchSiteStyle(style, coords);

  window.addEventListener('message', event => {
    if (event.origin !== location.origin) return;
    if (event.data?.type === 'li-switch-style' && event.data.style) {
      switchSiteStyle(event.data.style, {
        clientX: Number(event.data.clientX) || 0,
        clientY: Number(event.data.clientY) || 0,
      });
    }
  });

  document.addEventListener('click', async event => {
    let btn = event.target instanceof Element ? event.target.closest('[data-switch-style]') : null;
    // During a view transition the browser can send a second click to <html>.
    // Resolve it against the incoming header only, leaving the rest of the snapshot inert.
    const headerClick = event.detail > 0 && btn?.closest('header');
    if (activeTransition && (event.target === document.documentElement || headerClick)) {
      await activeTransition.updateCallbackDone;
      btn = [...document.querySelectorAll('header [data-switch-style]')].find(button => {
        const { left, top, right, bottom } = button.getBoundingClientRect();
        return event.clientX >= left && event.clientX < right && event.clientY >= top && event.clientY < bottom;
      });
    }
    if (!btn) return;
    event.preventDefault();
    const desired = btn.getAttribute('data-switch-style');
    const next = desired === 'toggle'
      ? (getSiteStyle() === 'business' ? 'craft' : 'business')
      : desired;
    switchSiteStyle(next, event);
  });
}
