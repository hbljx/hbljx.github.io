/**
 * Mac OS Central Reactive Store, Window Manager, Web Audio Engine & Settings Sync
 */
import { reactive, watch, computed } from '../../vendor/vue.esm-browser.prod.js';
import { kvGet, kvSet, storeGetAll, storePut, storeDelete } from './db.js';
import { loadMusicPlaylist, loadLyrics } from '../data/music.js';
import { indexAt } from '../../../navigation/music-lyrics.js';
import homeConfig from '../../../home.config.js';
import { defaultPages, loadDirectory, migrateLegacyItems, syncDirectory, upgradeCountdownItems } from '../data/workspaces.js';
import {
  PRESET_WALLPAPERS,
  DEFAULT_WEATHER_CITIES,
  DEFAULT_MESSAGES,
  DEFAULT_EMAILS
} from '../data/defaults.js';

export const APP_META = {
  settings: { title: '设置', width: 780, height: 650, iconKey: 'settings' },
  music: { title: '音乐', width: 1020, height: 660, iconKey: 'music' },
  weather: { title: '天气', width: 820, height: 580, iconKey: 'weather' },
  clock: { title: '时钟', width: 760, height: 560, iconKey: 'clock' },
  notes: { title: '备忘录', width: 1000, height: 660, iconKey: 'notes' },
  recorder: { title: '录音机', width: 420, height: 640, iconKey: 'recorder' },
  browser: { title: '浏览器', width: 1020, height: 660, iconKey: 'browser' },
  camera: { title: '相机', width: 460, height: 660, iconKey: 'camera' },
  store: { title: '商店', width: 960, height: 650, iconKey: 'store' },
  countdown: { title: '时间倒计时', width: 880, height: 610, iconKey: 'countdown' },
  wallet: { title: '时间倒计时', width: 880, height: 610, iconKey: 'countdown' },
  contacts: { title: '联系人', width: 430, height: 650, iconKey: 'contacts' },
  files: { title: '访达 · 文件', width: 1020, height: 650, iconKey: 'files' },
  calendar: { title: '日历', width: 980, height: 650, iconKey: 'calendar' },
  wallpaper: { title: '壁纸中心', width: 920, height: 640, iconKey: 'wallpaper' },
  office: { title: 'Office 办公套件', width: 980, height: 650, iconKey: 'office' },
  mail: { title: '邮箱', width: 980, height: 620, iconKey: 'mail' },
  phone: { title: '电话', width: 410, height: 650, iconKey: 'phone' },
  maps: { title: '地图', width: 920, height: 630, iconKey: 'maps' },
  calculator: { title: '计算器', width: 370, height: 590, iconKey: 'calculator' },
  messages: { title: '信息', width: 880, height: 610, iconKey: 'messages' },
  ai: { title: 'AI 助手', width: 1040, height: 670, iconKey: 'ai' },
  photos: { title: '图片', width: 920, height: 630, iconKey: 'photos' },
  taskmgr: { title: '任务管理器', width: 640, height: 480, iconKey: 'settings' }
};

