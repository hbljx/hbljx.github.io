/**
 * 3-Tier Bookmark Icon Resolution Engine:
 *   Tier 1 ('site')  : Website's own icon (built-in local match -> HTML <link rel="icon"> / direct origin apple-touch-icon & favicon -> verified site favicon extractors)
 *   Tier 2 ('search'): Online search for relevant PNG / vector icons (Dashboard Icons PNG CDN + Apple iTunes App Store PNG search + Iconify Logo/Color icon search)
 *   Tier 3 ('text')  : Generated gradient text monogram icon (handled by makeBrandIcon fallback)
 */
import { state } from '../store/state.js';
import { STORE_CATALOG } from './defaults.js';
import { localSiteIcon } from '../../../navigation/category-icons.js';

const CN_ICON_KEYWORDS = [
  [/音乐|歌曲|听歌|歌单|音频|播客|电台/, 'music', 'apple-music'],
  [/视频|影视|电影|追剧|动漫|番剧|直播|弹幕/, 'video', 'plex'],
  [/网盘|云盘|存储|备份|同步|文件/, 'cloud storage', 'nextcloud'],
  [/邮箱|邮件|收件|发信/, 'mail', 'proton-mail'],
  [/代码|编程|开发|开源|仓库|源码/, 'code git', 'git'],
  [/终端|命令行|远程|ssh/i, 'terminal', 'iterm2'],
  [/数据库|数据表|sql/i, 'database', 'postgresql'],
  [/服务器|面板|监控|运维|主机|容器|软路由|nas/i, 'server dashboard', 'portainer'],
  [/路由|网关|内网|局域网|穿透|代理|节点|机场|网络/, 'network router', 'openwrt'],
  [/文档|笔记|备忘|知识库|协作|办公|表格/, 'notes document', 'notion'],
  [/设计|画板|原型|图标|配色|海报|排版|修图/, 'design palette', 'figma'],
  [/图片|相册|照片|图床|壁纸|插画|摄影/, 'photo gallery', 'immich'],
  [/阅读|图书|电子书|小说|文献|论文|期刊|学术/, 'book library', 'calibre'],
  [/游戏|手游|桌游|电竞|娱乐/, 'gamepad', 'steam'],
  [/购物|商城|电商|比价|优惠|快递/, 'shopping', 'shopify'],
  [/下载|磁力|种子|bt/i, 'download', 'qbittorrent'],
  [/工具|效率|转换|压缩|计算/, 'toolbox', 'it-tools'],
  [/AI|智能|大模型|对话|助手|生成|机器人/i, 'ai robot', 'openai'],
  [/翻译|词典|英语|语言|背单词/, 'translate', 'deepl'],
  [/日历|待办|计划|打卡|时间|倒计时/, 'calendar', 'google-calendar'],
  [/财经|股票|基金|行情|金融|记账|理财|加密货币/, 'finance chart', 'tradingview'],
  [/地图|导航|出行|旅游|机票|酒店/, 'map compass', 'google-maps'],
  [/社交|论坛|社区|贴吧|问答|聊天/, 'forum chat', 'discourse'],
  [/博客|文章|资讯|新闻|热榜|日报|周刊/, 'blog news', 'rss'],
  [/安全|密码|验证|加密|防火墙/, 'security lock', 'vaultwarden'],
  [/天气|气象|台风/, 'weather', 'accuweather'],
  [/学习|课程|教育|网课|教程|考试/, 'education', 'coursera']
];

const COMMON_TLDS = new Set([
  'com', 'cn', 'net', 'org', 'io', 'dev', 'app', 'ai', 'co', 'me', 'tv', 'cc',
  'top', 'xyz', 'vip', 'club', 'site', 'online', 'tech', 'store', 'fun', 'ink',
  'work', 'ltd', 'gov', 'edu', 'mil', 'int', 'info', 'biz', 'name', 'pro',
  'hk', 'tw', 'jp', 'kr', 'uk', 'us', 'de', 'fr', 'ru', 'sg', 'local', 'lan', 'home', 'internal'
]);

function normalizeHost(hostname) {
  return (hostname || '').toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
}

function isIpOrLocal(hostname) {
  if (!hostname) return true;
  if (hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.lan') || hostname.endsWith('.internal')) {
    return true;
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname.includes(':')) return true;
  return false;
}

