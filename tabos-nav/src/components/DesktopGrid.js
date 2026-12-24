/**
 * DesktopGrid Component:
 * - 16x4 Dense Responsive Grid (Desktop Mode), Card Grid (Tabs Mode), Minimal Mode
 * - HTML5 Drag-and-Drop Tile Reordering
 * - Right-Click Context Menus (Desktop Wallpaper & Tile Layout Resize 1x1 | 1x2 | 2x1 | 2x2 | 2x3 | 2x4)
 * - Folder Glass Popup Modal
 */
import { ref, computed, watch, nextTick } from '../../vendor/vue.esm-browser.prod.js';
import {
  state,
  openApp,
  openAddModal,
  handleDesktopItemClick,
  moveItemToTrash,
  refreshAutoWallpaper,
  savePages,
  notify
} from '../store/state.js';
import { resolveIconSvg } from '../data/icons.js';
import { groupPageItems } from '../data/workspaces.js';
import {
  MusicWidget,
  WeatherWidget,
  ClockWidget,
  NotesWidget,
  CountdownWidget,
  CalendarWidget,
  CalculatorWidget,
  FolderWidget
} from './Widgets.js';

import { MacDialog, bookmarkUrl } from './Dialogs.js';
import { MacSymbol } from './MacSymbol.js';

const workspaceSymbols = {
  home: 'display', personal: 'bookmark', dev: 'code', design: 'brush', media: 'play'
};
const sectionSymbols = {
  chat: 'sparkles', mail: 'mail', documents: 'folder', finance: 'chart',
  library: 'book', daily: 'location', charity: 'heart', api: 'cloud',
  coding: 'code', forums: 'chat', news: 'notes', software: 'download', network: 'wifi',
  generation: 'sparkles', canvas: 'brush', publishing: 'compose', slides: 'display',
  images: 'photos', icons: 'text', wallpaper: 'display', music: 'music',
  video: 'play', voice: 'sound', courses: 'book'
};