export const state = reactive({
  ready: false,
  now: new Date(),

  /* Workspace Pages & Desktop Modes */
  pages: defaultPages(),
  currentPageId: 'home',
  editJiggleMode: false,
  notesPrivacyMask: false,

  /* Settings & Visual Parameters */
  settings: {
    theme: 'dark',                // 'dark' | 'light'
    desktopMode: 'desktop',       // 'desktop' | 'tabs' | 'minimal'
    windowStyle: 'mac26',         // 'mac26' | 'mac27'
    liquidGlass: 'refractive',    // 'refractive' | 'standard'
    glassDisabled: false,
    colorMode: 'standard',        // 'standard' | 'vivid' | 'soft' | 'natural'
    fontStyle: 'system',          // 'system' | 'rounded' | 'serif' | 'mono'
    cursorStyle: 'mac',           // 'mac' | 'native'
    screenBrightness: 100,
    soundVolume: 80,
    eyeCare: false,
    wifiEnabled: true,
    bluetoothEnabled: false,
    showDock: true,
    dockMagnification: true,
    lockDesktop: false,
    autoFillGrid: true,
    iconBgEnabled: false,
    reduceMotion: false,
    genieDuration: 320,

    /* Fine-grained Liquid Glass Sliders (default values) */
    windowOpacity: 0.65,
    sidebarOpacity: 0.65,
    dialogOpacity: 0.9,
    menuOpacity: 0.65,
    dockOpacity: 0.5,
    windowBlur: 20,
    sidebarBlur: 40,
    dockBlur: 2,
    folderBlur: 3,
    searchBlur: 3,
    refractionStrength: 24,
    glassSaturation: 135,
    glassHighlight: 0.46,

    /* Wallpaper */
    wallpaperId: 'auto-scenery',
    customWallpaperUrl: '',
    wallpaperBlur: 0,
    wallpaperBrightness: 100,
    wallpaperAutoMinutes: Number(homeConfig.wallpaper?.intervalMinutes) || 10,
    wallpaperDefaultMigrated: true,

    /* Optional OpenAI-compatible AI Config */
    aiBaseUrl: '',
    aiApiKey: '',
    aiModel: 'Qwen2.5-7B 极高'
  },

  /* Local wallet */
  user: {
    username: '践行',
    balance: 128.50,
    points: 1560,
    transactions: []
  },

  /* Dynamic Island & Popovers */
  islandMode: 'collapsed',        // 'collapsed' | 'pages' | 'overview' | 'assistant'
  islandAssistantInput: '',
  islandAssistantReply: '',
  activeTopMenu: null,
  showControlCenter: false,
  showBatteryPopover: false,
  showAnnouncement: false,
  showOobeGuide: false,
  isScreenLocked: false,
  activeFolder: null,             // folder item currently popped open
  settingsInitialTab: 'about',
  filesInitialSection: 'disk',
  browserInitialUrl: '',

  /* Context Menu & Modals */
  contextMenu: {
    visible: false,
    x: 0,
    y: 0,
    targetType: 'desktop',        // 'desktop' | 'item'
    targetItem: null
  },
  addBookmarkModal: {
    visible: false,
    mode: 'bookmark',             // 'bookmark' | 'folder'
    title: '',
    url: 'https://',
    color1: '#3b82f6',
    color2: '#1d4ed8',
    glyph: ''
  },
  displayGridModal: false,

  /* Window Stack */
  windows: [],
  nextZIndex: 0,

  /* Music & Audio State */
  music: {
    tracks: [],
    currentIndex: 0,
    playing: false,
    currentTime: 0,
    likedIds: [],
    showDesktopLyrics: false
  },

  /* Weather */
  weather: {
    currentCity: '厦门',
    forecastMode: 'hourly',       // 'hourly' | 'daily'
    cities: JSON.parse(JSON.stringify(DEFAULT_WEATHER_CITIES))
  },

  /* Persistent App Collections */
  notes: [],
  todos: [],
  recordings: [],
  photos: [],
  files: [],
  trash: [],
  contacts: [],
  messages: JSON.parse(JSON.stringify(DEFAULT_MESSAGES)),
  emails: JSON.parse(JSON.stringify(DEFAULT_EMAILS)),
  alarms: [
    { id: 'al-1', time: '08:00', label: '晨间早起', enabled: true },
    { id: 'al-2', time: '14:00', label: '午休结束', enabled: false }
  ],
  stopwatch: {
    running: false,
    elapsedMs: 0,
    startedAt: 0,
    laps: []
  },
  timer: {
    running: false,
    totalSec: 300,
    remainSec: 300
  },

  /* Toast Notifications */
  toasts: [],

  /* Dynamic Auto-Updating Wallpaper Runtime */
  wallpaperRuntime: {
    blobUrls: { scenery: '', beauty: '' },
    loading: false,
    lastUpdatedAt: ''
  }
});

/* ==========================================================================
   Toast Helper
   ========================================================================== */
export function notify(title, message = '', type = 'info') {
  const id = 'toast-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
  state.toasts.push({ id, title, message, type });
  setTimeout(() => {
    const idx = state.toasts.findIndex((t) => t.id === id);
    if (idx !== -1) state.toasts.splice(idx, 1);
  }, 3400);
}

/* ==========================================================================
   CSS Variable Synchronizer
   ========================================================================== */
