/**
 * Mac OS desktop entry
 */
import { createApp, computed, nextTick, onMounted, onBeforeUnmount, ref, watch } from '../vendor/vue.esm-browser.prod.js';
import { handleSiteIconError } from './data/icons.js';
import { finishLiquidBoot } from './boot.js';
import { state, initTabOSStore, togglePlayMusic, activeWindow, setDesktopSuspended, syncClockHandsToDOM } from './store/state.js';
import { PRESET_WALLPAPERS } from './data/defaults.js';
import { getRetainedWallpaperImage } from './data/wallpapers.js';
import { TopMenuBar } from './components/TopMenuBar.js';
import { fullscreen, toggleFullscreen } from './components/fullscreen.js';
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
    const activeWallpaper = computed(() => {
      if (state.settings.customWallpaperUrl) {
        return { url: state.settings.customWallpaperUrl, dynamicMode: null };
      }
      return (
        PRESET_WALLPAPERS.find((w) => w.id === state.settings.wallpaperId) ||
        PRESET_WALLPAPERS[0]
      );
    });

    const wallpaperLayerEl = ref(null);
    const wallpaperViewer = ref(null);

    const wallpaperStyle = computed(() => {
      const wp = activeWallpaper.value;
      const liveUrl = wp.type === 'auto-api' ? state.wallpaperRuntime.blobUrls[wp.feedKey] : '';
      if (liveUrl) {
        // Direct cross-origin random endpoints often send Cache-Control: no-store.
        // Mount the already-decoded HTMLImageElement instead of CSS url() so the browser never fetches twice.
        if (!liveUrl.startsWith('blob:') && getRetainedWallpaperImage(wp.feedKey)) {
          return { '--wallpaper-live-src': `"${liveUrl}"` };
        }
        return { backgroundImage: `url("${liveUrl}")` };
      }
      const primaryUrl = wp.url;
      const bg = wp.fallbackUrl && primaryUrl !== wp.fallbackUrl
        ? `url("${primaryUrl}"), url("${wp.fallbackUrl}")`
        : `url("${primaryUrl}")`;
      return { backgroundImage: bg };
    });

    function syncLiveWallpaperElement() {
      const layer = wallpaperLayerEl.value;
      if (!layer) return;
      const wp = activeWallpaper.value;
      const liveUrl = wp.type === 'auto-api' ? state.wallpaperRuntime.blobUrls[wp.feedKey] : '';
      const img = (!liveUrl || liveUrl.startsWith('blob:')) ? null : getRetainedWallpaperImage(wp.feedKey);
      const existing = layer.querySelector('img.wallpaper-live-img');
      if (img) {
        img.className = 'wallpaper-live-img';
        img.alt = '';
        img.decoding = 'async';
        if (existing !== img) {
          existing?.remove();
          layer.prepend(img);
        }
      } else if (existing) {
        existing.remove();
      }
    }

    watch(
      [activeWallpaper, () => state.wallpaperRuntime.blobUrls.scenery, () => state.wallpaperRuntime.blobUrls.beauty],
      syncLiveWallpaperElement,
      { flush: 'post' }
    );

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
    let touchScroll = null;
    let ignoreClick = false;
    let wheelDistance = 0;
    let wheelTime = 0;
    let wheelAxis = '';
    const swipeThreshold = 56;

    function canSwipe(e) {
      return !covered.value && !state.isScreenLocked && !state.editJiggleMode && !state.activeFolder &&
        e.target.closest('.desktop-workspace, .wallpaper-layer') &&
        !state.showOobeGuide && !state.contextMenu.visible && state.settings.desktopMode !== 'minimal' &&
        !e.target.closest('.context-menu, .hero-search-container, .workspace-tabs, button:not(.app-icon-box,.tab-mode-card), input, textarea, select, a:not(.app-icon-box,.tab-mode-card)');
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
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return;
        if (Math.abs(dy) > Math.abs(dx) * 1.5) {
          // Native touch scrolling owns the vertical axis until touchend.
          if (e.pointerType === 'touch') { swipe = null; return; }
          swipe.vertical = true;
        } else if (Math.abs(dx) < Math.abs(dy) * 1.5) return;
        if (state.contextMenu.visible) { swipe = null; return; }
        swipe.dragging = true;
      }
      grid.value?.dragPage(swipe.vertical ? dy : dx, swipe.vertical);
    }

    function endSwipe(e) {
      if (swipe?.id !== e.pointerId) return;
      const dx = e.clientX - swipe.x;
      const dy = e.clientY - swipe.y;
      const gesture = swipe;
      swipe = null;
      if (!gesture.dragging) return;
      ignoreClick = true;
      const delta = gesture.vertical ? dy : dx;
      const speed = Math.abs(delta) / Math.max(1, e.timeStamp - gesture.time);
      const advance = e.type !== 'pointercancel' &&
        (Math.abs(delta) >= swipeThreshold || (Math.abs(delta) > 28 && speed > .5));
      grid.value?.releasePage(advance ? (delta < 0 ? 1 : -1) : 0, gesture.vertical);
      onGlobalClick();
    }

    function canScroll(target, delta) {
      const page = target.closest('.workspace-page, .workspace-tabs');
      for (let el = target; page && el !== page.parentElement; el = el.parentElement) {
        if (el.scrollHeight <= el.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
        if (delta < 0 ? el.scrollTop > 1 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
      }
      return false;
    }

    // Only a fresh swipe starting at the edge changes pages on a long phone grid.
    function startTouchScroll(e) {
      touchScroll = null;
      if (e.touches.length !== 1 || !canSwipe(e)) return;
      const finger = e.touches[0];
      touchScroll = {
        x: finger.clientX, y: finger.clientY,
        up: !canScroll(e.target, -1), down: !canScroll(e.target, 1)
      };
    }
    function endTouchScroll(e) {
      const start = touchScroll;
      touchScroll = null;
      if (!start || e.touches.length || !canSwipe(e) || ignoreClick) return;
      const finger = e.changedTouches[0];
      const delta = start.y - finger.clientY;
      if (Math.abs(delta) < Math.max(swipeThreshold, 1.5 * Math.abs(start.x - finger.clientX))) return;
      if (delta > 0 ? start.down : start.up) {
        grid.value?.releasePage(Math.sign(delta), true);
        onGlobalClick();
      }
    }

    function isDesktopBackground(target) {
      return !!target.closest('.wallpaper-layer') || target.matches(
        '.tabos-root, .desktop-workspace, .workspace-grid, .is-wide .nav-toolbar, .nav-body, ' +
        '.workspace-viewport, .workspace-page, .desk-grid, .tabs-mode-grid, ' +
        '.directory-content, .directory-section, .home-widgets'
      );
    }

    // A first click can dismiss a window, leaving the second click on the desktop.
    let firstClickOnBackground = false;
    function onWorkspaceClick(e) {
      if (ignoreClick && e.detail) {
        ignoreClick = false;
        firstClickOnBackground = false;
        e.preventDefault();
        e.stopPropagation();
      } else if (e.detail === 1) {
        firstClickOnBackground = (!e.pointerType || e.pointerType === 'mouse') && isDesktopBackground(e.target);
      }
    }

    function openWallpaperViewer(e) {
      if (!firstClickOnBackground || !isDesktopBackground(e.target) || covered.value ||
          state.isScreenLocked || state.showOobeGuide || document.querySelector('dialog[open]')) return;
      wallpaperViewer.value.showModal();
    }

    function onWorkspaceWheel(e) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || swipe || covered.value || state.isScreenLocked ||
          state.editJiggleMode || state.activeFolder || state.showOobeGuide || state.contextMenu.visible ||
          state.settings.desktopMode === 'minimal' || !e.target.closest('.desktop-workspace, .wallpaper-layer') ||
          e.target.closest('.hero-search-container, input, textarea, select, [contenteditable]')) return;
      const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
      const vertical = !e.shiftKey && Math.abs(e.deltaY) > Math.abs(dx);
      // Keep native scrolling on the full desktop, even at either edge of the grid.
      if (vertical && grid.value?.classic) {
        wheelDistance = 0;
        return;
      }
      const delta = vertical ? e.deltaY : dx;
      if (!delta) return;
      const axis = vertical ? 'y' : 'x';
      const unit = e.deltaMode === 1 ? 20 : e.deltaMode === 2 ? (vertical ? window.innerHeight : window.innerWidth) : 1;
      const amount = delta * unit;
      // A trackpad can keep sending wheel events long after the page has changed.
      if (e.timeStamp - wheelTime > 190 || wheelAxis !== axis || amount * wheelDistance < 0) wheelDistance = 0;
      wheelTime = e.timeStamp;
      wheelAxis = axis;
      if (grid.value?.settling || Math.abs(wheelDistance) >= swipeThreshold) {
        e.preventDefault();
        return;
      }
      // Let longer grids and scrollable widgets reach their edges first. On a
      // short display the toolbar and wallpaper always allow direct paging.
      if (vertical && canScroll(e.target, delta)) {
        wheelDistance = 0;
        return;
      }
      e.preventDefault();
      wheelDistance += amount;
      if (Math.abs(wheelDistance) >= swipeThreshold) {
        grid.value?.releasePage(Math.sign(wheelDistance), vertical);
        onGlobalClick();
      }
    }

    function onGlobalKeydown(e) {
      if (e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape') {
        // Some embedded views deliver Escape to the document instead of
        // handling it at browser level. Native exits also fire fullscreenchange.
        if (fullscreen.value) toggleFullscreen();
        const hadMenu = state.contextMenu.visible || state.islandMode !== 'collapsed' || state.showControlCenter;
        onGlobalClick();
        if (!hadMenu) state.editJiggleMode = false;
      }
    }

    function onParentMessage(e) {
      if (e.origin !== window.location.origin) return;
      if (e.data?.type === 'li-tabos-suspend') {
        if (state.music.playing) togglePlayMusic(false);
        setDesktopSuspended(true);
        onGlobalClick();
      } else if (e.data?.type === 'li-tabos-resume') {
        setDesktopSuspended(false);
      }
    }

    onMounted(async () => {
      syncClockHandsToDOM(state.now);
      window.addEventListener('keydown', onGlobalKeydown);
      window.addEventListener('message', onParentMessage);
      small.addEventListener('change', resize);
      await initTabOSStore();
      await nextTick();
      syncLiveWallpaperElement();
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
      state, wallpaperLayerEl, activeWallpaper, wallpaperStyle, handleSiteIconError, onGlobalClick, onRootContextMenu,
      grid, mobile, covered, startSwipe, moveSwipe, endSwipe, startTouchScroll, endTouchScroll, onWorkspaceClick, onWorkspaceWheel,
      wallpaperViewer, openWallpaperViewer
    };
  },
  template: `
    <div
      class="tabos-root"
      @error.capture="handleSiteIconError"
      @click="onGlobalClick"
      @contextmenu="onRootContextMenu"
      @pointerdown="startSwipe"
      @pointermove="moveSwipe"
      @pointerup="endSwipe"
      @pointercancel="endSwipe"
      @touchstart.passive="startTouchScroll"
      @touchend.passive="endTouchScroll"
      @click.capture="onWorkspaceClick"
      @dblclick.left="openWallpaperViewer"
      @wheel="onWorkspaceWheel"
    >
      <!-- Keep the live wallpaper in place while the modal blocks desktop shortcuts and gestures. -->
      <dialog ref="wallpaperViewer" class="wallpaper-viewer" aria-label="壁纸预览，双击或按 Esc 恢复桌面"
        @dblclick.left.stop="wallpaperViewer.close()" @contextmenu.prevent.stop></dialog>

      <!-- Wallpaper Background Layer -->
      <div
        ref="wallpaperLayerEl"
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
