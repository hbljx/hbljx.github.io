import { state, savePages, notify } from './state.js';
import { kvSet, kvGet, kvDelete, replaceUserTodos } from './db.js';
import { DEFAULT_PAGES } from '../data/defaults.js';
import { isoDay } from '../data/countdown.js';
import { dayISO, defaultEvents, eventCoverIndex, eventCovers } from '../data/event-dates.js';
import { categories, repeats as todoRepeats, advances, nextDate } from './schedule.js';
import { checkReminders } from './daily.js';
import { confirmAction } from '../components/Dialogs.js';

// Explicit allowlists keep passwords, tokens, AI services, contact details and mail off the backup path.
const layoutKeys = [
  'classicHome', 'desktopMode', 'homeShortcuts', 'homeWidgets', 'personalWidgets',
  'homePreset', 'dockBookmarks', 'subpageLayout', 'showDock', 'lockDesktop',
  'autoFillGrid', 'iconBgEnabled', 'searchEngine', 'searchSuggestions'
];
const appearanceKeys = [
  'theme', 'fontStyle', 'cursorStyle', 'windowStyle', 'liquidGlass', 'glassTint',
  'glassDisabled', 'highContrast', 'colorMode', 'dockMagnification', 'reduceMotion',
  'screenBrightness', 'eyeCare', 'wallpaperId', 'customWallpaperUrl', 'wallpaperFavorites',
  'wallpaperAutoMinutes', 'dayWallpaper', 'nightWallpaper', 'dayNight',
  'wallpaperBrightness', 'wallpaperBlur', 'clockStyle', 'hourCycle',
  'windowOpacity', 'sidebarOpacity', 'windowBlur', 'sidebarBlur', 'dockBlur',
  'searchBlur', 'folderBlur', 'glassSaturation', 'refractionStrength',
  'glassHighlight', 'dockOpacity', 'desktopLyricsPosition'
];
const tiles = [
  'id', 'title', 'kind', 'w', 'h', 'appId', 'iconKey', 'widgetType', 'folderStyle',
  'url', 'iconSource', 'siteIcon', 'iconUrl', 'sectionId', 'sectionTitle',
  'sectionOrder', 'siteOrder', 'pageId', 'userEdited', 'keywords'
];
const allowedApps = new Set([...DEFAULT_PAGES.flatMap(p => p.items).map(i => i.appId).filter(Boolean), 'taskmgr', 'countdown', 'events', 'wallpaper']);
const allowedWidgets = new Set([...DEFAULT_PAGES.flatMap(p => p.items).map(i => i.widgetType).filter(Boolean), 'notes', 'upcoming', 'calculator']);
const invalid = () => { throw new Error('备份内容不完整或包含不支持的数据。'); };

function pick(obj, keys) {
  return Object.fromEntries(keys.filter(k => Object.hasOwn(obj, k)).map(k => [k, obj[k]]));
}

const arrays = new Set(['homeShortcuts', 'homeWidgets', 'personalWidgets', 'dockBookmarks', 'wallpaperFavorites']);
const variants = {
  desktopLyricsPosition: ['island', 'left', 'right', 'bottom', 'off'],
  desktopMode: ['desktop', 'tabs', 'minimal'],
  homePreset: ['简洁', '日常', '办公', '完整', '自定'],
  subpageLayout: ['glass', 'wide'],
  theme: ['auto', 'dark', 'light'],
  windowStyle: ['mac26', 'mac27'],
  liquidGlass: ['refractive', 'standard'],
  colorMode: ['standard', 'vivid', 'soft', 'natural'],
  fontStyle: ['system', 'rounded', 'serif', 'mono'],
  clockStyle: ['system', 'rounded', 'serif', 'mono'],
  cursorStyle: ['mac', 'native'],
  searchEngine: ['bing', 'baidu', 'google'],
  hourCycle: [12, 24]
};
const limits = {
  glassTint: 100,
  screenBrightness: 150,
  wallpaperBrightness: 200,
  wallpaperBlur: 100,
  wallpaperAutoMinutes: 1440,
  windowOpacity: 1,
  sidebarOpacity: 1,
  windowBlur: 100,
  sidebarBlur: 100,
  dockBlur: 100,
  searchBlur: 100,
  folderBlur: 100,
  glassSaturation: 300,
  refractionStrength: 100,
  glassHighlight: 1,
  dockOpacity: 1
};

