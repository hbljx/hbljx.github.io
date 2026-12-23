/**
 * WindowManager Component:
 * Renders all open macOS 26 / 27 Liquid Glass windows with traffic lights, dragging, resizing & genie minimization.
 */
import {
  state,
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

    function startDrag(e, win) {
      if (win.maximized) return;
      focusWindow(win.id);
      const startX = e.clientX;
      const startY = e.clientY;
      const { left: origX, top: origY, width, height } = e.currentTarget.parentElement.getBoundingClientRect();

      function onMove(ev) {
        win.x = Math.max(0, Math.min(window.innerWidth - width, origX + ev.clientX - startX));
        win.y = Math.max(28, Math.min(window.innerHeight - height, origY + ev.clientY - startY));
      }
      function onUp() {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      }
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    }

    function startResize(e, win) {
      e.stopPropagation();
      if (win.maximized) return;
      focusWindow(win.id);
      const startX = e.clientX;
      const startY = e.clientY;
      const { width: origW, height: origH, left, top } = e.currentTarget.parentElement.getBoundingClientRect();

      function onMove(ev) {
        win.w = Math.min(window.innerWidth - left, Math.max(340, origW + ev.clientX - startX));
        win.h = Math.min(window.innerHeight - top, Math.max(300, origH + ev.clientY - startY));
      }
      function onUp() {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      }
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    }

    return {
      state,
      resolveAppComp,
      focusWindow,
      closeWindow,
      minimizeWindow,
      toggleMaximizeWindow,
      startDrag,
      startResize
    };
  },
  template: `
    <template v-for="win in state.windows" :key="win.id">
      <section
        v-show="!win.minimized"
        class="app-window liquid-glass window-anim-enter"
        :class="{
          'is-maximized': win.maximized,
          'window-anim-minimizing': win.minimizing
        }"
        :style="{
          left: win.maximized ? '0' : 'clamp(0px, ' + win.x + 'px, 100vw - ' + win.w + 'px)',
          top: win.maximized ? '28px' : 'clamp(28px, ' + win.y + 'px, 100vh - ' + win.h + 'px)',
          width: win.maximized ? '100vw' : 'min(100vw, ' + win.w + 'px)',
          height: win.maximized ? 'calc(100vh - 28px)' : 'min(100vh - 28px, ' + win.h + 'px)',
          zIndex: win.zIndex
        }"
        @mousedown="focusWindow(win.id)"
      >
        <header
          class="win-titlebar"
          @mousedown="startDrag($event, win)"
          @dblclick="toggleMaximizeWindow(win.id)"
        >
          <div class="win-traffic-lights" @mousedown.stop>
            <button class="tl-btn tl-close" title="关闭" @click="closeWindow(win.id)">✕</button>
            <button class="tl-btn tl-min" title="最小化至 Dock" @click="minimizeWindow(win.id)">−</button>
            <button class="tl-btn tl-max" title="全屏 / 还原" @click="toggleMaximizeWindow(win.id)">＋</button>
          </div>
          <div class="win-title-text">{{ win.title }}</div>
          <div style="width:52px;"></div>
        </header>

        <div class="win-content">
          <component :is="resolveAppComp(win.appId)" />
        </div>

        <div v-if="!win.maximized" class="win-resize-handle" @mousedown="startResize($event, win)"></div>
      </section>
    </template>
  `
};
