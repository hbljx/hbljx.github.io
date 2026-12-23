/**
 * Top Menu Bar (Exact ios.25pan.com 28px transparent bar & verbatim SVGs)
 */
import { computed } from '../../vendor/vue.esm-browser.prod.js';
import { state, openApp, focusWindow, notify } from '../store/state.js';

export const TopMenuBar = {
  setup() {
    const activeAppTitle = computed(() => {
      const visible = state.windows.filter((w) => !w.minimized);
      if (!visible.length) return '访达';
      const top = visible.reduce((a, b) => (a.zIndex > b.zIndex ? a : b));
      return top.title;
    });

    const formattedTopDateTime = computed(() => {
      const d = state.now;
      const weeks = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
      const month = d.getMonth() + 1;
      const day = d.getDate();
      const week = weeks[d.getDay()];
      const h = d.getHours();
      const m = String(d.getMinutes()).padStart(2, '0');
      const period = h < 12 ? '上午' : '下午';
      return `${month}月${day}日${week}  ${String(h).padStart(2, '0')}:${m} ${period}`;
    });

    const menuConfigs = computed(() => ({
      tabos: {
        left: 14,
        items: [
          { label: '设置…', shortcut: '⌘,', action: () => openApp('settings', { settingsTab: 'wallpaper' }) },
          { label: '锁屏', shortcut: '⌃⌘Q', action: () => { state.isScreenLocked = true; } },
          { label: '登录 TabOS 账号', action: () => { state.showAuthModal = true; } },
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
        left: 86,
        items: [
          { label: '本地 IndexedDB 磁盘 (已挂载)', action: () => openApp('files', { filesSection: 'disk' }) },
          { label: '暂无外部 WebDAV 挂载存储', disabled: true }
        ]
      },
      edit: {
        left: 128,
        items: [
          { label: '添加自定义网址书签…', action: () => openAddModal('bookmark') },
          { label: '新建桌面文件夹…', action: () => openAddModal('folder') },
          { divider: true },
          { label: '新建备忘录', action: () => openApp('notes') }
        ]
      },
      view: {
        left: 170,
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
        left: 212,
        items: state.pages.map((p) => ({
          label: `${state.currentPageId === p.id ? '✓ ' : ''}${p.name} (${p.items.length})`,
          action: () => { state.currentPageId = p.id; }
        }))
      },
      window: {
        left: 254,
        items: [
          ...(state.windows.length
            ? state.windows.map((w) => ({
                label: `${w.minimized ? '◇ ' : '● '}${w.title}`,
                action: () => { w.minimized = false; focusWindow(w.id); }
              }))
            : [{ label: '暂无打开的窗口', disabled: true }]),
          { divider: true },
          { label: '任务管理器', action: () => openApp('taskmgr') }
        ]
      },
      help: {
        left: 296,
        items: [
          { label: '系统公告 & 赞助说明', action: () => { state.showAnnouncement = true; } },
          { label: '桌面交互引导', action: () => { state.showOobeGuide = true; } }
        ]
      }
    }));

    function openAddModal(mode) {
      state.addBookmarkModal.mode = mode;
      state.addBookmarkModal.title = '';
      state.addBookmarkModal.url = 'https://';
      state.addBookmarkModal.glyph = '';
      state.addBookmarkModal.visible = true;
    }

    function toggleMenu(key) {
      state.showControlCenter = false;
      state.showBatteryPopover = false;
      state.activeTopMenu = state.activeTopMenu === key ? null : key;
    }

    function runMenuItem(item) {
      if (item.disabled) return;
      state.activeTopMenu = null;
      if (item.action) item.action();
    }

    function focusSearch() {
      const el = document.getElementById('tabos-hero-search-input');
      if (el) el.focus();
      else notify('搜索', '当前处于窗口全屏，返回桌面即可使用全局搜索');
    }

    function toggleAiIsland() {
      state.islandMode = state.islandMode === 'assistant' ? 'collapsed' : 'assistant';
      state.showControlCenter = false;
    }

    function toggleControlCenter() {
      state.activeTopMenu = null;
      state.showBatteryPopover = false;
      state.showControlCenter = !state.showControlCenter;
    }

    function toggleBattery() {
      state.activeTopMenu = null;
      state.showControlCenter = false;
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

    function switchSiteStyle(targetStyle, event = null) {
      state.activeTopMenu = null;
      const btn = event?.currentTarget;
      const rect = btn?.getBoundingClientRect?.();
      const clientX = typeof event?.clientX === 'number' && (event.clientX || event.clientY)
        ? event.clientX
        : rect ? rect.left + rect.width / 2 : window.innerWidth - 64;
      const clientY = typeof event?.clientY === 'number' && (event.clientX || event.clientY)
        ? event.clientY
        : rect ? rect.top + rect.height / 2 : 14;
      try {
        if (window.parent && window.parent !== window) {
          if (typeof window.parent.__liSwitchSiteStyle === 'function') {
            window.parent.__liSwitchSiteStyle(targetStyle, { clientX, clientY });
          } else {
            window.parent.postMessage({ type: 'li-switch-style', style: targetStyle, clientX, clientY }, window.location.origin);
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
      menuConfigs,
      toggleMenu,
      runMenuItem,
      focusSearch,
      toggleAiIsland,
      toggleControlCenter,
      toggleBattery,
      enter3DWorld,
      switchSiteStyle,
      openApp
    };
  },
  template: `
    <header class="top-menubar" @click.stop>
      <div class="menubar-left">
        <button class="menubar-btn" style="padding:0 6px;" :class="{ 'is-active': state.activeTopMenu === 'tabos' }" @click="toggleMenu('tabos')" title="TabOS 系统菜单">
          <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
            <path fill="currentColor" d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
          </svg>
        </button>
        <span class="menubar-app-name">{{ activeAppTitle }}</span>
        <button class="menubar-btn" :class="{ 'is-active': state.activeTopMenu === 'storage' }" @click="toggleMenu('storage')">存储</button>
        <button class="menubar-btn" :class="{ 'is-active': state.activeTopMenu === 'edit' }" @click="toggleMenu('edit')">编辑</button>
        <button class="menubar-btn" :class="{ 'is-active': state.activeTopMenu === 'view' }" @click="toggleMenu('view')">显示</button>
        <button class="menubar-btn" :class="{ 'is-active': state.activeTopMenu === 'go' }" @click="toggleMenu('go')">前往</button>
        <button class="menubar-btn" :class="{ 'is-active': state.activeTopMenu === 'window' }" @click="toggleMenu('window')">窗口</button>
        <button class="menubar-btn" :class="{ 'is-active': state.activeTopMenu === 'help' }" @click="toggleMenu('help')">帮助</button>
      </div>

      <div class="menubar-right">
        <div class="tabos-style-switcher" role="group" aria-label="网站风格与3D世界切换">
          <button type="button" class="tabos-style-pill is-world" data-world-link @click="enter3DWorld" title="进入 Minecraft 3D 家园">
            <span>进入3D世界</span><span aria-hidden="true">↗</span>
          </button>
          <button type="button" class="tabos-style-pill is-craft" data-switch-style="craft" @click="switchSiteStyle('craft', $event)" title="切换为像素风格">
            <span>像素风格</span>
          </button>
          <button type="button" class="tabos-style-pill is-business" data-switch-style="business" @click="switchSiteStyle('business', $event)" title="切换为商务风格">
            <span>商务风格</span>
          </button>
        </div>

        <button
          type="button"
          class="menubar-btn tabos-style-compact-btn"
          :class="{ 'is-active': state.activeTopMenu === 'styles' }"
          @click="toggleMenu('styles')"
          aria-label="切换网站风格"
          title="切换网站风格"
        >
          <span>风格 ▾</span>
        </button>

        <span class="menubar-divider" aria-hidden="true"></span>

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

        <button class="menubar-btn" :class="{ 'is-active': state.showControlCenter }" @click="toggleControlCenter" title="控制中心">
          <svg viewBox="0 0 18 13" width="16" height="12" aria-hidden="true">
            <path fill="currentColor" fill-rule="evenodd" d="M2.8 0.4h12.4a2.6 2.6 0 1 1 0 5.2H2.8a2.6 2.6 0 1 1 0-5.2ZM3.5 3a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0ZM2.8 7.4h12.4a2.6 2.6 0 1 1 0 5.2H2.8a2.6 2.6 0 1 1 0-5.2ZM10.9 10a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0Z"/>
          </svg>
        </button>

        <button class="menubar-btn menubar-datetime-btn" style="padding:0 6px;" @click="openApp('calendar')" title="打开日历">
          <span>{{ formattedTopDateTime }}</span>
        </button>
      </div>

      <!-- Mobile / Compact Style Switcher Dropdown -->
      <div
        v-if="state.activeTopMenu === 'styles'"
        class="menubar-dropdown menu-dropdown-glass"
        style="right: 12px; min-width: 168px;"
      >
        <button class="menu-item" data-world-link @click="enter3DWorld">
          <span>进入3D世界</span><span class="menu-shortcut">↗</span>
        </button>
        <div class="menu-divider"></div>
        <button class="menu-item" data-switch-style="craft" @click="switchSiteStyle('craft', $event)">
          <span>像素风格</span>
        </button>
        <button class="menu-item" data-switch-style="business" @click="switchSiteStyle('business', $event)">
          <span>商务风格</span>
        </button>
      </div>

      <!-- Top-Left Dropdown Menu -->
      <div
        v-if="state.activeTopMenu && menuConfigs[state.activeTopMenu]"
        class="menubar-dropdown menu-dropdown-glass"
        :style="{ left: menuConfigs[state.activeTopMenu].left + 'px' }"
      >
        <template v-for="(item, idx) in menuConfigs[state.activeTopMenu].items" :key="idx">
          <div v-if="item.divider" class="menu-divider"></div>
          <button v-else class="menu-item" :class="{ 'is-disabled': item.disabled }" @click="runMenuItem(item)">
            <span>{{ item.label }}</span>
            <span v-if="item.shortcut" class="menu-shortcut">{{ item.shortcut }}</span>
          </button>
        </template>
      </div>

      <!-- Battery Popover -->
      <div v-if="state.showBatteryPopover" class="menubar-dropdown menu-dropdown-glass" style="right: 170px; min-width: 220px; padding: 12px;">
        <div style="display:flex;justify-content:space-between;font-weight:700;margin-bottom:4px;">
          <span>电池</span><span>94%</span>
        </div>
        <div style="font-size:12px;color:var(--text-secondary);margin-bottom:10px;">电源：电源适配器 · 已充满保护中</div>
        <div class="menu-divider"></div>
        <button class="menu-item" @click="state.showBatteryPopover=false; openApp('settings', { settingsTab: 'battery' })">电池偏好设置…</button>
      </div>
    </header>
  `
};