function safeCustomWallpaper(value) {
  if (typeof value !== 'string') invalid();
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (/^data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    // Skip oversized local base64 images on export rather than failing cloud sync.
    return trimmed.length <= 4 * 1024 * 1024 ? trimmed : '';
  }
  if (trimmed.length > 2048) invalid();
  let u;
  try { u = new URL(trimmed); } catch { invalid(); }
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) invalid();
  return u.href;
}

function safeOptions(obj, keys, { exporting = false } = {}) {
  if (!obj || Array.isArray(obj) || typeof obj !== 'object') invalid();
  const data = pick(obj, keys);
  for (const [key, value] of Object.entries(data)) {
    if (arrays.has(key)) {
      if (!Array.isArray(value) || !value.every(s => typeof s === 'string' && s.length < 256)) invalid();
      data[key] = [...new Set(value)];
    } else if (key === 'customWallpaperUrl') {
      if (exporting) {
        try { data[key] = safeCustomWallpaper(value); } catch { data[key] = ''; }
      } else {
        data[key] = safeCustomWallpaper(value);
      }
    } else if (variants[key]) {
      if (!variants[key].includes(value)) invalid();
    } else if (Object.hasOwn(limits, key)) {
      if (!Number.isFinite(value) || value < 0 || value > limits[key]) invalid();
    } else if (['wallpaperId', 'dayWallpaper', 'nightWallpaper'].includes(key)) {
      if (typeof value !== 'string' || !/^[\w-]{1,100}$/.test(value)) invalid();
    } else if (typeof value !== 'boolean') {
      invalid();
    }
  }
  return data;
}

function validCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const day = isoDay(value);
  return dayISO(day) === value;
}

function filterTodos(input) {
  if (!Array.isArray(input) || input.length > 2000) invalid();
  const seen = new Set();
  const allowedCategories = new Set(Object.keys(categories));
  const allowedRepeats = new Set(Object.keys(todoRepeats));
  const allowedAdvances = new Set(Object.keys(advances).map(Number));
  const out = [];
  for (const raw of input) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) invalid();
    if (raw.contactId) continue;
    const id = typeof raw.id === 'string' ? raw.id.trim() : '';
    const title = typeof raw.title === 'string' ? raw.title.trim() : '';
    if (!id || id.length > 120 || !title || title.length > 240 || seen.has(id)) invalid();
    if (typeof raw.done !== 'boolean') invalid();
    const date = raw.date == null || raw.date === '' ? '' : raw.date;
    if (date && !validCalendarDate(date)) invalid();
    const time = raw.time == null || raw.time === '' ? '09:00' : raw.time;
    if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) invalid();
    const remind = raw.remind === undefined ? false : raw.remind;
    if (typeof remind !== 'boolean') invalid();
    const advance = raw.advance === undefined ? 0 : Number(raw.advance);
    if (!allowedAdvances.has(advance)) invalid();
    const repeat = raw.repeat === undefined ? 'none' : raw.repeat;
    if (!allowedRepeats.has(repeat)) invalid();
    const category = raw.category === undefined ? '个人' : raw.category;
    if (!allowedCategories.has(category)) invalid();
    const completedOn = raw.completedOn == null || raw.completedOn === '' ? '' : raw.completedOn;
    if (completedOn && !validCalendarDate(completedOn)) invalid();
    seen.add(id);
    const item = {
      id,
      title,
      done: raw.done,
      date,
      time,
      remind,
      advance,
      repeat,
      category,
      completedOn,
      next: date ? nextDate({ date, repeat }) : '',
      lastAlert: 0,
      snoozedUntil: 0
    };
    out.push(item);
  }
  return out;
}

