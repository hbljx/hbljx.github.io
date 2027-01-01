/**
 * Mac OS Central Reactive Store, Window Manager, Web Audio Engine & Settings Sync
 */
import { reactive, ref, watch, computed } from '../../vendor/vue.esm-browser.prod.js';
import { kvGet, kvSet, storeGetAll, storePut, storeDelete, readBootSnapshot } from './db.js';
import { createMusicPlayer, musicState } from './music-player.js';
import { loadWallpaper, releaseRetainedWallpaper } from '../data/wallpapers.js';
import { retireHolidayNote } from '../data/holidays.js';
import homeConfig from '../../../home.config.js';
import { checkStocksSchedule, initStocksStore, setStocksSuspended, stocksState } from './stocks.js';
import { addDateWidgets, addPixelShortcut, addStocksWidget, defaultPages, loadDirectory, migrateLegacyItems, syncDirectory, upgradeDesktopItems, upgradeWorkspacePages } from '../data/workspaces.js';
import {
  PRESET_WALLPAPERS,
  DIRECTORY_WORKSPACES,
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
  events: { title: '倒计时', width: 840, height: 610, iconKey: 'countdown' },
  countdown: { title: '时间倒计时', width: 880, height: 610, iconKey: 'countdown' },
  wallet: { title: '时间倒计时', width: 880, height: 610, iconKey: 'countdown' },
  contacts: { title: '联系人', width: 430, height: 650, iconKey: 'contacts' },
  files: { title: '访达 · 文件', width: 1020, height: 650, iconKey: 'files' },
  calendar: { title: '日历', width: 980, height: 650, iconKey: 'calendar' },
  stocks: { title: '股市', width: 900, height: 600, iconKey: 'stocks' },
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
  homePane: 'widgets',
  editJiggleMode: false,
  notesPrivacyMask: false,
  calculatorDisplay: '0',

  // Browser state is transient. Keep system preferences out of saved settings.
  networkOnline: typeof navigator === 'undefined' || navigator.onLine !== false,
  isMobile: typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches,
  appearance: { dark: false, reducedTransparency: false, reducedMotion: false, increasedContrast: false },

  /* Settings & Visual Parameters */
  settings: {
    theme: 'auto',                // 'auto' | 'dark' | 'light'
    classicHome: true,            // Full desktop with apps and widgets
    desktopLyricsPosition: 'island',
    desktopMode: 'desktop',       // 'desktop' | 'tabs' | 'minimal'
    subpageLayout: 'glass',       // 'glass' | 'wide' for all directory navigation
    subpageLayoutMigrated: true,
    hourCycle: 24,
    clockStyle: 'system',
    windowStyle: 'mac27',         // 'mac26' | 'mac27'
    liquidGlass: 'refractive',    // 'refractive' | 'standard'
    glassTint: 25,                // 0 (clear) to 100 (fully tinted)
    glassDisabled: false,
    highContrast: false,
    colorMode: 'standard',        // 'standard' | 'vivid' | 'soft' | 'natural'
    fontStyle: 'system',          // 'system' | 'rounded' | 'serif' | 'mono'
    cursorStyle: 'mac',           // 'mac' | 'native'
    screenBrightness: 100,
    soundVolume: 80,
    eyeCare: false,
    showDock: true,
    dockMagnification: true,
    lockDesktop: false,
    autoFillGrid: true,
    iconBgEnabled: false,
    reduceMotion: false,
    genieDuration: 320,

    /* Fine-grained Liquid Glass Sliders (default values) */
    windowOpacity: 0.68,
    sidebarOpacity: 0.62,
    dialogOpacity: 0.88,
    menuOpacity: 0.72,
    dockOpacity: 0.52,
    windowBlur: 26,
    sidebarBlur: 42,
    dockBlur: 18,
    folderBlur: 14,
    searchBlur: 18,
    refractionStrength: 24,
    glassSaturation: 155,
    glassHighlight: 0.54,
    glassV27Migrated: true,

    /* Wallpaper */
    wallpaperId: 'auto-scenery',
    customWallpaperUrl: '',
    wallpaperBlur: 0,
    wallpaperBrightness: 100,
    wallpaperAutoMinutes: Number(homeConfig.wallpaper?.intervalMinutes) || 10,
    wallpaperDefaultMigrated: true,

    /* Optional OpenAI-compatible AI Config */
    aiChannels: {},
    aiProvider: ''
  },

  /* Local wallet */
  user: {
    username: '践行',
    balance: 128.50,
    points: 1560,
    transactions: []
  },

  /* Dynamic Island & Popovers */
  islandMode: 'collapsed',        // 'collapsed' | 'overview' | 'assistant'
  islandAssistantInput: '',
  islandAssistantReply: '',
  activeTopMenu: null,
  showControlCenter: false,
  showAnnouncement: false,
  showOobeGuide: false,
  isScreenLocked: false,
  activeFolder: null,             // folder item currently popped open
  settingsInitialTab: 'display',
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
    url: 'https://'
  },
  displayGridModal: false,
  syncModalVisible: false,
  eventsSelection: { index: 0, createNew: false, seq: 0 },

  /* Window Stack */
  windows: [],
  nextZIndex: 0,

  /* Music & Audio State */
  music: musicState(),

  /* Weather */
  weather: {
    currentCity: '厦门',
    forecastMode: 'hourly',       // 'hourly' | 'daily'
    cities: Object.fromEntries(DEFAULT_WEATHER_CITIES.map(city => [city.city, { ...city }]))
  },

  /* Persistent App Collections (lazy-populated on app open) */
  notes: [],
  countdownEvents: null,
  todos: [],
  recordings: [],
  photos: [],
  files: [],
  trash: [],
  contacts: [],
  messages: [],
  aiSessionKeys: new Map(), // Never include credentials in persisted settings.
  emails: [],
  mailFolders: [],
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
    source: '',
    loading: false,
    lastUpdatedAt: ''
  }
});

