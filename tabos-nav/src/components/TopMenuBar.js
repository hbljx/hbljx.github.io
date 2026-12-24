/**
 * Desktop menu bar
 */
import { computed, nextTick, onMounted, onBeforeUnmount, ref } from '../../vendor/vue.esm-browser.prod.js';
import { state, activeWindow, openApp, openAddModal, focusWindow } from '../store/state.js';

import { HeroClockSearch } from './HeroClockSearch.js';
import { MacDialog } from './Dialogs.js';

export const TopMenuBar = {
  components: { HeroClockSearch, MacDialog },
  setup() {
    const activeAppTitle = computed(() => activeWindow.value?.title || '践行');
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
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const trigger = e.target.closest('.menubar-left button');
      if (!trigger && !dropdown.value?.contains(e.target)) return;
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
      const h = d.getHours();
      const m = String(d.getMinutes()).padStart(2, '0');
      return `${month}月${day}日${week}  ${String(h).padStart(2, '0')}:${m}`;
    });

    const menuConfigs = computed(() => ({
      system: {
        items: [
          { label: '系统设置…', action: () => openApp('settings', { settingsTab: 'wallpaper' }) },
          { label: '锁屏', action: () => openApp('lockscreen') },
          { label: '添加网址书签…', compact: true, action: () => openAddModal('bookmark') },
          { label: '新建文件夹…', compact: true, action: () => openAddModal('folder') },
          { label: '显示与网格…', compact: true, action: () => { state.displayGridModal = true; } },
          { divider: true },
          { label: '任务管理器', action: () => openApp('taskmgr') },
          { label: state.editJiggleMode ? '完成图标整理' : '整理图标', action: () => { state.editJiggleMode = !state.editJiggleMode; } },
          { divider: true },
          { label: '进入 3D 世界 ↗', action: () => enter3DWorld() },
          { label: '切换为像素风格', action: () => switchSiteStyle('craft') },
          { label: '切换为商务风格', action: () => switchSiteStyle('business') },
          { divider: true },
          { label: '关于本机', action: () => openApp('settings', { settingsTab: 'about' }) }
        ]
      },
      storage: {
        items: [
          { label: '本地 IndexedDB 磁盘 (已挂载)', action: () => openApp('files', { filesSection: 'disk' }) },
          { label: '暂无外部 WebDAV 挂载存储', disabled: true }
        ]
      },
      edit: {
        items: [
          { label: '添加自定义网址书签…', action: () => openAddModal('bookmark') },
          { label: '新建桌面文件夹…', action: () => openAddModal('folder') },
          { divider: true },
          { label: '新建备忘录', action: () => openApp('notes') }
        ]
      },
      view: {
        items: [
          { label: '显示与网格…', action: () => { state.displayGridModal = true; } },
          { divider: true },
          { label: `${state.settings.desktopMode === 'desktop' ? '✓ ' : ''}桌面模式`, action: () => { state.settings.desktopMode = 'desktop'; } },
          { label: `${state.settings.desktopMode === 'tabs' ? '✓ ' : ''}标签模式`, action: () => { state.settings.desktopMode = 'tabs'; } },
          { label: `${state.settings.desktopMode === 'minimal' ? '✓ ' : ''}简洁模式`, action: () => { state.settings.desktopMode = 'minimal'; } },
          { divider: true },
          { label: '显示与亮度', action: () => openApp('settings', { settingsTab: 'display' }) },
          { label: '桌面与锁屏', action: () => openApp('settings', { settingsTab: 'desktop' }) },
          { label: '字体样式', action: () => openApp('settings', { settingsTab: 'font' }) }
        ]
      },
      go: {
        items: state.pages.map((p) => ({
          label: `${state.currentPageId === p.id ? '✓ ' : ''}${p.name} (${p.items.length})`,
          action: () => { state.currentPageId = p.id; }
        }))
      },
      window: {
        items: [
          ...(state.windows.length
            ? state.windows.map((w) => ({
                label: `${w.minimized ? '◇ ' : '● '}${w.title}`,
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

    function toggleMenu(key, e) {
      invoker = e.currentTarget;
      menuLeft.value = Math.max(6, invoker.getBoundingClientRect().left);
      state.contextMenu.visible = false;
      state.showControlCenter = false;
      state.showBatteryPopover = false;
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
      state.showControlCenter = state.showBatteryPopover = false;
      state.contextMenu.visible = false;
      state.islandMode = 'collapsed';
      if (activeWindow.value) searchOpen.value = true;
      else document.getElementById('tabos-hero-search-input')?.focus();
    }

    // Before the first click, the outer site still owns keyboard focus.
    const portal = window.frameElement?.matches('.liquid-frame') ? window.parent : null;
    function searchShortcut(e) {
      if (e.defaultPrevented || e.isComposing || e.altKey || e.shiftKey || !(e.metaKey || e.ctrlKey)) return;
      if (e.key.toLowerCase() !== 'k' || state.isScreenLocked || document.querySelector('dialog[open]')) return;
      if (portal && portal.document.documentElement.dataset.siteStyle !== 'liquid') return;
      e.preventDefault();
      focusSearch();
    }
    onMounted(() => {
      window.addEventListener('keydown', searchShortcut);
      portal?.addEventListener('keydown', searchShortcut);
    });
    onBeforeUnmount(() => {
      window.removeEventListener('keydown', searchShortcut);
      portal?.removeEventListener('keydown', searchShortcut);
    });

    function toggleAiIsland() {
      state.activeTopMenu = null;
      state.contextMenu.visible = state.showBatteryPopover = false;
      state.islandMode = state.islandMode === 'assistant' ? 'collapsed' : 'assistant';
      state.showControlCenter = false;
    }

    function toggleControlCenter() {
      state.activeTopMenu = null;
      state.showBatteryPopover = false;
      state.contextMenu.visible = false;
      state.islandMode = 'collapsed';
      state.showControlCenter = !state.showControlCenter;
    }

    function toggleBattery() {
      state.activeTopMenu = null;
      state.showControlCenter = false;
      state.contextMenu.visible = false;
      state.islandMode = 'collapsed';
      state.showBatteryPopover = !state.showBatteryPopover;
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

    function switchSiteStyle(targetStyle) {
      try {
        if (window.parent && window.parent !== window) {
          if (typeof window.parent.__liSwitchSiteStyle === 'function') {
            window.parent.__liSwitchSiteStyle(targetStyle);
          } else {
            window.parent.postMessage({ type: 'li-switch-style', style: targetStyle }, window.location.origin);
          }
          return;
        }
      } catch {}
      const url = new URL('../', window.location.href);
      url.searchParams.set('style', targetStyle);
      window.location.href = url.href;
    }

    return {
      state,
      activeAppTitle,
      formattedTopDateTime,
      menuConfigs, menuLeft, dropdown, keyMenu, searchOpen,
      toggleMenu,
      runMenuItem,
      focusSearch,
      toggleAiIsland,
      toggleControlCenter,
      toggleBattery,
      openApp
    };
  },
  template: `
    <header class="top-menubar" @click.stop @keydown="keyMenu">
      <div class="menubar-left">
        <button class="menubar-btn" style="padding:0 6px;" :class="{ 'is-active': state.activeTopMenu === 'system' }" aria-haspopup="true" :aria-expanded="state.activeTopMenu === 'system'" @click="toggleMenu('system', $event)" @pointerenter="$event.pointerType === 'mouse' && state.activeTopMenu && state.activeTopMenu !== 'system' && toggleMenu('system', $event)" title="Mac OS 系统菜单">
          <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
            <path fill="currentColor" d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
          </svg>
        </button>
        <span class="menubar-app-name">{{ activeAppTitle }}</span>
        <button v-for="(label, key) in { storage: '存储', edit: '编辑', view: '显示', go: '前往', window: '窗口', help: '帮助' }"
          :key="key" class="menubar-btn" :class="{ 'is-active': state.activeTopMenu === key }"
          aria-haspopup="true" :aria-expanded="state.activeTopMenu === key"
          @click="toggleMenu(key, $event)" @pointerenter="$event.pointerType === 'mouse' && state.activeTopMenu && state.activeTopMenu !== key && toggleMenu(key, $event)">
          {{ label }}
        </button>
      </div>

      <div class="menubar-right">
        <button class="menubar-btn menubar-status-extra" @click="openApp('settings', { settingsTab: 'wlan' })" title="无线局域网">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 6c3.537 0 6.837 1.353 9.293 3.809l1.414-1.414C19.874 5.561 16.071 4 12 4 7.929 4.001 4.126 5.561 1.293 8.395l1.414 1.414C5.163 7.353 8.463 6 12 6zM17.671 14.307c-3.074-3.074-8.268-3.074-11.342 0l1.414 1.414c2.307-2.307 6.207-2.307 8.514 0L17.671 14.307z"/>
            <path d="M20.437,11.293c-4.572-4.574-12.301-4.574-16.873,0l1.414,1.414c3.807-3.807,10.238-3.807,14.045,0L20.437,11.293z"/>
            <circle cx="12" cy="18" r="2"/>
          </svg>
        </button>

        <button class="menubar-btn menubar-status-extra" @click="toggleBattery" title="电池状态 94%">
          <span class="battery-pill">
            <span class="battery-body">
              <span class="battery-fill"></span>
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);">
                <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>
              </svg>
            </span>
            <span class="battery-cap"></span>
          </span>
        </button>

        <button class="menubar-btn" @click="focusSearch" title="聚焦搜索">
          <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path d="M10,18c1.846,0,3.543-0.635,4.897-1.688l4.396,4.396l1.414-1.414l-4.396-4.396C17.365,13.543,18,11.846,18,10 c0-4.411-3.589-8-8-8s-8,3.589-8,8S5.589,18,10,18z M10,4c3.309,0,6,2.691,6,6s-2.691,6-6,6s-6-2.691-6-6S6.691,4,10,4z"/>
          </svg>
        </button>

        <button class="menubar-btn" @click="toggleAiIsland" title="灵动岛 AI 助手 (Ctrl+Shift+K)">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/>
            <path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>
          </svg>
        </button>

        <button class="menubar-btn menubar-control-center" :class="{ 'is-active': state.showControlCenter }" @click="toggleControlCenter" title="控制中心">
          <svg viewBox="0 0 18 13" width="16" height="12" aria-hidden="true">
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
        class="menubar-dropdown menu-dropdown-glass"
        ref="dropdown" :style="{ left: menuLeft + 'px' }"
      >
        <template v-for="(item, idx) in menuConfigs[state.activeTopMenu].items" :key="idx">
          <div v-if="item.divider" class="menu-divider"></div>
          <button v-else class="menu-item" :disabled="item.disabled" :class="{ 'is-disabled': item.disabled, 'compact-only': item.compact }" @click="runMenuItem(item)">
            <span>{{ item.label }}</span>
            <span v-if="item.shortcut" class="menu-shortcut">{{ item.shortcut }}</span>
          </button>
        </template>
      </div>

      <!-- Battery Popover -->
      <div v-if="state.showBatteryPopover" class="menubar-dropdown menu-dropdown-glass battery-popover">
        <div style="display:flex;justify-content:space-between;font-weight:700;margin-bottom:4px;">
          <span>电池</span><span>94%</span>
        </div>
        <div style="font-size:12px;color:var(--text-secondary);margin-bottom:10px;">电源：电源适配器 · 已充满保护中</div>
        <div class="menu-divider"></div>
        <button class="menu-item" @click="state.showBatteryPopover=false; openApp('settings', { settingsTab: 'battery' })">电池偏好设置…</button>
      </div>
    </header>
    <MacDialog v-if="searchOpen" class="spotlight" title="搜索" @dismiss="searchOpen = false">
      <HeroClockSearch spotlight @done="searchOpen = false" />
    </MacDialog>
  `
};