const allowedEventRepeats = new Set(['none', 'weekly', 'monthly', 'yearly']);

function filterCountdownEvents(input) {
  if (input === null) return null;
  if (!Array.isArray(input) || input.length > 500) invalid();
  return input.map((raw, index) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) invalid();
    const title = typeof raw.title === 'string' ? raw.title.trim() : '';
    if (!title || title.length > 64) invalid();
    if (!validCalendarDate(raw.date)) invalid();
    const time = raw.time == null || raw.time === '' ? null : raw.time;
    if (time !== null && (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) invalid();
    const repeat = raw.repeat === undefined ? 'none' : raw.repeat;
    if (!allowedEventRepeats.has(repeat)) invalid();
    const note = raw.note == null ? '' : typeof raw.note === 'string' ? raw.note.trim() : null;
    if (note === null || note.length > 200) invalid();
    const cover = raw.cover === undefined ? eventCoverIndex(index) : raw.cover;
    if (!Number.isInteger(cover) || cover < 0 || cover >= eventCovers.length) invalid();
    return { title, date: raw.date, time, repeat, note, cover };
  });
}

function filterPages(input) {
  const seen = new Set();
  const part = (obj, nested = false) => {
    if (!obj || typeof obj !== 'object') invalid();
    const t = pick(obj, tiles);
    if (!t.id || typeof t.id !== 'string' || typeof t.title !== 'string' || seen.has(t.id) || !['app', 'link', 'widget', 'folder'].includes(t.kind)) invalid();
    seen.add(t.id);
    if (nested && t.kind !== 'link') invalid();
    if (t.appId && !allowedApps.has(t.appId)) invalid();
    if (t.widgetType && !allowedWidgets.has(t.widgetType)) invalid();
    if (t.kind === 'link') {
      let u;
      try { u = new URL(t.url); } catch { invalid(); }
      if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) invalid();
      t.url = u.href;
    } else if (t.url) invalid();
    if (t.kind === 'folder') t.children = (obj.children || []).map(child => part(child, true));
    if (t.keywords && (!Array.isArray(t.keywords) || !t.keywords.every(k => typeof k === 'string'))) invalid();
    for (const [key, value] of Object.entries(t)) {
      if (key === 'keywords' || key === 'children') continue;
      if (key === 'w' || key === 'h') { if (!Number.isInteger(value) || value < 1 || value > 100) invalid(); }
      else if (key === 'userEdited') { if (typeof value !== 'boolean') invalid(); }
      else if (key.endsWith('Order')) { if (!Number.isFinite(value)) invalid(); }
      else if (value != null && typeof value !== 'string') invalid();
    }
    return t;
  };
  if (!Array.isArray(input) || input.length !== state.pages.length) invalid();
  return state.pages.map(({ id, name }) => {
    const page = input.find(p => p.id === id);
    if (!page || !Array.isArray(page.items)) invalid();
    return { id, name, items: page.items.map(i => part(i)) };
  });
}

export function inspectBackup(text) {
  if (!text || typeof text !== 'string' || text.length > 20 * 1024 * 1024) return null;
  try {
    const data = JSON.parse(text);
    if (data?.format !== 'li-desktop-1') return null;
    let links = 0;
    if (Array.isArray(data.pages)) {
      for (const page of data.pages) {
        for (const item of page?.items || []) {
          if (item?.kind === 'link') links++;
          else if (item?.kind === 'folder' && Array.isArray(item.children)) links += item.children.length;
        }
      }
    }
    const todos = Array.isArray(data.todos) ? data.todos.filter(t => !t?.contactId).length : null;
    const countdowns = Array.isArray(data.countdownEvents)
      ? data.countdownEvents.length
      : data.countdownEvents === null
        ? defaultEvents.length
        : null;
    return {
      created: data.created || '',
      hasDesktop: !!(data.pages && data.layout),
      hasSchedule: Array.isArray(data.todos) || Object.hasOwn(data, 'countdownEvents'),
      hasAppearance: !!data.appearance,
      links,
      todos,
      countdowns
    };
  } catch {
    return null;
  }
}

