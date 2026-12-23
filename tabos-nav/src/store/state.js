/**
 * TabOS Central Reactive Store, Window Manager, Web Audio Engine & Settings Sync
 */
import { reactive, watch } from '../../vendor/vue.esm-browser.prod.js';
import { kvGet, kvSet, storeGetAll, storePut, storeDelete } from './db.js';
import {
  DEFAULT_PAGES,
  PRESET_WALLPAPERS,
  DEFAULT_TRACKS,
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
  ranking: { title: '排行榜', width: 980, height: 650, iconKey: 'ranking' },
  recorder: { title: '录音机', width: 420, height: 640, iconKey: 'recorder' },
  browser: { title: '浏览器', width: 1020, height: 660, iconKey: 'browser' },
  camera: { title: '相机', width: 460, height: 660, iconKey: 'camera' },
  store: { title: '商店', width: 960, height: 650, iconKey: 'store' },
  wallet: { title: '钱包', width: 900, height: 640, iconKey: 'wallet' },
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
  tv: { title: '影视TV', width: 1020, height: 660, iconKey: 'tv' },
  game: { title: '游戏中心', width: 620, height: 650, iconKey: 'gameDragon' },
  taskmgr: { title: '任务管理器', width: 640, height: 480, iconKey: 'settings' }
};

