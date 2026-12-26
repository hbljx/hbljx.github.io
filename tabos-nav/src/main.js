/**
 * Mac OS desktop entry
 */
import { createApp, computed, nextTick, onMounted, onBeforeUnmount, ref } from '../vendor/vue.esm-browser.prod.js';
import { finishLiquidBoot } from './boot.js';
import { state, initTabOSStore, togglePlayMusic, activeWindow } from './store/state.js';
import { PRESET_WALLPAPERS } from './data/defaults.js';
import { TopMenuBar } from './components/TopMenuBar.js';
import { DynamicIsland } from './components/DynamicIsland.js';
import { DesktopGrid } from './components/DesktopGrid.js';
import { BottomDock } from './components/BottomDock.js';
import { WindowManager } from './components/WindowManager.js';
import { SystemOverlays } from './components/Overlays.js';

const App = {
  components: {
    TopMenuBar,
    DynamicIsland,
    DesktopGrid,
    BottomDock,
    WindowManager,
    SystemOverlays
  },
  setup() {
    // One clock tick drives every visible dial, including Dock and Spotlight icons.
    const clockHands = computed(() => {
      const d = state.now;
      const minutes = d.getMinutes() + d.getSeconds() / 60;
      return {
        '--clock-hour': (d.getHours() % 12 + minutes / 60) * 30 + 'deg',
        '--clock-minute': minutes * 6 + 'deg',
        '--clock-second': d.getSeconds() * 6 + 'deg'
      };
    });

    const activeWallpaper = computed(() => {
      if (state.settings.customWallpaperUrl) {
        return { url: state.settings.customWallpaperUrl, dynamicMode: null };
      }
      return (
        PRESET_WALLPAPERS.find((w) => w.id === state.settings.wallpaperId) ||
        PRESET_WALLPAPERS[0]
      );
    });

    const wallpaperStyle = computed(() => {
      const wp = activeWallpaper.value;
      const liveBlob = wp.type === 'auto-api' ? state.wallpaperRuntime.blobUrls[wp.feedKey] : '';
      const primaryUrl = liveBlob || wp.url;
      const bg = wp.fallbackUrl && primaryUrl !== wp.fallbackUrl
        ? `url("${primaryUrl}"), url("${wp.fallbackUrl}")`
        : `url("${primaryUrl}")`;
      return { backgroundImage: bg };
    });

    function onGlobalClick() {
      state.activeTopMenu = null;
      state.contextMenu.visible = false;
      state.showControlCenter = false;
      if (state.islandMode !== 'collapsed') {
        state.islandMode = 'collapsed';
      }
    }

    const grid = ref(null);
    const small = window.matchMedia('(max-width: 760px)');
    const mobile = ref(small.matches);
    const resize = () => { mobile.value = small.matches; };
    const covered = computed(() => mobile.value && !!activeWindow.value);
    let swipe = null;
    let ignoreClick = false;
    let wheelDistance = 0;
    let wheelTime = 0;
    const swipeThreshold = 56;

    function canSwipe(e) {
      return !covered.value && !state.isScreenLocked && !state.editJiggleMode && !state.activeFolder &&
        e.target.closest('.desktop-workspace, .wallpaper-layer') &&
        !e.target.closest('.context-menu, .hero-search-container, .workspace-tabs, .nav-toolbar, button:not(.app-icon-box,.tab-mode-card), input, textarea, select, a:not(.app-icon-box,.tab-mode-card)');
    }

    function startSwipe(e) {
      ignoreClick = false;
      swipe = null;
      if (!e.isPrimary || e.button !== 0 || !canSwipe(e)) return;
      // Leave mouse drags on icons and widgets to the desktop's native drag-and-drop.
      if (e.pointerType === 'mouse' && e.target.closest('.desk-tile, .widget-card')) return;
      swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp };
      e.target.setPointerCapture(e.pointerId);
      if (e.pointerType === 'mouse') e.preventDefault();
    }

    function moveSwipe(e) {
      if (swipe?.id !== e.pointerId) return;
      const dx = e.clientX - swipe.x;
      const dy = e.clientY - swipe.y;
      if (!swipe.dragging) {
        if (Math.abs(dy) > 9 && Math.abs(dy) > Math.abs(dx)) { swipe = null; return; }
        if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        if (state.contextMenu.visible) { swipe = null; return; }
        swipe.dragging = true;
      }
      grid.value?.dragPage(dx);
    }

    function endSwipe(e) {
      if (swipe?.id !== e.pointerId) return;
      const dx = e.clientX - swipe.x;
      const dy = e.clientY - swipe.y;
      const gesture = swipe;
      swipe = null;
      if (!gesture.dragging) return;
      ignoreClick = true;
      const speed = Math.abs(dx) / Math.max(1, e.timeStamp - gesture.time);
      const advance = e.type !== 'pointercancel' && Math.abs(dx) > Math.abs(dy) * 1.5 &&
        (Math.abs(dx) >= swipeThreshold || (Math.abs(dx) > 28 && speed > .5));
      grid.value?.releasePage(advance ? (dx < 0 ? 1 : -1) : 0);
      onGlobalClick();
    }

    function onWorkspaceClick(e) {
      if (!ignoreClick || !e.detail) return;
      ignoreClick = false;
      e.preventDefault();
      e.stopPropagation();
    }

    function onWorkspaceWheel(e) {
      if (!canSwipe(e) || e.ctrlKey || e.metaKey) return;
      const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
      if (!dx || (!e.shiftKey && Math.abs(dx) <= Math.abs(e.deltaY) * 1.5)) return;
      e.preventDefault();
      // Accumulate small trackpad deltas but switch only once per gesture.
      if (e.timeStamp - wheelTime > 180 || dx * wheelDistance < 0) wheelDistance = 0;
      wheelTime = e.timeStamp;
      if (Math.abs(wheelDistance) >= swipeThreshold) return;
      wheelDistance += dx * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerWidth : 1);
      if (Math.abs(wheelDistance) >= swipeThreshold) {
        grid.value?.releasePage(Math.sign(wheelDistance));
        onGlobalClick();
      }
    }

    function onGlobalKeydown(e) {
      if (e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape') {
        const hadMenu = state.contextMenu.visible || state.islandMode !== 'collapsed' || state.showControlCenter;
        onGlobalClick();
        if (!hadMenu) state.editJiggleMode = false;
      }
    }

    function onParentMessage(e) {
      if (e.origin !== window.location.origin) return;
      if (e.data?.type === 'li-tabos-suspend') {
        if (state.music.playing) togglePlayMusic(false);
        onGlobalClick();
      }
    }

    onMounted(async () => {
      window.addEventListener('keydown', onGlobalKeydown);
      window.addEventListener('message', onParentMessage);
      small.addEventListener('change', resize);
      await initTabOSStore();
      await nextTick();
      finishLiquidBoot();
      if (window.parent && window.parent !== window) {
        try {
          window.parent.postMessage({ type: 'li-tabos-ready' }, window.location.origin);
        } catch {}
      }
    });

    onBeforeUnmount(() => {
      small.removeEventListener('change', resize);
      window.removeEventListener('keydown', onGlobalKeydown);
      window.removeEventListener('message', onParentMessage);
    });

    function onRootContextMenu(e) {
      if (e.target.closest('.app-window, .dock-wrapper, .top-menubar, .di-wrapper, dialog, input, textarea, [contenteditable], .hero-search-container, .workspace-tabs, .nav-toolbar, button:not(.app-icon-box)')) return;
      e.preventDefault();
      onGlobalClick();
      state.contextMenu.targetType = 'desktop';
      state.contextMenu.targetItem = null;
      state.contextMenu.x = e.clientX;
      state.contextMenu.y = e.clientY;
      state.contextMenu.visible = true;
    }

    return {
      state, clockHands, activeWallpaper, wallpaperStyle, onGlobalClick, onRootContextMenu,
      grid, mobile, covered, startSwipe, moveSwipe, endSwipe, onWorkspaceClick, onWorkspaceWheel
    };
  },
  template: `
    <div
      class="tabos-root"
      :style="clockHands"
      @click="onGlobalClick"
      @contextmenu="onRootContextMenu"
      @pointerdown="startSwipe"
      @pointermove="moveSwipe"
      @pointerup="endSwipe"
      @pointercancel="endSwipe"
      @click.capture="onWorkspaceClick"
      @wheel="onWorkspaceWheel"
    >
      <!-- Wallpaper Background Layer -->
      <div
        class="wallpaper-layer"
        :style="wallpaperStyle"
      >
        <div v-if="activeWallpaper.dynamicMode === 'aurora'" class="wallpaper-dynamic-aurora"></div>
        <div v-if="activeWallpaper.dynamicMode === 'stars'" class="wallpaper-dynamic-stars"></div>
      </div>

      <!-- Eye-care Warm Filter -->
      <div class="eyecare-overlay"></div>

      <!-- Top Menu Bar & Center Dynamic Island -->
      <TopMenuBar />
      <DynamicIsland />

      <main
        :inert="covered"
        class="desktop-workspace"
        :class="{ 'has-dock': state.settings.showDock }"
      >
        <DesktopGrid ref="grid" :mobile="mobile" />
      </main>

      <!-- Floating macOS 26 / 27 Liquid Glass Windows -->
      <WindowManager />

      <!-- Bottom Refractive Glass Dock -->
      <BottomDock />

      <!-- Control Center, Lock Screen, Modals & Toasts -->
      <SystemOverlays />

      <!-- Mobile Home Indicator Bar -->
      <div class="ios-home-indicator" aria-hidden="true"></div>
    </div>
  `
};

// Range inputs keep their native keyboard, touch and accessibility behavior.
function updateSlider(el) {
  const min = Number(el.min);
  const max = Number(el.max || 100);
  const percent = max > min ? (el.valueAsNumber - min) * 100 / (max - min) : 0;
  el.style.setProperty('--filled', percent + '%');
}

createApp(App)
  // v-model applies the initial input value in its own mounted hook.
  .directive('slider', { mounted: el => queueMicrotask(() => updateSlider(el)), updated: updateSlider })
  .mount('#app');
