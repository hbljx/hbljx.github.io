// Live activities in the center of the menu bar.
import { computed, ref, watch } from '../../vendor/vue.esm-browser.prod.js';
import {
  state,
  openApp,
  currentTrack,
  desktopLyricsPosition,
  desktopLyric,
  togglePlayMusic,
  isAutoApiWallpaper,
  refreshAutoWallpaper,
  notify
} from '../store/state.js';
import { PRESET_WALLPAPERS } from '../data/defaults.js';

import { MacSymbol } from './MacSymbol.js';
import { MusicArtwork } from './MusicArtwork.js';
import { LyricsPosition } from './MusicMode.js';
import { LyricLine } from './LyricLine.js';

export const DynamicIsland = {
  components: { MacSymbol, MusicArtwork, LyricsPosition, LyricLine },
  setup() {
    const assistantInput = ref(null);
    const island = ref(null);
    const assistantKey = /Mac|iPhone|iPad/.test(navigator.platform) ? '⇧⌘K' : 'Ctrl Shift K';
    const hasActivity = computed(() => state.timer.running || state.music.playing);
    const hasLyric = computed(() => desktopLyricsPosition.value === 'island');
    // A new timer can be paused before its first tick; its full duration is still valid.
    const timerStarted = ref(state.timer.running);
    watch(() => state.timer.running, running => { if (running) timerStarted.value = true; });
    const timerText = computed(() => {
      const remaining = Math.max(0, state.timer.remainSec);
      return Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0');
    });
    let invoker;
    watch(() => state.islandMode, (mode, oldMode) => {
      if (oldMode === 'collapsed') invoker = document.activeElement;
      if (mode === 'assistant') assistantInput.value?.focus({ preventScroll: true });
      if (mode === 'overview') island.value?.querySelector('.di-overview .icon-btn')?.focus({ preventScroll: true });
      if (mode === 'collapsed' && document.activeElement === document.body && invoker?.isConnected) {
        invoker.focus({ preventScroll: true });
      }
    }, { flush: 'post' });

    const weatherObj = computed(() => {
      return state.weather.cities[state.weather.currentCity] || state.weather.cities['厦门'];
    });

    const worldTimes = computed(() => {
      const fmt = timeZone => state.now.toLocaleTimeString('zh-CN', {
        timeZone, hour: '2-digit', minute: '2-digit', hour12: false
      });
      return { bj: fmt('Asia/Shanghai'), ld: fmt('Europe/London'), syd: fmt('Australia/Sydney') };
    });

    function closeMenus() {
      state.contextMenu.visible = state.showControlCenter = false;
      state.activeTopMenu = null;
    }

    function onIslandLeftClick() {
      closeMenus();
      state.islandMode = 'overview';
    }

    function onIslandRightClick(e) {
      if (e.target.closest('input, textarea')) return;
      closeMenus();
      e.preventDefault();
      state.islandMode = state.islandMode === 'overview' ? 'collapsed' : 'overview';
    }

    function runAiQuickCommand(cmdText) {
      state.islandAssistantInput = cmdText;
      submitAiIslandCommand();
    }

    function submitAiIslandCommand() {
      const q = (state.islandAssistantInput || '').trim();
      if (!q) return;

      if (q.includes('壁纸') && /怎么|如何|怎样|哪里|帮助/.test(q)) {
        state.islandAssistantReply = '打开“壁纸”，点选图片即可更换。也可以选择“上传本地壁纸”。';
      } else if (q.includes('暂停') || q.includes('停止播放')) {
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
        if (mins < 1 || mins > 240) {
          state.islandAssistantReply = '计时器支持 1 到 240 分钟。';
          return;
        }
        state.timer.totalSec = mins * 60;
        state.timer.remainSec = mins * 60;
        state.timer.running = true;
        state.islandAssistantReply = '已开始 ' + mins + ' 分钟倒计时。';
        state.islandMode = 'collapsed';
      } else if (q.includes('换壁纸') || q.includes('换一张') || q.includes('壁纸')) {
        if ((q.includes('换一张') || q.includes('刷新')) && isAutoApiWallpaper()) {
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
        state.islandAssistantReply = '已打开 AI 助手。请在助手中输入问题。';
        notify('AI 助手', state.islandAssistantReply);
      }
      state.islandAssistantInput = '';
    }

    return {
      state,
      assistantInput, assistantKey, island, hasActivity, timerText, timerStarted, weatherObj,
      worldTimes,
      currentTrack, desktopLyric, hasLyric,
      onIslandLeftClick,
      onIslandRightClick,
      runAiQuickCommand,
      submitAiIslandCommand,
      openApp,
      togglePlayMusic
    };
  },
  template: `
    <div ref="island" class="di-wrapper" :class="{ 'is-idle': !hasActivity && state.islandMode === 'collapsed', 'is-ios-island': state.isMobile, 'is-active-pill': hasActivity, 'has-lyric': hasLyric }"
      @click.stop @keydown.esc.stop="!$event.isComposing && (state.islandMode = 'collapsed')">
      <div
        class="di-shell"
        :class="{ 'is-expanded-box': state.islandMode === 'overview' || state.islandMode === 'assistant' }"
        @contextmenu="onIslandRightClick"
      >
        <template v-if="state.islandMode === 'collapsed'">
          <svg v-if="!state.isMobile && !hasLyric" class="di-desk-shape" width="236.16" height="36" viewBox="-1 -2 236.16 36" aria-hidden="true">
            <path d="M -1 -2 L -1 0 L 0 0 C 10.54 0 19.08 8.54 19.08 19.08 L 19.08 21.08 C 19.08 28.22 24.86 34 32 34 L 202.16 34 C 209.3 34 215.08 28.22 215.08 21.08 L 215.08 19.08 C 215.08 8.54 223.62 0 234.16 0 L 235.16 0 L 235.16 -2 Z" fill="#000"/>
          </svg>
          <button
            class="di-collapsed" :aria-expanded="state.islandMode !== 'collapsed'"
            @click="onIslandLeftClick" :title="hasLyric ? desktopLyric : state.isMobile ? '灵动岛 · 点击展开系统总览' : '显示活动详情'"
          >
            <template v-if="hasLyric">
              <MusicArtwork :track="currentTrack()" />
              <LyricLine />
              <span v-if="state.timer.running" class="di-lyric-timer" :aria-label="'计时器 ' + timerText">{{ timerText }}</span>
              <span v-else class="di-playing-bars" aria-hidden="true"><span></span><span></span><span></span><span></span></span>
            </template>
            <template v-else-if="hasActivity">
              <MacSymbol v-if="state.timer.running" name="clock" :size="15" />
              <MacSymbol v-else name="music" :size="15" />
              <span v-if="state.timer.running" class="di-activity-label">计时器 {{ timerText }}</span>
              <span v-else class="di-activity-label">{{ currentTrack()?.title || '正在播放' }}</span>
              <span v-if="state.music.playing" class="di-playing-bars"><span></span><span></span><span></span></span>
            </template>
            <span v-else-if="state.isMobile" class="di-camera-lens" aria-hidden="true"></span>
          </button>
        </template>

        <!-- Mode 2: 6-Module Expanded Overview (580px) -->
        <div v-else-if="state.islandMode === 'overview'" class="di-overview">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:9px;font-size:12px;">
            <span style="font-weight:650;">{{ state.isMobile ? '灵动岛总览' : '桌面总览' }}</span>
            <button class="icon-btn" title="收起" @click="state.islandMode='collapsed'"><MacSymbol name="up" /></button>
          </div>
          <div v-if="timerStarted && state.timer.remainSec > 0" class="di-activity-row">
            <MacSymbol name="clock" :size="18" /> 计时器 {{ timerText }}
            <button @click="state.timer.running = !state.timer.running">{{ state.timer.running ? '暂停' : '继续' }}</button>
            <button @click="state.timer.running = false; state.timer.remainSec = 0">结束</button>
          </div>
          <div v-if="state.music.playing" class="di-lyric-row">
            <MusicArtwork :track="currentTrack()" />
            <span>{{ hasLyric ? desktopLyric : currentTrack()?.title }}</span>
            <LyricsPosition class="di-lyrics-picker" expanded-label />
          </div>
          <div class="di-overview-grid">
            <button class="di-ov-card" @click="openApp('notes'); state.islandMode='collapsed'">
              <div class="di-ov-title"><span><MacSymbol name="notes" />备忘录</span><span>{{ state.notes.length }} 项</span></div>
              <div class="di-ov-sub">{{ state.notes.find(n => !n.locked && !n.deletedAt)?.title || '暂无备忘录' }}</div>
            </button>
            <button class="di-ov-card" @click="openApp('calendar'); state.islandMode='collapsed'">
              <div class="di-ov-title"><span><MacSymbol name="calendar" />日历</span><span>待办 {{ state.todos.filter(t=>!t.done).length }}</span></div>
              <div class="di-ov-sub">{{ state.now.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }) }}</div>
            </button>
            <button class="di-ov-card" @click="state.islandMode='assistant'">
              <div class="di-ov-title"><span><MacSymbol name="sparkles" />快捷助手</span><span>{{ state.isMobile ? 'AI 指令' : assistantKey }}</span></div>
              <div class="di-ov-sub">打开应用、播放音乐、计时</div>
            </button>
            <button class="di-ov-card" @click="openApp('weather'); state.islandMode='collapsed'">
              <div class="di-ov-title"><span><MacSymbol name="cloud" />{{ state.weather.currentCity }}</span><span>{{ weatherObj.condition }} {{ weatherObj.temp }}°</span></div>
              <div class="di-ov-sub">{{ weatherObj.isExample ? '示例天气' : weatherObj.wind }}</div>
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
              <div class="di-ov-sub">{{ currentTrack()?.title || '打开音乐选择歌曲' }}</div>
            </button>
          </div>
        </div>

        <!-- Mode 3: AI Assistant Command Island (620px) -->
        <div v-else-if="state.islandMode === 'assistant'" class="di-assistant">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="font-weight:700;font-size:13.5px;color:#c4b5fd;">快捷助手</span>
              <span v-if="!state.isMobile" style="font-size:11px;padding:1px 6px;border-radius:5px;background:rgba(255,255,255,0.12);color:rgba(255,255,255,0.7);">{{ assistantKey }}</span>
            </div>
            <button class="icon-btn" title="关闭" @click="state.islandMode='collapsed'"><MacSymbol name="close" /></button>
          </div>
          <div style="font-size:12px;color:rgba(255,255,255,0.68);margin-bottom:10px;">
            {{ state.islandAssistantReply || '试试打开日历、启动计时器或切换外观。' }}
          </div>
          <form @submit.prevent="submitAiIslandCommand" style="display:flex;gap:8px;margin-bottom:10px;">
            <input
              ref="assistantInput" v-model="state.islandAssistantInput"
              placeholder="播放音乐 / 开一个 5 分钟计时器 / 换壁纸…"
              class="apple-input" aria-label="快捷指令"
            />
            <button type="submit" class="apple-btn" :disabled="!state.islandAssistantInput.trim()">执行</button>
          </form>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            <button
              v-for="chip in ['打开日历', '计时 5 分钟', '怎么换壁纸', state.appearance?.dark ? '切换浅色模式' : '切换深色模式']"
              :key="chip"
              @click="runAiQuickCommand(chip)"
              class="di-chip"
            >{{ chip }}</button>
          </div>
        </div>
      </div>

    </div>
  `
};