/* ==========================================================================
   Toast Helper
   ========================================================================== */
export function notify(title, message = '', type = 'info', action = null) {
  const id = 'toast-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
  state.toasts.push({ id, title, message, type, action });
  setTimeout(() => {
    const idx = state.toasts.findIndex((t) => t.id === id);
    if (idx !== -1) state.toasts.splice(idx, 1);
  }, action ? 10000 : 3400);
}

/* ==========================================================================
   CSS Variable Synchronizer
   ========================================================================== */
let preferences;
let parentDarkQuery;

function watchSystemPreferences() {
  preferences = {
    dark: window.matchMedia('(prefers-color-scheme: dark)'),
    mobile: window.matchMedia('(max-width: 760px)'),
    reducedTransparency: window.matchMedia('(prefers-reduced-transparency: reduce)'),
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)'),
    increasedContrast: window.matchMedia('(prefers-contrast: more)')
  };
  try {
    if (window.parent && window.parent !== window && window.parent.location.origin === window.location.origin) {
      parentDarkQuery = window.parent.matchMedia('(prefers-color-scheme: dark)');
      parentDarkQuery.addEventListener('change', syncSettingsToDOM);
    }
  } catch {}
  const updateNetwork = () => { state.networkOnline = navigator.onLine !== false; };
  window.addEventListener('online', updateNetwork);
  window.addEventListener('offline', updateNetwork);
  for (const query of Object.values(preferences)) {
    query.addEventListener('change', syncSettingsToDOM);
  }
  syncSettingsToDOM();
}

// A small reusable RG map for each shape, built once. Red/green encode the
// horizontal/vertical normal of a rounded rectangle. A flat interior samples
// the original pixel. Only an eight-pixel perimeter bends the background.
function installGlassMaps() {
  // WebKit parses url() but only its native blur reliably filters the backdrop.
  if (!CSS.supports('backdrop-filter', 'url("#tabos-liquid-bar")') ||
      CSS.supports('-webkit-backdrop-filter', 'blur(1px)')) return;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  for (const [name, width, height, radius] of [
    ['square', 144, 110, 19], ['bar', 448, 78, 23], ['search', 560, 50, 25]
  ]) {
    const source = document.querySelector(`#tabos-liquid-${name} feImage`);
    if (!source) continue;
    canvas.width = width;
    canvas.height = height;
    const pixels = ctx.createImageData(width, height);
    const data = pixels.data;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const nx = Math.max(radius - x - .5, 0) - Math.max(x + .5 - width + radius, 0);
        const ny = Math.max(radius - y - .5, 0) - Math.max(y + .5 - height + radius, 0);
        const distance = Math.hypot(nx, ny);
        const t = Math.max(0, Math.min(1, (radius - distance) / 8));
        const bend = 124 * (1 - t) ** 2 / (distance || 1);
        const i = 4 * (y * width + x);
        data[i] = 128 + nx * bend;
        data[i + 1] = 128 + ny * bend;
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    source.setAttribute('href', canvas.toDataURL());
  }
  document.documentElement.dataset.glassMaps = 'ready';
}

