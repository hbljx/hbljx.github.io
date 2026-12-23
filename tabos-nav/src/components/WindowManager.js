/**
 * WindowManager Component:
 * Renders all open macOS 26 / 27 Liquid Glass windows with traffic lights, dragging, resizing & genie minimization.
 */
import {
  state,
  activeWindow,
  focusWindow,
  closeWindow,
  minimizeWindow,
  toggleMaximizeWindow
} from '../store/state.js';

import { MusicApp, NotesApp } from '../apps/MusicNotesApps.js';
import { CalendarApp, ClockApp, WeatherApp } from '../apps/CalendarClockWeatherApps.js';
import { CalculatorApp, RecorderApp, CameraApp, PhotosApp } from '../apps/MediaGameApps.js';
import { BrowserApp, FilesApp, OfficeApp, MailApp } from '../apps/ProductivityApps.js';
import {
  StoreApp,
  WalletApp,
  AiAssistantApp,
  MessagesApp,
  PhoneApp,
  ContactsApp,
  MapsApp,
  TaskManagerApp
} from '../apps/SocialSystemApps.js';
import { SettingsApp, WallpaperApp } from '../apps/SettingsWallpaperApps.js';

const APP_COMPONENTS = {
  settings: SettingsApp,
  wallpaper: WallpaperApp,
  music: MusicApp,
  notes: NotesApp,
  calendar: CalendarApp,
  clock: ClockApp,
  weather: WeatherApp,
  calculator: CalculatorApp,
  recorder: RecorderApp,
  camera: CameraApp,
  photos: PhotosApp,
  browser: BrowserApp,
  files: FilesApp,
  office: OfficeApp,
  mail: MailApp,
  store: StoreApp,
  wallet: WalletApp,
  ai: AiAssistantApp,
  messages: MessagesApp,
  phone: PhoneApp,
  contacts: ContactsApp,
  maps: MapsApp,
  taskmgr: TaskManagerApp
};

export const WindowManager = {
  setup() {
    function resolveAppComp(appId) {
      return APP_COMPONENTS[appId] || BrowserApp;
    }

    function startGesture(e, win, resize = false) {
      if (win.maximized || e.button !== 0 || !e.isPrimary) return;
      const handle = e.currentTarget;
      const bounds = handle.parentElement.getBoundingClientRect();
      const area = handle.parentElement.parentElement.getBoundingClientRect();
      handle.setPointerCapture(e.pointerId);
      function move(event) {
        if (event.pointerId !== e.pointerId) return;
        const dx = event.clientX - e.clientX;
        const dy = event.clientY - e.clientY;
        if (resize) {
          win.w = Math.min(area.right - bounds.left, Math.max(340, bounds.width + dx));
          win.h = Math.min(area.bottom - bounds.top, Math.max(300, bounds.height + dy));
        } else {
          win.x = Math.max(area.left, Math.min(area.right - bounds.width, bounds.left + dx));
          win.y = Math.max(area.top, Math.min(area.bottom - bounds.height, bounds.top + dy));
        }
      }
      handle.addEventListener('pointermove', move);
      handle.addEventListener('lostpointercapture', () => handle.removeEventListener('pointermove', move), { once: true });
    }

    return {
      state, activeWindow, resolveAppComp, focusWindow, closeWindow,
      minimizeWindow, toggleMaximizeWindow, startGesture
    };
  },
  template: `
    <div class="window-layer" :class="{ 'has-dock': state.settings.showDock }">
      <section
        v-for="win in state.windows" :key="win.id"
        v-show="!win.minimized"
        class="app-window liquid-glass window-anim-enter"
        role="region" :aria-label="win.title" :data-app="win.appId"
        :class="{
          'is-active': activeWindow === win,
          'is-maximized': win.maximized,
          'window-anim-minimizing': win.minimizing
        }"
        :style="{
          '--win-x': win.x + 'px', '--win-y': win.y + 'px',
          '--win-w': win.w + 'px', '--win-h': win.h + 'px',
          zIndex: win.zIndex
        }"
        @pointerdown.capture="focusWindow(win.id)"
        @focusin="focusWindow(win.id)"
      >
        <header class="win-titlebar" @pointerdown="startGesture($event, win)" @dblclick="toggleMaximizeWindow(win.id)">
          <div class="win-traffic-lights" @pointerdown.stop @dblclick.stop>
            <button class="tl-btn tl-close" title="关闭" aria-label="关闭" @click="closeWindow(win.id)">
              <svg viewBox="0 0 10 10" aria-hidden="true"><path d="m2 2 6 6M8 2 2 8"/></svg>
            </button>
            <button class="tl-btn tl-min" title="最小化至 Dock" aria-label="最小化" @click="minimizeWindow(win.id)">
              <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 5h7"/></svg>
            </button>
            <button class="tl-btn tl-max" :title="win.maximized ? '还原' : '最大化'" :aria-label="win.maximized ? '还原' : '最大化'" @click="toggleMaximizeWindow(win.id)">
              <svg viewBox="0 0 10 10" aria-hidden="true"><path fill="currentColor" stroke="none" :d="win.maximized ? 'M1 5h4V1zM9 5H5v4z' : 'M1 1v6l6-6zM9 9V3L3 9z'"/></svg>
            </button>
          </div>
          <h2 class="win-title-text">{{ win.title }}</h2>
        </header>
        <div class="win-content">
          <component :is="resolveAppComp(win.appId)" />
        </div>
        <div v-if="!win.maximized" class="win-resize-handle" @pointerdown="startGesture($event, win, true)"></div>
      </section>
    </div>
  `
};
