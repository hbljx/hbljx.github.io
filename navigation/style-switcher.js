const STYLE_KEY = 'li-site-style';
const BIZ_THEME_KEY = 'li-biz-theme';

const META = {
  craft: {
    title: 'Li+ 像素导航',
    themeLight: '#233d49',
    themeDark: '#233d49',
    toast: '已切换至 我的世界 · 像素风格',
  },
  business: {
    title: 'Li+ 商务书案 · Atelier & Executive Index',
    themeLight: '#F3EFE6',
    themeDark: '#0D0C0B',
    toast: '已切换至 Li+ · 商务书案模式',
  },
};

export function getSiteStyle() {
  return document.documentElement.dataset.siteStyle === 'business' ? 'business' : 'craft';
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
    showStyleToast(theme === 'dark' ? '商务外观：黑曜流金 · Nocturne' : '商务外观：洞石宣纸 · Daylight');
  }
}

export function switchSiteStyle(targetStyle, triggerEvent = null) {
  const next = targetStyle === 'business' ? 'business' : 'craft';
  const current = getSiteStyle();
  if (next === current) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let originX = window.innerWidth - 64;
  let originY = 36;
  if (triggerEvent && typeof triggerEvent.clientX === 'number' && (triggerEvent.clientX || triggerEvent.clientY)) {
    originX = triggerEvent.clientX;
    originY = triggerEvent.clientY;
  } else if (triggerEvent?.currentTarget instanceof Element) {
    const rect = triggerEvent.currentTarget.getBoundingClientRect();
    originX = rect.left + rect.width / 2;
    originY = rect.top + rect.height / 2;
  }

  const applyChange = () => {
    document.documentElement.dataset.siteStyle = next;
    if (next === 'business') {
      delete document.documentElement.dataset.aboutPointer;
    }
    try { localStorage.setItem(STYLE_KEY, next); } catch {}
    const url = new URL(location.href);
    if (url.searchParams.has('style')) {
      url.searchParams.set('style', next);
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

  if (!reduced && typeof document.startViewTransition === 'function') {
    const maxRadius = Math.hypot(
      Math.max(originX, window.innerWidth - originX),
      Math.max(originY, window.innerHeight - originY),
    );
    document.documentElement.style.setProperty('--vt-x', `${Math.round(originX)}px`);
    document.documentElement.style.setProperty('--vt-y', `${Math.round(originY)}px`);
    document.documentElement.style.setProperty('--vt-r', `${Math.ceil(maxRadius)}px`);
    document.documentElement.classList.add('style-transitioning');
    const transition = document.startViewTransition(() => {
      applyChange();
    });
    transition.finished.finally(() => {
      document.documentElement.classList.remove('style-transitioning');
    });
  } else {
    applyChange();
  }

  showStyleToast(META[next].toast);
}

export function mountStyleSwitcher() {
  syncDocumentMeta(getSiteStyle(), getBizTheme());

  document.addEventListener('click', event => {
    const btn = event.target instanceof Element ? event.target.closest('[data-switch-style]') : null;
    if (!btn) return;
    event.preventDefault();
    const desired = btn.getAttribute('data-switch-style');
    const next = desired === 'toggle'
      ? (getSiteStyle() === 'business' ? 'craft' : 'business')
      : desired;
    switchSiteStyle(next, event);
  });
}