export function syncSettingsToDOM() {
  const s = state.settings;
  const html = document.documentElement;
  const appearance = state.appearance;
  const prefersDark = parentDarkQuery ? parentDarkQuery.matches : preferences.dark.matches;
  state.isMobile = preferences.mobile.matches;
  appearance.dark = s.theme === 'auto' ? prefersDark : s.theme === 'dark';
  appearance.reducedTransparency = preferences.reducedTransparency.matches;
  appearance.reducedMotion = preferences.reducedMotion.matches;
  appearance.increasedContrast = preferences.increasedContrast.matches;
  const opaque = s.glassDisabled || appearance.reducedTransparency;
  const highContrast = s.highContrast || appearance.increasedContrast;
  const refractive = !opaque && s.liquidGlass === 'refractive';
  html.setAttribute('data-theme', appearance.dark ? 'dark' : 'light');
  html.classList.toggle('dark', appearance.dark);
  html.setAttribute('data-device', state.isMobile ? 'ios' : 'mac');
  html.removeAttribute('data-os-version');
  html.setAttribute('data-window-style', s.windowStyle);
  html.setAttribute('data-liquid-glass', refractive ? 'refractive' : 'standard');
  html.setAttribute('data-glass-disabled', String(opaque));
  html.setAttribute('data-high-contrast', String(highContrast));
  html.setAttribute('data-color-mode', s.colorMode);
  html.setAttribute('data-cursor', s.cursorStyle);
  html.setAttribute('data-reduce-motion', String(s.reduceMotion || appearance.reducedMotion));

  const fontMap = {
    system: 'var(--font-family-system)',
    rounded: 'var(--font-family-rounded)',
    serif: 'var(--font-family-serif)',
    mono: 'var(--font-family-mono)'
  };
  const st = html.style;
  st.setProperty('--font-family-current', fontMap[s.fontStyle] || fontMap.system);
  // Preserve per-surface opacity controls. Adjusting tint never overwrites them.
  const tint = highContrast ? 1 : Math.max(0, Math.min(1, s.glassTint / 100));
  st.setProperty('--glass-tint', tint);
  const alpha = value => tint < .25 ? value * (.88 + .48 * tint)
    : value + (1 - value) * (tint - .25) * 1.1;
  st.setProperty('--window-opacity', alpha(s.windowOpacity));
  st.setProperty('--sidebar-opacity', alpha(s.sidebarOpacity));
  st.setProperty('--dialog-opacity', alpha(s.dialogOpacity));
  st.setProperty('--menu-opacity', alpha(s.menuOpacity));
  st.setProperty('--dock-opacity', alpha(s.dockOpacity));
  st.setProperty('--blur-window-radius', `${s.windowBlur}px`);
  st.setProperty('--blur-sidebar-radius', `${s.sidebarBlur}px`);
  st.setProperty('--blur-dock-radius', `${s.dockBlur}px`);
  st.setProperty('--blur-folders-radius', `${s.folderBlur}px`);
  st.setProperty('--blur-search-radius', `${s.searchBlur}px`);
  st.setProperty('--liquid-refraction-strength', s.refractionStrength);
  st.setProperty('--liquid-saturation', `${s.glassSaturation}%`);
  st.setProperty('--liquid-highlight-opacity', refractive ? s.glassHighlight : 0);
  st.setProperty('--window-genie-duration', `${s.genieDuration}ms`);
  st.setProperty('--wallpaper-blur', `${s.wallpaperBlur}px`);
  st.setProperty('--wallpaper-brightness', (s.wallpaperBrightness / 100).toFixed(2));
  st.setProperty('--screen-brightness', (s.screenBrightness / 100).toFixed(2));
  st.setProperty('--eyecare-opacity', s.eyeCare ? '0.18' : '0');

  const scale = refractive ? (s.refractionStrength * 0.4).toFixed(1) : '0';
  for (const map of document.querySelectorAll('.web-liquid-glass-definitions feDisplacementMap')) {
    if (map.getAttribute('scale') !== scale) map.setAttribute('scale', scale);
  }
}

/* ==========================================================================
   Window Manager
   ========================================================================== */
export const activeWindow = computed(() => state.windows.reduce((top, win) =>
  !win.minimized && !win.minimizing && (!top || win.zIndex > top.zIndex) ? win : top, null));

export function openAddModal(mode) {
  state.contextMenu.visible = false;
  Object.assign(state.addBookmarkModal, { mode, edit:null, title: '', url: 'https://', visible: true });
}

export function openSyncModal() {
  state.activeTopMenu = null;
  state.contextMenu.visible = false;
  state.showControlCenter = false;
  state.islandMode = 'collapsed';
  const existing = state.windows.find((w) => w.appId === 'settings' && !w.minimized);
  if (existing && state.settingsInitialTab === 'backup') {
    focusWindow(existing.id);
    return;
  }
  state.syncModalVisible = true;
}

export function switchSiteStyle(targetStyle) {
  try {
    if (window.parent !== window) {
      if (typeof window.parent.__liSwitchSiteStyle === 'function') {
        window.parent.__liSwitchSiteStyle(targetStyle);
      } else {
        window.parent.postMessage({ type: 'li-switch-style', style: targetStyle }, window.location.origin);
      }
      return;
    }
  } catch {}
  const url = new URL('../', window.location.href);
  url.searchParams.set('style', targetStyle);
  window.location.href = url.href;
}

export function openApp(appId, options = {}) {
  if (appId === 'wallet') appId = 'countdown';
  state.activeTopMenu = null;
  state.contextMenu.visible = false;
  state.activeFolder = null;

  if (appId === 'pixel-nav') return switchSiteStyle('craft');
  if (appId === 'events') {
    if (options.createNew || options.eventIndex != null || !state.windows.some((w) => w.appId === 'events')) {
      state.eventsSelection = { index: options.eventIndex ?? 0, createNew: !!options.createNew, seq: state.eventsSelection.seq + 1 };
    }
  }
  if (appId === 'lockscreen') {
    state.isScreenLocked = true;
    return;
  }

  if (options.settingsTab) state.settingsInitialTab = options.settingsTab;
  if (appId === 'files') state.filesInitialSection = options.filesSection || 'disk';
  if (appId === 'weather') refreshLiveWeather();
  if (appId === 'stocks' && options.symbolId) stocksState.selectedId = options.symbolId;
  if (options.url) state.browserInitialUrl = options.url;
  ensureAppStoreLoaded(appId);
  if (appId === 'clock' || appId === 'countdown' || appId === 'events') {
    state.now = new Date();
    syncClockScheduler();
  }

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
  if (win.appId === 'music') state.music.mini = false;
  if (win.appId === 'weather' && (win.minimized || win.minimizing)) refreshLiveWeather();
  clearTimeout(win.minimizeTimer);
  win.minimized = false;
  win.minimizing = false;
  if (activeWindow.value !== win) win.zIndex = ++state.nextZIndex;
  if (win.appId === 'clock' || win.appId === 'countdown' || win.appId === 'events') {
    state.now = new Date();
    syncClockScheduler();
  }
}

export function closeWindow(winId) {
  const idx = state.windows.findIndex((w) => w.id === winId);
  if (idx !== -1) {
    clearTimeout(state.windows[idx].minimizeTimer);
    state.windows.splice(idx, 1);
    syncClockScheduler();
  }
}

