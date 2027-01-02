import { launch } from '../store/intent.js';
import { appCommands } from './appCommands.js';
import { useBookmarks, acceptDuplicate, snapshotDesktop, finishUndo, undoDesktop, undoLabel } from '../store/bookmarks.js';
import { ref, reactive, computed, watch, nextTick, onBeforeUnmount } from '../../vendor/vue.esm-browser.prod.js';
import {
  state,
  openApp,
  openAddModal,
  openSyncModal,
  handleDesktopItemClick,
  moveItemToTrash,
  refreshAutoWallpaper,
  savePages,
  notify
} from '../store/state.js';
import { prepareWorkspaceIcons, resolveIconSvg } from '../data/icons.js';
import { resolveBookmarkIconForItem } from '../data/bookmark-icons.js';
import { DIRECTORY_WORKSPACES } from '../data/defaults.js';
import { useNavigation } from './useNavigation.js';
import { fullscreen, toggleFullscreen } from './fullscreen.js';
import { HolidayWidget, UpcomingWidget, CountdownWidget as EventWidget } from './DateWidgets.js';
import { StocksWidget } from './StocksWidget.js';
import { HeroClockSearch, setDesktopMode } from './HeroClockSearch.js';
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
import { FolderSize, folderSizes, standardSizes, folderDimensions, folderGrid, parseFolderSize } from './FolderSize.js';
import { MacSymbol } from './MacSymbol.js';

const workspaceTabs = { home: { symbol: 'home', tab: '首页' }, ...DIRECTORY_WORKSPACES };
const sectionSymbols = {
  chat: 'chat', mail: 'mail', documents: 'folder', funds: 'chart', markets: 'chart',
  library: 'book', daily: 'location', social: 'briefcase', charity: 'heart', api: 'cloud',
  coding: 'code', forums: 'chat', news: 'notes', downloads: 'download', systems: 'chip', network: 'wifi',
  generation: 'sparkles', canvas: 'brush', publishing: 'compose', slides: 'display',
  images: 'photos', icons: 'text', wallpaper: 'display', music: 'music',
  video: 'play', voice: 'sound', courses: 'book'
};