function getRootDomain(hostname) {
  const clean = normalizeHost(hostname);
  if (isIpOrLocal(clean)) return '';
  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 2) return clean;
  const last2 = parts.slice(-2).join('.');
  if (/^(com|net|org|gov|edu|co|ac)\.[a-z]{2}$/.test(last2) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return last2;
}

function extractDomainKeyword(hostname) {
  const clean = normalizeHost(hostname);
  if (!clean || /^\d{1,3}(\.\d{1,3}){3}$/.test(clean) || clean.includes(':')) return '';
  const parts = clean.split('.').filter(p => p && !COMMON_TLDS.has(p) && p !== 'www');
  if (!parts.length) return '';
  // Prefer the most specific meaningful label (e.g. jellyfin.home -> jellyfin, or github.com -> github)
  return parts[0].length >= 2 ? parts[0] : (parts.find(p => p.length >= 2) || parts[0]);
}

export function findLocalKnownIcon(rawUrl) {
  let parsed;
  try { parsed = new URL(rawUrl); } catch { return ''; }
  const targetHost = normalizeHost(parsed.hostname);
  if (!targetHost) return '';

  for (const entry of STORE_CATALOG) {
    try {
      if (normalizeHost(new URL(entry.url).hostname) === targetHost && entry.iconFile) {
        return `../navigation/icons/${entry.iconFile}`;
      }
    } catch {}
  }

  for (const page of state.pages || []) {
    for (const item of page.items || []) {
      if (!item.url) continue;
      try {
        if (normalizeHost(new URL(item.url).hostname) === targetHost) {
          const localPath = localSiteIcon(item.siteIcon);
          if (localPath) return `../${localPath}`;
        }
      } catch {}
    }
  }
  return '';
}

function probeImage(src, { minSize = 16, rejectExactSize = 0, timeoutMs = 2400, signal } = {}) {
  if (!src || (typeof navigator !== 'undefined' && navigator.onLine === false && /^https?:\/\//i.test(src))) {
    return Promise.resolve(null);
  }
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
    const timer = setTimeout(() => finish(null), timeoutMs);

    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      const w = img.naturalWidth || 0;
      const h = img.naturalHeight || 0;
      if (w < minSize || h < minSize) return finish(null);
      if (rejectExactSize && w === rejectExactSize && h === rejectExactSize) return finish(null);
      finish({ url: src, width: w, height: h });
    };
    img.onerror = () => finish(null);
    img.src = src;
  });
}