export function minimizeWindow(winId) {
  const win = state.windows.find((w) => w.id === winId);
  if (!win || win.minimizing || win.minimized) return;
  win.minimizing = true;
  win.minimizeTimer = setTimeout(() => {
    win.minimized = true;
    win.minimizing = false;
    syncClockScheduler();
  }, (state.settings.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ? 10 : state.settings.genieDuration);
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

export const {
  initMusic, currentTrack, currentLyricLine, togglePlayMusic, selectTrack, playList,
  playOnlineTrack, playOnlineList, queueTrack, playQueueIndex, nextTrack, prevTrack, seekMusic, toggleLikeId,
  toggleShuffleMusic, cycleRepeat, setSleepTimer, toggleMute, importMusic, saveLocalTrack, removeLocalTrack
} = createMusicPlayer(state, notify);

// The island and the three floating placements always follow the same transport.
export const desktopLyricsPosition = computed(() =>
  state.music.playing && currentTrack() && !state.isScreenLocked ? state.settings.desktopLyricsPosition : 'off');
export const desktopLyric = computed(() => {
  const track = currentTrack();
  return (track?.lyrics?.length && currentLyricLine().trim()) || track?.title || '正在播放';
});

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
const desktopRevision = 6;

export async function savePages() {
  await kvSet('pages_v4', { pages: state.pages, siteIds: [...knownSiteIds], desktopRevision });
}

export async function resetDesktopPages() {
  state.pages = defaultPages();
  state.currentPageId = 'home';
  // Optional arrays override the built-in shortcuts, widgets and Dock pins.
  // Removing them restores future defaults, unlike persisting an empty array.
  for (const key of ['homeShortcuts', 'homeWidgets', 'dockBookmarks', 'previousDesktopMode', 'homePreset', 'personalWidgets']) {
    delete state.settings[key];
  }
  state.settings.classicHome = true;
  state.settings.desktopMode = 'desktop';
  state.editJiggleMode = false;
  syncDirectory(state.pages, directory, new Set(), true);
  const restored = new Set(state.pages.flatMap(page => page.items.map(item => item.id)));
  state.trash = state.trash.filter(item => !restored.has(item.id));
  await Promise.all([savePages(), saveTrash(), kvSet('settings_v2', state.settings)]);
}

async function loadDesktopPages(bootKv, directoryPromise) {
  const savedV4 = bootKv ? bootKv.pages_v4 : await kvGet('pages_v4');
  const saved = savedV4 || (bootKv ? bootKv.pages_v3 : await kvGet('pages_v3'));
  const trash = (bootKv && bootKv.trash !== undefined) ? (bootKv.trash || []) : await kvGet('trash', []);
  let needsSectionOrder = !savedV4;
  let upgradedPages = false;
  if (saved?.pages?.length) {
    upgradedPages = (saved.desktopRevision || 0) < desktopRevision;
    state.pages = upgradedPages ? upgradeWorkspacePages(saved.pages) : saved.pages;
    knownSiteIds = new Set(saved.siteIds);
    state.trash = trash;
    for (const page of state.pages) {
      if (page.id === 'community' && page.name === '公益社工') {
        page.name = DIRECTORY_WORKSPACES.community.name;
        upgradedPages = true;
      }
      if ((saved.desktopRevision || 0) < 5 && page.id === 'home') {
        const before = page.items.length;
        page.items = page.items.filter(item => item.id !== 'f-misc');
        if (page.items.length !== before) upgradedPages = true;
      }
      if (upgradeDesktopItems(page.items)) upgradedPages = true;
    }
    const upgradedTrash = upgradeDesktopItems(state.trash);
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
  if (!saved?.desktopRevision) {
    addPixelShortcut(state.pages, state.trash);
    upgradedPages = true;
  }
  if ((saved?.desktopRevision || 0) < 3) {
    addDateWidgets(state.pages, state.trash, saved?.desktopRevision);
    upgradedPages = true;
  }
  if ((saved?.desktopRevision || 0) < 6) {
    if (addStocksWidget(state.pages, state.trash)) upgradedPages = true;
  }
  await directoryPromise.then(applySites => {
    applySites(sites => {
      directory = sites;
      syncDirectory(state.pages, sites, knownSiteIds, needsSectionOrder);
      knownSiteIds = new Set(sites.keys());
      let movedTrash = false;
      for (const item of state.trash) {
        const site = sites.get(item.id);
        if (!site || item.userEdited) continue;
        if (item.originPageId === item.pageId && item.pageId !== site.pageId) {
          item.originPageId = site.pageId;
          movedTrash = true;
        }
        Object.assign(item, site);
      }
      if (movedTrash) saveTrash().catch(() => {});
      if (needsSectionOrder || upgradedPages) {
        savePages().catch(() => {});
        needsSectionOrder = upgradedPages = false;
      }
    });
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
      trashedAt: Date.now(),
      deletedAt: new Date().toLocaleString('zh-CN'),
      originPageId: pageId,
      originIndex: idx
    });
    await savePages();
    await saveTrash();
    notify('已移入废纸篓', removed.title, 'info', {
      label: '撤销',
      run: () => restoreFromTrash(removed)
    });
  }
}

export async function restoreFromTrash(trashItem) {
  const idx = state.trash.findIndex((t) => t.id === trashItem.id);
  if (idx === -1) return;
  const [item] = state.trash.splice(idx, 1);
  const targetPage = state.pages.find((p) => p.id === item.originPageId) || state.pages[0];
  const index = Number.isInteger(item.originIndex) ? Math.max(0, item.originIndex) : targetPage.items.length;
  const folder = item.originFolderId && state.pages.flatMap(p=>p.items).find(f=>f.id===item.originFolderId && f.kind==='folder');
  if (folder) folder.children ||= [];
  delete item.originFolderId;
  delete item.trashedAt;
  delete item.deletedAt;
  delete item.originPageId;
  delete item.originIndex;
  if (!state.pages.some(page => page.items.some(tile => tile.id === item.id))) {
    (folder?.children || targetPage.items).splice(index, 0, item);
  }
  await savePages();
  await saveTrash();
  notify('已还原项目', `「${item.title}」已放回 ${folder?.title || targetPage.name}`);
}

const loadedAppStores = new Set();

export async function ensureAppStoreLoaded(appId) {
  if (appId === 'messages' && !loadedAppStores.has('messages')) {
    loadedAppStores.add('messages');
    if (!state.messages.length) {
      state.messages = DEFAULT_MESSAGES.map(conv => ({
        ...conv,
        messages: conv.messages.map(m => ({ ...m }))
      }));
    }
  } else if (appId === 'contacts' && !loadedAppStores.has('contacts')) {
    loadedAppStores.add('contacts');
    const contacts = await storeGetAll('contacts');
    const isDemo = c => c.id === 'ct-1' || c.id === 'ct-2';
    state.contacts = contacts.filter(c => !isDemo(c));
    const demos = contacts.filter(isDemo);
    if (demos.length) Promise.all(demos.map(c => storeDelete('contacts', c.id))).catch(() => {});
  } else if (appId === 'files' && !loadedAppStores.has('files')) {
    loadedAppStores.add('files');
    const files = await storeGetAll('files');
    const manual = files.find(f => f.id === 'fl-1' && f.name === 'TabOS 系统架构说明.md');
    if (manual) manual.name = 'Mac OS 系统架构说明.md';
    const initialized=await kvGet('files_initialized',false);
    if (!files.length && !initialized && !state.trash.some(t=>t.kind==='file')) {
      const seedFiles = [
        { id: 'fl-1', name: 'Mac OS 系统架构说明.md', size: '4.2 KB', type: '文档', folder: 'disk', updatedAt: '2026-12-25 09:00', content: 'Vue 3 + IndexedDB + Apple Liquid Glass 液态玻璃导航系统。' },
        { id: 'fl-2', name: '个人常用书签备份.json', size: '12.8 KB', type: '数据', folder: 'favorites', updatedAt: '2026-12-25 09:00', content: '{"version":"1.0"}' },
        { id: 'fl-3', name: '厦门环岛路风景.svg', size: '28.5 KB', type: '图片', folder: 'disk', updatedAt: '2026-12-20 16:15', content: '' }
      ];
      state.files = seedFiles;
      for (const f of seedFiles) storePut('files', f).catch(() => {});
    } else {
      state.files = files;
    }
    if (!initialized) await kvSet('files_initialized',true);
  } else if ((appId === 'photos' || appId === 'camera') && !loadedAppStores.has('photos')) {
    loadedAppStores.add('photos');
    const photos = await storeGetAll('photos');
    {
      const seeds = PRESET_WALLPAPERS.slice(0, 6).map((wp, idx) => ({
        id: 'ph-seed-' + idx,
        title: wp.title,
        url: wp.url,
        fallbackUrl: wp.fallbackUrl,
        album: idx < 3 ? '收藏' : '相机胶卷',
        date: '2026-12-23'
      }));
      state.photos = [...photos, ...seeds.filter(s=>!photos.some(p=>p.id===s.id))];
    }
  } else if (appId === 'recorder' && !loadedAppStores.has('recordings')) {
    loadedAppStores.add('recordings');
    state.recordings = (await storeGetAll('recordings')).sort((a,b)=>b.id.localeCompare(a.id))
      .map(row=>({...row,audioUrl:row.blob ? URL.createObjectURL(row.blob) : ''}));
  }
}

let clockInterval = null;
let desktopSuspended = false;
// Keep second-level updates local to live activities. The rest of the desktop
// can continue to depend on state.now at minute resolution.
export const desktopTick = ref(0);

export function syncClockHandsToDOM(d = new Date()) {
  const root = document.querySelector('.tabos-root');
  if (!root) return;
  const minutes = d.getMinutes() + d.getSeconds() / 60;
  root.style.setProperty('--clock-hour', ((d.getHours() % 12 + minutes / 60) * 30).toFixed(2) + 'deg');
  root.style.setProperty('--clock-minute', (minutes * 6).toFixed(2) + 'deg');
  root.style.setProperty('--clock-second', (d.getSeconds() * 6) + 'deg');
}

function needsSecondReactivity() {
  if (state.isScreenLocked) return true;
  return state.windows.some(w => !w.minimized && (w.appId === 'clock' || w.appId === 'countdown' || w.appId === 'events'));
}

function onClockTick() {
  const now = new Date();
  const visible = !desktopSuspended && !document.hidden;
  if (visible && !state.isScreenLocked) desktopTick.value = now.getTime();
  if (visible && document.querySelector('.wc-second')) {
    syncClockHandsToDOM(now);
  }
  if (visible && (
    needsSecondReactivity() ||
    now.getMinutes() !== state.now.getMinutes() ||
    now.getDate() !== state.now.getDate()
  )) {
    state.now = now;
  }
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
      syncClockScheduler();
    }
  }
}