export function backupData(options = {}) {
  const snapshot = { format: 'li-desktop-1', created: new Date().toISOString() };
  const includeSchedule = options.schedule ?? !!options.desktop;
  if (options.desktop) {
    snapshot.pages = filterPages(state.pages);
    snapshot.layout = safeOptions(state.settings, layoutKeys, { exporting: true });
  }
  if (includeSchedule) {
    snapshot.todos = filterTodos(state.todos.filter(t => !t.contactId));
    snapshot.countdownEvents = state.countdownEvents == null ? null : filterCountdownEvents(state.countdownEvents);
  }
  if (options.appearance) {
    snapshot.appearance = safeOptions(state.settings, appearanceKeys, { exporting: true });
  }
  return JSON.stringify(snapshot, null, options.pretty ? 2 : 0);
}

export function mergeBackupPayload(remoteText, options) {
  let base = {};
  if (remoteText) {
    try {
      const parsed = JSON.parse(remoteText);
      if (parsed?.format === 'li-desktop-1') base = parsed;
    } catch {}
  }
  const fresh = JSON.parse(backupData(options));
  const merged = { ...base, ...fresh, format: 'li-desktop-1', created: fresh.created };
  return JSON.stringify(merged);
}

export async function restoreBackup(text, options = {}) {
  if (text.length > 20 * 1024 * 1024) throw new Error('文件超过 20 MB。');
  const data = JSON.parse(text);
  if (data.format !== 'li-desktop-1') invalid();
  const wantSchedule = options.schedule ?? !!options.desktop;
  const hasSchedule = Array.isArray(data.todos) || Object.hasOwn(data, 'countdownEvents');
  const desktop = !!(options.desktop && data.pages && data.layout);
  const schedule = !!(wantSchedule && hasSchedule);
  const appearance = !!(options.appearance && data.appearance);
  if (!desktop && !schedule && !appearance) throw new Error('备份中没有所选模块。');

  const pages = desktop ? filterPages(data.pages) : null;
  const layout = desktop ? safeOptions(data.layout, layoutKeys) : {};
  const todos = schedule && Array.isArray(data.todos) ? filterTodos(data.todos) : null;
  const hasCountdowns = schedule && Object.hasOwn(data, 'countdownEvents');
  const countdowns = hasCountdowns ? filterCountdownEvents(data.countdownEvents) : undefined;
  const style = appearance ? safeOptions(data.appearance, appearanceKeys) : {};

  const label = [
    desktop ? '桌面与书签' : '',
    schedule ? '待办与倒计时' : '',
    appearance ? '壁纸与外观' : ''
  ].filter(Boolean).join('、');
  const timeText = data.created && !Number.isNaN(Date.parse(data.created))
    ? '备份时间 ' + new Date(data.created).toLocaleString('zh-CN') + '。'
    : '';
  if (!await confirmAction({
    title: '恢复' + label + '？',
    message: timeText + '所选内容将覆盖当前设置，恢复前会自动保存一份本机副本以便随时退回。',
    confirmLabel: '恢复'
  })) return false;

  const old = backupData({ desktop, schedule, appearance });
  if (!await kvSet('desktop_rollback', old)) throw new Error('无法保存恢复前的副本，请检查可用存储。');

  if (desktop) {
    state.pages = pages;
    state.currentPageId = 'home';
    state.activeFolder = null;
    for (const k of layoutKeys) if (!(k in layout)) delete state.settings[k];
    await savePages();
  }
  if (todos !== null) {
    if (!await replaceUserTodos(todos)) throw new Error('无法写入待办事项，请检查浏览器存储空间。');
    const contactTodos = state.todos.filter(t => t.contactId);
    state.todos.splice(0, state.todos.length, ...todos, ...contactTodos);
    checkReminders();
  }
  if (hasCountdowns) {
    if (!await kvSet('countdownEvents', countdowns)) throw new Error('无法保存倒计时，请检查浏览器存储空间。');
    state.countdownEvents = countdowns;
  }
  if (appearance && !Object.hasOwn(style, 'customWallpaperUrl')) {
    state.settings.customWallpaperUrl = '';
  }
  Object.assign(state.settings, layout, style);
  if (!await kvSet('settings_v2', state.settings)) throw new Error('保存设置失败，请检查浏览器空间。');
  notify('恢复完成', label);
  return true;
}

