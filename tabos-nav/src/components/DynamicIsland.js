// Live activities in the center of the menu bar.
import { computed, ref, watch } from '../../vendor/vue.esm-browser.prod.js';
import {
  state,
  desktopTick,
  currentWeather,
  weatherSummary,
  openApp,
  currentTrack,
  desktopLyricsPosition,
  desktopLyric,
  prevTrack,
  nextTrack,
  togglePlayMusic,
  isAutoApiWallpaper,
  refreshAutoWallpaper,
  notify
} from '../store/state.js';
import { PRESET_WALLPAPERS } from '../data/defaults.js';
import { buildCountdownMetrics } from '../data/countdown.js';
import { upcomingEvents } from '../data/event-dates.js';
import { getHolidayInfo } from '../data/holidays.js';
import { formatLiteLunar } from '../data/lunar-lite.js';
import { daily } from '../store/daily.js';
import { nextTitle } from '../store/music-queue.js';
import { asDate, dateKey } from '../store/schedule.js';
import { STOCK_INDICES, buildStockRow } from '../store/stocks.js';

import { MacSymbol } from './MacSymbol.js';
import { MusicArtwork } from './MusicArtwork.js';
import { LyricsPosition } from './MusicMode.js';
import { LyricLine } from './LyricLine.js';