export const DesktopGrid = {
  components: {
    MacDialog, MacSymbol, MusicWidget,
    WeatherWidget,
    ClockWidget,
    NotesWidget,
    CountdownWidget,
    CalendarWidget,
    CalculatorWidget,
    FolderWidget
  },
  setup() {
    const draggingId = ref(null);
    const contextPanel = ref(null);
    watch([contextPanel, () => state.contextMenu.x, () => state.contextMenu.y, () => state.contextMenu.targetItem], () => {
      const panel = contextPanel.value;
      if (!panel) return;
      const menu = state.contextMenu;
      menu.x = Math.max(8, Math.min(menu.x, window.innerWidth - panel.offsetWidth - 8));
      menu.y = Math.max(8, Math.min(menu.y, window.innerHeight - panel.offsetHeight - 8));
    }, { flush: 'post' });
    const folderNewTitle = ref('');
    const folderNewUrl = ref('https://');
    const showFolderAdd = ref(false);
    const folderTitle = ref(null);
    watch(() => state.activeFolder, () => {
      showFolderAdd.value = false;
      folderNewTitle.value = '';
      folderNewUrl.value = 'https://';
    });
    watch(showFolderAdd, async open => {
      if (open) {
        await nextTick();
        folderTitle.value?.focus();
      }
    });

    const currentPage = computed(() =>
      state.pages.find((p) => p.id === state.currentPageId) || state.pages[0]
    );

    const groupedSections = computed(() => groupPageItems(currentPage.value).map(group => ({
      ...group,
      slots: group.items.reduce((sum, item) => sum + (item.w || 1), 0)
    })));
    const showCards = computed(() => state.settings.desktopMode === 'tabs');
    const directoryNav = ref(null);

    async function selectPage(id) {
      state.currentPageId = id;
      await nextTick();
      directoryNav.value?.querySelector('[aria-current="page"]')?.focus({ preventScroll: true });
    }

    function itemDetail(item) {
      if (item.kind === 'folder') return (item.children?.length || 0) + ' 个项目';
      if (!item.url) return '应用程序';
      try { return new URL(item.url).hostname.replace(/^www\./, ''); }
      catch { return '网站'; }
    }

    function tileGridStyle(item) {
      const w = item.w || 1;
      const h = item.h || 1;
      return {
        gridColumn: `span ${w}`,
        gridRow: `span ${h}`
      };
    }

    /* Drag & Drop Reordering */
    function onDragStart(e, item) {
      // A slider drag belongs to the widget, even when the browser targets its draggable tile.
      if (state.settings.lockDesktop || e.currentTarget.querySelector('input:active')) {
        e.preventDefault();
        return;
      }
      draggingId.value = item.id;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData(
        'application/x-tabos-item',
        JSON.stringify({ item, pageId: currentPage.value.id })
      );
    }

    async function onDropOnTile(e, targetItem) {
      e.preventDefault();
      if (!draggingId.value || draggingId.value === targetItem.id) return;
      const list = currentPage.value.items;
      const fromIdx = list.findIndex((i) => i.id === draggingId.value);
      const toIdx = list.findIndex((i) => i.id === targetItem.id);
      if (fromIdx === -1 || toIdx === -1) return;
      const [moved] = list.splice(fromIdx, 1);
      if (currentPage.value.id !== 'home' && targetItem.sectionId && moved.sectionId !== targetItem.sectionId) {
        moved.sectionId = targetItem.sectionId;
        moved.sectionTitle = targetItem.sectionTitle;
        moved.sectionOrder = targetItem.sectionOrder;
      }
      list.splice(toIdx, 0, moved);
      draggingId.value = null;
      await savePages();
    }

    /* Context Menus */
    function onTileContextMenu(e, item) {
      e.preventDefault();
      e.stopPropagation();
      state.activeTopMenu = null;
      state.showControlCenter = state.showBatteryPopover = false;
      Object.assign(state.contextMenu, {
        visible: true, targetType: 'item', targetItem: item, x: e.clientX, y: e.clientY
      });
    }

    async function resizeItem(w, h) {
      const item = state.contextMenu.targetItem;
      if (!item) return;
      item.w = w;
      item.h = h;
      if (item.kind === 'folder') {
        item.folderStyle = w >= 2 && h === 1 ? '2x1' : '2x2';
      }
      state.contextMenu.visible = false;
      await savePages();
      notify('已更新网格尺寸', `${item.title} · ${w}×${h}`);
    }

    async function moveItemToPage(destPageId) {
      const item = state.contextMenu.targetItem;
      state.contextMenu.visible = false;
      if (!item || destPageId === currentPage.value.id) return;
      const list = currentPage.value.items;
      const idx = list.findIndex((i) => i.id === item.id);
      if (idx === -1) return;
      const [removed] = list.splice(idx, 1);
      const dest = state.pages.find((p) => p.id === destPageId);
      if (dest) dest.items.push(removed);
      await savePages();
      notify('已移动图标', `「${item.title}」已移至 ${dest?.name}`);
    }

    function toggleFullscreen() {
      state.contextMenu.visible = false;
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    }

    async function addBookmarkToActiveFolder() {
      const folder = state.activeFolder;
      const title = folderNewTitle.value.trim();
      const url = bookmarkUrl(folderNewUrl.value);
      if (!folder || !title || !url) return;
      folder.children = folder.children || [];
      folder.children.push({
        id: 'fc-' + Date.now(),
        title,
        kind: 'link',
        url,
        color1: '#0a84ff',
        color2: '#2563eb',
        glyph: Array.from(title)[0]
      });
      folderNewTitle.value = '';
      folderNewUrl.value = 'https://';
      showFolderAdd.value = false;
      await savePages();
      notify('已添加到文件夹', title);
    }

    function onFolderChildClick(child) {
      state.activeFolder = null;
      handleDesktopItemClick(child);
    }

    function openExternal(url) {
      if (url) window.open(url, '_blank', 'noopener');
    }

    return {
      state,
      currentPage,
      groupedSections,
      workspaceSymbols, sectionSymbols, directoryNav, selectPage, showCards, itemDetail,
      showFolderAdd,
      folderNewTitle,
      folderNewUrl,
      tileGridStyle,
      resolveIconSvg,
      savePages,
      handleDesktopItemClick,
      moveItemToTrash,
      onDragStart,
      onDropOnTile,
      bookmarkUrl, folderTitle, contextPanel,
      onTileContextMenu,
      resizeItem,
      moveItemToPage,
      openAddModal,
      toggleFullscreen,
      addBookmarkToActiveFolder,
      onFolderChildClick,
      openExternal,
      refreshAutoWallpaper,
      openApp
    };
  },
  template: `
    <div class="workspace-grid" :key="currentPage.id">
      <!-- Desktop Mode: Home Page (widgets + system apps) -->
      <div v-if="state.settings.desktopMode === 'desktop' && currentPage.id === 'home'" class="desk-grid">
        <div
          v-for="item in currentPage.items"
          :key="item.id"
          class="desk-tile"
          :title="item.title"
          :tabindex="item.kind === 'widget' ? 0 : null"
          :aria-label="item.kind === 'widget' ? item.title : null"
          @keydown.enter.space.self.prevent="item.kind === 'widget' && openApp(item.appId || item.widgetType)"
          :class="{
            'is-jiggling': state.editJiggleMode,
            'is-widget-interactive': item.kind === 'widget'
          }"
          :style="tileGridStyle(item)"
          draggable="true"
          @dragstart="onDragStart($event, item)"
          @dragover.prevent
          @drop="onDropOnTile($event, item)"
          @contextmenu="onTileContextMenu($event, item)"
        >
          <button
            v-if="state.editJiggleMode && item.appId !== 'settings'"
            class="tile-delete-btn"
            @click.stop="moveItemToTrash(item)"
            title="移入废纸篓"
          >−</button>

          <div class="tile-body">
            <!-- Widgets -->
            <MusicWidget v-if="item.kind === 'widget' && item.widgetType === 'music'" />
            <WeatherWidget v-else-if="item.kind === 'widget' && item.widgetType === 'weather'" />
            <ClockWidget v-else-if="item.kind === 'widget' && item.widgetType === 'clock'" />
            <NotesWidget v-else-if="item.kind === 'widget' && item.widgetType === 'notes'" />
            <CountdownWidget v-else-if="item.kind === 'widget' && (item.widgetType === 'countdown' || item.widgetType === 'wallet')" />
            <CalendarWidget v-else-if="item.kind === 'widget' && item.widgetType === 'calendar'" />
            <CalculatorWidget v-else-if="item.kind === 'widget' && item.widgetType === 'calculator'" />

            <!-- Folders (2x2 & 2x1) -->
            <FolderWidget
              v-else-if="item.kind === 'folder'"
              :item="item"
              @click="handleDesktopItemClick(item)"
            />

            <!-- 1x1 or Resized App / Bookmark Squircle Icon -->
            <component
              v-else
              :is="item.kind === 'link' ? 'a' : 'button'"
              class="app-icon-box"
              v-bind="item.kind === 'link' ? {href: state.editJiggleMode ? null : item.url, target: '_blank', rel: 'noopener noreferrer'} : {type: 'button'}"
              :aria-label="item.title"
              draggable="false"
              :style="state.settings.iconBgEnabled ? 'background:rgba(255,255,255,0.14);padding:5px;' : ''"
              @click="item.kind !== 'link' && handleDesktopItemClick(item)"
            >
              <div v-html="resolveIconSvg(item)" style="width:100%;height:100%;"></div>
            </component>
          </div>

          <div class="tile-caption" :class="{ 'site-caption': item.kind === 'link' }">{{ item.title }}</div>
        </div>
      </div>

      <!-- Shared directory for the icon and bookmark views. -->
      <div v-else-if="currentPage.id !== 'home' && (showCards || state.settings.desktopMode === 'desktop')"
        class="directory-sections liquid-glass" :class="{ 'show-cards': showCards }">
        <aside class="directory-sidebar">
          <nav ref="directoryNav" aria-label="工作区">
            <h2>工作区</h2>
            <button v-for="page in state.pages" :key="page.id"
              :aria-current="currentPage.id === page.id ? 'page' : null"
              @click="selectPage(page.id)">
              <MacSymbol :name="workspaceSymbols[page.id] || 'folder'" :size="18" />
              <span>{{ page.name }}</span>
              <span v-if="page.id !== 'home'" class="directory-count" aria-hidden="true">{{ page.items.length }}</span>
            </button>
          </nav>
          <div class="directory-layout" role="group" aria-label="桌面显示方式">
            <button :aria-pressed="!showCards" title="桌面模式" @click="state.settings.desktopMode = 'desktop'">
              <MacSymbol name="grid" :size="14" />图标
            </button>
            <button :aria-pressed="showCards" title="标签模式" @click="state.settings.desktopMode = 'tabs'">
              <MacSymbol name="rows" :size="15" />标签
            </button>
          </div>
          <button class="directory-compact-view" :aria-label="showCards ? '切换到图标视图' : '切换到标签视图'"
            @click="state.settings.desktopMode = showCards ? 'desktop' : 'tabs'">
            <MacSymbol :name="showCards ? 'grid' : 'rows'" :size="19" />
            {{ showCards ? '图标' : '标签' }}
          </button>
        </aside>

        <div class="directory-content" :aria-label="currentPage.name" role="region">
          <section v-for="group in groupedSections" :key="group.id"
            class="directory-section" :style="{ '--slots': group.slots }">
            <h2 class="directory-section-title">
              <MacSymbol :name="sectionSymbols[group.id] || 'folder'" :size="19" />
              {{ group.title }}
            </h2>
            <div :class="showCards ? 'tabs-mode-grid' : 'desk-grid is-directory'">
              <div v-for="item in group.items" :key="item.id"
                class="desk-tile" :title="item.title"
                :class="{ 'is-jiggling': state.editJiggleMode }"
                :style="showCards ? null : tileGridStyle(item)"
                draggable="true"
                @dragstart="onDragStart($event, item)"
                @dragover.prevent
                @drop="onDropOnTile($event, item)"
                @contextmenu="onTileContextMenu($event, item)">
                <button v-if="state.editJiggleMode && item.appId !== 'settings'"
                  class="tile-delete-btn" @click.stop="moveItemToTrash(item)"
                  :aria-label="'移入废纸篓 ' + item.title">−</button>
                <template v-if="!showCards && item.kind === 'folder'">
                  <div class="tile-body">
                    <FolderWidget :item="item" @click="handleDesktopItemClick(item)" />
                  </div>
                  <span class="tile-caption">{{ item.title }}</span>
                </template>
                <component v-else :is="item.kind === 'link' ? 'a' : 'button'"
                  :class="showCards ? 'tab-mode-card' : 'app-icon-box'"
                  v-bind="item.kind === 'link' ? {href: state.editJiggleMode ? null : item.url, target: '_blank', rel: 'noopener noreferrer'} : {type: 'button'}"
                  :aria-label="item.title" draggable="false"
                  @click="item.kind !== 'link' && handleDesktopItemClick(item)">
                  <span class="directory-icon" :class="{ 'has-backing': state.settings.iconBgEnabled }"
                    aria-hidden="true" v-html="resolveIconSvg(item)"></span>
                  <span class="directory-label">
                    <span class="tile-caption">{{ item.title }}</span>
                    <span v-if="showCards" class="directory-detail">{{ itemDetail(item) }}</span>
                  </span>
                </component>
              </div>
            </div>
          </section>
          <button v-if="!groupedSections.length" class="apple-btn" @click="openAddModal('bookmark')">
            <MacSymbol name="plus" :size="15" />添加网址书签
          </button>
        </div>
      </div>

      <!-- Mode 2: Clean Bookmark Cards (标签模式) -->
      <div v-else-if="state.settings.desktopMode === 'tabs' && currentPage.id === 'home'" class="tabs-mode-grid">
        <button
          v-for="item in currentPage.items"
          :key="item.id"
          class="tab-mode-card liquid-glass"
          :title="item.title"
          @click="handleDesktopItemClick(item)"
          @contextmenu="onTileContextMenu($event, item)"
        >
          <div class="tab-mode-icon" v-html="resolveIconSvg(item)"></div>
          <div style="min-width:0;">
            <div style="font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">{{ item.title }}</div>
            <div style="font-size:11.5px;color:var(--text-secondary);">
              {{ item.kind === 'folder' ? (item.children?.length + ' 个收纳项') : (item.url ? '外部网站 ↗' : '系统应用') }}
            </div>
          </div>
        </button>
      </div>

      <!-- Mode 3: Minimal Mode (简洁模式 — clean wallpaper + clock + search only) -->
      <div v-else style="margin-top:16px;font-size:12.5px;color:rgba(255,255,255,0.72);text-shadow:0 1px 4px rgba(0,0,0,0.4);">
        当前为简洁模式 · 点击上方时间或通过顶栏「显示」切回桌面模式
      </div>
    </div>

    <MacDialog v-if="state.activeFolder" class="folder-modal" :title="state.activeFolder.title || '文件夹'" @dismiss="state.activeFolder = null">
      <div class="folder-modal-header">
        <MacSymbol name="folder" :size="22" />
        <input v-model="state.activeFolder.title" @change="savePages()" class="folder-title-input"
          aria-label="文件夹名称" title="点击可重命名文件夹" />
        <button class="apple-btn secondary folder-add-btn" :aria-expanded="showFolderAdd" @click="showFolderAdd = !showFolderAdd">
          <MacSymbol v-if="!showFolderAdd" name="plus" :size="14" />{{ showFolderAdd ? '取消' : '添加网址' }}
        </button>
        <button class="icon-btn" title="关闭文件夹" autofocus @click="state.activeFolder = null"><MacSymbol name="close" /></button>
      </div>
      <form v-if="showFolderAdd" class="folder-add-form" @submit.prevent="addBookmarkToActiveFolder" @keydown.esc.stop.prevent="showFolderAdd = false">
        <input ref="folderTitle" class="apple-input" v-model="folderNewTitle" aria-label="网站名称" placeholder="网站名称" required />
        <input class="apple-input" v-model="folderNewUrl" inputmode="url" aria-label="网址" placeholder="https://example.com" required />
        <button type="submit" class="apple-btn" :disabled="!folderNewTitle.trim() || !bookmarkUrl(folderNewUrl)">添加</button>
      </form>
      <div v-if="state.activeFolder.children?.length" class="folder-children-grid">
        <button v-for="child in state.activeFolder.children" :key="child.id" class="folder-child-item"
          :title="child.title" @click="onFolderChildClick(child)">
          <span class="folder-child-icon" v-html="resolveIconSvg(child)"></span>
          <span class="folder-child-label">{{ child.title }}</span>
        </button>
      </div>
      <p v-else class="folder-empty">此文件夹为空</p>
    </MacDialog>

    <!-- Keep the menu outside the scrolling desktop and above open windows. -->
    <Teleport to="body">
    <div
      v-if="state.contextMenu.visible"
      ref="contextPanel" class="context-menu menu-dropdown-glass"
      :style="{ left: state.contextMenu.x + 'px', top: state.contextMenu.y + 'px' }"
      @click.stop @contextmenu.prevent
    >
      <!-- Empty Wallpaper Context Menu -->
      <template v-if="state.contextMenu.targetType === 'desktop'">
        <button class="menu-item" @click="state.contextMenu.visible=false; openApp('files')"><span>打开访达</span></button>
        <button class="menu-item" @click="openAddModal('bookmark')"><span>添加网址书签…</span></button>
        <button class="menu-item" @click="openAddModal('folder')"><span>新建文件夹…</span></button>
        <div class="menu-divider"></div>
        <button class="menu-item" @click="state.contextMenu.visible=false; state.displayGridModal=true"><span>显示与网格…</span></button>
        <button class="menu-item" @click="state.contextMenu.visible=false; refreshAutoWallpaper(null, { silent: false })"><span>换一张随机壁纸</span></button>
        <button class="menu-item" @click="state.contextMenu.visible=false; openApp('wallpaper')"><span>更换壁纸…</span></button>
        <button class="menu-item" @click="state.contextMenu.visible=false; openApp('taskmgr')"><span>任务管理器</span></button>
        <button class="menu-item" @click="toggleFullscreen"><span>全屏显示</span></button>
        <div class="menu-divider"></div>
        <button class="menu-item" @click="state.contextMenu.visible=false; state.editJiggleMode=!state.editJiggleMode">
          <span>{{ state.editJiggleMode ? '完成图标整理' : '整理图标' }}</span>
        </button>
        <button class="menu-item" @click="state.contextMenu.visible=false; state.settings.desktopMode = state.settings.desktopMode === 'minimal' ? 'desktop' : 'minimal'">
          <span>{{ state.settings.desktopMode === 'minimal' ? '退出简洁模式' : '简洁模式' }}</span>
        </button>
      </template>

      <!-- App Icon / Widget / Folder Context Menu -->
      <template v-else-if="state.contextMenu.targetItem">
        <div style="padding:5px 11px;font-size:11.5px;font-weight:700;color:var(--text-secondary);">
          {{ state.contextMenu.targetItem.title }}
        </div>
        <button class="menu-item" @click="handleDesktopItemClick(state.contextMenu.targetItem); state.contextMenu.visible=false">
          <span>打开</span>
        </button>
        <button
          v-if="state.contextMenu.targetItem.url"
          class="menu-item"
          @click="openExternal(state.contextMenu.targetItem.url); state.contextMenu.visible=false"
        >
          <span>新窗口打开 ↗</span>
        </button>
        <div class="menu-divider"></div>
        <div style="padding:4px 11px;font-size:11px;color:var(--text-muted);">网格尺寸布局</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px 8px 6px;">
          <button
            v-for="sz in [[1,1],[2,1],[2,2],[3,2],[4,2],[1,2]]"
            :key="sz.join('x')"
            class="size-chip-btn"
            :class="{ active: (state.contextMenu.targetItem.w||1)===sz[0] && (state.contextMenu.targetItem.h||1)===sz[1] }"
            @click="resizeItem(sz[0], sz[1])"
          >{{ sz[0] }}×{{ sz[1] }}</button>
        </div>
        <div class="menu-divider"></div>
        <div style="padding:4px 11px;font-size:11px;color:var(--text-muted);">移动到页面</div>
        <div style="display:flex;flex-wrap:wrap;gap:4px;padding:2px 8px 6px;">
          <button
            v-for="pg in state.pages"
            :key="pg.id"
            class="size-chip-btn"
            :class="{ active: pg.id === state.currentPageId }"
            @click="moveItemToPage(pg.id)"
          >{{ pg.name }}</button>
        </div>
        <div class="menu-divider"></div>
        <button
          class="menu-item is-destructive"
          @click="moveItemToTrash(state.contextMenu.targetItem); state.contextMenu.visible=false"
        >
          <span>移入废纸篓</span>
        </button>
      </template>
    </div>
    </Teleport>
  `
};
