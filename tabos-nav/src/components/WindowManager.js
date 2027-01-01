import { nextTick, onBeforeUnmount, onMounted, ref, shallowReactive, watch } from '../../vendor/vue.esm-browser.prod.js';
import { CalendarApp } from '../apps/CalendarApp.js';
import {
  state,
  activeWindow,
  focusWindow,
  closeWindow,
  minimizeWindow,
  toggleMaximizeWindow
} from '../store/state.js';

const loadSettingsWallpaper = () => import('../apps/SettingsWallpaperApps.js');
const loadMusicNotes = () => import('../apps/MusicNotesApps.js');
const loadCalendarClockWeather = () => import('../apps/CalendarClockWeatherApps.js');
const loadMediaGame = () => import('../apps/MediaGameApps.js');
const loadProductivity = () => import('../apps/ProductivityApps.js');
const loadSocialSystem = () => import('../apps/SocialSystemApps.js');

const APP_LOADERS = {
  settings: [loadSettingsWallpaper, 'SettingsApp'],
  wallpaper: [loadSettingsWallpaper, 'WallpaperApp'],
  music: [loadMusicNotes, 'MusicApp'],
  notes: [loadMusicNotes, 'NotesApp'],
  clock: [loadCalendarClockWeather, 'ClockApp'],
  weather: [loadCalendarClockWeather, 'WeatherApp'],
  stocks: [() => import('../apps/StocksApp.js'), 'StocksApp'],
  calculator: [loadMediaGame, 'CalculatorApp'],
  recorder: [loadMediaGame, 'RecorderApp'],
  camera: [loadMediaGame, 'CameraApp'],
  photos: [loadMediaGame, 'PhotosApp'],
  browser: [loadProductivity, 'BrowserApp'],
  files: [loadProductivity, 'FilesApp'],
  office: [loadProductivity, 'OfficeApp'],
  mail: [loadProductivity, 'MailApp'],
  store: [loadSocialSystem, 'StoreApp'],
  events: [() => import('./CountdownEditor.js'), 'default'],
  countdown: [loadSocialSystem, 'CountdownApp'],
  wallet: [loadSocialSystem, 'CountdownApp'],
  ai: [() => import('../apps/studio/Studio.js'), 'default'],
  messages: [loadSocialSystem, 'MessagesApp'],
  phone: [loadSocialSystem, 'PhoneApp'],
  contacts: [loadSocialSystem, 'ContactsApp'],
  maps: [loadSocialSystem, 'MapsApp'],
  taskmgr: [loadSocialSystem, 'TaskManagerApp']
};

// Render the calendar on the first click, even if the desktop has gone offline.
const resolvedApps = shallowReactive({ calendar: CalendarApp });
const loadingApps = new Set();

function appLoaderKey(appId) {
  return resolvedApps[appId] || APP_LOADERS[appId] ? appId : 'browser';
}

async function ensureWindowApp(appId) {
  const key = appLoaderKey(appId);
  if (resolvedApps[key] || loadingApps.has(key)) return;
  const [loader, exportName] = APP_LOADERS[key];
  loadingApps.add(key);
  delete resolvedApps[key];
  try {
    const mod = await loader();
    if (!mod[exportName]) throw new Error('Missing component: ' + exportName);
    resolvedApps[key] = mod[exportName];
  } catch (err) {
    resolvedApps[key] = null;
    console.warn('未能载入应用', key, err);
  } finally {
    loadingApps.delete(key);
  }
}

const resizeEdges = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
const zoomChoices = [
  { id: 'left', title: '左半屏' }, { id: 'right', title: '右半屏' },
  { id: 'fill', title: '填满屏幕' }, { id: 'restore', title: '还原大小' }
];

function dockButton(appId) {
  return document.querySelector('.dock-item[data-dock-app="' + CSS.escape(appId) + '"]');
}

