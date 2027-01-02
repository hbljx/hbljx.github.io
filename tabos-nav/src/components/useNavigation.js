// Keep home shortcuts as references. Removing a shortcut never deletes its source bookmark.
import { computed, nextTick, ref, watch, onBeforeUnmount } from '../../vendor/vue.esm-browser.prod.js';
import { entries, pinned, toggleShortcut } from '../store/bookmarks.js';
import { state, notify } from '../store/state.js';
import { groupPageItems } from '../data/workspaces.js';
import { restoreDesktopMode } from './HeroClockSearch.js';

const widgetDefaults = ['calendar', 'notes', 'holidays', 'events'];

export function useNavigation(props) {
  const currentPage = computed(() => state.pages.find(p => p.id === state.currentPageId) || state.pages[0]);
  const home = computed(() => state.pages.find(p => p.id === 'home'));
  // Keep the saved page intact. Reordering, uploads and backups still use its original items.
  const homePanes = computed(() => [
    { id: 'widgets', label: '面板', items: home.value.items.filter(item => item.kind === 'widget') },
    { id: 'apps', label: '应用', items: home.value.items.filter(item => item.kind !== 'widget') }
  ].filter(pane => pane.items.length));
  const activePane = computed(() => homePanes.value.find(pane => pane.id === state.homePane) || homePanes.value[0]);
  const minimal = computed(() => state.settings.desktopMode === 'minimal');
  function pageLayout(id, incoming = false) {
    // Preview each directory at its saved size, regardless of gesture direction.
    if (id !== 'home') return state.settings.subpageLayout;
    return state.settings.classicHome || (incoming && vertical.value) ? 'classic' : 'favorites';
  }
  const classic = computed(() => pageLayout(currentPage.value.id) === 'classic');
  const showCards = computed(() => state.settings.desktopMode === 'tabs');
  const allSites = computed(() => new Map(entries().map(({item})=>[item.id,item])));
  const folderNames = computed(()=>new Map(entries().filter(e=>e.parent).map(e=>[e.item.id,e.parent.title])));
  const homeWidgets = computed(() => {
    const base = home.value.items.filter(i => i.kind === 'widget');
    if (!base.some(i => i.widgetType === 'notes')) {
      base.push({ id:'w-notes', kind:'widget', widgetType:'notes', appId:'notes', iconKey:'notes', title:'备忘录' });
    }
    base.push({ id:'w-upcoming', kind:'widget', widgetType:'upcoming', appId:'calendar', iconKey:'calendar', title:'接下来' });
    return base;
  });
  const widgetTypes = computed(() => state.settings.homeWidgets || widgetDefaults);
  const widgets = computed(() => widgetTypes.value.map(type =>
    homeWidgets.value.find(w => w.widgetType === type)).filter(Boolean));
  const editor = ref('');
  const filter = ref('');
  const editorSites = computed(() => {
    const q = filter.value.trim().toLowerCase();
    return [...allSites.value.values()].filter(i => (i.title + ' ' + i.url + ' ' + (folderNames.value.get(i.id)||'')).toLowerCase().includes(q));
  });
  const homeSections = computed(() => {
    const sections = [{ id: 'favorites', title: '常用网站', items: pinned.value.map(id => allSites.value.get(id)).filter(Boolean) }];
    if (state.settings.homePreset === '办公') {
      const apps = home.value.items.filter(item => ['mail','office','files','contacts','calculator'].includes(item.appId) && item.kind==='app');
      sections.unshift({id:'office',title:'办公应用',items:apps});
    }
    const mine = home.value.items.filter(i => (i.kind === 'link' || i.kind === 'folder') &&
      !['a-youtube', 'f-misc'].includes(i.id) && !pinned.value.includes(i.id));
    if (mine.length && state.settings.homePreset !== '简洁') sections.push({ id: 'saved', title: '我的书签', items: mine });
    return sections;
  });

  function editHome(name) {
    filter.value = '';
    editor.value = name;
  }
  function toggleWidget(type) {
    const ids = widgetTypes.value;
    state.settings.homePreset = '自定';
    state.settings.homeWidgets = ids.includes(type) ? ids.filter(id => id !== type) : ids.concat(type);
  }
  function selectPage(id) {
    if (side.value) resetSwipe();
    restoreDesktopMode();
    if (id === 'home') state.homePane = 'widgets';
    if (id === state.currentPageId) {
      nextTick(() => viewport.value?.querySelector('.workspace-page:not([inert])')?.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }));
    }
    state.currentPageId = id;
  }
  function toggleHome() {
    restoreDesktopMode();
    state.settings.classicHome = !classic.value;
    state.currentPageId = 'home';
    state.editJiggleMode = false;
  }

  async function copyAddress(item) {
    state.contextMenu.visible = false;
    try {
      await navigator.clipboard.writeText(item.url);
      notify('已复制链接', item.title);
    } catch {
      window.prompt('复制网址', item.url);
    }
  }

  // Only mount a second page during a drag. Keep one scroll position per layout.
  const viewport = ref(null);
  const offset = ref(0);
  const distance = ref(0);
  const side = ref(0);
  const vertical = ref(false);
  const settling = ref(false);
  const positions = new Map();
  const reduced = () => state.settings.reduceMotion || state.appearance.reducedMotion;

  // On phones the selection follows the finger. Commit only when the user lets go.
  const tabPreview = ref(null);
  let tabGesture;
  let suppressTabClick = false;
  function startTabGesture(e) {
    if (!e.isPrimary || e.button !== 0) return;
    suppressTabClick = false;
    const button = e.target.closest('button');
    if (!button || !props.mobile) return;
    button.setPointerCapture(e.pointerId);
    tabGesture = { id: e.pointerId, x: e.clientX, rect: e.currentTarget.getBoundingClientRect() };
  }
  function moveTabGesture(e) {
    if (tabGesture?.id !== e.pointerId) return;
    if (tabPreview.value === null && Math.abs(e.clientX - tabGesture.x) < 6) return;
    const { left, width } = tabGesture.rect;
    const count = state.pages.length;
    const pos = Math.max(0, Math.min(count - 1, (e.clientX - left) / width * count - .5));
    tabPreview.value = reduced() ? Math.round(pos) : pos;
  }
  function finishTabGesture(e) {
    if (tabGesture?.id !== e.pointerId) return;
    const { top, bottom } = tabGesture.rect;
    tabGesture = null;
    if (tabPreview.value === null) return;
    suppressTabClick = true;
    const page = state.pages[Math.round(tabPreview.value)];
    tabPreview.value = null;
    if (page && e.type === 'pointerup' && e.clientY >= top - 24 && e.clientY <= bottom + 24) selectPage(page.id);
  }
  function activateTab(e, id) {
    if (!suppressTabClick || !e.detail) selectPage(id);
    suppressTabClick = false;
  }
  const nextPage = step => {
    const index = state.pages.indexOf(currentPage.value);
    return state.pages[(index + step + state.pages.length) % state.pages.length];
  };
  // Each desktop layout has different toolbar or sidebar bounds. Give previews
  // their final frame before sliding, keeping the toolbar still within a layout.
  const framesInView = computed(() => {
    const list = [currentPage.value];
    if (side.value) list.push(nextPage(side.value));
    const frames = [];
    for (const [index, page] of list.entries()) {
      const layout = pageLayout(page.id, !!index);
      const wide = layout === 'classic' || layout === 'wide';
      // Glass categories have a shorter toolbar than the favorites homepage.
      const key = props.mobile && layout !== 'glass' ? 'directory' : layout;
      const shift = index ? side.value : 0;
      let frame = frames.at(-1);
      if (frame?.key !== key) {
        frame = { key, page, wide, classic: layout === 'classic', shift, views: [] };
        frames.push(frame);
      }
      if (layout === 'classic') {
        // Mount both panes to retain scroll offsets and unfinished widget edits.
        for (const pane of homePanes.value) {
          frame.views.push({ page, layout, pane, shift: shift - frame.shift });
        }
      } else {
        frame.views.push({
          page, layout, shift: shift - frame.shift,
          sections: page.id === 'home' ? homeSections.value : groupPageItems(page)
        });
      }
    }
    return frames;
  });
  const slideFrames = computed(() => framesInView.value.length > 1);
  function slideStyle(shift, frame) {
    if (!side.value || frame !== slideFrames.value) return;
    const position = shift * distance.value + offset.value;
    return { transform: vertical.value ? `translate3d(0,${position}px,0)` : `translate3d(${position}px,0,0)` };
  }
  function rememberScroll(e) { positions.set(e.currentTarget.dataset.layout, e.currentTarget.scrollTop); }
  function layoutKey(view) {
    return [view.page.id, view.pane?.id || view.layout, state.settings.desktopMode].join('/');
  }
  function restorePosition(el) { if (el) el.scrollTop = positions.get(el.dataset.layout) || 0; }
  let swipeId = 0;
  function resetSwipe() {
    swipeId++;
    settling.value = false;
    vertical.value = false;
    side.value = offset.value = 0;
  }
  function dragPage(delta, alongY = false) {
    if (!viewport.value || minimal.value || settling.value || reduced()) return;
    const direction = delta < 0 ? 1 : -1;
    if (side.value !== direction || vertical.value !== alongY) {
      vertical.value = alongY;
      side.value = direction;
      const bounds = slideFrames.value ? window : viewport.value.querySelector('.workspace-viewport');
      distance.value = alongY ? bounds.innerHeight || bounds.clientHeight : bounds.innerWidth || bounds.clientWidth;
    }
    offset.value = Math.min(distance.value, Math.max(-distance.value, delta));
  }
  async function releasePage(step, alongY = false) {
    if (settling.value) return;
    const dest = step ? nextPage(step) : null;
    if (!side.value && dest && viewport.value && !reduced()) {
      dragPage(-step, alongY);
      const id = swipeId;
      await nextTick();
      if (id !== swipeId || !viewport.value) return;
      // Commit the incoming page's starting transform before animating it into view.
      viewport.value.getBoundingClientRect();
    }
    if (side.value && viewport.value && !reduced()) {
      const id = swipeId;
      const moving = viewport.value.querySelector(slideFrames.value ? '.nav-frame' : '.workspace-page:not(.is-away)');
      settling.value = true;
      offset.value = -step * distance.value;
      // A timeout can fire before the last painted frame, especially on a busy phone.
      await nextTick();
      const slide = moving?.getAnimations?.().find(a => a.transitionProperty === 'transform');
      if (slide) await slide.finished.catch(() => {});
      if (id !== swipeId) return;
    }
    resetSwipe();
    if (dest) {
      if (dest.id === 'home' && alongY) state.settings.classicHome = true;
      selectPage(dest.id);
    }
  }
  watch([() => state.currentPageId, () => state.settings.desktopMode, classic,
    () => state.settings.subpageLayout, () => props.mobile], () => {
    resetSwipe();
    state.contextMenu.visible = false;
    if (state.settings.desktopMode === 'minimal') state.editJiggleMode = false;
  });
  watch(() => state.currentPageId, () => { restoreDesktopMode(); });
  watch(classic, () => { state.homePane = 'widgets'; });
  // The dialog can also close via Cancel or Escape. Only reveal a newly added item.
  let previousLastId;
  watch(() => state.addBookmarkModal.visible, open => {
    const last = currentPage.value.items.at(-1);
    if (open) {
      previousLastId = last?.id;
      restoreDesktopMode();
    } else if (last && last.id !== previousLastId && /^(bm-|f-custom-)\d+$/.test(last.id)) {
      if (classic.value) state.homePane = 'apps';
      nextTick(() => viewport.value?.querySelector('[data-item-id="' + last.id + '"]')
        ?.scrollIntoView({ block: 'nearest' }));
    }
  });
  onBeforeUnmount(resetSwipe);
  return { currentPage, classic, minimal, showCards, pinned, homePanes, activePane, homeWidgets, widgetTypes, widgets, editor,
    editorSites, folderNames, filter, editHome, toggleShortcut, toggleWidget, selectPage, toggleHome, copyAddress,
    viewport, framesInView, slideStyle, rememberScroll, layoutKey, restorePosition, settling,
    tabPreview, startTabGesture, moveTabGesture, finishTabGesture, activateTab,
    dragPage, releasePage, resetSwipe, restoreDesktopMode };
}
