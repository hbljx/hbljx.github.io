// One host index for all views, including saved shortcuts with old glyphs or icon URLs.
// Sources for the supplemental PNGs are recorded in navigation/icons/WORKSPACES.md.
import { STORE_CATALOG } from './defaults.js';
import { localSiteIcon } from '../../../navigation/category-icons.js';

const iconFolder = '../navigation/icons/';
const siteFiles = {
  'bilibili.com': 'workspace-bilibili.png',
  'duckduckgo.com': 'workspace-duckduckgo.png',
  'nasdaq.jaelchen.cn': 'workspace-nasdaq.png',
  'sp500.jaelchen.cn': 'workspace-sp500.png',
  'interweb.xmlib.net': 'workspace-xmlib.png',
  'xiumi.us': 'xm.png',
  'tophub.today': 'workspace-tophub.png',
  'bs.yanwan.store': 'workspace-yanwan.png',
  'lib.jingshi2015.com': 'workspace-jingshi.png',
  'sswe.net.cn': 'workspace-sswe.png',
  'yield.chinabond.com.cn': 'workspace-chinabond.png',
  'csindex.com.cn': 'workspace-csindex.png',
  'wyapi.toubiec.cn': 'workspace-wyapi.png',
  'higequ.com': 'workspace-higequ.png',
  'unlock-music.znnu.com': '7af14241f32d1ec2.png',
  'api.chksz.com': 'workspace-chksz.png',
  'luvbree.com': 'workspace-luvbree.png',
  'api.shuaiapi.com': 'workspace-shuaiapi.png',
  'platform.xiaomimimo.com': 'workspace-mimo.png',
  'mimo.mi.com': 'workspace-mimo.png',
  'anyrouter.top': 'workspace-new-api.png',
  'veda.hanxiao.run': 'workspace-veda.png',
  'ldoh.105117.xyz': 'workspace-ldoh.png',
  'new.orbitix.site': 'workspace-new-api.png',
  'api.osodm.com': 'workspace-new-api.png',
  'img.mzfe.de': 'workspace-new-api.png',
  'liuguang.ai': 'workspace-liuguang.png',
  'linkcoin.tuever.eu.org': 'workspace-linkcoin.png',
  'datawhalechina.github.io': 'workspace-easy-vibe.png',
  'webmail.linux.do': 'workspace-webmail.png',
  'zh.wikipedia.org': 'workspace-wikipedia.png',
  'yanglao.mca.gov.cn': 'workspace-yanglao.png',
  '51yuansu.com': 'workspace-51yuansu.png',
  '51miz.com': 'workspace-51miz.png',
  'chuangkit.com': 'workspace-chuangkit.png',
  'v.sucai8.cn': 'workspace-sucai8.png',
  '51pptmoban.com': 'workspace-51pptmoban.png',
  'ypppt.com': 'workspace-ypppt.png',
  'ucdrs.superlib.net': 'workspace-ucdrs.png',
  'open-slum.org': 'workspace-open-slum.png',
  'wondercv.com': 'workspace-wondercv.png',
  'gequbao.com': 'workspace-gequbao.png',
  'ping0.cc': 'workspace-ping0.png',
  'helpx.adobe.com': 'workspace-adobe.png',
  'next.itellyou.cn': 'workspace-itellyou.png',
  'massgrave.dev': 'workspace-massgrave.png',
  'webact.185.hk': 'workspace-webact.png',
  'youtube.com': 'workspace-youtube.png'
};

function siteUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (/^https?:$/.test(url.protocol) && !url.username && !url.password) return url;
  } catch {}
  return null;
}

function hostKey(url) {
  return url.hostname.replace(/^www\./, '').replace(/\.$/, '');
}

const knownIcons = new Map(Object.entries(siteFiles).map(([host, file]) => [host, iconFolder + file]));
for (const engine of ['bing', 'baidu', 'google']) {
  knownIcons.set(engine + '.com', '../assets/ui/business/' + engine + '.svg');
}
for (const entry of STORE_CATALOG) knownIcons.set(hostKey(new URL(entry.url)), iconFolder + entry.iconFile);

// Index the shipped directory, independent of deletions, reordering and legacy local storage.
// Prefer the root site's icon even when several links point to individual articles or projects.
export function indexDirectoryIcons(groups) {
  const byHost = new Map();
  for (const group of groups) {
    for (const item of group.items) {
      const url = siteUrl(item.url);
      const path = localSiteIcon(item.icon);
      if (!url || !path) continue;
      const host = hostKey(url);
      if (url.pathname === '/' || !byHost.has(host)) byHost.set(host, '../' + path);
    }
  }
  for (const [host, path] of byHost) {
    if (!knownIcons.has(host)) knownIcons.set(host, path);
  }
}

