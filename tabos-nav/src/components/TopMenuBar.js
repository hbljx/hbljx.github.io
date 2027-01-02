/**
 * Desktop menu bar
 */
import { computed, nextTick, onMounted, onBeforeUnmount, ref } from '../../vendor/vue.esm-browser.prod.js';
import { state, activeWindow, openApp, openAddModal, openSyncModal, focusWindow, minimizeWindow, closeWindow, switchSiteStyle } from '../store/state.js';

import { MacSymbol } from './MacSymbol.js';
import { HeroClockSearch, desktopTime, restoreDesktopMode, setDesktopMode, showHome } from './HeroClockSearch.js';
import { fullscreen, syncFullscreen, toggleFullscreen } from './fullscreen.js';
import { MacDialog } from './Dialogs.js';

export const TopMenuBar = {
  components: { HeroClockSearch, MacDialog, MacSymbol },
  setup() {
    const activeAppTitle = computed(() => activeWindow.value?.title || 'Li+ 导航');
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    const searchKey = mac ? '⌘K' : 'Ctrl K';
    const assistantKey = mac ? '⇧⌘K' : 'Ctrl Shift K';
    const menuLeft = ref(12);
    const dropdown = ref(null);
    const searchOpen = ref(false);
    let invoker;
    function keyMenu(e) {
      if (e.key === 'Escape' && state.activeTopMenu) {
        state.activeTopMenu = null;
        invoker?.focus();
        e.stopPropagation();
        return;
      }
      const trigger = e.target.closest('.menubar-left button');
      if (!trigger && !dropdown.value?.contains(e.target)) return;
      if (e.key === 'Tab') { state.activeTopMenu = null; return; }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const buttons = [...e.currentTarget.querySelectorAll('.menubar-left button')].filter(b => b.offsetWidth);
        const i = buttons.indexOf(trigger || invoker);
        const next = buttons[(i + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length];
        next?.focus();
        if (state.activeTopMenu && next && next !== invoker) next.click();
        return;
      }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      if (trigger && !trigger.classList.contains('is-active')) trigger.click();
      nextTick(() => {
        const items = [...(dropdown.value?.querySelectorAll('button:enabled') || [])].filter(item => item.offsetWidth);
        const index = items.indexOf(document.activeElement);
        const step = e.key === 'ArrowDown' ? 1 : -1;
        items[index < 0 ? (step > 0 ? 0 : items.length - 1) : (index + step + items.length) % items.length]?.focus();
      });
    }

    const formattedTopDateTime = computed(() => {
      const d = state.now;
      const weeks = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
      const month = d.getMonth() + 1;
      const day = d.getDate();
      const week = weeks[d.getDay()];
      return `${month}月${day}日${week}  ${formattedIosTime.value}`;
    });

    const formattedIosTime = computed(() => {
      const { period, digits } = desktopTime();
      return period + digits;
    });

    const homeAction = computed(() => ({
      label: state.settings.classicHome ? '返回常用网站首页' : '显示完整桌面',
      action: () => showHome(!state.settings.classicHome)
    }));
    const menuConfigs = computed(() => ({
      system: {
        items: [
          { label: '关于本机', action: () => openApp('settings', { settingsTab: 'about' }) },
          { label: '系统设置…', action: () => openApp('settings', { settingsTab: 'display' }) },
          { label: '导入/导出与云同步…', action: () => openSyncModal() },
          { divider: true },
          { label: '搜索…', compact: true, action: focusSearch },
          { label: '桌面总览', compact: true, action: toggleOverview },
          { label: '快捷助手', compact: true, action: toggleAiIsland },
          { ...homeAction.value, compact: true },
          { label: '添加书签…', compact: true, action: () => openAddModal('bookmark') },
          { label: '新建文件夹…', compact: true, action: () => openAddModal('folder') },
          { label: '显示与网格…', compact: true, action: () => { state.displayGridModal = true; } },
          { label: '桌面交互引导', compact: true, action: () => { state.showOobeGuide = true; } },
          { label: state.editJiggleMode ? '完成图标整理' : (state.isMobile ? '编辑主屏幕' : '整理图标'), action: toggleEditing },
          { label: state.isMobile ? '锁定屏幕' : '锁定网页', action: () => openApp('lockscreen') },
          { divider: true },
          { label: '进入 3D 世界 ↗', action: enter3DWorld },
          { label: '切换为像素风格', action: () => switchSiteStyle('craft') },
          { label: '切换为商务风格', action: () => switchSiteStyle('business') }
        ]
      },
      app: {
        items: [
          { label: '关于 Li+ 导航', action: () => { state.showAnnouncement = true; } },
          { label: '设置…', action: () => openApp('settings', { settingsTab: 'display' }) },
          { divider: true },
          { label: '搜索…', shortcut: searchKey, action: focusSearch },
          { label: '桌面总览', action: toggleOverview },
          { label: '快捷助手', shortcut: assistantKey, action: toggleAiIsland },
          ...(activeWindow.value ? [
            { divider: true },
            { label: '关闭“' + activeAppTitle.value + '”', action: () => closeWindow(activeWindow.value.id) }
          ] : [])
        ]
      },
      file: {
        items: [
          { label: '添加书签…', action: () => openAddModal('bookmark') },
          { label: '新建文件夹…', action: () => openAddModal('folder') },
          { label: '导入/导出与云同步…', action: () => openSyncModal() },
          { divider: true },
          { label: '打开访达', action: () => openApp('files', { filesSection: 'disk' }) },
          { label: '打开废纸篓', action: () => openApp('files', { filesSection: 'trash', title: '废纸篓' }) }
        ]
      },
      edit: {
        items: [
          { label: state.editJiggleMode ? '完成图标整理' : '整理图标', action: toggleEditing },
          { label: state.settings.lockDesktop ? '解锁桌面布局' : '锁定桌面布局',
            action: () => { state.settings.lockDesktop = !state.settings.lockDesktop; } }
        ]
      },
      view: {
        items: [
          homeAction.value,
          { label: '显示与网格…', action: () => { state.displayGridModal = true; } },
          { label: fullscreen.value ? '退出全屏' : '进入全屏', action: toggleFullscreen },
          { divider: true },
          { label: `${state.settings.desktopMode === 'desktop' ? '✓ ' : ''}图标视图`, action: () => { setDesktopMode('desktop'); } },
          { label: `${state.settings.desktopMode === 'tabs' ? '✓ ' : ''}列表视图`, action: () => { setDesktopMode('tabs'); } },
          { label: `${state.settings.desktopMode === 'minimal' ? '✓ ' : ''}简洁模式`, action: () => { setDesktopMode('minimal'); } },
          { divider: true },
          { label: '显示与亮度', action: () => openApp('settings', { settingsTab: 'display' }) },
          { label: '桌面与程序坞', action: () => openApp('settings', { settingsTab: 'desktop' }) },
          { label: '字体样式', action: () => openApp('settings', { settingsTab: 'font' }) }
        ]
      },
      go: {
        items: state.pages.map((p) => ({
          label: `${state.currentPageId === p.id ? '✓ ' : ''}${p.id === 'home' ? '首页' : p.name}`,
          action: () => { restoreDesktopMode(); state.currentPageId = p.id; }
        }))
      },
      window: {
        items: [
          ...(activeWindow.value ? [
            { label: '最小化', action: () => minimizeWindow(activeWindow.value.id) },
            { divider: true }
          ] : []),
          ...(state.windows.length
            ? state.windows.map((w) => ({
                label: `${w.minimized ? '◇ ' : w === activeWindow.value ? '✓ ' : ''}${w.title}`,
                action: () => focusWindow(w.id)
              }))
            : [{ label: '暂无打开的窗口', disabled: true }]),
          { divider: true },
          { label: '任务管理器', action: () => openApp('taskmgr') }
        ]
      },
      help: {
        items: [
          { label: '系统说明', action: () => { state.showAnnouncement = true; } },
          { label: '桌面交互引导', action: () => { state.showOobeGuide = true; } }
        ]
      }
    }));

    function toggleEditing() {
      restoreDesktopMode();
      state.editJiggleMode = !state.editJiggleMode;
    }

    function toggleMenu(key, e) {
      invoker = e.currentTarget;
      menuLeft.value = Math.max(6, invoker.getBoundingClientRect().left);
      state.contextMenu.visible = false;
      state.showControlCenter = false;
      state.islandMode = 'collapsed';
      state.activeTopMenu = state.activeTopMenu === key ? null : key;
    }

    function runMenuItem(item) {
      if (item.disabled) return;
      invoker?.focus({ preventScroll: true });
      state.activeTopMenu = null;
      if (item.action) item.action();
    }

    function focusSearch() {
      state.activeTopMenu = null;
      state.showControlCenter = false;
      state.contextMenu.visible = false;
      state.islandMode = 'collapsed';
      if (activeWindow.value) searchOpen.value = true;
      else {
        const input = document.getElementById('tabos-hero-search-input');
        input?.focus();
        input?.select();
      }
    }

    // Before the first click, the outer site still owns keyboard focus.
    const portal = window.frameElement?.matches('.liquid-frame') ? window.parent : null;
    function searchShortcut(e) {
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229 || e.altKey || e.repeat || state.isScreenLocked) return;
      if (portal && portal.document.documentElement.dataset.siteStyle !== 'liquid') return;
      const modified = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k';
      const slash = e.key === '/' && !e.ctrlKey && !e.metaKey && !e.shiftKey &&
        !e.target.closest?.('input, textarea, select, [contenteditable]');
      if ((!modified && !slash) || (document.querySelector('dialog[open]') && !searchOpen.value)) return;
      e.preventDefault();
      if (modified && e.shiftKey) {
        searchOpen.value = false;
        toggleAiIsland();
      } else if (searchOpen.value) {
        document.getElementById('spotlight-search')?.select();
      } else {
        focusSearch();
      }
    }
    onMounted(() => {
      syncFullscreen();
      document.addEventListener('fullscreenchange', syncFullscreen);
      document.addEventListener('webkitfullscreenchange', syncFullscreen);
      window.addEventListener('keydown', searchShortcut);
      portal?.addEventListener('keydown', searchShortcut);
    });
    onBeforeUnmount(() => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
      window.removeEventListener('keydown', searchShortcut);
      portal?.removeEventListener('keydown', searchShortcut);
    });

    function toggleAiIsland() {
      state.activeTopMenu = null;
      state.contextMenu.visible = false;
      state.islandMode = state.islandMode === 'assistant' ? 'collapsed' : 'assistant';
      state.showControlCenter = false;
    }

    function toggleControlCenter() {
      state.activeTopMenu = null;
      state.contextMenu.visible = false;
      state.islandMode = 'collapsed';
      state.showControlCenter = !state.showControlCenter;
    }

    function toggleOverview() {
      state.activeTopMenu = null;
      state.showControlCenter = state.contextMenu.visible = false;
      state.islandMode = state.islandMode === 'overview' ? 'collapsed' : 'overview';
    }

    function enter3DWorld() {
      state.activeTopMenu = null;
      try {
        if (window.parent && window.parent !== window) {
          window.top.location.href = new URL('?view=3d', window.parent.location.href).href;
          return;
        }
      } catch {}
      window.location.href = new URL('../?view=3d', window.location.href).href;
    }

    return {
      state,
      activeAppTitle,
      fullscreen, toggleFullscreen,
      formattedTopDateTime,
      formattedIosTime,
      menuConfigs, menuLeft, dropdown, keyMenu, searchOpen,
      toggleMenu,
      runMenuItem,
      focusSearch,
      toggleAiIsland,
      toggleControlCenter,
      toggleOverview, searchKey, assistantKey,
      openApp
    };
  },
  template: `
    <header class="top-menubar" :class="{ 'is-ios-statusbar': state.isMobile }" @click.stop @keydown="keyMenu">
      <div class="menubar-left">
        <button class="menubar-btn menubar-apple-btn" :class="{ 'is-active': state.activeTopMenu === 'system' }" aria-haspopup="true" :aria-expanded="state.activeTopMenu === 'system'" @click="toggleMenu('system', $event)" @pointerenter="$event.pointerType === 'mouse' && state.activeTopMenu && state.activeTopMenu !== 'system' && toggleMenu('system', $event)" :title="state.isMobile ? '快捷菜单' : '苹果菜单'">
          <span v-if="state.isMobile" class="ios-status-time">{{ formattedIosTime }}</span>
          <MacSymbol v-else name="apple" :size="17" />
        </button>
        <button v-for="(label, key) in { app: activeAppTitle, file: '文件', edit: '编辑', view: '显示', go: '前往', window: '窗口', help: '帮助' }"
          :key="key" class="menubar-btn" :class="{ 'menubar-app-name': key === 'app', 'is-active': state.activeTopMenu === key }"
          aria-haspopup="true" :aria-expanded="state.activeTopMenu === key"
          @click="toggleMenu(key, $event)" @pointerenter="$event.pointerType === 'mouse' && state.activeTopMenu && state.activeTopMenu !== key && toggleMenu(key, $event)">
          {{ label }}
        </button>
      </div>

      <div class="menubar-right">
        <button class="menubar-btn menubar-fullscreen" @click="toggleFullscreen"
          :title="fullscreen ? '退出全屏 (Esc)' : '进入全屏'"
          :aria-label="fullscreen ? '退出全屏' : '进入全屏'" :aria-pressed="fullscreen">
          <MacSymbol :name="fullscreen ? 'contract' : 'expand'" :size="16" />
        </button>
        <button class="menubar-btn menubar-status-extra" @click="openApp('settings', { settingsTab: 'wlan' })"
          :title="state.networkOnline ? '无线局域网：在线' : '无线局域网：离线'"
          :class="{ 'is-offline': !state.networkOnline }">
          <MacSymbol name="wifi" :size="15" />
        </button>
        <button class="menubar-btn menubar-status-extra" @click="toggleOverview" title="桌面总览"
          :aria-expanded="state.islandMode === 'overview'" :class="{ 'is-active': state.islandMode === 'overview' }">
          <MacSymbol name="grid" :size="15" />
        </button>
        <button class="menubar-btn" @click="focusSearch" :title="'搜索 (' + searchKey + ')'">
          <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path d="M10,18c1.846,0,3.543-0.635,4.897-1.688l4.396,4.396l1.414-1.414l-4.396-4.396C17.365,13.543,18,11.846,18,10 c0-4.411-3.589-8-8-8s-8,3.589-8,8S5.589,18,10,18z M10,4c3.309,0,6,2.691,6,6s-2.691,6-6,6s-6-2.691-6-6S6.691,4,10,4z"/>
          </svg>
        </button>

        <button class="menubar-btn menubar-ai-btn" :class="{ 'is-active': state.islandMode === 'assistant' }" @click="toggleAiIsland" :title="'快捷助手 (' + assistantKey + ')'" :aria-label="'快捷助手 (' + assistantKey + ')'" :aria-expanded="state.islandMode === 'assistant'">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/>
            <path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>
          </svg>
        </button>

        <button class="menubar-btn menubar-control-center" :class="{ 'is-active': state.showControlCenter }" @click="toggleControlCenter" title="控制中心" aria-label="控制中心" :aria-expanded="state.showControlCenter" aria-controls="control-center">
          <span v-if="state.isMobile" class="ios-status-cluster" aria-hidden="true">
            <svg class="ios-signal" width="16" height="11" viewBox="0 0 17 11" fill="currentColor">
              <rect x="0.5" y="7.2" width="2.7" height="3.3" rx="0.9"/>
              <rect x="4.7" y="5.1" width="2.7" height="5.4" rx="0.9"/>
              <rect x="8.9" y="2.8" width="2.7" height="7.7" rx="0.9"/>
              <rect x="13.1" y="0.5" width="2.7" height="10" rx="0.9"/>
            </svg>
            <svg class="ios-wifi" :class="{ 'is-offline': !state.networkOnline }" width="15" height="11" viewBox="0 0 16 12" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round">
              <path d="M1.4 4.1a10.4 10.4 0 0 1 13.2 0"/>
              <path d="M3.9 6.9a6.7 6.7 0 0 1 8.2 0"/>
              <circle cx="8" cy="10" r="1.15" fill="currentColor" stroke="none"/>
            </svg>
            <svg class="ios-battery" width="24" height="12" viewBox="0 0 25 12" fill="none">
              <rect x="0.75" y="1" width="20.5" height="10" rx="3.2" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.1"/>
              <rect x="2.3" y="2.55" width="16.4" height="6.9" rx="1.8" fill="currentColor"/>
              <path d="M22.6 4.2a1.6 1.6 0 0 1 0 3.6Z" fill="currentColor" fill-opacity="0.5"/>
            </svg>
          </span>
          <svg v-else viewBox="0 0 18 13" width="16" height="12" aria-hidden="true">
            <path fill="currentColor" fill-rule="evenodd" d="M2.8 0.4h12.4a2.6 2.6 0 1 1 0 5.2H2.8a2.6 2.6 0 1 1 0-5.2ZM3.5 3a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0ZM2.8 7.4h12.4a2.6 2.6 0 1 1 0 5.2H2.8a2.6 2.6 0 1 1 0-5.2ZM10.9 10a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0Z"/>
          </svg>
        </button>

        <button class="menubar-btn menubar-datetime-btn" style="padding:0 6px;" @click="openApp('calendar')" title="打开日历">
          <span>{{ formattedTopDateTime }}</span>
        </button>
      </div>

      <!-- Top-Left Dropdown Menu -->
      <div
        v-if="state.activeTopMenu && menuConfigs[state.activeTopMenu]"
        class="menubar-dropdown menu-dropdown-glass" role="menu"
        ref="dropdown" :style="{ left: menuLeft + 'px' }"
      >
        <template v-for="(item, idx) in menuConfigs[state.activeTopMenu].items" :key="idx">
          <div v-if="item.divider" class="menu-divider"></div>
          <button v-else class="menu-item" role="menuitem" :disabled="item.disabled" :class="{ 'is-disabled': item.disabled, 'compact-only': item.compact }" @click="runMenuItem(item)">
            <span>{{ item.label }}</span>
            <span v-if="item.shortcut" class="menu-shortcut">{{ item.shortcut }}</span>
          </button>
        </template>
      </div>
    </header>
    <MacDialog v-if="searchOpen" class="spotlight" title="搜索" @dismiss="searchOpen = false">
      <HeroClockSearch spotlight @done="searchOpen = false" />
    </MacDialog>
  `
};
