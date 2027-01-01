import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from '../../vendor/vue.esm-browser.prod.js';
import { appCommands } from './appCommands.js';
import { entries, editBookmark } from '../store/bookmarks.js';
import { state, closeWindow, openApp, focusWindow, minimizeWindow, moveItemToTrash, notify, APP_META } from '../store/state.js';
import { resolveIconSvg } from '../data/icons.js';
import { showHome } from './HeroClockSearch.js';
import { MacSymbol } from './MacSymbol.js';

const pinned = [
  ['home', 'Li+ 导航'], ['settings', '设置']
].map(([appId, title]) => ({ appId, title, iconHtml: appId === 'home' ? '' : resolveIconSvg({ iconKey: appId }) }));
const pinnedLinks = [
  { id: 'm-linuxdo', title: 'LinuxDo', kind: 'link', url: 'https://linux.do', iconKey: 'miscLinuxDo' },
  { id: 'm-v2ex', title: 'V2EX', kind: 'link', url: 'https://www.v2ex.com/', iconKey: 'miscV2ex' },
  { id: 'm-tophub', title: '今日热榜', kind: 'link', url: 'https://tophub.today/', iconKey: 'miscTopHub' },
  { id: 'm-448', title: '448刷步数', kind: 'link', url: 'https://bs.yanwan.store/run4/', iconKey: 'misc448' }
].map(site => ({ ...site, iconHtml: resolveIconSvg(site) }));
const pinnedIds = new Set(pinned.map(item => item.appId));
const dragType = 'application/x-tabos-item';