export function syncClockScheduler() {
  const shouldRun = (!desktopSuspended && !document.hidden) || state.timer.running || state.stopwatch.running;
  if (shouldRun && !clockInterval) {
    clockInterval = setInterval(onClockTick, 1000);
  } else if (!shouldRun && clockInterval) {
    clearInterval(clockInterval);
    clockInterval = null;
  }
}

export function setDesktopSuspended(suspended) {
  desktopSuspended = !!suspended;
  setStocksSuspended(desktopSuspended);
  if (!desktopSuspended && !document.hidden) {
    const now = new Date();
    state.now = now;
    syncClockHandsToDOM(now);
  }
  syncClockScheduler();
}

export async function initTabOSStore() {
  // Start network fetches and batched IndexedDB read concurrently at t=0.
  const directoryPromise = new Promise((resolve, reject) => {
    let latestSites = null;
    let listener = null;
    loadDirectory(sites => {
      latestSites = sites;
      if (listener) listener(sites);
    }).then(() => {
      resolve(cb => {
        listener = cb;
        if (latestSites) cb(latestSites);
      });
    }, reject);
  });

  const snapshotPromise = readBootSnapshot();
  initMusic().catch(() => notify('音乐资料库加载失败', '仍可导入本地歌曲', 'warn'));

  watchSystemPreferences();
  // A browser may expose SVG filters while disallowing canvas readback.
  // Native blur and CSS edge lighting still work without a displacement map.
  try { installGlassMaps(); } catch {}
  watch(() => state.isScreenLocked, locked => {
    if (locked) state.now = new Date();
    syncClockScheduler();
  });

  const snap = await snapshotPromise;
  const bootKv = snap?.kv || null;

  const savedSettings = bootKv ? bootKv.settings_v2 : await kvGet('settings_v2', null);
  if (savedSettings) {
    if (!savedSettings.wallpaperDefaultMigrated && !savedSettings.customWallpaperUrl && savedSettings.wallpaperId === 'vintage-poster') {
      savedSettings.wallpaperId = 'auto-scenery';
    }
    savedSettings.wallpaperDefaultMigrated = true;
    if (!Number.isFinite(savedSettings.glassTint)) {
      savedSettings.glassTint = savedSettings.glassStyle === 'tinted' ? 100 : 25;
    }
    if (!savedSettings.glassV27Migrated) {
      if (savedSettings.dockBlur === 2) savedSettings.dockBlur = 18;
      if (savedSettings.searchBlur === 3) savedSettings.searchBlur = 18;
      if (savedSettings.folderBlur === 3) savedSettings.folderBlur = 14;
      if (savedSettings.windowBlur === 20) savedSettings.windowBlur = 26;
      if (savedSettings.glassSaturation === 135) savedSettings.glassSaturation = 155;
      if (savedSettings.glassHighlight === 0.46) savedSettings.glassHighlight = 0.54;
      savedSettings.glassV27Migrated = true;
    }
    delete savedSettings.glassStyle;
    // Older versions saved the last gesture direction as the layout preference.
    if (!savedSettings.subpageLayoutMigrated) delete savedSettings.subpageLayout;
    // Start on the full desktop even after a previous visit in favorites, list or minimal mode.
    if (!savedSettings.homePreset) {
      delete savedSettings.classicHome;
      delete savedSettings.desktopMode;
    }
    if ('aiApiKey' in savedSettings) {
      const { aiBaseUrl: base, aiModel: chat, aiApiKey: key } = savedSettings;
      if (base) {
        savedSettings.aiProvider = '自定义';
        savedSettings.aiChannels = { 自定义: { base, chat } };
        if (key) state.aiSessionKeys.set(base.trim(), key);
      }
      delete savedSettings.aiApiKey;
      delete savedSettings.aiBaseUrl;
      delete savedSettings.aiModel;
      kvSet('settings_v2', savedSettings).catch(() => {});
    }
    Object.assign(state.settings, savedSettings);
    syncSettingsToDOM();
  }

  const desktop = loadDesktopPages(bootKv, directoryPromise);
  await ensureAppStoreLoaded('contacts');

  const mailbox = bootKv ? bootKv.mailbox_v1 : await kvGet('mailbox_v1');
  if (Array.isArray(mailbox?.folders) && Array.isArray(mailbox.messages)) {
    state.mailFolders = mailbox.folders;
    state.emails = mailbox.messages;
  } else {
    state.emails = DEFAULT_EMAILS.map(m => ({ ...m }));
  }
  watch(() => [state.mailFolders, state.emails], async ([folders, messages]) => {
    if (!await kvSet('mailbox_v1', { folders, messages })) {
      notify('无法保存本地邮件', '请检查浏览器存储空间。', 'warn');
    }
  }, { deep: true });

  const savedUser = bootKv ? bootKv.user : await kvGet('user', null);
  if (savedUser) {
    if (Number.isFinite(savedUser.balance)) state.user.balance = savedUser.balance;
    if (Number.isFinite(savedUser.points)) state.user.points = savedUser.points;
    if (Array.isArray(savedUser.transactions)) {
      state.user.transactions = savedUser.transactions.filter(tx => tx.title?.startsWith('兑换'));
    }
  }

  const rawNotes = snap ? snap.notes : await storeGetAll('notes');
  const notes = rawNotes.filter((n) => n.id !== 'note-welcome');
  state.notes = await retireHolidayNote(notes);
  state.countdownEvents = bootKv ? bootKv.countdownEvents : await kvGet('countdownEvents');
  state.todos = snap ? snap.todos : await storeGetAll('todos');

  await desktop;
  function pruneTrash() {
    const days=Number(state.settings.trashDays);
    if (![30,60,90].includes(days)) return;
    const then=Date.now()-days*86400000;
    const kept=state.trash.filter(t=>!(t.trashedAt>0 && t.trashedAt<then));
    if (kept.length===state.trash.length) return;
    state.trash=kept;
    saveTrash();
  }
  watch(()=>state.settings.trashDays,pruneTrash,{immediate:true});
  setInterval(pruneTrash,86400000);
  syncSettingsToDOM();
  state.ready = true;
  syncClockHandsToDOM(state.now);

  /* Smart Clock, Stopwatch & Countdown Timer Scheduler */
  watch([() => state.timer.running, () => state.stopwatch.running], syncClockScheduler);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !desktopSuspended) {
      const now = new Date();
      state.now = now;
      syncClockHandsToDOM(now);
    }
    syncClockScheduler();
  });
  syncClockScheduler();

  /* Auto-persist settings (debounced to avoid IDB spam during slider drags) & user changes */
  let settingsSaveTimer = null;
  let settingsDirty = false;
  const flushSettings = () => {
    if (!settingsDirty) return;
    settingsDirty = false;
    clearTimeout(settingsSaveTimer);
    kvSet('settings_v2', state.settings);
  };
  window.addEventListener('pagehide', flushSettings);
  watch(() => state.settings, () => {
    syncSettingsToDOM();
    settingsDirty = true;
    clearTimeout(settingsSaveTimer);
    settingsSaveTimer = setTimeout(flushSettings, 160);
  }, { deep: true });

  watch(() => state.user, (val) => {
    kvSet('user', val);
  }, { deep: true });

  /* Optional live weather refresh for Xiamen / current city via Open-Meteo (non-blocking) */
  refreshLiveWeather();
  initStocksStore();
  watch(() => state.now, () => checkStocksSchedule());

  /* Mount auto-updating dynamic wallpaper scheduler */
  setupAutoWallpaperRotation();
}

