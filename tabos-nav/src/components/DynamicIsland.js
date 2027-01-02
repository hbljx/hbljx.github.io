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
  togglePlayMusic
} from '../store/state.js';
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
import { AppleIntelligencePanel } from './AppleIntelligencePanel.js';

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
  components: { MacSymbol, MusicArtwork, LyricsPosition, LyricLine, AppleIntelligencePanel },
  setup() {
    const island = ref(null);
    const aiEnergized = ref(false);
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
      if (mode !== 'assistant') aiEnergized.value = false;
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
      if (state.islandMode === 'assistant' || e.target.closest('input, textarea')) return;
      closeMenus();
      e.preventDefault();
      state.islandMode = state.islandMode === 'overview' ? 'collapsed' : 'overview';
    }

    return {
      state,
      ...useIslandFeed(hasLyric, timerText),
      aiEnergized, assistantKey, island, hasActivity, timerText, timerStarted, currentWeather, weatherSummary,
      worldTimes,
      currentTrack, overviewTrack, desktopLyric, hasLyric,
      onIslandLeftClick,
      onIslandRightClick,
      openApp,
      prevTrack, togglePlayMusic, nextTrack, nextTitle
    };
  },
  template: `
    <div v-if="state.islandMode === 'assistant'" class="ai-screen-aura" :class="{ 'is-energized': aiEnergized }" aria-hidden="true"></div>
    <div ref="island" class="di-wrapper" :class="{ 'is-ios-island': state.isMobile, 'is-active-pill': hasActivity, 'has-lyric': hasLyric, 'is-assistant-open': state.islandMode === 'assistant' }"
      @click.stop @keydown.esc.stop="!$event.isComposing && (state.islandMode = 'collapsed')">
      <div
        class="di-shell"
        :class="{
          'is-expanded-box': state.islandMode === 'overview' || state.islandMode === 'assistant',
          'is-ai-assistant': state.islandMode === 'assistant'
        }"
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
            <button class="di-ov-card di-ov-ai" @click="state.islandMode='assistant'">
              <div class="di-ov-title"><span><MacSymbol name="sparkles" />快捷助手</span><span>{{ state.isMobile ? 'AI 指令' : assistantKey }}</span></div>
              <div class="di-ov-sub">Apple Intelligence · 指令与问答</div>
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

        <!-- Mode 3: Apple Intelligence Flowing-Light Quick Assistant -->
        <AppleIntelligencePanel
          v-else-if="state.islandMode === 'assistant'"
          @close="state.islandMode = 'collapsed'"
          @activity="aiEnergized = $event"
        />
      </div>

    </div>
  `
};