export const BottomDock = {
  components: { MacSymbol },
  setup() {
    const dockRef = ref(null);
    const viewportWidth = ref(window.innerWidth);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const dropping = ref(false);
    const menuId = ref('');
    const menuLeft = ref(0);
    const menu = ref(null);
    let menuSource;

    // Persist only references. Moving a site across pages or changing its name
    // or URL updates the Dock automatically. A missing site stays hidden.
    const sites = computed(() => new Map(entries().map(r=>r.item)
      .filter(item => item.kind === 'link' && item.id && /^https?:\/\//i.test(item.url))
      .map(item => [item.id, item])));
    const bookmarks = computed(() => {
      const ids = Array.isArray(state.settings.dockBookmarks) ? state.settings.dockBookmarks : [];
      return [...new Set(ids)].map(id => sites.value.get(id)).filter(Boolean);
    });
    const selectedApp = computed(()=>[...pinned,...rightItems.value].find(item=>'app-'+item.appId===menuId.value));
    const commands = computed(()=>{
      const item=selectedApp.value;
      if (!item) return [];
      const win=state.windows.find(w=>w.appId===item.appId);
      const actions = item.appId === 'home' ? [
        ['显示完整桌面', () => { clickDockApp(item); showHome(true); }],
        ['显示与网格…', () => state.displayGridModal = true]
      ] : appCommands(item.appId);
      const list = [[win ? '显示窗口' : '打开'+item.title, () => clickDockApp(item)], ...actions];
      if (win) list.push(['关闭窗口',()=>closeWindow(win.id)]);
      return list;
    });
    const selectedSite = computed(() => bookmarks.value.find(item => item.id === menuId.value));
    const rightItems = computed(() => state.windows
      .filter(win => !pinnedIds.has(win.appId))
      .map(win => ({
        appId: win.appId,
        title: win.title,
        iconHtml: resolveIconSvg({ iconKey: APP_META[win.appId]?.iconKey || 'browser' })
      })));
    const compact = computed(() =>
      viewportWidth.value < (pinned.length + pinnedLinks.length + bookmarks.value.length + rightItems.value.length + 1) * 70 + 112
    );
    const trashIconHtml = computed(() =>
      resolveIconSvg({ iconKey: state.trash.length ? 'trashFull' : 'trashEmpty' })
    );

    function isRunning(appId) {
      return state.windows.some(w => w.appId === appId);
    }

    function clickDockApp(item) {
      if (item.appId === 'home') {
        state.windows.forEach(win => minimizeWindow(win.id));
        state.editJiggleMode = false;
        state.activeFolder = null;
        state.islandMode = 'collapsed';
        showHome(false);
        nextTick(() => document.querySelector('.desktop-workspace .workspace-page')?.scrollTo(0, 0));
        return;
      }
      const win = state.windows.find(w => w.appId === item.appId);
      if (!win || item.appId === 'weather') return openApp(item.appId);
      focusWindow(win.id);
      nextTick(() => document.getElementById(win.id)?.focus({ preventScroll: true }));
    }

    function openTrash() {
      openApp('files', { filesSection: 'trash', title: '废纸篓' });
    }

    function onDragOver(e) {
      if (!e.dataTransfer.types.includes(dragType)) return;
      e.preventDefault();
      // Directory tiles allow only "move"; home shortcuts may offer "copy".
      e.dataTransfer.dropEffect = e.dataTransfer.effectAllowed === 'move' ? 'move' : 'copy';
      dropping.value = true;
    }

    function dropItem(e, trash = false) {
      dropping.value = false;
      let data;
      try { data = JSON.parse(e.dataTransfer.getData(dragType)); } catch { return; }
      if (!data?.item?.id) return;
      if (trash) {
        if (data.shortcut) return notify('常用网站是快捷方式', '原网址仍保留在工作区。');
        const source = state.pages.find(p => p.id === data.pageId)?.items.find(i => i.id === data.item.id);
        if (source) moveItemToTrash(source, data.pageId);
        return;
      }
      const site = sites.value.get(data.item.id);
      if (!site) return notify('可将网址拖到程序坞', '请从首页或工作区拖入网站图标。');
      if (bookmarks.value.some(item => item.id === site.id)) return notify('已在程序坞中', site.title);
      state.settings.dockBookmarks = [...bookmarks.value.map(item => item.id), site.id];
      notify('已固定到程序坞', site.title);
      nextTick(() => dockRef.value?.querySelector('.dock-bookmark:last-of-type')
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
    }

    function openBookmarkMenu(source, site) {
      menuSource = source;
      const rect = source.getBoundingClientRect();
      const left = dockRef.value.getBoundingClientRect().left;
      const x = Math.max(8, Math.min(window.innerWidth - 188, rect.left + rect.width / 2 - 90));
      menuLeft.value = x - left;
      menuId.value = site.id;
      resetDock();
      nextTick(() => menu.value?.querySelector('.menu-item')?.focus({ preventScroll: true }));
    }

    function closeMenu(e) {
      if (menuId.value && !menu.value?.contains(e.target)) menuId.value = '';
    }

    function menuKeys(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        menuId.value = '';
        menuSource?.focus();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const items = menu.value.querySelectorAll('.menu-item');
        const i=Array.from(items).indexOf(e.target);
        items[(i+items.length+(e.key==='ArrowUp'? -1:1))%items.length]?.focus();
      }
    }

    function unpin(site) {
      const index = bookmarks.value.indexOf(site);
      menuId.value = '';
      state.settings.dockBookmarks = bookmarks.value.filter(item => item.id !== site.id).map(item => item.id);
      notify('已从程序坞移除', '「' + site.title + '」仍保留在工作区。');
      nextTick(() => {
        const links = dockRef.value?.querySelectorAll('.dock-bookmark');
        (links?.[index] || links?.[index - 1] || dockRef.value?.querySelector('[data-dock-app="settings"]'))?.focus();
      });
    }

    function dockKeys(e) {
      const site = bookmarks.value.find(item => item.id === e.target.dataset.bookmarkId);
      if (site && ['Delete', 'Backspace'].includes(e.key)) {
        e.preventDefault();
        if (!e.repeat) unpin(site);
        return;
      }
      if (site && (e.key === 'ArrowUp' || (e.shiftKey && e.key === 'F10') || e.key === 'ContextMenu')) {
        e.preventDefault();
        openBookmarkMenu(e.target, site);
        return;
      }
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      const items = [...dockRef.value.querySelectorAll('.dock-item')];
      const index = items.indexOf(e.target);
      if (index === -1) return;
      e.preventDefault();
      const step = e.key === 'ArrowLeft' ? -1 : 1;
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 :
        (index + step + items.length) % items.length;
      items[next].focus();
    }

    // Measure the resting positions, not transformed bounds. Move neighbors
    // apart without changing the flex layout or pushing the Dock sideways.
    let frame = 0;
    let pointerX;
    function magnify() {
      frame = 0;
      const bar = dockRef.value;
      if (!bar) return;
      const x = pointerX - bar.getBoundingClientRect().left;
      const icons = [...bar.querySelectorAll('.dock-item')];
      const gains = icons.map(item => {
        const distance = Math.abs(x - item.offsetLeft - item.offsetWidth / 2);
        const weight = Math.min(1, distance / (item.offsetWidth * 2.45));
        return (1 + Math.cos(weight * Math.PI)) / 2;
      });
      const widths = icons.map((item, i) => item.offsetWidth * .33 * gains[i]);
      let offset = -widths.reduce((sum, width) => sum + width, 0) / 2;
      icons.forEach((item, i) => {
        item.style.setProperty('--dock-shift', (offset + widths[i] / 2).toFixed(2) + 'px');
        item.style.setProperty('--dock-zoom', (1 + .33 * gains[i]).toFixed(3));
        item.style.setProperty('--dock-rise', (-4 * gains[i]).toFixed(2) + 'px');
        offset += widths[i];
      });
    }

    function onDockMove(e) {
      if (e.pointerType !== 'mouse' || compact.value || menuId.value || dropping.value || !state.settings.dockMagnification ||
          state.settings.reduceMotion || reduced.matches) return;
      pointerX = e.clientX;
      if (!frame) frame = requestAnimationFrame(magnify);
    }

    function resetDock() {
      cancelAnimationFrame(frame);
      frame = 0;
      dockRef.value?.querySelectorAll('.dock-item').forEach(item => {
        item.style.removeProperty('--dock-shift');
        item.style.removeProperty('--dock-zoom');
        item.style.removeProperty('--dock-rise');
      });
    }

    function updateWidth() {
      viewportWidth.value = window.innerWidth;
      menuId.value = '';
      resetDock();
    }
    function endDrag() { dropping.value = false; }
    watch([bookmarks, rightItems, () => state.settings.dockMagnification, () => state.settings.reduceMotion], resetDock);
    onMounted(() => {
      window.addEventListener('resize', updateWidth);
      document.addEventListener('pointerdown', closeMenu, true);
      document.addEventListener('focusin', closeMenu, true);
      document.addEventListener('dragend', endDrag);
      reduced.addEventListener('change', resetDock);
    });
    onBeforeUnmount(() => {
      resetDock();
      window.removeEventListener('resize', updateWidth);
      document.removeEventListener('pointerdown', closeMenu, true);
      document.removeEventListener('focusin', closeMenu, true);
      document.removeEventListener('dragend', endDrag);
      reduced.removeEventListener('change', resetDock);
    });

    return {
      state, dockRef, compact, pinned, pinnedLinks, rightItems, trashIconHtml, bookmarks, resolveIconSvg,
      isRunning, clickDockApp, openTrash, onDockMove, resetDock, dockKeys,
      onDragOver, dropItem, dropping, openBookmarkMenu, menuId, menuLeft, menu, selectedSite, menuKeys, unpin, selectedApp, commands, editBookmark
    };
  },
  template: `
    <nav v-if="state.settings.showDock" class="dock-wrapper" aria-label="程序坞">
      <div ref="dockRef" class="dock-bar dock-glass-surface" :class="{ 'is-compact': compact, 'is-dropping': dropping }"
        @dragover="onDragOver" @dragleave="!$event.currentTarget.contains($event.relatedTarget) && (dropping = false)"
        @drop.stop.prevent="dropItem($event)"
        @pointermove="onDockMove" @pointerleave="resetDock" @pointercancel="resetDock"
        @keydown="dockKeys">
        <template v-for="(group, index) in [pinned, rightItems]" :key="index">
          <button v-for="item in group" :key="item.appId"
            class="dock-item" :data-dock-app="item.appId"
            :aria-label="item.title + (isRunning(item.appId) ? '，已打开' : '')"
            aria-haspopup="menu" :aria-expanded="menuId==='app-'+item.appId"
            @contextmenu.stop.prevent="openBookmarkMenu($event.currentTarget,{id:'app-'+item.appId})" :title="compact ? item.title : null" @click="clickDockApp(item)">
            <span class="dock-tooltip">{{ item.title }}</span>
            <span v-if="item.appId === 'home'" class="dock-icon-inner dock-home-mark" aria-hidden="true"><MacSymbol name="apple" /></span>
            <div v-else class="dock-icon-inner" v-html="item.iconHtml"></div>
            <span v-if="isRunning(item.appId)" class="dock-running-dot"></span>
          </button>
          <template v-if="index === 0">
            <a v-for="site in pinnedLinks" :key="site.id"
              class="dock-item dock-bookmark" :data-bookmark-id="site.id"
              :href="site.url" target="_blank" rel="noopener noreferrer" draggable="false"
              :aria-label="site.title + '，在新标签页打开'"
              :title="compact ? site.title : null">
              <span class="dock-tooltip">{{ site.title }}</span>
              <span class="dock-icon-inner" aria-hidden="true" v-html="site.iconHtml"></span>
            </a>
            <a v-for="site in bookmarks" :key="site.id"
              class="dock-item dock-bookmark" :data-bookmark-id="site.id"
              :href="site.url" target="_blank" rel="noopener noreferrer" draggable="false"
              :aria-label="site.title + '，在新标签页打开'" aria-haspopup="menu"
              aria-keyshortcuts="Shift+F10 Delete" :aria-expanded="menuId === site.id"
              :title="compact ? site.title : null"
              @contextmenu.stop.prevent="openBookmarkMenu($event.currentTarget, site)">
              <span class="dock-tooltip">{{ site.title }}</span>
              <span class="dock-icon-inner" aria-hidden="true" v-html="resolveIconSvg(site)"></span>
            </a>
          </template>
          <div v-if="group.length" class="dock-divider" aria-hidden="true"></div>
        </template>
        <button class="dock-item" aria-label="打开废纸篓"
          :title="compact ? '废纸篓' : null"
          @click="openTrash" @dragover.stop.prevent="dropping = false" @drop.stop.prevent="dropItem($event, true)">
          <span class="dock-tooltip">废纸篓 ({{ state.trash.length }})</span>
          <div class="dock-icon-inner" v-html="trashIconHtml"></div>
        </button>
      </div>
      <span v-if="dropping" class="dock-drop-hint menu-dropdown-glass" role="status">松开以固定网址</span>
      <div v-if="selectedApp" ref="menu" class="dock-pin-menu menu-dropdown-glass" role="menu" :aria-label="selectedApp.title" :style="{left:menuLeft+'px'}" @keydown.stop="menuKeys">
        <button v-for="cmd in commands" :key="cmd[0]" class="menu-item" role="menuitem" @click="menuId='';cmd[1]()">{{cmd[0]}}</button>
      </div>
      <div v-else-if="selectedSite" ref="menu" class="dock-pin-menu menu-dropdown-glass"
        role="menu" :aria-label="selectedSite.title" :style="{ left: menuLeft + 'px' }" @keydown.stop="menuKeys">
        <a class="menu-item" role="menuitem" :href="selectedSite.url" target="_blank" rel="noopener noreferrer"
          @click="menuId = ''">在新标签页打开</a>
        <button class="menu-item" role="menuitem" @click="editBookmark(selectedSite);menuId=''">编辑书签…</button>
        <button class="menu-item" role="menuitem" @click="unpin(selectedSite)">从程序坞移除</button>
      </div>
    </nav>
  `
};