const secondsPerItem = 5;
function formatTimer(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function useIslandFeed(hasLyric, timerText) {
  const active = ref('weather');
  const periodIndex = ref(0);
  const minute = computed(() => Math.floor(state.now.getTime() / 60000));
  const timers = computed(() => daily.timers.filter(t => t.end));
  const events = computed(() => upcomingEvents(state.countdownEvents, new Date(minute.value * 60000)));
  const pending = computed(() => state.todos.filter(t => !t.done).length);
  const today = computed(() => dateKey(state.now));
  const periods = computed(() => buildCountdownMetrics(asDate(today.value)).items);

  const items = computed(() => {
    const rows = [];
    if (state.music.playing) rows.push({ id: 'music', icon: 'music', label: currentTrack()?.title || '正在播放' });
    if (state.timer.running) rows.push({ id: 'timer', icon: 'clock', label: '计时器' });
    for (const timer of timers.value) {
      rows.push({ id: timer.id, icon: 'clock', label: timer.label, timer });
    }

    rows.push({ id: 'weather', icon: 'cloud', label: currentWeather.value.city, value: weatherSummary.value });
    for (const def of STOCK_INDICES) {
      const stock = buildStockRow(def, state.now);
      if (!stock.sessionOpen || !stock.ready || !Number.isFinite(stock.changePct)) continue;
      rows.push({
        id: 'stock-' + stock.id, icon: 'chart', tone: stock.tone,
        label: stock.shortTitle, price: stock.priceText, value: stock.pctText
      });
    }
    for (const { event, eventIndex, status } of events.value) {
      rows.push({ id: 'event-' + eventIndex, icon: 'flag', label: event.title, value: status.label });
    }
    const now = asDate(today.value);
    const holiday = getHolidayInfo(now.getFullYear(), now.getMonth(), now.getDate());
    rows.push({
      id: 'calendar', icon: 'calendar',
      label: (now.getMonth() + 1) + '月' + now.getDate() + '日 周' + '日一二三四五六'[now.getDay()],
      value: holiday?.festivalLabel || formatLiteLunar(now).monthDay
    });
    if (pending.value) rows.push({ id: 'todos', icon: 'list', label: '待办事项', value: pending.value + ' 项未完成' });
    const period = periods.value[periodIndex.value];
    rows.push({ id: 'period', icon: 'clock', label: period.title, value: '还剩 ' + period.days + ' 天' });
    return rows;
  });
  // Keep real lyrics visible across entire verses. Title-only tracks still rotate.
  const followLyrics = computed(() => hasLyric.value && !!currentTrack()?.lyrics?.length);
  const item = computed(() => followLyrics.value ? items.value[0]
    : items.value.find(row => row.id === active.value) || items.value[0]);
  const value = computed(() => {
    const row = item.value;
    if (row.id === 'timer') return timerText.value;
    if (row.timer) {
      const now = Math.max(desktopTick.value, Date.now());
      return formatTimer(Math.max(0, Math.ceil((row.timer.end - now) / 1000)));
    }
    return row.value;
  });
  const showLyric = computed(() => item.value.id === 'music' && hasLyric.value);
  const description = computed(() => showLyric.value ? desktopLyric.value
    : [item.value.label, item.value.price, value.value].filter(Boolean).join(' '));

  // Switch on a new activity, never on a lyric change or a timer's next second.
  let elapsed = 0;
  function show(id) {
    active.value = id;
    elapsed = 0;
  }
  watch([() => state.music.playing, hasLyric, currentTrack], ([playing]) => {
    if (playing) show('music');
    else if (state.timer.running) show('timer');
    else if (active.value === 'music') show(timers.value[0]?.id || 'weather');
  }, { immediate: true });
  watch(() => state.timer.running, running => { if (running) show('timer'); });
  watch(() => timers.value[0]?.id, id => { if (id) show(id); });
  watch(desktopTick, () => {
    if (state.islandMode !== 'collapsed' || followLyrics.value) return;
    if (++elapsed < secondsPerItem) return;
    const rows = items.value;
    const index = rows.indexOf(item.value);
    // Rotate week, month and year over successive rounds to keep other items frequent.
    if (item.value.id === 'period') periodIndex.value = (periodIndex.value + 1) % periods.value.length;
    show(rows[(index + 1) % rows.length].id);
  });
  return { item, value, showLyric, description, pending };
}

export const DynamicIsland = {
  components: { MacSymbol, MusicArtwork, LyricsPosition, LyricLine },
  setup() {
    const assistantInput = ref(null);
    const island = ref(null);
    const assistantKey = /Mac|iPhone|iPad/.test(navigator.platform) ? '⇧⌘K' : 'Ctrl Shift K';
    const hasActivity = computed(() => state.timer.running || state.music.playing);
    const hasLyric = computed(() => desktopLyricsPosition.value === 'island');
    // Keep the current song available after pause, but hide an unplayed queue.
    const overviewTrack = ref(null);
    watch([currentTrack, () => state.music.playing], ([track, playing]) => {
      if (playing) overviewTrack.value = track;
      else if (track !== overviewTrack.value) overviewTrack.value = null;
    }, { immediate: true });
    // A new timer can be paused before its first tick; its full duration is still valid.
    const timerStarted = ref(state.timer.running);
    watch(() => state.timer.running, running => { if (running) timerStarted.value = true; });
    const timerText = computed(() => formatTimer(Math.max(0, state.timer.remainSec)));
    let invoker;
    watch(() => state.islandMode, (mode, oldMode) => {
      if (oldMode === 'collapsed') invoker = document.activeElement;
      if (mode === 'assistant') assistantInput.value?.focus({ preventScroll: true });
      if (mode === 'overview') island.value?.querySelector('.di-overview .icon-btn')?.focus({ preventScroll: true });
      if (mode === 'collapsed' && document.activeElement === document.body && invoker?.isConnected) {
        invoker.focus({ preventScroll: true });
      }
    }, { flush: 'post' });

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
      } else if (q.includes('股市') || q.includes('股票') || q.includes('纳斯达克') || q.includes('标普') || q.includes('上证')) {
        openApp('stocks');
        state.islandAssistantReply = '已为你打开股市面板与指数行情。';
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
      ...useIslandFeed(hasLyric, timerText),
      assistantInput, assistantKey, island, hasActivity, timerText, timerStarted, currentWeather, weatherSummary,
      worldTimes,
      currentTrack, overviewTrack, desktopLyric, hasLyric,
      onIslandLeftClick,
      onIslandRightClick,
      runAiQuickCommand,
      submitAiIslandCommand,
      openApp,
      prevTrack, togglePlayMusic, nextTrack, nextTitle
    };
  },
  template: `
    <div ref="island" class="di-wrapper" :class="{ 'is-ios-island': state.isMobile, 'is-active-pill': hasActivity, 'has-lyric': hasLyric }"
      @click.stop @keydown.esc.stop="!$event.isComposing && (state.islandMode = 'collapsed')">
      <div
        class="di-shell"
        :class="{ 'is-expanded-box': state.islandMode === 'overview' || state.islandMode === 'assistant' }"
        @contextmenu="onIslandRightClick"
      >
        <template v-if="state.islandMode === 'collapsed'">
          <button
            class="di-collapsed" :aria-expanded="state.islandMode !== 'collapsed'"
            @click="onIslandLeftClick" :title="description + ' · 点击展开总览'" :aria-label="'灵动岛，' + description + '，点击展开总览'"
          >
            <span class="di-item" :key="item.id" :data-activity="item.id" :data-icon="item.icon" :data-tone="item.tone">
              <template v-if="showLyric">
                <MusicArtwork :track="currentTrack()" />
                <LyricLine />
              </template>
              <template v-else>
                <MacSymbol :name="item.icon" :size="15" />
                <span class="di-activity-label">
                  <span>{{ item.label }}<span v-if="item.price" class="di-price">{{ item.price }}</span></span>
                </span>
                <span v-if="value" class="di-value">{{ value }}</span>
              </template>
              <template v-if="item.id === 'music'">
                <span v-if="state.timer.running" class="di-lyric-timer" :aria-label="'计时器 ' + timerText">{{ timerText }}</span>
                <span v-else class="di-playing-bars" aria-hidden="true"><span></span><span></span><span></span><span></span></span>
              </template>
            </span>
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
          <div v-if="overviewTrack" class="di-lyric-row">
            <div class="di-track-info">
              <MusicArtwork :track="overviewTrack" />
              <span class="di-track-text">{{ hasLyric ? desktopLyric : overviewTrack.title }}</span>
            </div>
            <div class="di-music-controls" role="group" aria-label="音乐播放控制">
              <button class="icon-btn" title="上一首" aria-label="上一首" @click="prevTrack">
                <MacSymbol name="rewind" :size="19" />
              </button>
              <button class="icon-btn di-play" :title="state.music.playing ? '暂停' : '播放'"
                :aria-label="state.music.playing ? '暂停' : '播放'" @click="togglePlayMusic()">
                <MacSymbol :name="state.music.playing ? 'pause' : 'play'" :size="19" />
              </button>
              <button class="icon-btn" :title="nextTitle(state.music)" aria-label="下一首" @click="nextTrack">
                <MacSymbol name="fastForward" :size="19" />
              </button>
            </div>
            <LyricsPosition class="di-lyrics-picker" expanded-label />
          </div>
          <div class="di-overview-grid">
            <button class="di-ov-card" @click="openApp('notes'); state.islandMode='collapsed'">
              <div class="di-ov-title"><span><MacSymbol name="notes" />备忘录</span><span>{{ state.notes.length }} 项</span></div>
              <div class="di-ov-sub">{{ state.notes.find(n => !n.locked && !n.deletedAt)?.title || '暂无备忘录' }}</div>
            </button>
            <button class="di-ov-card" @click="openApp('calendar'); state.islandMode='collapsed'">
              <div class="di-ov-title"><span><MacSymbol name="calendar" />日历</span><span>待办 {{ pending }}</span></div>
              <div class="di-ov-sub">{{ state.now.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }) }}</div>
            </button>
            <button class="di-ov-card" @click="state.islandMode='assistant'">
              <div class="di-ov-title"><span><MacSymbol name="sparkles" />快捷助手</span><span>{{ state.isMobile ? 'AI 指令' : assistantKey }}</span></div>
              <div class="di-ov-sub">打开应用、播放音乐、计时</div>
            </button>
            <button class="di-ov-card" @click="openApp('weather'); state.islandMode='collapsed'">
              <div class="di-ov-title"><span><MacSymbol name="cloud" />{{ currentWeather.city }}</span><span>{{ weatherSummary }}</span></div>
              <div class="di-ov-sub">{{ currentWeather.wind || '查看天气' }}</div>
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
