import { NavigationStore } from '../../../navigation/navigation-store.js';
import { directoryGroups } from '../../../navigation/zones.js';
import { buildCategories } from '../../../navigation/business-categories.js';
import { indexDirectoryIcons } from './bookmark-icons.js';
import { DEFAULT_PAGES, DIRECTORY_WORKSPACES } from './defaults.js';

// One destination per shared section. Display order follows the workspace definition.
const sectionsById = new Map();
for (const [pageId, { sections }] of Object.entries(DIRECTORY_WORKSPACES)) {
  Object.entries(sections).forEach(([sectionId, sectionTitle], sectionOrder) => {
    sectionsById.set(sectionId, { pageId, sectionId, sectionTitle, sectionOrder });
  });
}

function resolveWorkspaceSection(section, site) {
  // 虫部落快搜 is a general search directory in the shared software feed.
  const key = section.id === 'news' && site.id === 'site-94w9za' ? 'daily' : section.id;
  const mapped = sectionsById.get(key);
  if (mapped) return mapped;
  return {
    pageId: 'personal',
    sectionId: section.id || 'extra',
    sectionTitle: section.title || '其他网址',
    sectionOrder: 900
  };
}

function readDirectory(base) {
  let storage;
  try { storage = window.localStorage; } catch {}
  const groups = directoryGroups(NavigationStore.create(base, storage).getData());
  const sites = new Map();
  let siteOrder = 0;

  // Skip the umbrella 'common' bucket so common sites merge directly into their true topic sections.
  const sections = buildCategories(groups)
    .filter((category) => category.id !== 'common')
    .flatMap((category) => category.sections);

  // Keep these changes local to the liquid desktop, including on saved layouts.
  sections.push({ id: 'library', items: [
    { id: 'open-slum', name: 'SLUM', url: 'https://open-slum.org/' }
  ] });
  for (const section of sections) {
    for (const site of section.items) {
      if (site.id === 'site-1srv3xf') continue; // 密钥博客
      const meta = resolveWorkspaceSection(section, site);
      const id = 'pixel-' + site.id;
      if (sites.has(id)) continue;
      const siteIcon = site.url === 'https://github.com/' && site.icon === 'uploads/wxgz.jpg'
        ? 'assets/ui/business/github.svg' : site.icon;
      sites.set(id, {
        id,
        ...meta,
        siteOrder: siteOrder++,
        title: site.name,
        url: site.url,
        siteIcon,
        kind: 'link'
      });
    }
  }
  return sites;
}

export async function loadDirectory(onChange) {
  const response = await fetch('../navigation/data.json');
  if (!response.ok) throw new Error('无法加载网址库');
  const base = await response.json();
  indexDirectoryIcons(directoryGroups(base));
  const refresh = () => onChange(readDirectory(base));
  refresh();
  window.addEventListener('storage', (event) => {
    if (event.key === null || event.key === NavigationStore.STORAGE_KEY) refresh();
  });
}

// Group a directory workspace's items by category in canonical display order.
export function groupPageItems(page) {
  if (!page || page.id === 'home') return [];
  const buckets = new Map();

  for (const item of page.items) {
    let key = item.sectionId;
    let title = item.sectionTitle;
    let order = item.sectionOrder;

    const def = sectionsById.get(key);
    if (def?.pageId === page.id) {
      title = def.sectionTitle;
      order = def.sectionOrder;
    } else if (page.id === 'personal' && key && key.startsWith('custom-')) {
      title = title || '其他网址';
      order = order ?? 900;
    } else {
      key = 'user-custom';
      title = '自定义收藏';
      order = 999;
    }

    if (!buckets.has(key)) {
      buckets.set(key, { id: key, title, order, items: [] });
    }
    buckets.get(key).items.push(item);
  }

  return [...buckets.values()].sort((a, b) => a.order - b.order);
}

// Update names, URLs, categories and icons without undoing a user's layout, resizes or deletions.
export function syncDirectory(pages, sites, knownIds, reorderSections = false) {
  const pending = new Map(sites);
  for (const id of knownIds) pending.delete(id);
  for (const page of pages) {
    if (page.id === 'home' && page.name === '主页面') page.name = '首页';
    page.items = page.items.filter((item) => {
      if (item.userEdited) { pending.delete(item.id); return true; }
      if (!item.id.startsWith('pixel-')) return true;
      const site = sites.get(item.id);
      if (!site) return false;
      if (item.pageId !== site.pageId && item.pageId === page.id) {
        pending.set(item.id, { ...site, w: item.w, h: item.h });
        return false;
      }
      pending.delete(item.id);
      // Preserve user-dragged intra-page section overrides unless resetting/migrating.
      const previous = sectionsById.get(item.sectionId);
      const keepSection = !reorderSections && item.pageId === page.id && previous?.pageId === page.id;
      Object.assign(item, site, keepSection ? previous : null);
      return true;
    });
  }
  for (const site of pending.values()) {
    const page = pages.find((p) => p.id === site.pageId);
    if (page) page.items.push({ w: 1, h: 1, ...site });
  }
  if (reorderSections) {
    for (const page of pages) {
      if (page.id === 'home') continue;
      page.items.sort(
        (a, b) => (a.sectionOrder ?? 999) - (b.sectionOrder ?? 999) || (a.siteOrder ?? 9999) - (b.siteOrder ?? 9999)
      );
    }
  }
}

export function defaultPages() {
  return JSON.parse(JSON.stringify(DEFAULT_PAGES));
}