export function syncSettingsToDOM() {
  const s = state.settings;
  const html = document.documentElement;
  html.setAttribute('data-theme', s.theme);
  html.classList.toggle('dark', s.theme === 'dark');
  html.setAttribute('data-window-style', s.windowStyle);
  html.setAttribute('data-liquid-glass', s.liquidGlass);
  html.setAttribute('data-glass-disabled', String(s.glassDisabled));
  html.setAttribute('data-color-mode', s.colorMode);
  html.setAttribute('data-cursor', s.cursorStyle);
  html.setAttribute('data-reduce-motion', String(s.reduceMotion));

  const fontMap = {
    system: 'var(--font-family-system)',
    rounded: 'var(--font-family-rounded)',
    serif: 'var(--font-family-serif)',
    mono: 'var(--font-family-mono)'
  };
  const st = html.style;
  st.setProperty('--font-family-current', fontMap[s.fontStyle] || fontMap.system);
  st.setProperty('--window-opacity', s.windowOpacity);
  st.setProperty('--sidebar-opacity', s.sidebarOpacity);
  st.setProperty('--dialog-opacity', s.dialogOpacity);
  st.setProperty('--menu-opacity', s.menuOpacity);
  st.setProperty('--dock-opacity', s.dockOpacity);
  st.setProperty('--blur-window-radius', `${s.windowBlur}px`);
  st.setProperty('--blur-sidebar-radius', `${s.sidebarBlur}px`);
  st.setProperty('--blur-dock-radius', `${s.dockBlur}px`);
  st.setProperty('--blur-folders-radius', `${s.folderBlur}px`);
  st.setProperty('--blur-search-radius', `${s.searchBlur}px`);
  st.setProperty('--liquid-refraction-strength', s.refractionStrength);
  st.setProperty('--liquid-saturation', `${s.glassSaturation}%`);
  st.setProperty('--liquid-highlight-opacity', s.glassHighlight);
  st.setProperty('--window-genie-duration', `${s.genieDuration}ms`);
  st.setProperty('--wallpaper-blur', `${s.wallpaperBlur}px`);
  st.setProperty('--wallpaper-brightness', (s.wallpaperBrightness / 100).toFixed(2));
  st.setProperty('--screen-brightness', (s.screenBrightness / 100).toFixed(2));
  st.setProperty('--eyecare-opacity', s.eyeCare ? '0.18' : '0');

  const disp = document.getElementById('tabos-liquid-displacement');
  if (disp) disp.setAttribute('scale', String(Math.round(s.refractionStrength * 0.45)));
}

/* ==========================================================================
   Window Manager
   ========================================================================== */
export const activeWindow = computed(() => state.windows.reduce((top, win) =>
  !win.minimized && !win.minimizing && (!top || win.zIndex > top.zIndex) ? win : top, null));

export function openAddModal(mode) {
  state.contextMenu.visible = false;
  Object.assign(state.addBookmarkModal, { mode, title: '', url: 'https://', glyph: '', visible: true });
}

export function openApp(appId, options = {}) {
  if (appId === 'wallet') appId = 'countdown';
  state.activeTopMenu = null;
  state.contextMenu.visible = false;
  state.activeFolder = null;

  if (appId === 'lockscreen') {
    state.isScreenLocked = true;
    return;
  }

  if (options.settingsTab) state.settingsInitialTab = options.settingsTab;
  if (appId === 'files') state.filesInitialSection = options.filesSection || 'disk';
  if (options.url) state.browserInitialUrl = options.url;

  const existing = state.windows.find((w) => w.appId === appId);
  if (existing) {
    if (appId === 'files' || options.title) existing.title = options.title || APP_META.files.title;
    focusWindow(existing.id);
    return;
  }

  const meta = APP_META[appId] || { title: options.title || '应用', width: 860, height: 600, iconKey: 'browser' };
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = meta.width;
  const h = meta.height;
  const offset = (state.windows.length % 6) * 22;
  const x = Math.max(12, Math.round((vw - w) / 2 + offset));
  const y = Math.max(34, Math.round((vh - h) / 2 + offset - (state.settings.showDock ? 32 : -14)));

  const win = {
    id: 'win-' + appId + '-' + Date.now(),
    appId,
    title: options.title || meta.title,
    iconKey: meta.iconKey,
    x,
    y,
    w,
    h,
    maximized: false,
    minimized: false,
    minimizing: false,
    zIndex: ++state.nextZIndex
  };
  state.windows.push(win);
}

export function focusWindow(winId) {
  const win = state.windows.find((w) => w.id === winId);
  if (!win) return;
  clearTimeout(win.minimizeTimer);
  win.minimized = false;
  win.minimizing = false;
  if (activeWindow.value !== win) win.zIndex = ++state.nextZIndex;
}