export const getRollback = () => kvGet('desktop_rollback', '');

const GIST_PREF_KEY = 'gist_sync_v1';
export const GIST_FILENAME = 'Li-Desktop.json';

export async function getSavedGistConfig() {
  const saved = await kvGet(GIST_PREF_KEY, null);
  if (!saved || typeof saved !== 'object') return null;
  return {
    token: typeof saved.token === 'string' ? saved.token : '',
    gistId: typeof saved.gistId === 'string' ? saved.gistId : ''
  };
}

export async function saveGistConfig(token, gistId = '') {
  return kvSet(GIST_PREF_KEY, { token: String(token || '').trim(), gistId: parseGistId(gistId) });
}

export async function clearGistConfig() {
  return kvDelete(GIST_PREF_KEY);
}

export function parseGistId(input) {
  const raw = String(input || '').trim();
  if (!raw) return '';
  if (/^[a-zA-Z0-9_-]{6,64}$/.test(raw)) return raw;
  try {
    const u = new URL(raw);
    if (u.hostname === 'gist.github.com' || u.hostname === 'api.github.com') {
      const parts = u.pathname.split('/').filter(Boolean);
      const last = parts.at(-1) || '';
      if (/^[a-zA-Z0-9_-]{6,64}$/.test(last)) return last;
    }
  } catch {}
  throw new Error('Gist ID 格式不正确，请粘贴 Gist ID 或留空自动查找/创建。');
}

// GitHub Gist sync uses the user's Personal Access Token directly over HTTPS.
// Tokens stay out of backup payloads and never follow cross-origin redirects.
export function githubGist(tokenInput, gistIdInput = '', apiOrigin = 'https://api.github.com') {
  const token = String(tokenInput || '').trim();
  if (!token || /[\s\r\n]/.test(token) || !/^[\x21-\x7e]{8,256}$/.test(token)) {
    throw new Error('请填写有效的 GitHub 个人访问令牌（Token）。');
  }
  let targetId = parseGistId(gistIdInput);
  let owner = '';
  let htmlUrl = '';
  let updatedAt = '';
  const baseOrigin = apiOrigin.replace(/\/+$/, '');

  async function apiRequest(path, { method = 'GET', body } = {}) {
    const headers = {
      Accept: 'application/vnd.github+json',
      Authorization: 'Bearer ' + token,
      'X-GitHub-Api-Version': '2022-11-28'
    };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(baseOrigin + path, {
      method,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      headers,
      referrerPolicy: 'no-referrer',
      credentials: 'omit',
      cache: 'no-store',
      signal: AbortSignal.timeout(18000)
    });
    if (res.status === 401) throw new Error('GitHub Token 无效或已过期，请检查令牌。');
    if (res.status === 403) throw new Error('GitHub 拒绝访问，请确认 Token 已勾选 gist 读写权限。');
    if (res.status === 404) {
      const err = new Error('找不到指定的 Gist，请核对 Gist ID 或留空新建。');
      err.status = 404;
      throw err;
    }
    if (!res.ok) throw new Error('GitHub Gist 返回 HTTP ' + res.status + '，请稍后重试。');
    return res.json();
  }

  async function extractBackupContent(gist) {
    owner = gist?.owner?.login || owner;
    targetId = gist?.id || targetId;
    htmlUrl = gist?.html_url || htmlUrl;
    updatedAt = gist?.updated_at || updatedAt;
    const file = gist?.files?.[GIST_FILENAME];
    if (!file) return '';
    let text = typeof file.content === 'string' ? file.content : '';
    if ((file.truncated || !text) && file.raw_url) {
      const rawUrl = new URL(file.raw_url);
      if (rawUrl.protocol !== 'https:') invalid();
      const rawRes = await fetch(rawUrl, {
        referrerPolicy: 'no-referrer',
        credentials: 'omit',
        cache: 'no-store',
        signal: AbortSignal.timeout(18000)
      });
      if (!rawRes.ok) throw new Error('读取 Gist 备份原文失败（HTTP ' + rawRes.status + '）。');
      text = await rawRes.text();
    }
    if (!text) return '';
    if (text.length > 20971520 || JSON.parse(text).format !== 'li-desktop-1') invalid();
    return text;
  }

  async function read() {
    if (targetId) {
      const gist = await apiRequest('/gists/' + encodeURIComponent(targetId));
      return extractBackupContent(gist);
    }
    const list = await apiRequest('/gists?per_page=100');
    if (!Array.isArray(list)) invalid();
    if (list[0]?.owner?.login) owner = list[0].owner.login;
    const match = list.find(g => g?.files && Object.hasOwn(g.files, GIST_FILENAME));
    if (!match?.id) {
      if (!owner) {
        await apiRequest('/user').then(u => { if (u?.login) owner = u.login; }).catch(() => {});
      }
      return '';
    }
    const full = await apiRequest('/gists/' + encodeURIComponent(match.id));
    return extractBackupContent(full);
  }

  async function write(content) {
    const payload = {
      description: 'Li+ OS 苹果风格导航网站配置同步备份',
      files: { [GIST_FILENAME]: { content } }
    };
    const gist = targetId
      ? await apiRequest('/gists/' + encodeURIComponent(targetId), { method: 'PATCH', body: payload })
      : await apiRequest('/gists', { method: 'POST', body: { ...payload, public: false } });
    owner = gist?.owner?.login || owner;
    targetId = gist?.id || targetId;
    htmlUrl = gist?.html_url || htmlUrl;
    updatedAt = gist?.updated_at || new Date().toISOString();
    return targetId;
  }

  return {
    read,
    write,
    get gistId() { return targetId; },
    get owner() { return owner; },
    get htmlUrl() { return htmlUrl; },
    get updatedAt() { return updatedAt; },
    get name() {
      const who = owner ? '@' + owner : 'GitHub';
      return targetId ? `${who} · ${targetId.slice(0, 8)}` : `${who} · 待创建私密 Gist`;
    }
  };
}