export function isAutoApiWallpaper(wallpaperId = state.settings.wallpaperId) {
  if (state.settings.customWallpaperUrl) return false;
  const wp = PRESET_WALLPAPERS.find((w) => w.id === wallpaperId);
  return wp?.type === 'auto-api' ? wp : null;
}

let wallpaperRequest;
let pendingExplicitRefresh = false;

export async function refreshAutoWallpaper(feedKey, { silent = true } = {}) {
  const key = feedKey || isAutoApiWallpaper()?.feedKey;
  if (!key) {
    // The desktop shortcut also works when a static or custom picture is selected.
    pendingExplicitRefresh = !silent;
    state.settings.customWallpaperUrl = '';
    state.settings.wallpaperId = 'auto-scenery';
    return;
  }
  if (pendingExplicitRefresh) {
    silent = false;
    pendingExplicitRefresh = false;
  }
  wallpaperRequest?.abort();
  const request = new AbortController();
  wallpaperRequest = request;
  clearTimeout(wallpaperTimer);
  state.wallpaperRuntime.loading = true;
  try {
    const result = await loadWallpaper(key, request.signal);
    const nextUrl = typeof result === 'string' ? result : result.url;
    const source = typeof result === 'string' ? 'local' : result.source;
    if (request.signal.aborted) {
      if (nextUrl?.startsWith('blob:')) URL.revokeObjectURL(nextUrl);
      return false;
    }
    const prevUrl = state.wallpaperRuntime.blobUrls[key];
    state.wallpaperRuntime.blobUrls[key] = nextUrl;
    state.wallpaperRuntime.source = source;
    state.wallpaperRuntime.lastUpdatedAt = new Date().toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    if (prevUrl && prevUrl.startsWith('blob:')) {
      setTimeout(() => URL.revokeObjectURL(prevUrl), 800);
    }
    if (!silent) {
      const label = key === 'beauty' ? '美女壁纸' : '风景壁纸';
      notify(
        '壁纸已更新',
        source === 'fallback' ? `在线接口受限，已切换本地${label}` : `已切换新一张${label}`
      );
    }
    return true;
  } catch {
    if (!silent && !request.signal.aborted) {
      notify('暂时无法更换壁纸', '已保留当前壁纸，请稍后再试。', 'warn');
    }
    return false;
  } finally {
    if (request === wallpaperRequest) {
      state.wallpaperRuntime.loading = false;
      lastWallpaperRefreshMs = Date.now();
      scheduleWallpaper();
    }
  }
}