export function closeWindow(winId) {
  const idx = state.windows.findIndex((w) => w.id === winId);
  if (idx !== -1) {
    clearTimeout(state.windows[idx].minimizeTimer);
    state.windows.splice(idx, 1);
  }
}

export function minimizeWindow(winId) {
  const win = state.windows.find((w) => w.id === winId);
  if (!win || win.minimizing || win.minimized) return;
  win.minimizing = true;
  win.minimizeTimer = setTimeout(() => {
    win.minimized = true;
    win.minimizing = false;
  }, state.settings.reduceMotion ? 10 : state.settings.genieDuration);
}

export function toggleMaximizeWindow(winId) {
  const win = state.windows.find((w) => w.id === winId);
  if (!win) return;
  // Maximization is a layout state. Keep the normal bounds through viewport changes.
  win.maximized = !win.maximized;
  focusWindow(winId);
}

export function handleDesktopItemClick(item) {
  if (state.editJiggleMode) return;
  if (item.kind === 'folder') {
    state.activeFolder = item;
    return;
  }
  if (item.kind === 'link' && item.url) {
    window.open(item.url, '_blank', 'noopener');
    return;
  }
  if (item.appId) {
    openApp(item.appId);
  }
}

/* ==========================================================================
   Shared jukebox and local audio files
   ========================================================================== */
let audioCtx = null;
let htmlAudio = null;

function ensureHtmlAudio() {
  if (htmlAudio) return htmlAudio;
  const audio = new Audio();
  audio.addEventListener('loadedmetadata', () => {
    const track = currentTrack();
    if (track?.audioUrl === audio.currentSrc && Number.isFinite(audio.duration)) {
      track.duration = audio.duration;
    }
  });
  audio.addEventListener('timeupdate', () => {
    if (audio.currentSrc === currentTrack()?.audioUrl) state.music.currentTime = audio.currentTime;
  });
  audio.addEventListener('pause', () => {
    if (audio.paused && !audio.ended) state.music.playing = false;
  });
  audio.addEventListener('ended', nextTrack);
  htmlAudio = audio;
  return audio;
}

export function currentTrack() {
  return state.music.tracks[state.music.currentIndex];
}

export function currentLyricLine() {
  const lines = currentTrack()?.lyrics;
  return lines?.length ? lines[indexAt(lines, state.music.currentTime)].text : '暂无歌词';
}

export function togglePlayMusic(forceState) {
  const target = typeof forceState === 'boolean' ? forceState : !state.music.playing;
  if (!target) {
    htmlAudio?.pause();
    state.music.playing = false;
    return;
  }

  const track = currentTrack();
  if (!track) {
    notify('暂无可播放歌曲', '请稍后再试，或导入本地歌曲');
    return;
  }
  const audio = ensureHtmlAudio();
  if (audio.src !== track.audioUrl || audio.error) audio.src = track.audioUrl;
  audio.volume = state.settings.soundVolume / 100;
  audio.currentTime = state.music.currentTime;
  state.music.playing = true;
  audio.play().catch(error => {
    if (track !== currentTrack() || error.name === 'AbortError') return;
    state.music.playing = false;
    notify('无法播放', track.title, 'warn');
  });
}

export function selectTrack(idx) {
  const count = state.music.tracks.length;
  if (!count) return;
  state.music.currentIndex = (idx + count) % count;
  state.music.currentTime = 0;
  togglePlayMusic(true);
}

export function nextTrack() {
  selectTrack(state.music.currentIndex + 1);
}

export function prevTrack() {
  selectTrack(state.music.currentIndex - 1);
}

export function seekMusic(sec) {
  state.music.currentTime = Math.max(0, sec);
  if (htmlAudio && htmlAudio.src === currentTrack()?.audioUrl) {
    htmlAudio.currentTime = state.music.currentTime;
  }
}

export function playDtmfTone(freq = 697) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime((state.settings.soundVolume / 100) * 0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.17);
  } catch {}
}

/* ==========================================================================
   Persistence & Initialization
   ========================================================================== */
let directory = new Map();
let knownSiteIds = new Set();

export async function savePages() {
  await kvSet('pages_v4', { pages: state.pages, siteIds: [...knownSiteIds] });
}