// Animate from the actual window bounds to the displayed Dock icon, even when
// the window was moved, tiled, or activated from the Window menu.
function flyToDock(panel, appId, restoring) {
  const target = dockButton(appId);
  const icon = target?.querySelector('.dock-icon-inner');
  const box = panel.getBoundingClientRect();
  if (!box.width || !box.height || !panel.animate) return;
  if (target?.closest('.is-compact')) {
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  const dest = icon?.getBoundingClientRect();
  let transform = 'translateY(10px) scale(.96)';
  if (dest?.width && dest.height && dest.top < window.innerHeight) {
    const dx = dest.left + dest.width / 2 - box.left - box.width / 2;
    const dy = dest.top + dest.height / 2 - box.top - box.height / 2;
    const scale = Math.min(dest.width / box.width, dest.height / box.height);
    transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + scale + ')';
  }
  return panel.animate([
    { transform: 'translate(0,0) scale(1)', opacity: 1 },
    { opacity: .94, offset: .6 },
    { transform, opacity: 0 }
  ], {
    duration: state.settings.genieDuration,
    easing: 'cubic-bezier(.38,0,.78,.56)',
    direction: restoring ? 'reverse' : 'normal',
    fill: restoring ? 'none' : 'forwards'
  });
}

export const WindowManager = {
  setup() {
    const smallScreen = window.matchMedia('(max-width: 760px)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mobile = ref(smallScreen.matches);
    const openers = new Map();
    const flights = new Map();
    const zoomId = ref('');
    let zoomTimer;
    let pointerInvoker;

    function dismissZoom() {
      clearTimeout(zoomTimer);
      zoomId.value = '';
    }

    function onPointerDown(e) {
      if (!e.target.closest('.win-zoom')) dismissZoom();
      // Safari doesn't always put focus on a clicked button.
      pointerInvoker = e.target.closest('button, a, [tabindex]');
    }

    function cancelMotion() {
      for (const flight of flights.values()) flight.cancel();
      flights.clear();
    }

    function screenChanged() {
      mobile.value = smallScreen.matches;
      dismissZoom();
      cancelMotion();
    }

    onMounted(() => {
      document.addEventListener('pointerdown', onPointerDown, true);
      document.addEventListener('keydown', clearInvoker, true);
      smallScreen.addEventListener('change', screenChanged);
      reduced.addEventListener('change', cancelMotion);
    });
    onBeforeUnmount(() => {
      dismissZoom();
      cancelMotion();
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', clearInvoker, true);
      smallScreen.removeEventListener('change', screenChanged);
      reduced.removeEventListener('change', cancelMotion);
    });
    function clearInvoker() { pointerInvoker = null; }
    watch(() => state.settings.reduceMotion, cancelMotion);
    // Show the window immediately. A slow or failed import must never create
    // an invisible active window that blocks the desktop with no way to close it.
    watch(() => state.windows.map(w => w.appId), (appIds, previous = []) => {
      for (const id of appIds) if (!previous.includes(id)) ensureWindowApp(id);
    }, { immediate: true });

    // Track changes before v-show hides a panel. A restore can interrupt a
    // minimization, so reverse the in-flight animation when possible.
    watch(() => state.windows.map(w => ({
      id: w.id, appId: w.appId, hidden: w.minimized, shrinking: w.minimizing
    })), (current, previous) => {
      const before = new Map(previous.map(w => [w.id, w]));
      for (const win of current) {
        const prior = before.get(win.id);
        before.delete(win.id);
        if (!prior) {
          const source = pointerInvoker?.isConnected ? pointerInvoker : document.activeElement;
          if (source && source !== document.body) openers.set(win.id, source);
          nextTick(() => {
            const panel = document.getElementById(win.id);
            if (!panel?.animate || reduced.matches || state.settings.reduceMotion) return;
            const enter = panel.animate([
              { opacity: 0, transform: mobile.value ? 'translateX(22px)' : 'translateY(6px) scale(.98)' },
              { opacity: 1, transform: 'none' }
            ], { duration: 180, easing: 'cubic-bezier(.2,.76,.25,1)' });
            flights.set(win.id, enter);
          });
          continue;
        }
        const restoring = (prior.hidden || prior.shrinking) && !win.hidden && !win.shrinking;
        const flight = flights.get(win.id);
        if (flight && prior.shrinking && restoring && flight.playState === 'running') {
          flight.reverse();
          continue;
        }
        if (win.hidden || win.shrinking !== prior.shrinking) {
          flight?.cancel();
          flights.delete(win.id);
        }
        if (!restoring && (!win.shrinking || prior.shrinking)) continue;
        nextTick(() => {
          const panel = document.getElementById(win.id);
          if (!panel || mobile.value || reduced.matches || state.settings.reduceMotion) return;
          const animation = flyToDock(panel, win.appId, restoring);
          if (animation) flights.set(win.id, animation);
        });
      }
      for (const id of before.keys()) {
        flights.get(id)?.cancel();
        flights.delete(id);
        openers.delete(id);
      }
    });

    watch(activeWindow, (win, last) => {
      if (zoomId.value !== win?.id) dismissZoom();
      const opener = openers.get(last?.id);
      const panel = win && document.getElementById(win.id);
      // Let a pointer interaction or a Tab into an existing window retain its
      // intended control. New/restored windows get a single focus landing point.
      const clickedInside = panel?.contains(pointerInvoker);
      nextTick(() => {
        if (activeWindow.value !== win || state.isScreenLocked || document.querySelector('dialog[open]')) return;
        const next = win && document.getElementById(win.id);
        if (next?.contains(document.activeElement) || clickedInside) return;
        let target = next;
        if (opener?.isConnected && opener.getClientRects().length && (!next || next.contains(opener))) {
          target = opener;
        }
        if (!target && last) target = dockButton(last.appId);
        // Refocusing the phone search would reopen the keyboard and hide the tab bar.
        if (mobile.value && !next && (!target?.getClientRects().length || target.closest('.hero-search-container'))) {
          target = document.querySelector('.workspace-tabs [aria-current="page"], .show-sites');
        }
        if (!target?.getClientRects().length) target = document.getElementById('tabos-hero-search-input');
        target?.focus({ preventScroll: true });
      });
    }, { flush: 'sync' });

    function showZoom(win, keyboard = false) {
      dismissZoom();
      if (mobile.value) return;
      zoomId.value = win.id;
      if (keyboard) nextTick(() => document.getElementById(win.id)?.querySelector('.win-zoom-menu button:enabled')?.focus());
    }

    function hoverZoom(e, win) {
      clearTimeout(zoomTimer);
      if (e.pointerType === 'mouse' && zoomId.value !== win.id) {
        zoomTimer = setTimeout(() => showZoom(win), 360);
      }
    }

    function leaveZoom(e) {
      clearTimeout(zoomTimer);
      if (!e.currentTarget.querySelector('.win-zoom-menu:focus-within')) {
        zoomTimer = setTimeout(dismissZoom, 170);
      }
    }

    function zoomKeys(e, win) {
      if (e.key === 'Escape' && zoomId.value === win.id) {
        e.preventDefault();
        e.stopPropagation();
        dismissZoom();
        e.currentTarget.querySelector('.tl-max').focus();
        return;
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      if (zoomId.value !== win.id) return showZoom(win, true);
      const items = [...e.currentTarget.querySelectorAll('.win-zoom-menu button:enabled')];
      const index = items.indexOf(document.activeElement);
      const step = e.key === 'ArrowUp' ? -1 : 1;
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 :
        index < 0 ? 0 : (index + step + items.length) % items.length;
      items[next]?.focus();
    }

    function arrange(win, action) {
      const keyboard = document.activeElement?.closest('.win-zoom-menu');
      dismissZoom();
      win.tileSide = action === 'left' || action === 'right' ? action : '';
      if (win.maximized !== (action === 'fill')) toggleMaximizeWindow(win.id);
      else focusWindow(win.id);
      if (keyboard) document.getElementById(win.id)?.querySelector('.tl-max')?.focus();
    }

    function toggleFill(win) {
      if (!mobile.value) arrange(win, win.maximized ? 'restore' : 'fill');
    }

    function startGesture(e, win, edge = '') {
      if (mobile.value || win.maximized || e.button !== 0 || !e.isPrimary) return;
      flights.get(win.id)?.cancel();
      flights.delete(win.id);
      const handle = e.currentTarget;
      const panel = handle.parentElement;
      const bounds = panel.getBoundingClientRect();
      const area = panel.parentElement.getBoundingClientRect();
      const minW = Math.min(340, area.width);
      const minH = Math.min(300, area.height);
      handle.setPointerCapture(e.pointerId);
      function move(event) {
        if (event.pointerId !== e.pointerId) return;
        const dx = event.clientX - e.clientX;
        const dy = event.clientY - e.clientY;
        if (!dx && !dy && win.tileSide) return;
        win.tileSide = '';
        let { left, right, top, bottom } = bounds;
        if (!edge) {
          left = Math.max(area.left, Math.min(area.right - bounds.width, left + dx));
          top = Math.max(area.top, Math.min(area.bottom - bounds.height, top + dy));
          right = left + bounds.width;
          bottom = top + bounds.height;
        } else {
          if (edge.includes('w')) left = Math.max(area.left, Math.min(right - minW, left + dx));
          if (edge.includes('e')) right = Math.min(area.right, Math.max(left + minW, right + dx));
          if (edge.includes('n')) top = Math.max(area.top, Math.min(bottom - minH, top + dy));
          if (edge.includes('s')) bottom = Math.min(area.bottom, Math.max(top + minH, bottom + dy));
        }
        Object.assign(win, { x: left - area.left, y: top, w: right - left, h: bottom - top });
      }
      handle.addEventListener('pointermove', move);
      handle.addEventListener('lostpointercapture', () => handle.removeEventListener('pointermove', move), { once: true });
    }

    return {
      state, activeWindow, ensureWindowApp, resolveAppComp: appId => resolvedApps[appLoaderKey(appId)],
      focusWindow, closeWindow, minimizeWindow, startGesture, resizeEdges,
      zoomChoices, zoomId, hoverZoom, leaveZoom, showZoom, dismissZoom,
      zoomKeys, arrange, toggleFill, mobile
    };
  },
  template: `
    <div class="window-layer" :class="{ 'has-dock': state.settings.showDock }">
      <section
        v-for="win in state.windows" :key="win.id" :id="win.id"
        v-show="!win.minimized"
        class="app-window liquid-glass" tabindex="-1"
        role="region" :aria-label="win.title" :data-app="win.appId"
        :inert="win.minimizing || (mobile && activeWindow !== win)"
        :data-tile="win.tileSide || null"
        :class="{
          'is-active': activeWindow === win,
          'is-maximized': win.maximized,
          'is-shrinking': win.minimizing
        }"
        :style="{
          '--win-x': win.x + 'px', '--win-y': win.y + 'px',
          '--win-w': win.w + 'px', '--win-h': win.h + 'px',
          zIndex: win.zIndex
        }"
        @pointerdown.capture="focusWindow(win.id)"
        @focusin="focusWindow(win.id)"
      >
        <header class="win-titlebar" @pointerdown="startGesture($event, win)" @dblclick="toggleFill(win)">
          <button v-if="mobile" class="win-back" @click="closeWindow(win.id)" :aria-label="'返回，关闭' + win.title">
            <svg viewBox="0 0 16 22" aria-hidden="true"><path d="M12 3 4 11l8 8"/></svg>返回
          </button>
          <div v-else class="win-traffic-lights" @pointerdown.stop @dblclick.stop>
            <button class="tl-btn tl-close" title="关闭" aria-label="关闭" @click="closeWindow(win.id)">
              <svg viewBox="0 0 10 10" aria-hidden="true"><path d="m2 2 6 6M8 2 2 8"/></svg>
            </button>
            <button class="tl-btn tl-min" title="最小化至程序坞" aria-label="最小化" @click="minimizeWindow(win.id)">
              <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 5h7"/></svg>
            </button>
            <div class="win-zoom" @pointerenter="hoverZoom($event, win)" @pointerleave="leaveZoom"
              @keydown="zoomKeys($event, win)" @focusout="!$event.currentTarget.contains($event.relatedTarget) && dismissZoom()">
              <button class="tl-btn tl-max" aria-haspopup="menu" :aria-expanded="zoomId === win.id"
                :aria-label="win.maximized ? '还原大小，或选择窗口布局' : '填满屏幕，或选择窗口布局'"
                @click="$event.detail === 0 || $event.pointerType === 'touch' ? showZoom(win, true) : toggleFill(win)">
                <svg viewBox="0 0 10 10" aria-hidden="true"><path fill="currentColor" stroke="none" :d="win.maximized ? 'M1 5h4V1zM9 5H5v4z' : 'M1 1v6l6-6zM9 9V3L3 9z'"/></svg>
              </button>
              <div v-if="zoomId === win.id" class="win-zoom-menu menu-dropdown-glass" role="menu" aria-label="移动与调整大小">
                <button v-for="item in zoomChoices" :key="item.id" role="menuitem"
                  :disabled="item.id === 'restore' && !win.tileSide && !win.maximized"
                  @click="arrange(win, item.id)">
                  <span class="win-layout-icon" :data-layout="item.id" aria-hidden="true"></span>{{ item.title }}
                </button>
              </div>
            </div>
          </div>
          <h2 class="win-title-text">{{ win.title }}</h2>
        </header>
        <div class="win-content">
          <component v-if="resolveAppComp(win.appId)" :is="resolveAppComp(win.appId)" />
          <div v-else-if="resolveAppComp(win.appId) === null" class="win-load-state" role="alert">
            <strong>无法打开{{ win.title }}</strong>
            <p>请检查网络后重试。如果网站刚刚更新，请刷新页面。</p>
            <button class="apple-btn" @click="ensureWindowApp(win.appId)">重试</button>
          </div>
          <div v-else class="win-load-state" role="status">正在打开{{ win.title }}…</div>
        </div>
        <template v-if="!mobile && !win.maximized">
          <div v-for="edge in resizeEdges" :key="edge" class="win-resize-handle"
            :data-edge="edge" aria-hidden="true" @pointerdown="startGesture($event, win, edge)"></div>
        </template>
      </section>
    </div>
  `
};