let wallpaperTimer = null;
let lastWallpaperRefreshMs = 0;

// Count from the last completed change, including manual changes. A background
// tab catches up once on return without immediately triggering a second refresh.
function scheduleWallpaper() {
  clearTimeout(wallpaperTimer);
  const mins = Number(state.settings.wallpaperAutoMinutes) || 0;
  if (document.hidden || state.wallpaperRuntime.loading || !isAutoApiWallpaper() || mins <= 0) return;
  const due = lastWallpaperRefreshMs + mins * 60_000;
  wallpaperTimer = setTimeout(() => refreshAutoWallpaper(), Math.max(0, due - Date.now()));
}

function setupAutoWallpaperRotation() {
  const applySchedule=()=>{
    const s=state.settings;
    if (!s.dayNight) return;
    const hour=new Date().getHours();
    const id=hour>=7 && hour<19 ? s.dayWallpaper : s.nightWallpaper;
    if (PRESET_WALLPAPERS.some(w=>w.id===id)) {
      s.wallpaperId=id;
      s.customWallpaperUrl='';
    }
  };
  watch(()=>[state.settings.dayNight,state.settings.dayWallpaper,state.settings.nightWallpaper],applySchedule,{immediate:true});
  setInterval(applySchedule,60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) applySchedule();});
  watch(
    [() => state.settings.wallpaperId, () => state.settings.customWallpaperUrl],
    () => {
      wallpaperRequest?.abort();
      clearTimeout(wallpaperTimer);
      state.wallpaperRuntime.lastUpdatedAt = '';
      const activeAuto = isAutoApiWallpaper();
      // Release inactive wallpaper blobs immediately to reclaim RAM.
      for (const feed of Object.keys(state.wallpaperRuntime.blobUrls)) {
        if (activeAuto?.feedKey !== feed && state.wallpaperRuntime.blobUrls[feed]) {
          const oldUrl = state.wallpaperRuntime.blobUrls[feed];
          state.wallpaperRuntime.blobUrls[feed] = '';
          releaseRetainedWallpaper(feed);
          if (oldUrl.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(oldUrl), 300);
        }
      }
      if (activeAuto) refreshAutoWallpaper();
    },
    { immediate: true }
  );

  watch(() => state.settings.wallpaperAutoMinutes, scheduleWallpaper);
  document.addEventListener('visibilitychange', scheduleWallpaper);
}

