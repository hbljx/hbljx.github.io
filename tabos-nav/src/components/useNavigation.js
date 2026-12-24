// Keep home shortcuts as references. Removing a shortcut never deletes its source bookmark.
import { computed, nextTick, ref, watch, onBeforeUnmount } from '../../vendor/vue.esm-browser.prod.js';
import { state, notify } from '../store/state.js';
import { groupPageItems } from '../data/workspaces.js';
import { restoreDesktopMode } from './HeroClockSearch.js';

const defaults = ['1rg9kkr', '38puz2', '1iulbtu', '129j19k', '1dx2srv', 'lnv6jj', '1sx4z1e', '1kbacf0']
  .map(id => 'pixel-site-' + id);
const widgetDefaults = ['calendar', 'notes'];

export function useNavigation() {
  const currentPage = computed(() => state.pages.find(p => p.id === state.currentPageId) || state.pages[0]);
  const home = computed(() => state.pages.find(p => p.id === 'home'));
  const minimal = computed(() => state.settings.desktopMode === 'minimal');
  const classic = computed(() => currentPage.value.id === 'home' && !!state.settings.classicHome);
  const showCards = computed(() => state.settings.desktopMode === 'tabs');
  const pinned = computed(() => state.settings.homeShortcuts || defaults);
  const allSites = computed(() => new Map(state.pages.flatMap(p =>
    p.items.filter(i => i.kind === 'link').map(i => [i.id, i]))));
  const homeWidgets = computed(() => home.value.items.filter(i => i.kind === 'widget'));
  const widgetTypes = computed(() => state.settings.homeWidgets || widgetDefaults);
  const widgets = computed(() => widgetTypes.value.map(type =>
    homeWidgets.value.find(w => w.widgetType === type)).filter(Boolean));
  const editor = ref('');
  const filter = ref('');
  const editorSites = computed(() => {
    const q = filter.value.trim().toLowerCase();
    return [...allSites.value.values()].filter(i => (i.title + ' ' + i.url).toLowerCase().includes(q));
  });
  const homeSections = computed(() => {
    const sections = [{ id: 'favorites', title: '常用网站', items: pinned.value.map(id => allSites.value.get(id)).filter(Boolean) }];
    const mine = home.value.items.filter(i => (i.kind === 'link' || i.kind === 'folder') &&
      !['a-youtube', 'f-misc'].includes(i.id) && !pinned.value.includes(i.id));
    if (mine.length) sections.push({ id: 'saved', title: '我的书签', items: mine });
    return sections;
  });

  function editHome(name) {
    filter.value = '';
    editor.value = name;
  }
  function toggleShortcut(item) {
    const ids = pinned.value;
    state.settings.homeShortcuts = ids.includes(item.id) ? ids.filter(id => id !== item.id) : ids.concat(item.id);
    state.contextMenu.visible = false;
  }
  function toggleWidget(type) {
    const ids = widgetTypes.value;
    state.settings.homeWidgets = ids.includes(type) ? ids.filter(id => id !== type) : ids.concat(type);
  }
  function selectPage(id) {
    restoreDesktopMode();
    if (id === state.currentPageId) {
      viewport.value?.querySelector('.workspace-page')?.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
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
  const side = ref(0);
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
    if (!button || !window.matchMedia('(max-width: 760px)').matches) return;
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
  const pagesInView = computed(() => {
    const list = [currentPage.value];
    if (side.value) list.push(nextPage(side.value));
    return list.map((page, i) => ({
      page, shift: i ? side.value : 0,
      classic: page.id === 'home' && state.settings.classicHome,
      sections: page.id === 'home' ? homeSections.value : groupPageItems(page)
    }));
  });
  function rememberScroll(e) { positions.set(e.currentTarget.dataset.layout, e.currentTarget.scrollTop); }
  function layoutKey(id) {
    return [id, id === 'home' && !!state.settings.classicHome, state.settings.desktopMode].join('/');
  }
  function restorePosition(el) { if (el) el.scrollTop = positions.get(el.dataset.layout) || 0; }
  let timer;
  function resetSwipe() {
    clearTimeout(timer);
    settling.value = false;
    side.value = offset.value = 0;
  }
  function dragPage(dx) {
    if (!viewport.value || settling.value || reduced()) return;
    const width = viewport.value.clientWidth;
    side.value = dx < 0 ? 1 : -1;
    offset.value = Math.min(width, Math.max(-width, dx));
  }
  function releasePage(step) {
    if (settling.value) return;
    const dest = step ? nextPage(step) : null;
    const finish = () => {
      resetSwipe();
      if (dest) selectPage(dest.id);
    };
    if (!side.value || !viewport.value || reduced()) return finish();
    settling.value = true;
    offset.value = -step * viewport.value.clientWidth;
    timer = setTimeout(finish, 205);
  }
  watch([() => state.currentPageId, () => state.settings.desktopMode, classic], () => {
    resetSwipe();
    state.contextMenu.visible = false;
    if (state.settings.desktopMode === 'minimal') state.editJiggleMode = false;
  });
  watch(() => state.currentPageId, () => { restoreDesktopMode(); });
  // The dialog can also close via Cancel or Escape. Only reveal a newly added item.
  let previousLastId;
  watch(() => state.addBookmarkModal.visible, open => {
    const last = currentPage.value.items.at(-1);
    if (open) {
      previousLastId = last?.id;
      restoreDesktopMode();
    } else if (last && last.id !== previousLastId && /^(bm-|f-custom-)\d+$/.test(last.id)) {
      nextTick(() => viewport.value?.querySelector('[data-item-id="' + last.id + '"]')
        ?.scrollIntoView({ block: 'nearest' }));
    }
  });
  onBeforeUnmount(resetSwipe);
  return { currentPage, classic, minimal, showCards, pinned, homeWidgets, widgetTypes, widgets, editor,
    editorSites, filter, editHome, toggleShortcut, toggleWidget, selectPage, toggleHome, copyAddress,
    viewport, offset, side, pagesInView, rememberScroll, layoutKey, restorePosition, settling,
    tabPreview, startTabGesture, moveTabGesture, finishTabGesture, activateTab,
    dragPage, releasePage, restoreDesktopMode };
}