export async function resetDesktopPages() {
  state.pages = defaultPages();
  state.currentPageId = 'home';
  syncDirectory(state.pages, directory, new Set(), true);
  const restored = new Set(state.pages.flatMap(page => page.items.map(item => item.id)));
  state.trash = state.trash.filter(item => !restored.has(item.id));
  await Promise.all([savePages(), saveTrash()]);
}

async function loadDesktopPages() {
  const savedV4 = await kvGet('pages_v4');
  const saved = savedV4 || await kvGet('pages_v3');
  const trash = await kvGet('trash', []);
  const needsSectionOrder = !savedV4;
  if (saved?.pages?.length) {
    state.pages = saved.pages;
    knownSiteIds = new Set(saved.siteIds);
    state.trash = trash;
    let upgradedPages = false;
    for (const page of state.pages) {
      if (upgradeCountdownItems(page.items)) upgradedPages = true;
    }
    const upgradedTrash = upgradeCountdownItems(state.trash);
    if (upgradedPages) savePages().catch(() => {});
    if (upgradedTrash) saveTrash().catch(() => {});
  } else {
    const legacy = await kvGet('pages_v2', []);
    for (const page of state.pages) {
      const items = legacy.find(p => p.id === page.id)?.items;
      if (items) page.items = migrateLegacyItems(items, page.id);
    }
    state.trash = migrateLegacyItems(trash);
    if (trash.length) await saveTrash();
  }
  await loadDirectory(sites => {
    directory = sites;
    syncDirectory(state.pages, sites, knownSiteIds, needsSectionOrder);
    knownSiteIds = new Set(sites.keys());
    for (const item of state.trash) {
      if (sites.has(item.id)) Object.assign(item, sites.get(item.id));
    }
    if (needsSectionOrder) savePages().catch(() => {});
  }).catch(() => notify('网址库加载失败', '请刷新页面重试', 'warn'));
}

export async function saveTrash() {
  await kvSet('trash', state.trash);
}

export async function moveItemToTrash(item, pageId = state.currentPageId) {
  if (item.appId === 'settings') {
    notify('系统保护', '「设置」为核心系统应用，不可移入废纸篓', 'warn');
    return;
  }
  const page = state.pages.find((p) => p.id === pageId);
  if (!page) return;
  const idx = page.items.findIndex((i) => i.id === item.id);
  if (idx !== -1) {
    const [removed] = page.items.splice(idx, 1);
    state.trash.unshift({
      ...removed,
      deletedAt: new Date().toLocaleString('zh-CN'),
      originPageId: pageId
    });
    await savePages();
    await saveTrash();
    notify('已移入废纸篓', `「${removed.title}」可在 Dock 废纸篓中还原`);
  }
}

export async function restoreFromTrash(trashItem) {
  const idx = state.trash.findIndex((t) => t.id === trashItem.id);
  if (idx === -1) return;
  const [item] = state.trash.splice(idx, 1);
  const targetPage = state.pages.find((p) => p.id === item.originPageId) || state.pages[0];
  delete item.deletedAt;
  delete item.originPageId;
  if (!state.pages.some(page => page.items.some(tile => tile.id === item.id))) {
    targetPage.items.push(item);
  }
  await savePages();
  await saveTrash();
  notify('已还原项目', `「${item.title}」已放回 ${targetPage.name}`);
}

