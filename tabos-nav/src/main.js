/**
 * Mac OS desktop entry
 */
import { createApp, computed, defineAsyncComponent, nextTick, onMounted, onBeforeUnmount, ref, watch } from '../vendor/vue.esm-browser.prod.js';
import { handleSiteIconError } from './data/icons.js';
import { startDaily } from './store/daily.js';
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
import { MiniPlayer } from './components/MiniPlayer.js';

const App = {
  components: {
    TopMenuBar,
    DynamicIsland,
    DesktopGrid,
    ContactScreen: defineAsyncComponent(() => import('./components/ContactScreen.js')),
    BottomDock,
    WindowManager,
    MiniPlayer,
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

    // Only the full desktop gets extra screens. Favorites also has the id "home".
    const fullHome = computed(() => state.currentPageId === 'home' && grid.value?.classic && !grid.value.minimal &&
      !state.isScreenLocked && !state.editJiggleMode);
    // Opening the island or a window pauses paging without losing the current screen.
    const canPageHome = computed(() => fullHome.value && !activeWindow.value && state.islandMode === 'collapsed');
    const wallpaperScreens = 3;
    const homeScreen = ref(0);
    // Skip the first pane. The remaining panes and wallpaper screens share one indicator.
    const homeDots = computed(() => {
      const { homePanes, activePane } = grid.value;
      const extraPanes = Math.max(0, homePanes.length - 1);
      return {
        count: extraPanes + wallpaperScreens,
        current: homeScreen.value ? extraPanes + homeScreen.value : homePanes.indexOf(activePane)
      };
    });
    const showDots = ref(false);
    let dotsTimer;
    let lastHomeStep = 0;
    let homeStepTime = -Infinity;

    function resetHomeScreens() {
      if (wheelAxis === 'home') wheelDistance = 0;
      lastHomeStep = 0;
      clearTimeout(dotsTimer);
      homeScreen.value = 0;
      showDots.value = false;
    }
    async function returnToDesktop() {
      resetHomeScreens();
      state.homePane = grid.value.homePanes[0]?.id || 'widgets';
      await nextTick();
      currentHomePage()?.scrollTo(0, 0);
    }
    watch(fullHome, resetHomeScreens);
    watch(() => state.homePane, () => {
      if (homeScreen.value) resetHomeScreens();
    });
    watch(homeScreen, screen => {
      if (screen && !document.activeElement?.closest('.nav-toolbar')) currentHomePage()?.focus({ preventScroll: true });
    }, { flush: 'post' });

    function currentHomePage() {
      return grid.value.viewport?.querySelector('.classic-page:not([inert]), .home-wallpaper-screen:not([inert])');
    }

    function releasePage(step, vertical) {
      if (!vertical || !grid.value?.classic) {
        grid.value?.releasePage(step, vertical);
        return;
      }
      if (!step || !canPageHome.value) return;
      const { homePanes, activePane } = grid.value;
      const next = !homeScreen.value && homePanes[homePanes.indexOf(activePane) + step];
      if (next) {
        state.homePane = next.id;
      } else {
        homeScreen.value = Math.max(0, Math.min(wallpaperScreens, homeScreen.value + step));
      }
      clearTimeout(dotsTimer);
      showDots.value = homeDots.value.current > 0;
      if (showDots.value) dotsTimer = setTimeout(() => { showDots.value = false; }, 1400);
    }

    function canSwipe(e) {
      return !covered.value && !state.isScreenLocked && !state.editJiggleMode && !state.activeFolder &&
        e.target.closest('.desktop-workspace, .wallpaper-layer, .home-track') &&
        !state.showOobeGuide && !state.contextMenu.visible && state.settings.desktopMode !== 'minimal' &&
        !e.target.closest('.follow-preview, .wall-emojis, .context-menu, .hero-search-container, .workspace-tabs, button:not(.app-icon-box,.tab-mode-card,.follow-screen button), input, textarea, select, a:not(.app-icon-box,.tab-mode-card,.follow-screen a)');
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
          // A mouse drag must not bypass the bottom of the home grid.
          if (e.pointerType === 'touch' || grid.value?.classic) {
            if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
            swipe = null;
            return;
          }
          swipe.vertical = true;
        } else if (Math.abs(dx) < Math.abs(dy) * 1.5) return;
        if (state.contextMenu.visible) { swipe = null; return; }
        swipe.dragging = true;
        if (!swipe.vertical && showDots.value) {
          clearTimeout(dotsTimer);
          showDots.value = false;
        }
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
      releasePage(advance ? (delta < 0 ? 1 : -1) : 0, gesture.vertical);
      onGlobalClick();
    }

    function canScroll(target, delta) {
      const page = target.closest('.workspace-page, .workspace-tabs, .home-wallpaper-screen');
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
      const page = canPageHome.value && currentHomePage();
      const target = page && !page.contains(e.target) ? page : e.target;
      touchScroll = {
        x: finger.clientX, y: finger.clientY,
        up: !canScroll(target, -1), down: !canScroll(target, 1)
      };
    }
    function endTouchScroll(e) {
      const start = touchScroll;
      touchScroll = null;
      if (!start || e.touches.length || !canSwipe(e) || ignoreClick || swipe?.dragging || grid.value?.settling) return;
      const finger = e.changedTouches[0];
      const delta = start.y - finger.clientY;
      if (Math.abs(delta) < Math.max(swipeThreshold, 1.5 * Math.abs(start.x - finger.clientX))) return;
      if (delta > 0 ? start.down : start.up) {
        releasePage(Math.sign(delta), true);
        onGlobalClick();
      }
    }

    function isDesktopBackground(target) {
      return !!target.closest('.wallpaper-layer') || target.matches(
        '.tabos-root, .home-track, .home-track-slide, .home-wallpaper-screen, .desktop-workspace, .workspace-grid, .is-wide .nav-toolbar, .nav-body, ' +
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
      if (homeScreen.value) { resetHomeScreens(); return; }
      wallpaperViewer.value.showModal();
    }

    function onHomeWheel(e, amount) {
      const page = currentHomePage();
      if (!canPageHome.value || !page || grid.value.settling || swipe?.dragging) {
        wheelDistance = 0;
        return;
      }
      // A wheel over the clock or the margins still belongs to the visible page.
      const inside = page.contains(e.target);
      if (canScroll(inside ? e.target : page, amount)) {
        wheelDistance = 0;
        if (!inside) {
          e.preventDefault();
          page.scrollBy(0, amount);
        }
        return;
      }
      if (!homeScreen.value && amount < 0 && grid.value.activePane === grid.value.homePanes[0]) {
        wheelDistance = 0;
        return;
      }
      e.preventDefault();
      const step = Math.sign(amount);
      if (step === lastHomeStep && e.timeStamp - homeStepTime < 380) return;
      if (wheelAxis !== 'home' || e.timeStamp - wheelTime > 360 || amount * wheelDistance < 0) wheelDistance = 0;
      wheelTime = e.timeStamp;
      wheelAxis = 'home';
      // Require continued downward input at the bottom, even on a one-page grid.
      // Cap a single large notch. Small trackpad deltas accumulate too.
      wheelDistance += step * Math.min(Math.abs(amount), 100);
      if (Math.abs(wheelDistance) < (homeScreen.value ? swipeThreshold : 150)) return;
      wheelDistance = 0;
      lastHomeStep = step;
      homeStepTime = e.timeStamp;
      releasePage(step, true);
    }

    function onWorkspaceWheel(e) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || swipe || covered.value || state.isScreenLocked ||
          state.editJiggleMode || state.activeFolder || state.showOobeGuide || state.contextMenu.visible ||
          state.showControlCenter || state.activeTopMenu || document.querySelector('dialog[open]') ||
          state.settings.desktopMode === 'minimal' || !e.target.closest('.desktop-workspace, .wallpaper-layer, .home-track') ||
          e.target.closest('.hero-search-container, input, textarea, select, [contenteditable]')) {
        if (wheelAxis === 'home') wheelDistance = 0;
        return;
      }
      const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
      const vertical = !e.shiftKey && Math.abs(e.deltaY) > Math.abs(dx);
      const delta = vertical ? e.deltaY : dx;
      if (!delta) return;
      const axis = vertical ? 'y' : 'x';
      const unit = e.deltaMode === 1 ? 20 : e.deltaMode === 2 ? (vertical ? window.innerHeight : window.innerWidth) : 1;
      const amount = delta * unit;
      if (vertical && grid.value?.classic) return onHomeWheel(e, amount);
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
        if (!vertical && showDots.value) {
          clearTimeout(dotsTimer);
          showDots.value = false;
        }
        releasePage(Math.sign(wheelDistance), vertical);
        onGlobalClick();
      }
    }

    function onGlobalKeydown(e) {
      if (e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape') {
        if (homeScreen.value && canPageHome.value && !state.contextMenu.visible && !state.activeTopMenu && !state.showControlCenter) {
          resetHomeScreens();
          return;
        }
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
        resetHomeScreens();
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
      startDaily().catch(e => console.warn('日程加载失败',e));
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
      clearTimeout(dotsTimer);
      small.removeEventListener('change', resize);
      window.removeEventListener('keydown', onGlobalKeydown);
      window.removeEventListener('message', onParentMessage);
    });

    function onRootContextMenu(e) {
      if (e.defaultPrevented || state.isScreenLocked) return;
      const target = e.target;
      if (target.closest('.app-window, .dock-wrapper, .di-wrapper, dialog, input, textarea, select, [contenteditable], .workspace-tabs, .hero-search-results, .search-engine-picker, .menu-dropdown-glass')) return;
      // The clock, date and toolbar actions double as desktop background on right-click.
      const header = target.closest('.top-menubar, .nav-toolbar, .hero-clock-wrap, .desktop-workspace .hero-search-pill');
      if (!header && target.closest('.hero-search-container, button:not(.app-icon-box)')) return;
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
      fullHome, wallpaperScreens, homeScreen, homeDots, showDots, resetHomeScreens, returnToDesktop,
      wallpaperViewer, openWallpaperViewer
    };
  },
  template: `
    <div
      class="tabos-root"
      :class="{ 'on-wallpaper-screen': homeScreen > 0, 'is-locked': state.isScreenLocked }"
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

      <main :inert="covered" class="desktop-workspace" :class="{ 'has-dock': state.settings.showDock }">
        <DesktopGrid ref="grid" :mobile="mobile" :extra-screen="homeScreen > 0">
          <!-- Slide only the contents below the shared clock and search toolbar. -->
          <div v-if="fullHome" class="home-track" :style="{ '--home-screen': homeScreen }">
            <div v-for="n in wallpaperScreens" :key="n" class="home-wallpaper-screen" tabindex="-1"
              :class="{ 'follow-screen': n === wallpaperScreens }"
              :style="{ top: n * 100 + '%' }" :inert="homeScreen !== n"
              :aria-label="n === wallpaperScreens ? '名片、留言与网站风格' : '壁纸 ' + n + ' / ' + (wallpaperScreens - 1)" role="region">
              <ContactScreen v-if="n === wallpaperScreens && homeScreen >= n - 1"
                :active="homeScreen === n" @home="returnToDesktop" />
            </div>
          </div>
        </DesktopGrid>
      </main>
      <div v-if="fullHome" class="home-screen-dots" :class="{ 'is-visible': showDots }" aria-hidden="true">
        <i v-for="n in homeDots.count" :key="n" :class="{ 'is-current': n === homeDots.current }"></i>
      </div>

      <!-- Floating macOS 26 / 27 Liquid Glass Windows -->
      <WindowManager />
      <MiniPlayer v-if="state.music.mini && !state.isScreenLocked" />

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