export const DesktopGrid = {
  directives: { folderGrid },
  components: {
    MacDialog, MacSymbol, HeroClockSearch, FolderWidget, FolderSize
  },
  props: { mobile: Boolean, extraScreen: Boolean },
  setup(props) {
    const nav = useNavigation(props);
    const manager=reactive(useBookmarks());
    const folderQuery=ref('');
    const folderItems=computed(()=>(state.activeFolder?.children || []).filter(i=>(i.title+' '+i.url).toLowerCase().includes(folderQuery.value.trim().toLowerCase())));
    const quickActions=[
      ['globe','添加自定义网址',()=>openAddModal('bookmark')],
      ['folder','新建文件夹',()=>openAddModal('folder')],
      ['grid','添加小组件',()=>{state.settings.classicHome=false; state.currentPageId='home'; nav.restoreDesktopMode(); nav.editHome('widgets');}],
      ['list','新建待办事项',()=>launch('calendar',{action:'new'})],
      ['clock','新建倒计时',()=>openApp('events',{createNew:true})],
      ['photos','更换桌面壁纸',()=>openApp('wallpaper')],
      ['notes','新建备忘录',()=>launch('notes',{action:'new'})],
      ['mail','写邮件',()=>launch('mail',{action:'compose'})],
      ['person','添加联系人',()=>launch('contacts',{action:'new'})],
      ['book','管理书签',()=>manager.manage()],
      ['cloud','导入/导出与云同步',()=>openSyncModal()]
    ];
    // Holding a toolbar icon on a touch screen shows its label without activating it.
    const hint = ref(null);
    let hintTimer, heldButton;
    function hideHint() {
      clearTimeout(hintTimer);
      hint.value = null;
    }
    function showHint(event) {
      const el = event.target.closest('button[title]');
      const touch = event.pointerType === 'touch';
      if (!el || (!touch && !el.matches(':focus-visible'))) return;
      hideHint();
      hintTimer = setTimeout(() => {
        if (!el.isConnected) return;
        const rect = el.getBoundingClientRect();
        hint.value = { text:el.title, x:Math.min(innerWidth-9, Math.max(198, rect.right)), y:rect.bottom+6 };
        if (touch) heldButton = el;
        hintTimer = setTimeout(hideHint, 2200);
      }, touch ? 450 : 120);
    }
    function guardToolbar(e) {
      if (e.type === 'pointerdown') {
        heldButton = null;
        if (e.pointerType === 'touch') showHint(e);
        return;
      }
      if (heldButton && heldButton.contains(e.target) && e.detail) {
        e.preventDefault();
        e.stopPropagation();
      } else hideHint();
      heldButton = null;
    }
    function releaseHint() { if (!heldButton) hideHint(); }
    onBeforeUnmount(hideHint);

    function quickMenu(e){
      const b=e.currentTarget.getBoundingClientRect();
      Object.assign(state.contextMenu,{visible:true,x:b.right-210,y:b.bottom+7,targetType:'quick',targetItem:null});
    }
    function saveToNote(item){
      state.contextMenu.visible = false;
      launch('notes', { action:'new', title:item.title, url:item.url });
    }
    function sortGrid(){
      const undo=snapshotDesktop();
      const list=nav.currentPage.value.items;
      list.sort((a,b)=>Number(b.kind==='widget')-Number(a.kind==='widget') || a.title.localeCompare(b.title,'zh-CN'));
      state.contextMenu.visible=false;
      savePages();
      finishUndo(undo,'已按名称排序');
    }
    function refreshDesktop(){
      state.contextMenu.visible=false;
      state.now=new Date();
      prepareWorkspaceIcons(nav.currentPage.value);
      nav.selectPage(state.currentPageId);
      notify('已刷新桌面');
    }
    const { currentPage, classic, pinned } = nav;
    const draggingId = ref(null);
    const dropTarget = ref('');
    const moveMenu = ref(false);
    const shortcutMenu = ref(false);
    const widgetComponents = {
      holidays: HolidayWidget, events: EventWidget, upcoming: UpcomingWidget, stocks: StocksWidget,
      music: MusicWidget, weather: WeatherWidget, clock: ClockWidget, notes: NotesWidget,
      countdown: CountdownWidget, calendar: CalendarWidget, calculator: CalculatorWidget
    };
    const contextPanel = ref(null);
    const commands = computed(() => appCommands(state.contextMenu.targetItem?.appId));
    watch([contextPanel, moveMenu, () => state.contextMenu.x, () => state.contextMenu.y, () => state.contextMenu.targetItem], () => {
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
      folderQuery.value='';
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

    function itemDetail(item) {
      if (item.appId === 'pixel-nav') return '切换为像素风格';
      if (item.kind === 'folder') return (item.children?.length || 0) + ' 个项目';
      if (!item.url) return '应用程序';
      try { return new URL(item.url).hostname.replace(/^www\./, ''); }
      catch { return '网站'; }
    }

    function tileGridStyle(item) {
      if (item.kind === 'link') return {};
      if (item.kind === 'folder') {
        const [w, h] = folderDimensions(item);
        return {
          '--folder-w': w, '--folder-h': h,
          gridColumn: w > 4 ? 'span var(--fit-columns)' : `span ${w}`,
          gridRow: w > 4 ? 'span var(--fit-rows)' : `span ${h}`
        };
      }
      const w = item.w || 1;
      const h = item.h || 1;
      if (item.kind === 'widget') {
        return {
          '--widget-w': w, '--widget-h': h,
          gridColumn: 'span var(--panel-w, var(--widget-w))',
          gridRow: 'span var(--panel-h, var(--widget-h))'
        };
      }
      return {
        gridColumn: `span ${w}`,
        gridRow: `span ${h}`
      };
    }

    const isShortcut = item => !classic.value && currentPage.value.id === 'home' && pinned.value.includes(item.id);
    function endDrag() {
      draggingId.value = null;
      dropTarget.value = '';
    }
    function onDragStart(e, item) {
      if (state.settings.lockDesktop || e.currentTarget.querySelector('input:active')) {
        e.preventDefault();
        return;
      }
      draggingId.value = item.id;
      e.dataTransfer.effectAllowed = 'copyMove';
      e.dataTransfer.setData('application/x-tabos-item', JSON.stringify({
        item, pageId: currentPage.value.id, shortcut: isShortcut(item)
      }));
    }

    async function onDropOnTile(e, targetItem) {
      e.preventDefault();
      const id = draggingId.value;
      endDrag();
      if (!id || id === targetItem.id || state.settings.lockDesktop) return;
      if (!classic.value && currentPage.value.id === 'home' && pinned.value.includes(id)) {
        const ids = [...pinned.value];
        const to = ids.indexOf(targetItem.id);
        if (to < 0) return;
        ids.splice(ids.indexOf(id), 1);
        ids.splice(to, 0, id);
        state.settings.homeShortcuts = ids;
        return;
      }
      if (isShortcut(targetItem)) return;
      const list = currentPage.value.items;
      const fromIdx = list.findIndex(i => i.id === id);
      const toIdx = list.findIndex(i => i.id === targetItem.id);
      if (fromIdx < 0 || toIdx < 0) return;
      const undo=snapshotDesktop();
      const [moved] = list.splice(fromIdx, 1);
      if (currentPage.value.id !== 'home' && targetItem.sectionId && moved.sectionId !== targetItem.sectionId) {
        moved.sectionId = targetItem.sectionId;
        moved.sectionTitle = targetItem.sectionTitle;
        moved.sectionOrder = targetItem.sectionOrder;
      }
      list.splice(toIdx, 0, moved);
      finishUndo(undo,'已调整位置');
      await savePages();
    }

    function onTileContextMenu(e, item) {
      e.preventDefault();
      e.stopPropagation();
      moveMenu.value = false;
      shortcutMenu.value = isShortcut(item) || (!classic.value && item.kind === 'widget');
      state.activeTopMenu = null;
      state.islandMode = 'collapsed';
      state.showControlCenter = false;
      Object.assign(state.contextMenu, {
        visible: true, targetType: 'item', targetItem: item, x: e.clientX, y: e.clientY
      });
    }

    // A short tap opens the link. Holding it exposes the same actions as a right click.
    let holdTimer;
    let touch;
    let swallowTap = false;
    function cancelHold() { clearTimeout(holdTimer); touch = null; }
    function beginTouch(e, item) {
      swallowTap = false;
      cancelHold();
      if (e.pointerType !== 'touch' || !e.isPrimary || e.target.closest('input,.tile-delete-btn,.widget-card button')) return;
      touch = { x: e.clientX, y: e.clientY, id: e.pointerId, item, tile: e.currentTarget };
      if (state.editJiggleMode && !state.settings.lockDesktop) return;
      holdTimer = setTimeout(() => {
        swallowTap = true;
        onTileContextMenu(e, item);
        cancelHold();
      }, 490);
    }
    function dragTouch(e) {
      if (touch?.id !== e.pointerId) return;
      if (!draggingId.value && Math.hypot(e.clientX-touch.x, e.clientY-touch.y) < 9) return;
      if (!state.editJiggleMode || state.settings.lockDesktop) return cancelHold();
      draggingId.value = touch.item.id;
      swallowTap = true;
      const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('.desk-tile');
      dropTarget.value = target?.dataset.itemId || '';
      touch.tile.style.transform = 'translate(' + (e.clientX-touch.x) + 'px,' + (e.clientY-touch.y) + 'px) scale(1.05)';
    }
    function finishTouch(e) {
      if (touch?.id !== e.pointerId) return;
      touch.tile.style.removeProperty('transform');
      const id = dropTarget.value;
      cancelHold();
      if (!id || e.type === 'pointercancel') return endDrag();
      onDropOnTile(e, currentPage.value.items.find(i => i.id === id) || { id });
    }
    function guardTap(e) {
      if (swallowTap || (state.editJiggleMode && !e.target.closest('.tile-delete-btn'))) {
        e.preventDefault();
        e.stopPropagation();
        swallowTap = false;
      }
    }
    onBeforeUnmount(cancelHold);

    // Keep gestures identical for shortcuts, full desktop icons and list rows.
    function tileProps(item) {
      return {
        'data-item-id': item.id,
        'data-widget': item.widgetType,
        'data-size': item.kind === 'widget' ? (item.w || 1) + 'x' + (item.h || 1) : null,
        title: item.title,
        draggable: !state.settings.lockDesktop,
        class: {
          'app-tile': item.kind === 'app',
          'folder-tile': item.kind === 'folder',
          'is-jiggling': state.editJiggleMode,
          'is-dragging': draggingId.value === item.id,
          'is-target': dropTarget.value === item.id && draggingId.value !== item.id
        },
        onPointerdown: e => beginTouch(e, item),
        onPointermove: dragTouch,
        onPointerup: finishTouch,
        onPointercancel: finishTouch,
        onClickCapture: guardTap,
        onDragstart: e => onDragStart(e, item),
        onDragend: endDrag,
        onDragover: e => {
          if (!draggingId.value) return;
          e.preventDefault();
          dropTarget.value = item.id;
        },
        onDrop: e => onDropOnTile(e, item),
        onContextmenu: e => onTileContextMenu(e, item)
      };
    }

    function linkProps(item) {
      if (item.kind !== 'link') return { type: 'button' };
      return { href: state.editJiggleMode ? null : item.url, target: '_blank', rel: 'noopener noreferrer' };
    }

    function contextOpen() {
      state.editJiggleMode = false;
      state.contextMenu.visible = false;
      handleDesktopItemClick(state.contextMenu.targetItem);
    }
    function contextKeys(e) {
      if (!['ArrowDown','ArrowUp'].includes(e.key)) return;
      const buttons = [...contextPanel.value.querySelectorAll('button:enabled')];
      const idx = buttons.indexOf(document.activeElement);
      e.preventDefault();
      buttons[(idx + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
    }
    watch(contextPanel, panel => panel?.querySelector('button:enabled')?.focus({ preventScroll: true }), { flush: 'post' });
    function toggleMinimal() {
      state.contextMenu.visible = false;
      if (nav.minimal.value) nav.restoreDesktopMode();
      else setDesktopMode('minimal');
    }
    const resizeDraft = ref(null);
    function customizeFolder() {
      const item = state.contextMenu.targetItem;
      resizeDraft.value = { item, size: folderDimensions(item).join('x') };
      state.contextMenu.visible = false;
    }
    function applyFolderSize() {
      const dimensions = parseFolderSize(resizeDraft.value.size);
      if (!dimensions) return;
      resizeItem(...dimensions, resizeDraft.value.item);
      resizeDraft.value = null;
    }
    async function resizeItem(w, h, item = state.contextMenu.targetItem) {
      if (!item) return;
      item.w = w;
      item.h = h;
      if (item.kind === 'folder') {
        item.folderStyle = w + 'x' + h;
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
      const undo=snapshotDesktop();
      const [removed] = list.splice(idx, 1);
      const dest = state.pages.find((p) => p.id === destPageId);
      if (dest) dest.items.push(removed);
      await savePages();
      finishUndo(undo,'已移至'+dest.name);
    }

    async function addBookmarkToActiveFolder() {
      const folder = state.activeFolder;
      const title = folderNewTitle.value.trim();
      const url = bookmarkUrl(folderNewUrl.value);
      if (!folder || !title || !url || !await acceptDuplicate(url)) return;
      folder.children = folder.children || [];
      const newChild = {
        id: 'fc-' + Date.now(),
        title,
        kind: 'link',
        url
      };
      folder.children.push(newChild);
      const addedRef = folder.children[folder.children.length - 1];
      folderNewTitle.value = '';
      folderNewUrl.value = 'https://';
      showFolderAdd.value = false;
      await savePages();
      notify('已添加到文件夹', title);
      resolveBookmarkIconForItem(addedRef, savePages);
    }

    function onFolderChildClick(child) {
      state.activeFolder = null;
      handleDesktopItemClick(child);
    }

    return {
      state,
      ...nav, manager, quickMenu, quickActions, saveToNote, folderQuery,folderItems,sortGrid,refreshDesktop,undoDesktop,undoLabel, workspaceTabs, sectionSymbols, itemDetail, widgetComponents, setDesktopMode,
      tileProps, linkProps, hint, showHint, hideHint, guardToolbar, releaseHint,
      moveMenu, shortcutMenu, contextOpen, contextKeys, toggleMinimal, commands, onTileContextMenu, beginTouch, dragTouch, finishTouch, guardTap,
      showFolderAdd,
      folderNewTitle,
      folderNewUrl,
      tileGridStyle,
      resolveIconSvg, prepareWorkspaceIcons,
      savePages,
      handleDesktopItemClick,
      moveItemToTrash,
      bookmarkUrl, folderTitle, contextPanel,
      resizeItem, folderSizes, standardSizes, resizeDraft, customizeFolder, applyFolderSize, parseFolderSize,
      moveItemToPage,
      openAddModal,
      openSyncModal,
      fullscreen, toggleFullscreen,
      addBookmarkToActiveFolder,
      onFolderChildClick,
      refreshAutoWallpaper,
      openApp
    };
  },
  template: `
    <div ref="viewport" class="workspace-grid" :class="{ 'is-minimal': minimal, 'is-settling': settling }">
      <template v-if="minimal">
        <HeroClockSearch />
        <button class="show-sites menu-dropdown-glass" @click="restoreDesktopMode"><MacSymbol name="grid" /> 显示网址</button>
      </template>
      <div v-else v-for="frame in framesInView" :key="frame.key" class="directory-sections nav-frame"
        :class="{ 'is-wide': frame.wide, 'liquid-glass': !frame.wide }"
        :style="slideStyle(frame.shift, true)" :inert="!!frame.shift">
        <aside v-if="!frame.wide || mobile" class="directory-sidebar workspace-tabs">
          <button class="desktop-toggle" @click="toggleHome"><MacSymbol :name="frame.classic ? 'home' : 'grid'" :size="19" />
            {{ frame.classic ? '常用网站' : '完整桌面' }}
          </button>
          <h2>工作区</h2>
          <nav aria-label="工作区" :class="{ 'is-tracking': tabPreview !== null }"
            :style="{ '--current-tab': tabPreview ?? state.pages.indexOf(frame.page), '--tab-count': state.pages.length }"
            @pointerdown="startTabGesture" @pointermove="moveTabGesture" @pointerup="finishTabGesture"
            @pointercancel="finishTabGesture" @lostpointercapture="finishTabGesture">
            <button v-for="(page, index) in state.pages" :key="page.id" :aria-label="page.name" :aria-current="frame.page.id === page.id ? 'page' : null"
              :class="{ 'is-preview': tabPreview !== null && index === Math.round(tabPreview) }"
              @pointerenter="prepareWorkspaceIcons(page)" @focus="prepareWorkspaceIcons(page)"
              @click="activateTab($event, page.id)">
              <MacSymbol :name="workspaceTabs[page.id]?.symbol || 'folder'" :size="19" />
              <span>{{ mobile ? workspaceTabs[page.id]?.tab || page.name.slice(0, 2) : page.name }}</span>
              <span v-if="page.id !== 'home'" class="directory-count" aria-hidden="true">{{ page.items.length }}</span>
            </button>
          </nav>
          <button class="nav-preferences" @click="state.displayGridModal=true"><MacSymbol name="options" :size="18" /> 显示与网格</button>
        </aside>

        <div class="nav-body">
          <header class="nav-toolbar" @focusin="resetSwipe">
            <h1>{{ frame.classic ? (mobile ? 'Li+ 导航' : '完整桌面') : frame.page.id === 'home' ? '首页' : frame.page.name }}</h1>
            <HeroClockSearch :preview="!!frame.shift" />
            <div class="toolbar-actions" @focusin="showHint" @focusout="hideHint" @keydown.esc="hideHint"
              @pointerdown="guardToolbar" @pointercancel="hideHint" @pointerup="releaseHint" @click.capture="guardToolbar"
              @contextmenu="$event.pointerType==='touch' && $event.preventDefault()">
              <button v-if="state.editJiggleMode" class="apple-btn done-edit" @click="state.editJiggleMode=false">完成</button>
              <template v-else>
                <button class="mobile-desktop-toggle" :title="frame.classic ? '常用网站' : '完整桌面'" :aria-label="frame.classic ? '返回常用网站' : '打开完整桌面'" @click="toggleHome">
                  <MacSymbol :name="frame.classic ? 'home' : 'display'" :size="21" />
                  <span v-if="mobile && !frame.wide">桌面</span>
                </button>
                <button :title="showCards ? '切换到图标视图' : '切换到列表视图'" :aria-label="showCards ? '切换到图标视图' : '切换到列表视图'"
                  @click="setDesktopMode(showCards ? 'desktop' : 'tabs')"><MacSymbol :name="showCards ? 'grid' : 'rows'" :size="20" /></button>
                <button aria-label="添加书签" aria-haspopup="menu" title="添加自定义网址、待办、倒计时或换壁纸" @click.stop="quickMenu"><MacSymbol name="plus" :size="21" /></button>
                <button class="toolbar-sync-btn" aria-label="配置导入导出与云同步" title="JSON 导出/导入与 GitHub Gist 云同步" @click="openSyncModal"><MacSymbol name="cloud" :size="20" /></button>
              </template>
            </div>
          </header>
          <nav v-if="frame.wide && !frame.classic && !mobile" class="wide-switcher" aria-label="切换分类">
            <button v-for="page in state.pages.slice(1)" :key="page.id"
              :aria-current="page.id === frame.page.id ? 'page' : null"
              @pointerenter="prepareWorkspaceIcons(page)" @focus="prepareWorkspaceIcons(page)"
              @click="selectPage(page.id)">{{ page.name }}</button>
          </nav>
          <div class="workspace-viewport">
            <div v-for="view in frame.views" :key="layoutKey(view)" class="workspace-page"
              :class="[view.layout + '-page', { 'is-away': view.pane && (extraScreen || view.pane !== activePane) }]" :style="slideStyle(view.shift, false)"
              :data-pane="view.pane?.id" :aria-label="view.pane?.label"
              :inert="!!view.shift || !!view.pane && (extraScreen || view.pane !== activePane)" :data-layout="layoutKey(view)" @scroll="rememberScroll" @vue:mounted="restorePosition($event.el)">
              <div v-if="view.layout === 'classic'" :class="showCards ? 'tabs-mode-grid classic-list' : 'desk-grid classic-grid'">
                <div v-for="item in view.pane.items" :key="item.id" class="desk-tile" v-bind="tileProps(item)"
                  :style="showCards ? null : tileGridStyle(item)"
                  :tabindex="!showCards && item.kind === 'widget' ? 0 : null"
                  :aria-label="!showCards && item.kind === 'widget' ? item.title : null"
                  @click="!showCards && item.kind === 'app' && handleDesktopItemClick(item)"
                  @keydown.enter.space.self.prevent="handleDesktopItemClick(item)">
                  <button v-if="state.editJiggleMode && item.appId !== 'settings'" class="tile-delete-btn"
                    @click.stop="moveItemToTrash(item)" :aria-label="'移入废纸篓 ' + item.title">−</button>

                  <component v-if="showCards" :is="item.kind === 'link' ? 'a' : 'button'"
                    class="tab-mode-card" :aria-label="item.title" draggable="false" v-bind="linkProps(item)"
                    @click="item.kind !== 'link' && handleDesktopItemClick(item)">
                    <span class="tab-mode-icon" v-html="resolveIconSvg(item)"></span>
                    <span class="directory-label">
                      <span class="classic-list-title">{{ item.title }}</span>
                      <span class="directory-detail">{{ itemDetail(item) }}</span>
                    </span>
                  </component>
                  <template v-else>
                    <div class="tile-body">
                      <component v-if="item.kind === 'widget'" :is="widgetComponents[item.widgetType]" />
                      <FolderWidget v-else-if="item.kind === 'folder'" :item="item" @click="handleDesktopItemClick(item)" />
                      <component v-else :is="item.kind === 'link' ? 'a' : 'button'" class="app-icon-box"
                        v-bind="linkProps(item)" :aria-label="item.title" draggable="false"
                        :class="{ 'has-backing': state.settings.iconBgEnabled }">
                        <span class="classic-icon" v-html="resolveIconSvg(item)"></span>
                      </component>
                    </div>
                    <div class="tile-caption" :class="{ 'site-caption': item.kind === 'link' }">{{ item.title }}</div>
                  </template>
                </div>
              </div>

              <div v-else class="directory-content" :class="{ 'grouped-icons': !showCards }" :aria-label="view.page.name" role="region">
                <section v-for="group in view.sections" :key="group.id" class="directory-section"
                  :style="{ '--site-count': group.items.length }"
                  :class="{ favorites: group.id === 'favorites' }">
                  <h2 class="directory-section-title">
                    <MacSymbol v-if="sectionSymbols[group.id] || view.layout === 'wide'" :name="sectionSymbols[group.id] || 'folder'" :size="19" />
                    {{ group.title }}
                    <button v-if="group.id === 'favorites'" class="text-action" @click="editHome('sites')">编辑</button>
                  </h2>
                  <div v-folder-grid :class="showCards ? 'tabs-mode-grid' : 'desk-grid is-directory'">
                    <div v-for="item in group.items" :key="item.id" class="desk-tile" v-bind="tileProps(item)"
                      :style="!showCards && item.kind === 'folder' ? tileGridStyle(item) : null">
                      <button v-if="state.editJiggleMode && item.appId !== 'settings'" class="tile-delete-btn"
                        @click.stop="group.id === 'favorites' ? toggleShortcut(item) : moveItemToTrash(item)"
                        :aria-label="(group.id === 'favorites' ? '取消常用 ' : '移入废纸篓 ') + item.title">−</button>
                      <template v-if="!showCards && item.kind === 'folder'">
                        <div class="tile-body">
                          <FolderWidget :item="item" @click="handleDesktopItemClick(item)" />
                        </div>
                        <span class="tile-caption">{{ item.title }}</span>
                      </template>
                      <component v-else :is="item.kind === 'link' ? 'a' : 'button'"
                        :class="showCards ? 'tab-mode-card' : 'app-icon-box'"
                        v-bind="linkProps(item)" :aria-label="item.title" draggable="false"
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
                  <button v-if="!group.items.length" class="apple-btn secondary" @click="editHome('sites')">选择常用网站</button>
                </section>
                <button v-if="!view.sections.length" class="apple-btn" @click="openAddModal('bookmark')">
                  <MacSymbol name="plus" :size="15" />添加书签
                </button>
                <section v-if="view.page.id === 'home' && state.settings.homePreset !== '简洁'" class="directory-section">
                  <h2 class="directory-section-title">小组件<button class="text-action" @click="editHome('widgets')">自定</button></h2>
                  <div class="home-widgets">
                    <div v-for="item in widgets" :key="item.id" class="home-widget" tabindex="0" :aria-label="item.title"
                      @contextmenu="onTileContextMenu($event,item)" @pointerdown="!state.editJiggleMode && beginTouch($event,item)"
                      @pointermove="dragTouch" @pointerup="finishTouch" @pointercancel="finishTouch" @click.capture="guardTap"
                      @keydown.enter.space.self.prevent="openApp(item.appId || item.widgetType)">
                      <component :is="widgetComponents[item.widgetType]" />
                    </div>
                  </div>
                  <button v-if="!widgets.length" class="apple-btn secondary" @click="editHome('widgets')">添加小组件</button>
                </section>
              </div>
            </div>
            <div v-if="frame.classic && !frame.shift" class="home-track-slide" :style="slideStyle(0, false)">
              <slot />
            </div>
          </div>
        </div>
      </div>
    </div>

    <MacDialog v-if="editor" class="nav-editor" :title="editor === 'sites' ? '编辑常用网站' : '自定小组件'" @dismiss="editor=''">
      <input v-if="editor === 'sites'" v-model="filter" class="apple-input" aria-label="查找网站" type="search" placeholder="查找网站或网址" autofocus />
      <div class="nav-options">
        <button v-for="item in (editor === 'sites' ? editorSites : homeWidgets)" :key="item.id"
          :aria-pressed="editor === 'sites' ? pinned.includes(item.id) : widgetTypes.includes(item.widgetType)"
          @click="editor === 'sites' ? toggleShortcut(item) : toggleWidget(item.widgetType)">
          <span class="option-icon" v-html="resolveIconSvg(item)"></span>
          <span>{{ item.title }}<small v-if="folderNames.has(item.id)"> · {{folderNames.get(item.id)}}</small></span><MacSymbol name="check" :size="18" />
        </button>
        <p v-if="editor === 'sites' && !editorSites.length">没有匹配的网站</p>
      </div>
      <div class="dialog-actions"><button class="apple-btn" @click="editor=''">完成</button></div>
    </MacDialog>

    <MacDialog v-if="resizeDraft" title="调整文件夹大小" @dismiss="resizeDraft = null">
      <form class="bookmark-form" @submit.prevent="applyFolderSize">
        <FolderSize v-model="resizeDraft.size" custom />
        <div class="dialog-actions">
          <button type="button" class="apple-btn secondary" @click="resizeDraft = null">取消</button>
          <button class="apple-btn" :disabled="!parseFolderSize(resizeDraft.size)">完成</button>
        </div>
      </form>
    </MacDialog>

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
      <div class="li-row li-folder-tools"><input type="search" v-model="folderQuery" class="apple-input" placeholder="在文件夹内查找" aria-label="在文件夹内查找"/><button class="apple-btn secondary" @click="manager.manage(state.activeFolder)">管理</button><button class="apple-btn" :disabled="!state.activeFolder.children?.length" @click="manager.manage(state.activeFolder,true)">成组打开</button></div>
      <form v-if="showFolderAdd" class="folder-add-form" @submit.prevent="addBookmarkToActiveFolder" @keydown.esc.stop.prevent="showFolderAdd = false">
        <input ref="folderTitle" class="apple-input" v-model="folderNewTitle" aria-label="网站名称" placeholder="网站名称" required />
        <input class="apple-input" v-model="folderNewUrl" inputmode="url" aria-label="网址" placeholder="https://example.com" required />
        <button type="submit" class="apple-btn" :disabled="!folderNewTitle.trim() || !bookmarkUrl(folderNewUrl)">添加</button>
      </form>
      <div v-if="state.activeFolder.children?.length" class="folder-children-grid"
        :class="{ 'four-items': state.activeFolder.children.length === 4 }">
        <button v-for="child in folderItems" :key="child.id" class="folder-child-item"
          :title="child.title" @click="onFolderChildClick(child)">
          <span class="folder-child-icon" v-html="resolveIconSvg(child)"></span>
          <span class="folder-child-label">{{ child.title }}</span>
        </button>
      </div>
      <p v-else class="folder-empty">此文件夹为空</p>
      <p v-if="folderQuery && !folderItems.length" class="folder-empty">没有匹配的书签</p>
    </MacDialog>

    <MacDialog v-if="manager.target" class="li-bookmarks" title="管理书签" @dismiss="manager.close">
      <div class="li-row">
        <input v-model="manager.query" class="apple-input" type="search" placeholder="名称、网址或文件夹" aria-label="筛选书签" autofocus />
        <button class="apple-btn secondary" :disabled="!manager.rows.length" @click="manager.toggleAll">{{ manager.chosen.length===manager.rows.length && manager.rows.length?'取消全选':'全选' }}</button>
      </div>
      <div class="li-site-list">
        <div v-for="r in manager.rows" :key="r.item.id" class="li-row">
          <input type="checkbox" v-model="manager.selected" :value="r.item.id" :aria-label="'选择'+r.item.title"/>
          <span class="li-bookicon" v-html="resolveIconSvg(r.item)"></span>
          <button class="li-site-name" :title="r.item.url" @click="manager.close();manager.editBookmark(r.item)">{{r.item.title}}<small>{{r.parent?.title || r.page.name}} · {{r.item.url}}</small>
            <small v-if="manager.statuses[r.item.id]">{{manager.statuses[r.item.id]}}</small></button>
          <button class="text-action" @click="manager.close();manager.editBookmark(r.item)">编辑</button>
          <button class="text-action" @click="toggleShortcut(r.item)" :aria-pressed="pinned.includes(r.item.id)">{{pinned.includes(r.item.id)?'取消常用':'设为常用'}}</button>
        </div>
        <p v-if="!manager.rows.length" class="li-hint">没有可管理的网址</p>
      </div>
      <div class="li-row li-batch">
        <select v-model="manager.destination" class="apple-input" aria-label="移动到">
          <option value="">移动到…</option><option v-for="p in state.pages" :key="p.id" :value="p.id">{{p.name}}</option>
          <optgroup label="文件夹"><option v-for="f in manager.folders" :value="f.folder.id" :key="f.folder.id">{{f.folder.title}}</option></optgroup>
        </select>
        <button class="apple-btn secondary" :disabled="!manager.destination || !manager.chosen.length" @click="manager.change(false)">移动</button>
        <button class="apple-btn secondary" :disabled="!manager.chosen.length && !manager.checking" @click="manager.checking ? manager.cancelChecks() : manager.check()">{{manager.checking?'停止检查':'检查网址'}}</button>
        <button class="apple-btn secondary li-destructive" :disabled="!manager.chosen.length" @click="manager.change(true)">移入废纸篓</button>
      </div>
      <div class="dialog-actions">
        <button class="apple-btn secondary" @click="manager.close">完成</button>
        <button class="apple-btn" :disabled="!manager.chosen.length" @click="manager.openGroup">{{manager.chosen.length ? '打开 '+manager.chosen.length+' 个网站' : '打开所选'}}</button>
      </div>
    </MacDialog>
    <!-- Keep the menu outside the scrolling desktop and above open windows. -->
    <Teleport to="body">
    <span v-if="hint" class="li-toolbar-hint menu-dropdown-glass" role="tooltip" :style="{left: hint.x+'px', top: hint.y+'px'}">{{hint.text}}</span>
    <div
      v-if="state.contextMenu.visible"
      ref="contextPanel" class="context-menu menu-dropdown-glass" :class="{ 'li-quick': state.contextMenu.targetType==='quick' }"
      :style="{ left: state.contextMenu.x + 'px', top: state.contextMenu.y + 'px' }"
      @click.stop @contextmenu.prevent @keydown="contextKeys"
    >
      <template v-if="state.contextMenu.targetType==='quick'">
        <template v-for="(q,i) in quickActions" :key="q[1]">
          <div class="menu-divider" v-if="i===3 || i===7 || i===9"></div>
          <button class="menu-item" @click="state.contextMenu.visible=false; q[2]()"><MacSymbol :name="q[0]" :size="17" /><span>{{q[1]}}</span></button>
        </template>
      </template>
      <!-- Empty Wallpaper Context Menu -->
      <template v-if="state.contextMenu.targetType === 'desktop'">
        <button class="menu-item" @click="state.contextMenu.visible=false; openApp('files')"><span>打开访达</span></button>
        <button v-if="undoLabel" class="menu-item" @click="undoDesktop">撤销 · {{undoLabel}}</button>
        <button class="menu-item" @click="refreshDesktop">刷新桌面</button>
        <button class="menu-item" @click="manager.manage()">管理书签…</button>
        <button class="menu-item" @click="openSyncModal()">导入/导出与云同步…</button>
        <button class="menu-item" @click="state.contextMenu.visible=false;quickActions[2][2]()">添加小组件…</button>
        <button class="menu-item" @click="openAddModal('bookmark')"><span>添加网址书签…</span></button>
        <button class="menu-item" @click="openAddModal('folder')"><span>新建文件夹…</span></button>
        <div class="menu-divider"></div>
        <button class="menu-item" @click="state.contextMenu.visible=false; state.displayGridModal=true"><span>显示与网格…</span></button>
        <button class="menu-item" @click="state.contextMenu.visible=false; refreshAutoWallpaper(null, { silent: false })"><span>换一张随机壁纸</span></button>
        <button class="menu-item" @click="state.contextMenu.visible=false; openApp('wallpaper')"><span>更换壁纸…</span></button>
        <button class="menu-item" @click="state.contextMenu.visible=false; openApp('taskmgr')"><span>任务管理器</span></button>
        <button class="menu-item" @click="toggleFullscreen"><span>{{ fullscreen ? '退出全屏' : '全屏显示' }}</span></button>
        <div class="menu-divider"></div>
        <button class="menu-item" @click="state.contextMenu.visible=false; state.editJiggleMode=!state.editJiggleMode">
          <span>{{ state.editJiggleMode ? '完成图标整理' : '整理图标' }}</span>
        </button>
        <button class="menu-item" @click="sortGrid">按名称排序</button>
        <button class="menu-item" @click="toggleMinimal()">
          <span>{{ state.settings.desktopMode === 'minimal' ? '退出简洁模式' : '简洁模式' }}</span>
        </button>
      </template>

      <!-- App Icon / Widget / Folder Context Menu -->
      <template v-else-if="state.contextMenu.targetItem">
        <div style="padding:5px 11px;font-size:11.5px;font-weight:700;color:var(--text-secondary);">
          {{ state.contextMenu.targetItem.title }}
        </div>

        <button class="menu-item" @click="contextOpen"><span>{{ state.contextMenu.targetItem.url ? '在新标签页打开' : '打开' }}</span></button>
        <template v-if="commands.length">
          <div class="menu-divider"></div>
          <button v-for="cmd in commands" :key="cmd[0]" class="menu-item" @click="state.contextMenu.visible=false; cmd[1]()">{{cmd[0]}}</button>
          <div class="menu-divider" v-if="!shortcutMenu && (state.contextMenu.targetItem.kind!=='widget' || showCards)"></div>
        </template>
        <template v-if="state.contextMenu.targetItem.kind==='folder'">
          <button class="menu-item" @click="manager.manage(state.contextMenu.targetItem,true)">打开选中的网站…</button>
          <button class="menu-item" @click="manager.manage(state.contextMenu.targetItem)">管理文件夹书签…</button>
        </template>
        <template v-if="state.contextMenu.targetItem.url">
          <button class="menu-item" @click="manager.editBookmark(state.contextMenu.targetItem)">编辑书签…</button>
          <button class="menu-item" @click="saveToNote(state.contextMenu.targetItem)">存入备忘录</button>
          <button class="menu-item" @click="copyAddress(state.contextMenu.targetItem)">复制链接</button>
          <button class="menu-item" @click="toggleShortcut(state.contextMenu.targetItem)">
            {{ pinned.includes(state.contextMenu.targetItem.id) ? '从常用网站移除' : '添加到常用网站' }}
          </button>
        </template>
        <template v-if="!shortcutMenu">
          <template v-if="!showCards && (state.contextMenu.targetItem.kind === 'folder' || state.contextMenu.targetItem.kind === 'widget' && classic)">
            <div class="menu-divider"></div>
            <div class="widget-size-picker" :class="{ 'desktop-sizes': state.contextMenu.targetItem.kind === 'folder' }">
              <button v-for="sz in (state.contextMenu.targetItem.kind === 'folder' ? folderSizes : standardSizes)" :key="sz.join('x')" class="size-chip-btn"
                :aria-pressed="(state.contextMenu.targetItem.w||1)===sz[0] && (state.contextMenu.targetItem.h||1)===sz[1]"
                :class="{ active: (state.contextMenu.targetItem.w||1)===sz[0] && (state.contextMenu.targetItem.h||1)===sz[1] }"
                @click="resizeItem(sz[0],sz[1])">{{ sz[0] }}×{{ sz[1] }}</button>
            </div>
            <button v-if="state.contextMenu.targetItem.kind === 'folder'" class="menu-item" @click="customizeFolder">自定义大小…</button>
          </template>
          <button class="menu-item" :aria-expanded="moveMenu" @click="moveMenu=!moveMenu">移动到…<span>{{ moveMenu ? '−' : '›' }}</span></button>
          <template v-if="moveMenu">
            <button v-for="pg in state.pages.filter(p=>p.id!==currentPage.id)" :key="pg.id" class="menu-item move-choice"
              @click="moveItemToPage(pg.id)">{{ pg.name }}</button>
          </template>
        </template>
        <div class="menu-divider"></div>
        <button v-if="shortcutMenu && state.contextMenu.targetItem.kind==='widget'" class="menu-item" @click="state.contextMenu.visible=false;editHome('widgets')">自定小组件…</button>
        <button v-else class="menu-item" @click="state.contextMenu.visible=false; state.editJiggleMode=!state.editJiggleMode">
          {{ state.editJiggleMode ? '完成图标整理' : '整理图标' }}
        </button>
        <button v-if="!shortcutMenu && state.contextMenu.targetItem.appId !== 'settings'" class="menu-item is-destructive"
          @click="moveItemToTrash(state.contextMenu.targetItem); state.contextMenu.visible=false">移入废纸篓</button>
      </template>
    </div>
    </Teleport>
  `
};