export async function initTabOSStore() {
  watch(currentTrack, loadLyrics);
  watch(() => state.settings.soundVolume, volume => {
    if (htmlAudio) htmlAudio.volume = volume / 100;
  });
  const playlist = loadMusicPlaylist()
    .then(tracks => state.music.tracks.push(...tracks))
    .catch(() => notify('唱片机歌单加载失败', '仍可导入本地歌曲', 'warn'));

  const savedSettings = await kvGet('settings_v2', null);
  if (savedSettings) {
    if (!savedSettings.wallpaperDefaultMigrated && !savedSettings.customWallpaperUrl && savedSettings.wallpaperId === 'vintage-poster') {
      savedSettings.wallpaperId = 'auto-scenery';
    }
    savedSettings.wallpaperDefaultMigrated = true;
    Object.assign(state.settings, savedSettings);
  }

  const desktop = loadDesktopPages();

  const savedUser = await kvGet('user', null);
  if (savedUser) {
    if (Number.isFinite(savedUser.balance)) state.user.balance = savedUser.balance;
    if (Number.isFinite(savedUser.points)) state.user.points = savedUser.points;
    if (Array.isArray(savedUser.transactions)) {
      state.user.transactions = savedUser.transactions.filter(tx => tx.title?.startsWith('兑换'));
    }
  }

  state.notes = (await storeGetAll('notes')).filter((n) => n.id !== 'note-welcome');

  state.todos = await storeGetAll('todos');
  state.contacts = await storeGetAll('contacts');
  const developer = state.contacts.find(c => c.id === 'ct-2' && c.name === '陈开发 (TabOS)');
  if (developer) developer.name = '陈开发 (Mac OS)';
  if (!state.contacts.length) {
    const seedContacts = [
      { id: 'ct-1', name: '林设计师', phone: '138-0592-8866', email: 'lin@design.studio', tag: '工作' },
      { id: 'ct-2', name: '陈开发 (Mac OS)', phone: '139-1024-2048', email: 'dev@25pan.local', tag: '星标' }
    ];
    state.contacts = seedContacts;
    for (const c of seedContacts) await storePut('contacts', c);
  }

  state.files = await storeGetAll('files');
  const manual = state.files.find(f => f.id === 'fl-1' && f.name === 'TabOS 系统架构说明.md');
  if (manual) manual.name = 'Mac OS 系统架构说明.md';
  if (!state.files.length) {
    const seedFiles = [
      { id: 'fl-1', name: 'Mac OS 系统架构说明.md', size: '4.2 KB', type: '文档', folder: 'disk', updatedAt: '2026-12-23 12:00', content: 'Vue 3 + IndexedDB + Apple Liquid Glass 桌面导航系统。' },
      { id: 'fl-2', name: '个人常用书签备份.json', size: '12.8 KB', type: '数据', folder: 'favorites', updatedAt: '2026-12-22 19:40', content: '{"version":"1.0.6"}' },
      { id: 'fl-3', name: '厦门环岛路风景.svg', size: '28.5 KB', type: '图片', folder: 'disk', updatedAt: '2026-12-20 16:15', content: '' }
    ];
    state.files = seedFiles;
    for (const f of seedFiles) await storePut('files', f);
  }

  state.photos = await storeGetAll('photos');
  if (!state.photos.length) {
    state.photos = PRESET_WALLPAPERS.slice(0, 6).map((wp, idx) => ({
      id: 'ph-seed-' + idx,
      title: wp.title,
      url: wp.url,
      fallbackUrl: wp.fallbackUrl,
      album: idx < 3 ? '收藏' : '相机胶卷',
      date: '2026-12-23'
    }));
  }

  state.recordings = await storeGetAll('recordings');

  await Promise.all([desktop, playlist]);
  syncSettingsToDOM();
  state.ready = true;

  /* Live Clock, Stopwatch & Countdown Timer Tick */
  setInterval(() => {
    state.now = new Date();
    if (state.stopwatch.running) {
      state.stopwatch.elapsedMs = Date.now() - state.stopwatch.startedAt;
    }
    if (state.timer.running && state.timer.remainSec > 0) {
      state.timer.remainSec--;
      if (state.timer.remainSec === 0) {
        state.timer.running = false;
        playDtmfTone(880);
        setTimeout(() => playDtmfTone(1046), 200);
        notify('计时器结束', '设定的倒计时已到时！', 'success');
      }
    }
  }, 1000);

  /* Auto-persist settings & user changes */
  watch(() => state.settings, (val) => {
    syncSettingsToDOM();
    kvSet('settings_v2', val);
  }, { deep: true });

  watch(() => state.user, (val) => {
    kvSet('user', val);
  }, { deep: true });

  /* Optional live weather refresh for Xiamen / current city via Open-Meteo (non-blocking) */
  refreshLiveWeather().catch(() => {});

  /* Mount auto-updating dynamic wallpaper scheduler */
  setupAutoWallpaperRotation();
}

export function resolveWallpaperEndpoint() {
  return String(homeConfig.wallpaper?.endpoint || '').trim().replace(/\/+$/, '');
}

export function isAutoApiWallpaper(wallpaperId = state.settings.wallpaperId) {
  if (state.settings.customWallpaperUrl) return false;
  const wp = PRESET_WALLPAPERS.find((w) => w.id === wallpaperId);
  return wp?.type === 'auto-api' ? wp : null;
}

