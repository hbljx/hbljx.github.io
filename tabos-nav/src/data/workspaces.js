import { NavigationStore } from '../../../navigation/navigation-store.js';
import { directoryGroups } from '../../../navigation/zones.js';
import { buildCategories } from '../../../navigation/business-categories.js';
import { DEFAULT_PAGES } from './defaults.js';

// Use the site's topic index to split mixed bookmark folders, e.g. music and video links.
const pageSections = {
  dev: ['api', 'coding', 'forums', 'news', 'downloads', 'systems', 'network'],
  design: ['generation', 'publishing', 'slides', 'canvas', 'images', 'icons', 'wallpaper'],
  media: ['voice', 'music', 'video', 'courses']
};

function readDirectory(base) {
  let storage;
  try { storage = window.localStorage; } catch {}
  const groups = directoryGroups(NavigationStore.create(base, storage).getData());
  const sites = new Map();
  for (const section of buildCategories(groups).flatMap(category => category.sections)) {
    const pageId = Object.keys(pageSections).find(id => pageSections[id].includes(section.id)) || 'personal';
    for (const site of section.items) {
      const id = 'pixel-' + site.id;
      // Common sites also appear under their individual topics. Keep the first occurrence.
      if (sites.has(id)) continue;
      const siteIcon = site.url === 'https://github.com/' && site.icon === 'uploads/wxgz.jpg'
        ? 'assets/ui/business/github.svg' : site.icon;
      sites.set(id, {
        id, pageId, title: site.name, url: site.url, siteIcon, kind: 'link'
      });
    }
  }
  return sites;
}

export async function loadDirectory(onChange) {
  const response = await fetch('../navigation/data.json');
  if (!response.ok) throw new Error('无法加载网址库');
  const base = await response.json();
  const refresh = () => onChange(readDirectory(base));
  refresh();
  window.addEventListener('storage', event => {
    if (event.key === null || event.key === NavigationStore.STORAGE_KEY) refresh();
  });
}

// Update names, URLs and icons without undoing a user's layout, resizes or deletions.
export function syncDirectory(pages, sites, knownIds) {
  const pending = new Map(sites);
  for (const id of knownIds) pending.delete(id);
  for (const page of pages) {
    page.items = page.items.filter(item => {
      if (!item.id.startsWith('pixel-')) return true;
      const site = sites.get(item.id);
      if (!site) return false;
      if (item.pageId !== site.pageId && item.pageId === page.id) {
        pending.set(item.id, { ...site, w: item.w, h: item.h });
        return false;
      }
      pending.delete(item.id);
      Object.assign(item, site);
      return true;
    });
  }
  for (const site of pending.values()) {
    const page = pages.find(p => p.id === site.pageId);
    page.items.push({ w: 1, h: 1, ...site });
  }
}

export function defaultPages() {
  return JSON.parse(JSON.stringify(DEFAULT_PAGES));
}

export function migrateLegacyItems(items, pageId) {
  const home = DEFAULT_PAGES[0].items;
  return items.flatMap(item => {
    if (item.id === 'f-games' || item.appId === 'ranking' || item.kind === 'game') return [];
    if (item.id === 'a-tv') {
      const youtube = home.find(tile => tile.id === 'a-youtube');
      delete item.appId;
      Object.assign(item, youtube, { w: item.w || 1, h: item.h || 1 });
    } else if (item.appId === 'tv') {
      return [];
    } else if ((pageId || item.originPageId) !== 'home' && ['link', 'folder'].includes(item.kind)) {
      return [];
    }
    if (item.id === 'f-misc') item.title = home.find(tile => tile.id === item.id).title;
    delete item.badge;
    return [item];
  });
}