// Add destinations before syncing links. Reuse saved pages so their items,
// custom names and any extra workspaces survive the change of categories.
export function upgradeWorkspacePages(pages) {
  const previousNames = { personal: '自用', dev: '开发', design: '设计', media: '影音' };
  const saved = new Map(pages.map(page => [page.id, page]));
  const next = defaultPages().map(page => {
    const existing = saved.get(page.id);
    if (!existing) return page;
    saved.delete(page.id);
    if (existing.name === previousNames[page.id]) existing.name = page.name;
    return existing;
  });
  return [...next, ...saved.values()];
}

// Revision 2 put these at the front. Only move that default group, so
// user-arranged, moved and deleted widgets keep their positions and sizes.
export function addDateWidgets(pages, trash, revision = 0) {
  const home = pages.find(page => page.id === 'home');
  if (!home) return;
  const { items } = home;
  const isDateWidget = item => item.id === 'w-holidays' || item.id === 'w-events';
  let cards;
  if (revision === 2) {
    cards = items.filter(isDateWidget);
    if (!cards.every((card, i) => items[i] === card) ||
        (cards.length === 2 && cards[0].id !== 'w-holidays')) return;
    items.splice(0, cards.length);
  } else {
    const ids = new Set([...pages.flatMap(page => page.items), ...trash].map(item => item.id));
    cards = DEFAULT_PAGES[0].items.filter(item => isDateWidget(item) && !ids.has(item.id))
      .map(item => ({ ...item }));
  }
  const notes = items.findIndex(item => item.id === 'w-notes');
  const slot = notes >= 0 ? notes + 1 : items.findIndex(item => item.kind !== 'widget');
  items.splice(slot < 0 ? items.length : slot, 0, ...cards);
}

// Only run when upgrading a saved layout. Subsequent moves and deletions must stick.
export function addPixelShortcut(pages, trash) {
  const shortcut = DEFAULT_PAGES[0].items.find(item => item.id === 'a-pixel-nav');
  const home = pages.find(page => page.id === 'home');
  const exists = item => item.id === shortcut.id;
  if (!home || pages.some(page => page.items.some(exists)) || trash.some(exists)) return;
  const youtube = home.items.findIndex(item => item.id === 'a-youtube');
  home.items.splice(youtube < 0 ? home.items.length : youtube + 1, 0, { ...shortcut });
}

export function addStocksWidget(pages, trash) {
  const widget = DEFAULT_PAGES[0].items.find(item => item.id === 'w-stocks');
  const home = pages.find(page => page.id === 'home');
  const exists = item => item.id === widget.id || item.widgetType === 'stocks';
  if (!home || pages.some(page => page.items.some(exists)) || trash.some(exists)) return false;
  const calendar = home.items.findIndex(item => item.id === 'w-calendar');
  if (calendar >= 0) {
    home.items.splice(calendar + 1, 0, { ...widget, keywords: [...widget.keywords] });
  } else {
    let lastWidget = -1;
    home.items.forEach((item, idx) => { if (item.kind === 'widget') lastWidget = idx; });
    home.items.splice(lastWidget + 1, 0, { ...widget, keywords: [...widget.keywords] });
  }
  return true;
}

export function upgradeDesktopItems(items) {
  if (!Array.isArray(items)) return false;
  const home = DEFAULT_PAGES[0].items;
  const countdown = home.find((tile) => tile.id === 'w-countdown');
  const misc = home.find((tile) => tile.id === 'f-misc');
  const links = misc?.children || [];
  let changed = false;
  for (const item of items) {
    if (item.id === 'w-wallet' || item.widgetType === 'wallet' || item.appId === 'wallet') {
      const prevW = item.w || countdown.w;
      const prevH = item.h || countdown.h;
      Object.assign(item, countdown, { w: prevW, h: prevH });
      changed = true;
    }
    if ((item.id === 'w-notes' || item.id === 'w-calculator') && item.kind === 'widget') {
      item.kind = 'app';
      delete item.widgetType;
      item.w = 1;
      item.h = 1;
      changed = true;
    }
    // Update only the original bookmarks, preserving user additions, deletions and order.
    if (item.id !== 'f-misc' || !Array.isArray(item.children) || !links.length) continue;
    for (const [index, child] of item.children.entries()) {
      let replacementId;
      if (child.id === 'm-greasy' && child.url === 'https://greasyfork.org/zh-CN') replacementId = 'm-v2ex';
      else if (child.id === 'm-fuun' && child.url === 'https://fuun.fun') replacementId = 'm-tophub';
      else if (child.id === 'm-52pojie' && child.url === 'https://www.52pojie.cn') replacementId = 'm-448';
      else continue;
      item.children[index] = { ...links.find(link => link.id === replacementId) };
      changed = true;
    }
    // Move just the old built-in shortcut, leaving extra bookmarks after the four defaults.
    const steps = item.children.findIndex(child => child.id === 'm-448');
    if (steps >= 0 && steps < 3 && item.children.length >= 4) {
      const [shortcut] = item.children.splice(steps, 1);
      item.children.splice(3, 0, shortcut);
      changed = true;
    }
  }
  return changed;
}

export function migrateLegacyItems(items, pageId) {
  const home = DEFAULT_PAGES[0].items;
  upgradeDesktopItems(items);
  return items.flatMap((item) => {
    if (item.id === 'f-games' || item.appId === 'ranking' || item.kind === 'game') return [];
    if (item.id === 'f-misc') return [];
    if (item.id === 'a-tv') {
      const youtube = home.find((tile) => tile.id === 'a-youtube');
      delete item.appId;
      Object.assign(item, youtube, { w: item.w || 1, h: item.h || 1 });
    } else if (item.appId === 'tv') {
      return [];
    } else if ((pageId || item.originPageId) !== 'home' && ['link', 'folder'].includes(item.kind)) {
      return [];
    }
    delete item.badge;
    return [item];
  });
}
