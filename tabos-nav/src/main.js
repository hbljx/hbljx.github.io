/**
 * TabOS Main Application Entry (Vue 3 Root Component & Keyboard Shortcuts)
 */
import { createApp, computed, onMounted, onBeforeUnmount } from '../vendor/vue.esm-browser.prod.js';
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
      const bg = wp.fallbackUrl
        ? `url("${wp.url}"), url("${wp.fallbackUrl}")`
        : `url("${wp.url}")`;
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

    function onGlobalKeydown(e) {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        state.islandMode = state.islandMode === 'assistant' ? 'collapsed' : 'assistant';
      } else if (e.key === 'Escape') {
        state.activeTopMenu = null;
        state.contextMenu.visible = false;
        state.showControlCenter = false;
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
      if (e.target.closest('.app-window, .dock-wrapper, .top-menubar, .di-wrapper, .folder-overlay')) return;
      e.preventDefault();
      state.contextMenu.targetType = 'desktop';
      state.contextMenu.targetItem = null;
      state.contextMenu.x = Math.min(e.clientX, window.innerWidth - 230);
      state.contextMenu.y = Math.min(e.clientY, window.innerHeight - 350);
      state.contextMenu.visible = true;
    }

    return { state, activeWallpaper, wallpaperStyle, onGlobalClick, onRootContextMenu };
  },
  template: `
    <div class="tabos-root" @click="onGlobalClick" @contextmenu="onRootContextMenu">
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

      <!-- Main Desktop Workspace (Clock, Lunar, Search & 16x4 Widget/Icon Grid) -->
      <main class="desktop-workspace">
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

      <!-- Control Center, Lock Screen, Auth, Modals & Toasts -->
      <SystemOverlays />
    </div>
  `
};

createApp(App).mount('#app');
