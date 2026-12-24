/**
 * Mac OS desktop entry
 */
import { createApp, computed, onMounted, onBeforeUnmount, ref, watch } from '../vendor/vue.esm-browser.prod.js';
import { state, initTabOSStore, togglePlayMusic } from './store/state.js';
import { PRESET_WALLPAPERS } from './data/defaults.js';
import { TopMenuBar } from './components/TopMenuBar.js';
import { DynamicIsland } from './components/DynamicIsland.js';
import { HeroClockSearch } from './components/HeroClockSearch.js';
import { DesktopGrid } from './components/DesktopGrid.js';
import { BottomDock } from './components/BottomDock.js';
import { WindowManager } from './components/WindowManager.js';
import { SystemOverlays } from './components/Overlays.js';

const App = {
  components: {
    TopMenuBar,
    DynamicIsland,
    HeroClockSearch,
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
      state.showBatteryPopover = false;
      if (state.islandMode === 'pages') {
        state.islandMode = 'collapsed';
      }
    }

    const workspace = ref(null);
    let swipe = null;
    let ignoreClick = false;
    let wheelDistance = 0;
    let wheelTime = 0;
    const swipeThreshold = 56;

    watch(() => state.currentPageId, () => {
      workspace.value.scrollTop = 0;
    });

    function changePage(step) {
      const pages = state.pages;
      if (pages.length < 2) return;
      const index = pages.findIndex(p => p.id === state.currentPageId);
      workspace.value.style.setProperty('--slide-offset', (step * 40) + 'px');
      state.currentPageId = pages[(index + step + pages.length) % pages.length].id;
      onGlobalClick();
    }

    function canSwipe(e) {
      return !state.isScreenLocked && !state.editJiggleMode && !state.activeFolder &&
        e.target.closest('.desktop-workspace, .wallpaper-layer') &&
        !e.target.closest('.context-menu, .hero-search-container, button:not(.app-icon-box), input, textarea, select, a:not(.app-icon-box)');
    }

    function startSwipe(e) {
      ignoreClick = false;
      swipe = null;
      if (!e.isPrimary || e.button !== 0 || !canSwipe(e)) return;
      // Leave mouse drags on icons and widgets to the desktop's native drag-and-drop.
      if (e.pointerType === 'mouse' && e.target.closest('.app-icon-box, .widget-card')) return;
      swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
      e.target.setPointerCapture(e.pointerId);
      if (e.pointerType === 'mouse') e.preventDefault();
    }

    function endSwipe(e) {
      if (swipe?.id !== e.pointerId) return;
      const dx = e.clientX - swipe.x;
      const dy = e.clientY - swipe.y;
      swipe = null;
      if (e.type === 'pointercancel' || Math.abs(dx) < swipeThreshold || Math.abs(dx) <= Math.abs(dy) * 1.5) return;
      ignoreClick = true;
      changePage(dx < 0 ? 1 : -1);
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
      if (Math.abs(wheelDistance) >= swipeThreshold) changePage(Math.sign(wheelDistance));
    }

    function onGlobalKeydown(e) {
      if (e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]')) return;
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        state.islandMode = state.islandMode === 'assistant' ? 'collapsed' : 'assistant';
      } else if (e.key === 'Escape') {
        onGlobalClick();
        state.editJiggleMode = false;
        if (state.islandMode !== 'collapsed') state.islandMode = 'collapsed';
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
      await initTabOSStore();
      if (window.parent && window.parent !== window) {
        try {
          window.parent.postMessage({ type: 'li-tabos-ready' }, window.location.origin);
        } catch {}
      }
    });

    onBeforeUnmount(() => {
      window.removeEventListener('keydown', onGlobalKeydown);
      window.removeEventListener('message', onParentMessage);
    });

    function onRootContextMenu(e) {
      if (e.target.closest('.app-window, .dock-wrapper, .top-menubar, .di-wrapper, dialog')) return;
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
      workspace, startSwipe, endSwipe, onWorkspaceClick, onWorkspaceWheel
    };
  },
  template: `
    <div
      class="tabos-root"
      :style="clockHands"
      @click="onGlobalClick"
      @contextmenu="onRootContextMenu"
      @pointerdown="startSwipe"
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
        ref="workspace"
        class="desktop-workspace"
        :class="{ 'has-dock': state.settings.showDock }"
      >
        <HeroClockSearch />
        <DesktopGrid />
      </main>

      <!-- Floating macOS 26 / 27 Liquid Glass Windows -->
      <WindowManager />

      <!-- Bottom Refractive Glass Dock -->
      <BottomDock />

      <!-- Right-Edge Peeking Mascot Quick Assistant -->
      <button
        class="edge-mascot-ball"
        title="点击唤起灵动岛 AI 快捷助手"
        @click.stop="state.islandMode = state.islandMode === 'assistant' ? 'collapsed' : 'assistant'"
      >
        <svg width="24" height="24" viewBox="0 0 36 36">
          <circle cx="18" cy="18" r="15" fill="#f5efe2"/>
          <circle cx="13" cy="16" r="2.2" fill="#292524"/>
          <circle cx="23" cy="16" r="2.2" fill="#292524"/>
          <ellipse cx="10" cy="19.5" rx="2.4" ry="1.4" fill="#fca5a5"/>
          <ellipse cx="26" cy="19.5" rx="2.4" ry="1.4" fill="#fca5a5"/>
          <path d="M15.5,20.5 Q18,23 20.5,20.5" fill="none" stroke="#dc2626" stroke-width="1.8" stroke-linecap="round"/>
        </svg>
      </button>

      <!-- Control Center, Lock Screen, Modals & Toasts -->
      <SystemOverlays />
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