export function findLocalKnownIcon(rawUrl) {
  const url = siteUrl(rawUrl);
  return url ? knownIcons.get(hostKey(url)) || '' : '';
}

export function bookmarkIconSources(item) {
  if (item.iconSource === 'upload' && /^data:image\/png;base64,[\w+/]+=*$/.test(item.iconUrl)) return [item.iconUrl];
  const url = siteUrl(item.url);
  if (!url) return [];
  const local = knownIcons.get(hostKey(url));
  const saved = item.iconSource === 'site' && siteUrl(item.iconUrl);
  const directory = siteUrl(item.siteIcon);
  const direct = url.origin + '/favicon.ico';
  const preferred = local || saved?.href || directory?.href;
  return preferred && preferred !== direct ? [preferred, direct] : [direct];
}

function probeImage(src, signal) {
  if (signal?.aborted) return Promise.resolve(null);

  return new Promise((resolve) => {
    const img = new Image();
    let done = false;
    const finish = (result) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      img.onload = null;
      img.onerror = null;
      if (!result) {
        try { img.src = ''; } catch {}
      }
      resolve(result);
    };
    const onAbort = () => finish(null);
    signal?.addEventListener('abort', onAbort, { once: true });
    const timer = setTimeout(() => finish(null), 2200);

    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      const w = img.naturalWidth || 0;
      const h = img.naturalHeight || 0;
      if (w < 16 || h < 16) return finish(null);
      finish({ url: src, width: w, height: h });
    };
    img.onerror = () => finish(null);
    img.src = src;
  });
}

async function tryDiscoverHtmlLinkIcons(pageUrl, signal) {
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => ctrl.abort(), 1600);
  try {
    const res = await fetch(pageUrl, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: ctrl.signal
    });
    if (!res.ok) return [];
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('text/html') && !ct.includes('application/xhtml')) return [];
    const text = (await res.text()).slice(0, 48000);
    const matches = [...text.matchAll(/<link\b[^>]*rel=["']([^"']*icon[^"']*)["'][^>]*>/gi)];
    const urls = [];
    for (const m of matches) {
      const tag = m[0];
      const rel = (m[1] || '').toLowerCase();
      const hrefMatch = tag.match(/\bhref=["']([^"']+)["']/i);
      if (!hrefMatch?.[1]) continue;
      try {
        const resolved = siteUrl(new URL(hrefMatch[1].trim(), res.url || pageUrl).href);
        if (resolved) {
          urls.push({ url: resolved.href, priority: rel.includes('apple-touch') ? 0 : 1 });
        }
      } catch {}
    }
    return urls.sort((a, b) => a.priority - b.priority).map(x => x.url).slice(0, 3);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

// Query only this website or icons declared in its HTML. Do not send users' bookmark
// titles or addresses to icon search services. Never request the bookmarked path or query.
export async function resolveBookmarkIcons(rawUrl, signal) {
  const url = siteUrl(rawUrl);
  if (!url || signal?.aborted) return [];
  const local = findLocalKnownIcon(rawUrl);
  if (local) return [local];
  if (!navigator.onLine) return [];

  const origin = url.origin;
  const direct = ['/apple-touch-icon.png', '/favicon.svg', '/favicon.png', '/favicon.ico']
    .map(path => origin + path);
  const [declared, probes] = await Promise.all([
    tryDiscoverHtmlLinkIcons(origin + '/', signal),
    Promise.all(direct.map(src => probeImage(src, signal)))
  ]);
  if (signal?.aborted) return [];
  const extra = [...new Set(declared)].filter(src => !direct.includes(src));
  const reported = await Promise.all(extra.map(src => probeImage(src, signal)));
  return [...reported, ...probes].filter(Boolean)
    .sort((a, b) => b.width - a.width).map(hit => hit.url);
}

// A user can save immediately, while discovery is still running.
export async function resolveBookmarkIconForItem(item, persistFn) {
  const url = item.url;
  const [icon] = await resolveBookmarkIcons(url);
  if (!icon || item.url !== url) return;
  item.iconUrl = icon;
  item.iconSource = 'site';
  await persistFn();
}