async function tryDiscoverHtmlLinkIcons(pageUrl, signal) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return [];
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
        const resolved = new URL(hrefMatch[1].trim(), res.url || pageUrl).href;
        if (/^https?:\/\//i.test(resolved)) {
          urls.push({ url: resolved, priority: rel.includes('apple-touch') ? 0 : 1 });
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

/**
 * Tier 1: Probe the website's own icon directly & via verified site-favicon extractors.
 */
export async function resolveTier1SiteIcon(rawUrl, signal) {
  let parsed;
  try { parsed = new URL(rawUrl); } catch { return null; }
  if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) return null;

  // 1a. Local built-in official site icon match (instant 0ms)
  const localMatch = findLocalKnownIcon(parsed.href);
  if (localMatch) {
    const ok = await probeImage(localMatch, { minSize: 16, timeoutMs: 1200, signal });
    if (ok) return { url: localMatch, source: 'site', candidates: [localMatch] };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  const origin = parsed.origin;
  const host = parsed.hostname;
  const localOrIp = isIpOrLocal(host);

  // 1b. Direct website origin icon probes (apple-touch-icon, favicon.svg/png/ico + optional CORS HTML <link>)
  const directUrls = [
    `${origin}/apple-touch-icon.png`,
    `${origin}/favicon.svg`,
    `${origin}/favicon.png`,
    `${origin}/favicon.ico`
  ];

  const rootDomain = getRootDomain(host);
  if (rootDomain && rootDomain !== normalizeHost(host)) {
    directUrls.push(`https://${rootDomain}/apple-touch-icon.png`, `https://${rootDomain}/favicon.ico`);
  }

  const [htmlIcons, directResults] = await Promise.all([
    tryDiscoverHtmlLinkIcons(parsed.href, signal),
    Promise.all(directUrls.map((u, idx) =>
      probeImage(u, { minSize: idx === 0 ? 24 : 16, timeoutMs: 2200, signal })
    ))
  ]);

  if (signal?.aborted) return null;

  for (const href of htmlIcons) {
    const hit = await probeImage(href, { minSize: 16, timeoutMs: 1800, signal });
    if (hit) return { url: hit.url, source: 'site', candidates: [hit.url] };
  }

  const validDirect = directResults.filter(Boolean);
  if (validDirect.length) {
    // Prefer larger high-DPI touch/PNG icon over tiny 16x16 ico when both exist on the site
    validDirect.sort((a, b) => (b.width >= 48) - (a.width >= 48) || b.width - a.width);
    return {
      url: validDirect[0].url,
      source: 'site',
      candidates: [...new Set(validDirect.map(r => r.url))]
    };
  }

  // Intranet / IP / localhost cannot be queried through public domain favicon services
  if (localOrIp) return null;

  // 1c. Public site-favicon extractors (reads non-root <link rel="icon"> when CORS blocks direct HTML read)
  // Reject 16x16 generic default globe placeholders so sites without icons fall through to Tier 2 search!
  const extractorProbes = await Promise.all([
    probeImage(`https://favicon.im/${encodeURIComponent(host)}?larger=true`, { minSize: 32, timeoutMs: 2400, signal }),
    probeImage(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`, { minSize: 32, rejectExactSize: 16, timeoutMs: 2400, signal }),
    probeImage(`https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`, { minSize: 24, timeoutMs: 2400, signal })
  ]);

  const validExtracted = extractorProbes.filter(Boolean);
  if (validExtracted.length) {
    validExtracted.sort((a, b) => b.width - a.width);
    return {
      url: validExtracted[0].url,
      source: 'site',
      candidates: [...new Set(validExtracted.map(r => r.url))]
    };
  }

  return null;
}

function buildSearchQueries(title = '', rawUrl = '') {
  let hostKey = '';
  try { hostKey = extractDomainKeyword(new URL(rawUrl).hostname); } catch {}
  const cleanTitle = title.trim();
  const asciiWords = (cleanTitle + ' ' + hostKey)
    .toLowerCase()
    .match(/[a-z0-9][a-z0-9-]{1,24}/g) || [];

  const slugs = new Set();
  const enQueries = new Set();
  const cnQueries = new Set();

  if (cleanTitle) cnQueries.add(cleanTitle.slice(0, 24));
  if (hostKey) {
    slugs.add(hostKey.toLowerCase());
    enQueries.add(hostKey.toLowerCase());
  }
  for (const w of asciiWords.slice(0, 3)) {
    slugs.add(w);
    enQueries.add(w);
  }

  const combined = `${cleanTitle} ${hostKey}`;
  for (const [pattern, enQuery, dashSlug] of CN_ICON_KEYWORDS) {
    if (pattern.test(combined)) {
      enQueries.add(enQuery);
      if (dashSlug) slugs.add(dashSlug);
    }
  }

  if (!enQueries.size && cleanTitle) {
    enQueries.add('globe bookmark');
  }

  return {
    slugs: [...slugs].slice(0, 4),
    enQueries: [...enQueries].slice(0, 2),
    itunesTerms: [...new Set([...cnQueries, ...enQueries])].slice(0, 2)
  };
}

async function searchDashboardPngs(slugs, signal) {
  if (!slugs.length) return [];
  const urls = slugs.map(slug =>
    `https://cdn.jsdelivr.net/gh/walkxcode/dashboard-icons/png/${encodeURIComponent(slug)}.png`
  );
  const hits = await Promise.all(urls.map(u => probeImage(u, { minSize: 24, timeoutMs: 2500, signal })));
  return hits.filter(Boolean).map(h => h.url);
}

async function searchItunesPngIcons(terms, signal) {
  if (!terms.length) return [];
  const candidateUrls = [];
  for (const term of terms) {
    if (signal?.aborted) break;
    const ctrl = new AbortController();
    const onAbort = () => ctrl.abort();
    signal?.addEventListener('abort', onAbort, { once: true });
    const timer = setTimeout(() => ctrl.abort(), 2400);
    try {
      const api = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=software&country=cn&limit=3`;
      const res = await fetch(api, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ctrl.signal });
      if (res.ok) {
        const data = await res.json();
        for (const item of data?.results || []) {
          const art = item.artworkUrl100 || item.artworkUrl512 || item.artworkUrl60;
          if (art && /^https:\/\//i.test(art)) candidateUrls.push(art);
        }
      }
    } catch {
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
    if (candidateUrls.length >= 3) break;
  }
  const verified = await Promise.all(candidateUrls.slice(0, 4).map(u =>
    probeImage(u, { minSize: 32, timeoutMs: 2200, signal })
  ));
  return verified.filter(Boolean).map(h => h.url);
}

async function searchIconifyIcons(queries, signal) {
  if (!queries.length) return [];
  const iconIds = [];
  const prefixes = 'logos,devicon,skill-icons,fluent-emoji-flat,flat-color-icons,noto,mdi';
  for (const q of queries) {
    if (signal?.aborted) break;
    const ctrl = new AbortController();
    const onAbort = () => ctrl.abort();
    signal?.addEventListener('abort', onAbort, { once: true });
    const timer = setTimeout(() => ctrl.abort(), 2400);
    try {
      const api = `https://api.iconify.design/search?query=${encodeURIComponent(q)}&limit=6&prefixes=${prefixes}`;
      const res = await fetch(api, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ctrl.signal });
      if (res.ok) {
        const data = await res.json();
        for (const id of data?.icons || []) {
          if (typeof id === 'string' && id.includes(':')) iconIds.push(id);
        }
      }
    } catch {
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
    if (iconIds.length >= 4) break;
  }

  const urls = [...new Set(iconIds)].slice(0, 5).map(id => {
    const [prefix, name] = id.split(':');
    return `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg?width=96&height=96`;
  });
  const verified = await Promise.all(urls.map(u =>
    probeImage(u, { minSize: 16, timeoutMs: 2200, signal })
  ));
  return verified.filter(Boolean).map(h => h.url);
}

/**
 * Tier 2: Search online for relevant PNG / icon artwork matching bookmark title & domain keywords.
 */
export async function resolveTier2SearchedIcons(title, rawUrl, signal) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
  const { slugs, enQueries, itunesTerms } = buildSearchQueries(title, rawUrl);
  if (!slugs.length && !enQueries.length && !itunesTerms.length) return null;

  const [dashPngs, itunesPngs, iconifyUrls] = await Promise.all([
    searchDashboardPngs(slugs, signal),
    searchItunesPngIcons(itunesTerms, signal),
    searchIconifyIcons(enQueries, signal)
  ]);

  if (signal?.aborted) return null;

  const candidates = [...new Set([...dashPngs, ...itunesPngs, ...iconifyUrls])].slice(0, 6);
  if (!candidates.length) return null;

  return {
    url: candidates[0],
    source: 'search',
    candidates
  };
}

/**
 * Complete 3-Tier Bookmark Icon Resolver:
 *   1. Website's own icon ('site')
 *   2. Online searched PNG / icon ('search')
 *   3. Text monogram fallback ('text')
 */
export async function resolveSmartBookmarkIcon({ url, title, signal, onStage } = {}) {
  if (url) {
    onStage?.('probing-site');
    const siteHit = await resolveTier1SiteIcon(url, signal);
    if (signal?.aborted) return null;
    if (siteHit?.url) {
      return siteHit;
    }
  }

  if (title || url) {
    onStage?.('searching-web');
    const searchHit = await resolveTier2SearchedIcons(title, url, signal);
    if (signal?.aborted) return null;
    if (searchHit?.url) {
      return searchHit;
    }
  }

  return { url: '', source: 'text', candidates: [] };
}

const inflightItems = new WeakSet();

/**
 * Non-blocking background resolver for newly added bookmarks (desktop or inside folders).
 */
export async function resolveBookmarkIconForItem(item, persistFn) {
  if (!item || item.glyph || item.iconUrl || inflightItems.has(item)) return;
  inflightItems.add(item);
  item.iconPending = true;
  try {
    const res = await resolveSmartBookmarkIcon({ url: item.url, title: item.title });
    delete item.iconPending;
    if (item.glyph) return; // User customized glyph meanwhile
    if (res?.url) {
      item.iconUrl = res.url;
      item.iconSource = res.source;
      delete item.iconFallback;
    } else {
      item.iconFallback = 'text';
      item.iconSource = 'text';
    }
    await persistFn?.();
  } catch {
    delete item.iconPending;
    item.iconFallback = 'text';
  } finally {
    inflightItems.delete(item);
  }
}