// WebDAV accounts belong to the user's provider. Keep the session in memory and never follow redirects with credentials.
export function webDav(address, user, password) {
  const url = new URL(address.trim());
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || !user || /[:\r\n]/.test(user) || !password) {
    throw new Error('请填写 HTTPS 文件夹地址、用户名和应用密码。');
  }
  url.pathname = url.pathname.replace(/\/?$/, '/') + 'Li-Desktop.json';
  const authorization = 'Basic ' + btoa(String.fromCharCode(...new TextEncoder().encode(user + ':' + password)));
  let version = null;
  async function request(method, body) {
    const headers = { Authorization: authorization };
    if (method === 'PUT') {
      if (!version) throw new Error('请先读取云端版本。');
      headers['Content-Type'] = 'application/json';
      headers[version === 'new' ? 'If-None-Match' : 'If-Match'] = version === 'new' ? '*' : version;
    }
    const res = await fetch(url, {
      method,
      body,
      headers,
      referrerPolicy: 'no-referrer',
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(18000)
    });
    if (method === 'GET' && res.status === 404) { version = 'new'; return ''; }
    if (res.status === 412) throw new Error('云端版本已变化，请重新登录并检查后再同步。');
    if (!res.ok) throw new Error('云盘返回 HTTP ' + res.status + '，请检查目录和账号权限。');
    version = res.headers.get('ETag');
    if (method === 'GET') {
      const text = await res.text();
      if (text.length > 20971520 || JSON.parse(text).format !== 'li-desktop-1') invalid();
      return text;
    }
  }
  return {
    name: user + ' · ' + url.hostname,
    read: () => request('GET'),
    write: text => request('PUT', text),
    get writable() { return version === 'new' || !!version?.startsWith('"'); }
  };
}