export const state = reactive({
  ready: false,
  now: new Date(),

  /* Workspace Pages & Desktop Modes */
  pages: JSON.parse(JSON.stringify(DEFAULT_PAGES)),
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

    /* Fine-grained Liquid Glass Sliders (TabOS 1.0.6 exact defaults) */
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
    wallpaperId: 'vintage-poster',
    customWallpaperUrl: '',
    wallpaperBlur: 0,
    wallpaperBrightness: 100,

    /* Optional OpenAI-compatible AI Config */
    aiBaseUrl: '',
    aiApiKey: '',
    aiModel: 'Qwen2.5-7B 极高'
  },

  /* User Profile & Wallet */
  user: {
    loggedIn: false,
    username: '',
    email: '',
    balance: 128.50,
    points: 1560,
    checkInStreak: 3,
    lastCheckInDate: '',
    transactions: [
      { id: 'tx-1', type: 'points', title: '初次体验 TabOS 奖励', amount: '+1000 积分', time: '2026-12-22 10:00' },
      { id: 'tx-2', type: 'points', title: '每日签到奖励', amount: '+560 积分', time: '2026-12-22 18:30' }
    ]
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
  showAuthModal: false,
  isScreenLocked: false,
  activeFolder: null,             // folder item currently popped open
  activeGameKey: 'snake',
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
  nextZIndex: 300,

  /* Music & Audio State */
  music: {
    tracks: JSON.parse(JSON.stringify(DEFAULT_TRACKS)),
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
  toasts: []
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
export function openApp(appId, options = {}) {
  state.activeTopMenu = null;
  state.contextMenu.visible = false;
  state.activeFolder = null;

  if (appId === 'lockscreen') {
    if (options.forceLock || state.user.loggedIn) {
      state.isScreenLocked = true;
    } else {
      state.showAuthModal = true;
    }
    return;
  }

  if (options.settingsTab) state.settingsInitialTab = options.settingsTab;
  if (options.filesSection) state.filesInitialSection = options.filesSection;
  if (options.url) state.browserInitialUrl = options.url;
  if (options.gameKey) state.activeGameKey = options.gameKey;

  const existing = state.windows.find((w) => w.appId === appId);
  if (existing) {
    existing.minimized = false;
    existing.minimizing = false;
    if (options.title) existing.title = options.title;
    focusWindow(existing.id);
    return;
  }

  const meta = APP_META[appId] || { title: options.title || '应用', width: 860, height: 600, iconKey: 'browser' };
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(meta.width, vw - 24);
  const h = Math.min(meta.height, vh - 48);
  const offset = (state.windows.length % 6) * 22;
  const x = Math.max(12, Math.round((vw - w) / 2 + offset - 30));
  const y = Math.max(34, Math.round((vh - h) / 2 + offset - 18));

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
    prevBounds: null,
    zIndex: ++state.nextZIndex
  };
  state.windows.push(win);
}

export function focusWindow(winId) {
  const win = state.windows.find((w) => w.id === winId);
  if (win) win.zIndex = ++state.nextZIndex;
}

export function closeWindow(winId) {
  const idx = state.windows.findIndex((w) => w.id === winId);
  if (idx !== -1) state.windows.splice(idx, 1);
}

export function minimizeWindow(winId) {
  const win = state.windows.find((w) => w.id === winId);
  if (!win) return;
  win.minimizing = true;
  setTimeout(() => {
    win.minimized = true;
    win.minimizing = false;
  }, state.settings.reduceMotion ? 10 : state.settings.genieDuration);
}

export function toggleMaximizeWindow(winId) {
  const win = state.windows.find((w) => w.id === winId);
  if (!win) return;
  if (!win.maximized) {
    win.prevBounds = { x: win.x, y: win.y, w: win.w, h: win.h };
    win.x = 0;
    win.y = 28;
    win.w = window.innerWidth;
    win.h = window.innerHeight - 28;
    win.maximized = true;
  } else if (win.prevBounds) {
    Object.assign(win, win.prevBounds);
    win.maximized = false;
  }
  focusWindow(winId);
}

export function handleDesktopItemClick(item) {
  if (state.editJiggleMode) return;
  if (item.kind === 'folder') {
    state.activeFolder = item;
    return;
  }
  if (item.kind === 'game') {
    openApp('game', { gameKey: item.gameKey || '2048', title: item.title });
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
   Music Player Engine (HTML5 Audio for Local Uploads + Gentle Web Audio Synth)
   ========================================================================== */
let audioCtx = null;
let htmlAudio = null;
let synthTimer = null;
let progressTimer = null;
let noteStep = 0;

function ensureHtmlAudio() {
  if (!htmlAudio) {
    htmlAudio = new Audio();
    htmlAudio.addEventListener('timeupdate', () => {
      const cur = currentTrack();
      if (cur && cur.audioUrl) {
        state.music.currentTime = Math.floor(htmlAudio.currentTime);
        if (htmlAudio.duration && !Number.isNaN(htmlAudio.duration)) {
          cur.duration = Math.floor(htmlAudio.duration);
        }
      }
    });
    htmlAudio.addEventListener('ended', () => nextTrack());
  }
  return htmlAudio;
}

export function currentTrack() {
  return state.music.tracks[state.music.currentIndex] || state.music.tracks[0];
}

export function currentLyricLine() {
  const tr = currentTrack();
  if (!tr || !tr.lyrics || !tr.lyrics.length) return '纯音乐，请欣赏';
  let line = tr.lyrics[0].text;
  for (const item of tr.lyrics) {
    if (state.music.currentTime >= item.time) line = item.text;
  }
  return line;
}

function playSynthNote() {
  if (!state.music.playing) return;
  const tr = currentTrack();
  if (!tr || tr.audioUrl) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const notes = tr.melodyNotes || [261.63, 329.63, 392.0, 523.25];
    const freq = notes[noteStep % notes.length];
    noteStep++;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);

    const vol = Math.max(0.01, (state.settings.soundVolume / 100) * 0.12);
    gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(vol, audioCtx.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0008, audioCtx.currentTime + 1.15);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 1.2);
  } catch {
    // ignore audio autoplay errors
  }
}

function stopAudioEngines() {
  if (synthTimer) { clearInterval(synthTimer); synthTimer = null; }
  if (progressTimer) { clearInterval(progressTimer); progressTimer = null; }
  if (htmlAudio) htmlAudio.pause();
}

export function togglePlayMusic(forceState) {
  const target = typeof forceState === 'boolean' ? forceState : !state.music.playing;
  state.music.playing = target;
  stopAudioEngines();
  if (!target) return;

  const tr = currentTrack();
  if (tr && tr.audioUrl) {
    const a = ensureHtmlAudio();
    if (a.src !== tr.audioUrl) a.src = tr.audioUrl;
    a.volume = state.settings.soundVolume / 100;
    a.currentTime = state.music.currentTime || 0;
    a.play().catch(() => {});
  } else {
    playSynthNote();
    synthTimer = setInterval(playSynthNote, 950);
    progressTimer = setInterval(() => {
      const cur = currentTrack();
      if (!cur) return;
      if (state.music.currentTime + 1 >= cur.duration) {
        nextTrack();
      } else {
        state.music.currentTime++;
      }
    }, 1000);
  }
}

export function selectTrack(idx) {
  state.music.currentIndex = (idx + state.music.tracks.length) % state.music.tracks.length;
  state.music.currentTime = 0;
  noteStep = 0;
  if (htmlAudio) htmlAudio.src = '';
  togglePlayMusic(true);
}

export function nextTrack() {
  selectTrack(state.music.currentIndex + 1);
}

export function prevTrack() {
  selectTrack(state.music.currentIndex - 1);
}

export function seekMusic(sec) {
  state.music.currentTime = Math.max(0, Math.floor(sec));
  if (htmlAudio && currentTrack()?.audioUrl) {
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
export async function savePages() {
  await kvSet('pages_v2', state.pages);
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
  targetPage.items.push(item);
  await savePages();
  await saveTrash();
  notify('已还原项目', `「${item.title}」已放回 ${targetPage.name}`);
}

export async function initTabOSStore() {
  const savedSettings = await kvGet('settings_v2', null);
  if (savedSettings) Object.assign(state.settings, savedSettings);

  const savedPages = await kvGet('pages_v2', null);
  if (savedPages && Array.isArray(savedPages) && savedPages.length) {
    state.pages = savedPages;
  }

  const savedUser = await kvGet('user', null);
  if (savedUser) Object.assign(state.user, savedUser);

  const savedTrash = await kvGet('trash', null);
  if (savedTrash) state.trash = savedTrash;

  state.notes = (await storeGetAll('notes')).filter((n) => n.id !== 'note-welcome');

  state.todos = await storeGetAll('todos');
  state.contacts = await storeGetAll('contacts');
  if (!state.contacts.length) {
    const seedContacts = [
      { id: 'ct-1', name: '林设计师', phone: '138-0592-8866', email: 'lin@design.studio', tag: '工作' },
      { id: 'ct-2', name: '陈开发 (TabOS)', phone: '139-1024-2048', email: 'dev@25pan.local', tag: '星标' }
    ];
    state.contacts = seedContacts;
    for (const c of seedContacts) await storePut('contacts', c);
  }

  state.files = await storeGetAll('files');
  if (!state.files.length) {
    const seedFiles = [
      { id: 'fl-1', name: 'TabOS 系统架构说明.md', size: '4.2 KB', type: '文档', folder: 'disk', updatedAt: '2026-12-23 12:00', content: 'Vue 3 + IndexedDB + Apple Liquid Glass 桌面导航系统。' },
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
      album: idx < 3 ? '收藏' : '相机胶卷',
      date: '2026-12-23'
    }));
  }

  state.recordings = await storeGetAll('recordings');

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