// WMO weather codes used by Open-Meteo, shared by the current reading and charts.
function sky(code, night = false) {
  if (code === 0) return ['晴', night ? '🌙' : '☀️'];
  if (code <= 2) return ['多云', night ? '🌙' : '⛅'];
  if (code === 3) return ['阴', '☁️'];
  if (code <= 48) return ['雾', '🌫️'];
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ['雪', '❄️'];
  if (code >= 95) return ['雷雨', '⛈️'];
  return ['雨', '🌦️'];
}

export const currentWeather = computed(() => state.weather.cities[state.weather.currentCity] || state.weather.cities['厦门']);
export const weatherSummary = computed(() => {
  const city = currentWeather.value;
  if (city.forecastAt) return city.condition + ' ' + city.temp + '°';
  return city.refreshFailed ? '天气暂不可用' : '正在更新';
});

export async function refreshLiveWeather() {
  const cur = state.weather.cities[state.weather.currentCity];
  // The desktop, window and startup request share a single refresh per city.
  if (!cur || cur.refreshing) return;
  cur.refreshing = true;
  cur.refreshFailed = false;
  try {
    await updateForecast(cur);
  } catch {
    cur.refreshFailed = true;
  } finally {
    cur.refreshing = false;
  }
}

async function updateForecast(cur) {
  const query = new URLSearchParams({
    latitude: cur.lat, longitude: cur.lng, timezone: 'auto', forecast_days: 6,
    current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day',
    hourly: 'temperature_2m,weather_code,is_day,precipitation_probability',
    daily: 'temperature_2m_min,temperature_2m_max,weather_code'
  });
  const res = await fetch('https://api.open-meteo.com/v1/forecast?' + query, {
    cache: 'no-store',
    signal: AbortSignal.timeout?.(10000)
  });
  if (!res.ok) throw new Error('天气服务暂不可用');
  const { current, hourly, daily } = await res.json();
  const start = hourly.time.findIndex(time => time.slice(0, 13) === current.time.slice(0, 13));
  const complete = (items, keys, from, count) =>
    Array.from({ length: count }, (_, index) => from + index)
      .every(i => keys.every(key => Number.isFinite(items[key]?.[i])));
  // Replace the forecast atomically. A partial response must never mix with a
  // previous forecast or display missing readings as zero degrees.
  if (start < 0 || ![current.temperature_2m, current.apparent_temperature, current.weather_code].every(Number.isFinite)
      || !complete(hourly, ['temperature_2m', 'weather_code'], start, 6)
      || !complete(daily, ['temperature_2m_min', 'temperature_2m_max', 'weather_code'], 0, 6)
      || daily.time.length < 6 || hourly.time.length < start + 6) {
    throw new Error('天气数据不完整');
  }
  const days = daily.time.slice(0, 6).map((day, i) => ({
    label: ['今天', '明天'][i] || '周' + '日一二三四五六'[new Date(day + 'T12:00:00').getDay()],
    icon: sky(daily.weather_code[i])[1],
    low: Math.round(daily.temperature_2m_min[i]), high: Math.round(daily.temperature_2m_max[i])
  }));
  const temp = Math.round(current.temperature_2m);
  const [condition, icon] = sky(current.weather_code, current.is_day === 0);
  const hours = hourly.time.slice(start, start + 6).map((time, i) => i === 0
    ? { label: '现在', icon, temp }
    : { label: time.slice(11, 16), icon: sky(hourly.weather_code[start + i], hourly.is_day?.[start + i] === 0)[1],
        temp: Math.round(hourly.temperature_2m[start + i]) });
  const chances = hourly.precipitation_probability?.slice(start, start + 6).filter(Number.isFinite);
  Object.assign(cur, {
    rainChance: chances?.length === 6 ? Math.max(...chances) : null, forecastAt: Date.now(),
    updatedAt: current.time.slice(5).replace('T', ' '),
    night: current.is_day === 0, condition, temp, feelsLike: Math.round(current.apparent_temperature),
    wind: Number.isFinite(current.wind_speed_10m) ? '风速 ' + Math.round(current.wind_speed_10m) + ' km/h' : '风速未知',
    high: days[0].high, low: days[0].low, daily: days, hourly: hours
  });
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