export async function refreshAutoWallpaper(feedKey, { silent = true } = {}) {
  const activeAuto = isAutoApiWallpaper();
  const key = feedKey || activeAuto?.feedKey;
  if (!key) return false;

  const endpoint = resolveWallpaperEndpoint();
  if (!endpoint) {
    if (!silent) {
      notify('待接入壁纸服务', '部署 backend/wallpaper 后填入 home.config.js 即可自动拉取高清壁纸');
    }
    return false;
  }

  const targetUrl = `${endpoint}/${encodeURIComponent(key)}?t=${Date.now()}`;
  state.wallpaperRuntime.loading = true;
  try {
    const res = await fetch(targetUrl, { cache: 'no-store' });
    if (!res.ok) throw new Error('status ' + res.status);
    const ct = (res.headers.get('Content-Type') || '').toLowerCase();
    if (!ct.startsWith('image/') && !ct.includes('octet-stream')) throw new Error('not image');
    const blob = await res.blob();
    if (!blob.size) throw new Error('empty');
    const nextUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.src = nextUrl;
    await img.decode().catch(() => {});

    const prevUrl = state.wallpaperRuntime.blobUrls[key];
    state.wallpaperRuntime.blobUrls[key] = nextUrl;
    state.wallpaperRuntime.lastUpdatedAt = new Date().toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    if (prevUrl && prevUrl.startsWith('blob:')) {
      setTimeout(() => URL.revokeObjectURL(prevUrl), 800);
    }
    if (!silent) {
      notify('壁纸已更新', key === 'beauty' ? '已切换新一张美女壁纸' : '已切换新一张风景壁纸');
    }
    return true;
  } catch {
    if (!silent) {
      notify('壁纸刷新失败', '当前暂无法连接壁纸节点，已保持现有壁纸', 'warn');
    }
    return false;
  } finally {
    state.wallpaperRuntime.loading = false;
  }
}

let wallpaperTimer = null;
let lastWallpaperRefreshMs = 0;

function setupAutoWallpaperRotation() {
  function scheduleNext() {
    clearInterval(wallpaperTimer);
    wallpaperTimer = null;
    const autoWp = isAutoApiWallpaper();
    const mins = Number(state.settings.wallpaperAutoMinutes) || 0;
    if (!autoWp || mins <= 0 || !resolveWallpaperEndpoint()) return;
    const intervalMs = mins * 60_000;
    wallpaperTimer = setInterval(() => {
      if (document.hidden || state.wallpaperRuntime.loading) return;
      const cur = isAutoApiWallpaper();
      if (cur) {
        lastWallpaperRefreshMs = Date.now();
        refreshAutoWallpaper(cur.feedKey, { silent: true }).catch(() => {});
      }
    }, intervalMs);
  }

  watch(
    () => [state.settings.wallpaperId, state.settings.customWallpaperUrl],
    () => {
      const cur = isAutoApiWallpaper();
      if (cur && resolveWallpaperEndpoint()) {
        lastWallpaperRefreshMs = Date.now();
        refreshAutoWallpaper(cur.feedKey, { silent: true }).catch(() => {});
      }
      scheduleNext();
    },
    { immediate: true }
  );

  watch(() => state.settings.wallpaperAutoMinutes, scheduleNext);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    const cur = isAutoApiWallpaper();
    const mins = Number(state.settings.wallpaperAutoMinutes) || 0;
    if (cur && mins > 0 && resolveWallpaperEndpoint() && Date.now() - lastWallpaperRefreshMs >= mins * 60_000) {
      lastWallpaperRefreshMs = Date.now();
      refreshAutoWallpaper(cur.feedKey, { silent: true }).catch(() => {});
    }
  });
}

export async function refreshLiveWeather() {
  const cur = state.weather.cities[state.weather.currentCity];
  if (!cur) return;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${cur.lat}&longitude=${cur.lng}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) return;
  const data = await res.json();
  if (data && data.current) {
    cur.temp = Math.round(data.current.temperature_2m);
    cur.feelsLike = Math.round(data.current.apparent_temperature);
  }
}

export async function persistNote(note) {
  await storePut('notes', note);
}
export async function removeNote(id) {
  await storeDelete('notes', id);
}
export async function persistTodo(todo) {
  await storePut('todos', todo);
}
export async function removeTodo(id) {
  await storeDelete('todos', id);
}
