/**
 * Dynamic Island (Exact .di-desk-shape SVG curve & 196x34px collapsed notch matching ios.25pan.com)
 */
import { computed } from '../../vendor/vue.esm-browser.prod.js';
import {
  state,
  openApp,
  currentTrack,
  currentLyricLine,
  togglePlayMusic,
  isAutoApiWallpaper,
  refreshAutoWallpaper,
  resolveWallpaperEndpoint,
  notify
} from '../store/state.js';
import { PRESET_WALLPAPERS } from '../data/defaults.js';

import { MacSymbol } from './MacSymbol.js';

export const DynamicIsland = {
  components: { MacSymbol },
  setup() {
    const timeWeekStr = computed(() => {
      const d = state.now;
      const weeks = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `${hh}:${mm} ${weeks[d.getDay()]}`;
    });

    const currentPageName = computed(() => {
      const p = state.pages.find((x) => x.id === state.currentPageId);
      return p ? p.name : '主页面';
    });

    const weatherObj = computed(() => {
      return state.weather.cities[state.weather.currentCity] || state.weather.cities['厦门'];
    });

    const almanacInfo = computed(() => {
      try {
        if (window.Lunar) {
          const lunar = window.Lunar.fromDate(state.now);
          const yi = (lunar.getDayYi() || []).slice(0, 3).join('·') || '祈福·出行';
          const ji = (lunar.getDayJi() || []).slice(0, 3).join('·') || '动土·安葬';
          return {
            lunarStr: `${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
            yi,
            ji
          };
        }
      } catch {}
      return { lunarStr: '冬月十五', yi: '安床·祈福·出行', ji: '作灶·动土' };
    });

    const worldTimes = computed(() => {
      const utc = state.now.getTime() + state.now.getTimezoneOffset() * 60000;
      const fmt = (offset) => {
        const dt = new Date(utc + offset * 3600000);
        return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
      };
      return { bj: fmt(8), ld: fmt(0), syd: fmt(11) };
    });

    function closeMenus() {
      state.contextMenu.visible = state.showControlCenter = state.showBatteryPopover = false;
      state.activeTopMenu = null;
    }

    function onIslandLeftClick() {
      closeMenus();
      if (state.islandMode === 'collapsed') {
        state.islandMode = 'pages';
      } else if (state.islandMode === 'pages') {
        state.islandMode = 'collapsed';
      }
    }

    function onIslandRightClick(e) {
      closeMenus();
      e.preventDefault();
      state.islandMode = state.islandMode === 'overview' ? 'collapsed' : 'overview';
    }

    function switchPage(pageId) {
      state.currentPageId = pageId;
      state.islandMode = 'collapsed';
    }

    function runAiQuickCommand(cmdText) {
      state.islandAssistantInput = cmdText;
      submitAiIslandCommand();
    }

    function submitAiIslandCommand() {
      const q = (state.islandAssistantInput || '').trim();
      if (!q) return;

      if (q.includes('暂停') || q.includes('停止播放')) {
        togglePlayMusic(false);
        state.islandAssistantReply = '已暂停音乐播放。';
      } else if (q.includes('播放') || q.includes('放歌') || q.includes('音乐')) {
        const tr = currentTrack();
        if (tr) {
          togglePlayMusic(true);
          state.islandAssistantReply = `正在播放《${tr.title}》${tr.artist ? ' · ' + tr.artist : ''}`;
        } else {
          state.islandAssistantReply = '歌单中暂无可播放的歌曲。';
        }
      } else if (q.includes('本周') || q.includes('本月') || q.includes('今年') || q.includes('时间倒计时')) {
        openApp('countdown');
        state.islandAssistantReply = '已为你打开本周、本月与今年倒计时。';
      } else if (q.includes('计时') || q.includes('倒计时')) {
        const m = q.match(/(\d+)/);
        const mins = m ? Number(m[1]) : 5;
        state.timer.totalSec = mins * 60;
        state.timer.remainSec = mins * 60;
        state.timer.running = true;
        openApp('clock');
        state.islandAssistantReply = `已为你开启 ${mins} 分钟倒计时，并打开时钟应用。`;
      } else if (q.includes('换壁纸') || q.includes('换一张') || q.includes('壁纸')) {
        if ((q.includes('换一张') || q.includes('刷新')) && isAutoApiWallpaper() && resolveWallpaperEndpoint()) {
          refreshAutoWallpaper(null, { silent: false });
          state.islandAssistantReply = `正在为你刷新「${isAutoApiWallpaper().title}」…`;
        } else {
          const curIdx = PRESET_WALLPAPERS.findIndex((w) => w.id === state.settings.wallpaperId);
          const nextWp = PRESET_WALLPAPERS[(curIdx + 1) % PRESET_WALLPAPERS.length];
          state.settings.customWallpaperUrl = '';
          state.settings.wallpaperId = nextWp.id;
          state.islandAssistantReply = `已为你切换壁纸至「${nextWp.title}」，也可在壁纸应用中挑选更多。`;
        }
      } else if (q.includes('浅色') || q.includes('亮色')) {
        state.settings.theme = 'light';
        state.islandAssistantReply = '已切换为浅色液态玻璃外观。';
      } else if (q.includes('深色') || q.includes('暗色')) {
        state.settings.theme = 'dark';
        state.islandAssistantReply = '已切换为深色液态玻璃外观。';
      } else if (q.includes('日历')) {
        openApp('calendar');
        state.islandAssistantReply = '已为你打开日历与待办中心。';
      } else if (q.includes('设置')) {
        openApp('settings');
        state.islandAssistantReply = '已打开系统设置。';
      } else if (q.includes('备忘录') || q.includes('笔记')) {
        openApp('notes');
        state.islandAssistantReply = '已打开备忘录。';
      } else if (q.includes('计算器')) {
        openApp('calculator');
        state.islandAssistantReply = '已打开计算器。';
      } else {
        openApp('ai');
        state.islandAssistantReply = `已为你唤起完整 AI 助手工作台处理：“${q}”`;
        notify('AI 助手', state.islandAssistantReply);
      }
      state.islandAssistantInput = '';
    }

    return {
      state,
      timeWeekStr,
      currentPageName,
      weatherObj,
      almanacInfo,
      worldTimes,
      currentTrack,
      currentLyricLine,
      onIslandLeftClick,
      onIslandRightClick,
      switchPage,
      runAiQuickCommand,
      submitAiIslandCommand,
      openApp,
      togglePlayMusic
    };
  },
  template: `
    <div class="di-wrapper" @click.stop>
      <div
        class="di-shell"
        :class="{ 'is-expanded-box': state.islandMode === 'overview' || state.islandMode === 'assistant' }"
        @contextmenu="onIslandRightClick"
      >
        <!-- Mode 1: Exact Verbatim 196x34 One-Piece Black SVG Notch Shape -->
        <template v-if="state.islandMode === 'collapsed' || state.islandMode === 'pages'">
          <svg class="di-desk-shape" width="236.16" height="36" viewBox="-1 -2 236.16 36" aria-hidden="true">
            <path d="M -1 -2 L -1 0 L 0 0 C 10.54 0 19.08 8.54 19.08 19.08 L 19.08 21.08 C 19.08 28.22 24.86 34 32 34 L 202.16 34 C 209.3 34 215.08 28.22 215.08 21.08 L 215.08 19.08 C 215.08 8.54 223.62 0 234.16 0 L 235.16 0 L 235.16 -2 Z" fill="#000"/>
          </svg>
          <button
            class="di-collapsed" :aria-expanded="state.islandMode === 'pages'"
            @click="onIslandLeftClick"
            title="左键切换桌面分页 · 右键展开灵动岛总览"
          >
            <span class="di-idle-time">{{ timeWeekStr }}</span>
            <span class="di-idle-page">{{ currentPageName }}</span>
            <span class="di-idle-weather">
              <span v-if="state.music.playing" class="di-playing-bars"><span></span><span></span><span></span></span>
              <span>{{ weatherObj.condition }}</span>
              <b>{{ weatherObj.temp }}°</b>
            </span>
          </button>
        </template>

        <!-- Mode 2: 6-Module Expanded Overview (580px) -->
        <div v-else-if="state.islandMode === 'overview'" class="di-overview">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:9px;font-size:12px;">
            <span style="font-weight:700;color:#93c5fd;">灵动岛总览</span>
            <button class="icon-btn" title="收起" @click="state.islandMode='collapsed'"><MacSymbol name="up" /></button>
          </div>
          <div class="di-overview-grid">
            <button class="di-ov-card" @click="openApp('notes'); state.islandMode='collapsed'">
              <div class="di-ov-title"><span><MacSymbol name="notes" />备忘录</span><span>{{ state.notes.length }} 项</span></div>
              <div class="di-ov-sub">{{ state.notes[0]?.title || '暂无备忘录' }}</div>
            </button>
            <button class="di-ov-card" @click="openApp('calendar'); state.islandMode='collapsed'">
              <div class="di-ov-title"><span><MacSymbol name="calendar" />{{ almanacInfo.lunarStr }}</span><span>待办 {{ state.todos.filter(t=>!t.done).length }}</span></div>
              <div class="di-ov-sub">宜 {{ almanacInfo.yi }} · 忌 {{ almanacInfo.ji }}</div>
            </button>
            <button class="di-ov-card" @click="state.islandMode='assistant'">
              <div class="di-ov-title"><span><MacSymbol name="sparkles" />AI 助手</span><span>⌘⇧K</span></div>
              <div class="di-ov-sub">一句话操控系统、放歌、定闹钟</div>
            </button>
            <button class="di-ov-card" @click="openApp('weather'); state.islandMode='collapsed'">
              <div class="di-ov-title"><span><MacSymbol name="cloud" />{{ state.weather.currentCity }}</span><span>{{ weatherObj.condition }} {{ weatherObj.temp }}°</span></div>
              <div class="di-ov-sub">空气 {{ weatherObj.aqi }} · {{ weatherObj.wind }}</div>
            </button>
            <button class="di-ov-card" @click="openApp('clock'); state.islandMode='collapsed'">
              <div class="di-ov-title"><span><MacSymbol name="clock" />世界时钟</span><span>{{ worldTimes.bj }}</span></div>
              <div class="di-ov-sub">伦敦 {{ worldTimes.ld }} · 悉尼 {{ worldTimes.syd }}</div>
            </button>
            <button class="di-ov-card" @click="togglePlayMusic()">
              <div class="di-ov-title">
                <span><MacSymbol name="music" />{{ state.music.playing ? '播放中' : '音乐总览' }}</span>
                <span><MacSymbol :name="state.music.playing ? 'pause' : 'play'" :size="13" /></span>
              </div>
              <div class="di-ov-sub">{{ state.music.playing ? currentLyricLine() : currentTrack()?.title }}</div>
            </button>
          </div>
        </div>

        <!-- Mode 3: AI Assistant Command Island (620px) -->
        <div v-else-if="state.islandMode === 'assistant'" class="di-assistant">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="font-weight:700;font-size:13.5px;color:#c4b5fd;">AI 助手</span>
              <span style="font-size:11px;padding:1px 6px;border-radius:5px;background:rgba(255,255,255,0.12);color:rgba(255,255,255,0.7);">Ctrl/⌘ + Shift + K</span>
            </div>
            <button class="icon-btn" title="关闭" @click="state.islandMode='collapsed'"><MacSymbol name="close" /></button>
          </div>
          <div style="font-size:12px;color:rgba(255,255,255,0.68);margin-bottom:10px;">
            {{ state.islandAssistantReply || '一句话让我帮你操作系统：放歌、打开应用、设闹钟、换壁纸、切主题。' }}
          </div>
          <form @submit.prevent="submitAiIslandCommand" style="display:flex;gap:8px;margin-bottom:10px;">
            <input
              v-model="state.islandAssistantInput"
              placeholder="播放音乐 / 开一个 5 分钟计时器 / 换壁纸…"
              class="apple-input" aria-label="快捷指令"
            />
            <button type="submit" class="apple-btn" :disabled="!state.islandAssistantInput.trim()">执行</button>
          </form>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            <button
              v-for="chip in ['播放音乐', '打开日历', '开一个 5 分钟计时器', '怎么换壁纸', '切换浅色模式']"
              :key="chip"
              @click="runAiQuickCommand(chip)"
              class="di-chip"
            >{{ chip }}</button>
          </div>
        </div>
      </div>

      <!-- Left-Click Workspace Page Switcher Dropdown -->
      <div v-if="state.islandMode === 'pages'" class="di-pages-dropdown menu-dropdown-glass">
        <div style="padding:4px 10px 6px;font-size:11.5px;color:var(--text-muted);display:flex;justify-content:space-between;">
          <span>工作区页面切换</span>
          <button style="color:var(--accent-blue);font-size:11.5px;" @click="state.islandMode='overview'">展开总览 <MacSymbol name="expand" :size="12" /></button>
        </div>
        <button
          v-for="p in state.pages"
          :key="p.id"
          class="menu-item"
          @click="switchPage(p.id)"
        >
          <span><MacSymbol name="check" :size="13" :style="{ opacity: state.currentPageId === p.id ? 1 : 0 }" />{{ p.name }}</span>
          <span class="menu-shortcut">{{ p.items.length }}</span>
        </button>
        <div class="menu-divider"></div>
        <button class="menu-item" @click="openApp('files'); state.islandMode='collapsed'">
          <span>访达空间</span><span class="menu-shortcut">磁盘</span>
        </button>
      </div>
    </div>
  `
};
