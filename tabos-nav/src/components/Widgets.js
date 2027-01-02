import { confirmAction } from './Dialogs.js';
import { MacSymbol } from './MacSymbol.js';
import { MusicVolumeButton } from './MusicVolumeButton.js';
import { MusicArtwork } from './MusicArtwork.js';
import { MusicMode, LyricsPosition } from './MusicMode.js';
import { folderDimensions } from './FolderSize.js';
import { ref, computed } from '../../vendor/vue.esm-browser.prod.js';
import {
  state,
  currentWeather as cityData,
  weatherSummary,
  openApp,
  currentTrack,
  togglePlayMusic,
  nextTrack,
  prevTrack,
  seekMusic,
  toggleLikeId,

  removeTodo,
  notify
} from '../store/state.js';
import { daily, completeTodo, saveTodo, snooze } from '../store/daily.js';
import { dateKey, advances } from '../store/schedule.js';
import { launch } from '../store/intent.js';
import { nextTitle } from '../store/music-queue.js';
import { resolveIconSvg } from '../data/icons.js';
import { buildCountdownMetrics } from '../data/countdown.js';
import { formatLiteLunar } from '../data/lunar-lite.js';
import { getHolidayInfo } from '../data/holidays.js';

function formatSec(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = String(s % 60).padStart(2, '0');
  return `${m}:${r}`;
}

export const MusicWidget = {
  components: { MacSymbol, MusicArtwork, MusicVolumeButton, MusicMode, LyricsPosition },
  setup() {
    const tr = computed(() => currentTrack());
    const musicIcon = resolveIconSvg({ iconKey: 'music' });
    const isLiked = computed(() => tr.value && state.music.likedIds.includes(tr.value.id));

    function toggleLike() {
      if (!tr.value) return;
      toggleLikeId(tr.value.id);
      if (isLiked.value) notify('已加入我喜欢', tr.value.title);
    }

    return {
      state,
      tr,
      musicIcon, nextTitle,
      isLiked,
      formatSec,
      toggleLike,
      seekMusic,
      togglePlayMusic,
      nextTrack,
      prevTrack,
      openApp
    };
  },
  template: `
    <div class="widget-card widget-music" @click="openApp('music')">
      <div class="wm-inner">
        <div class="wm-top">
          <span class="wm-cover">
            <MusicArtwork :track="tr"><span v-html="musicIcon"></span></MusicArtwork>
          </span>
          <div class="wm-meta">
            <div class="wm-title">{{ tr?.title || '唱片机歌单' }}</div>
            <div class="wm-artist">{{ tr?.artist }}</div>
          </div>
          <MusicMode />
          <button class="wm-more" title="打开音乐播放器" aria-label="打开音乐播放器" @click.stop="openApp('music')">
            <MacSymbol name="ellipsis" :size="18" />
          </button>
        </div>

        <div class="wm-progress-row" @click.stop>
          <input type="range" v-slider aria-label="播放进度" min="0" :max="tr?.duration || 1" step="0.1"
            :value="state.music.currentTime" :disabled="!tr?.duration" :aria-valuetext="formatSec(state.music.currentTime)"
            @input="seekMusic($event.target.valueAsNumber)" />
          <span>{{ formatSec(state.music.currentTime) }}</span>
          <span class="wm-volume"><MacSymbol name="sound" :size="13" />{{ state.settings.soundVolume }}%</span>
          <span>−{{ formatSec((tr?.duration || 0) - state.music.currentTime) }}</span>
        </div>

        <div class="wm-controls" @click.stop>
          <button class="wm-like" title="喜欢" :aria-pressed="!!isLiked" :disabled="!tr" @click="toggleLike">
            <MacSymbol name="heart" :size="20" />
          </button>
          <MusicVolumeButton />
          <button class="wm-skip" title="上一首" :disabled="!tr" @click="prevTrack">
            <MacSymbol name="rewind" :size="24" />
          </button>
          <button class="wm-play" :title="state.music.playing ? '暂停' : '播放'" :disabled="!tr" @click="togglePlayMusic()">
            <MacSymbol :name="state.music.playing ? 'pause' : 'play'" :size="30" />
          </button>
          <button class="wm-skip" :title="nextTitle(state.music)" aria-label="下一首" :disabled="!tr" @click="nextTrack">
            <MacSymbol name="fastForward" :size="24" />
          </button>
          <MusicVolumeButton increase />
          <LyricsPosition class="wm-lyrics" />
        </div>
      </div>
    </div>
  `
};

// Use the same vector symbols for the city summary and the forecast, including offline.
export const WeatherSymbol = {
  props: { condition: String, night: Boolean },
  setup(props) {
    const symbol = computed(() => {
      switch (props.condition) {
        case '晴': return props.night ? 'moon' : 'sun';
        case '☀️': return 'sun';
        case '🌙': return 'moon';
        case '雨':
        case '雷雨':
        case '⛈️':
        case '🌦️': return 'showers';
        case '雪':
        case '❄️': return 'snow';
        case '⛅': return 'partly';
        case '多云':
        case '晴间多云': return props.night ? 'cloudMoon' : 'partly';
        default: return 'cloud';
      }
    });
    return { symbol };
  },
  template: `
    <svg viewBox="0 0 40 36" fill="currentColor" aria-hidden="true">
      <g v-if="symbol === 'sun' || symbol === 'partly' || symbol === 'showers'"
        :transform="symbol === 'sun' ? 'translate(20 18)' : 'translate(14 14) scale(.78)'"
        fill="#ffda48">
        <circle r="8.5" />
        <path d="M0-12v-4M0 12v4M12 0h4M-12 0h-4M8.5 8.5l2.8 2.8M-8.5-8.5l-2.8-2.8M8.5-8.5l2.8-2.8M-8.5 8.5l-2.8 2.8"
          stroke="#ffda48" stroke-width="2.8" stroke-linecap="round" />
      </g>
      <path v-if="symbol === 'moon' || symbol === 'cloudMoon'" fill="#fff4c9"
        :transform="symbol === 'moon' ? '' : 'translate(-1 0) scale(.77)'"
        d="M19 3a15 15 0 1 0 16 19A15 15 0 0 1 19 3Z" />
      <path v-if="symbol !== 'sun' && symbol !== 'moon'"
        :transform="symbol === 'cloud' ? 'translate(-4 -6) scale(1.08)' : symbol === 'showers' ? 'translate(3 0) scale(.84)' : ''"
        d="M14 32a7 7 0 0 1-.8-13.95A10.2 10.2 0 0 1 33 20a6 6 0 0 1 0 12Z" />
      <path v-if="symbol === 'showers'" d="M17 30l-2 4m9-4-2 4m9-4-2 4"
        stroke="#a9e6ff" stroke-width="2.7" stroke-linecap="round" />
      <path v-if="symbol === 'snow'" d="M14 34h.1m7 0h.1m7 0h.1"
        stroke="white" stroke-width="3" stroke-linecap="round" />
    </svg>
  `
};

export const WeatherWidget = {
  components: { WeatherSymbol, MacSymbol },
  setup() {
    const hourly = computed(() => state.weather.forecastMode === 'hourly');
    const night = computed(() => cityData.value.night ?? (state.now.getHours() < 6 || state.now.getHours() >= 18));
    const forecast = computed(() => {
      const city = cityData.value;
      return hourly.value ? city.hourly : city.daily;
    });

    return { cityData, weatherSummary, hourly, night, forecast, openApp };
  },
  template: `
    <div class="widget-card widget-weather" :class="{ 'is-night': night }"
      @click="openApp('weather')" title="打开并刷新天气">
      <button v-if="!cityData.forecastAt" class="ww-empty" :aria-label="'打开' + cityData.city + '天气，' + weatherSummary">
        <span class="ww-city">{{ cityData.city }}</span>
        <MacSymbol :name="cityData.refreshFailed ? 'refresh' : 'cloud'" :size="28" />
        <span>{{ cityData.refreshFailed ? '点按重试' : weatherSummary }}</span>
      </button>
      <div v-else class="ww-body">
        <div class="ww-current">
          <div>
            <span class="ww-city">
              {{ cityData.city }}
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M14.8 1.2a.8.8 0 0 0-.9-.16L1.4 6.45a.79.79 0 0 0 .2 1.5l5.65.8.8 5.65a.79.79 0 0 0 1.5.2l5.4-12.5a.8.8 0 0 0-.15-.9Z" />
              </svg>
            </span>
            <div class="ww-temp">{{ cityData.temp }}°</div>
          </div>
          <button class="ww-details"
            :title="cityData.updatedAt + ' 更新 · 体感 ' + cityData.feelsLike + '° · ' + cityData.wind"
            :aria-label="'打开' + cityData.city + '天气，' + cityData.condition + '，最高' + cityData.high + '°，最低' + cityData.low + '°'">
            <WeatherSymbol class="ww-top-icon" :condition="cityData.condition" :night="night" />
            <span class="ww-range">最高{{ cityData.high }}°&ensp;最低{{ cityData.low }}°</span>
          </button>
        </div>
        <div class="ww-forecast-grid" :class="{ 'is-daily': !hourly }">
          <span v-for="(item, i) in forecast" :key="i" class="ww-fc-col">
            <span class="ww-fc-lbl">{{ item.label }}</span>
            <WeatherSymbol class="ww-fc-img" :condition="item.icon" :night="hourly && !i && night" />
            <span v-if="hourly">{{ item.temp }}°</span>
            <span v-else>{{ item.high }}° <span class="ww-low">{{ item.low }}°</span></span>
          </span>
        </div>
      </div>
    </div>
  `
};

export const ClockWidget = {
  setup() {
    const dial = resolveIconSvg({ iconKey: 'clock' });
    const description = computed(() => state.now.toLocaleString('zh-CN', {
      month: 'long', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit'
    }));
    return { description, dial, openApp };
  },
  template: `
    <div class="widget-card widget-clock" @click="openApp('clock')" :title="description">
      <div class="wc-dial" role="img" :aria-label="description" v-html="dial"></div>
    </div>
  `
};

export const NotesWidget = {
  components: { MacSymbol },
  setup() {
    const icon = resolveIconSvg({ iconKey: 'notes' });
    const note = computed(() => {
      const visible = state.notes.filter(n => !n.deletedAt && !n.locked);
      return visible.find(n => n.id === daily.pinnedNote) ||
        visible.sort((a,b) => Number(!!b.pinned) - Number(!!a.pinned) || (b.modified || 0) - (a.modified || 0))[0];
    });
    const preview = computed(() => {
      const lines = (note.value?.content || '')
        .replace(/!\[.*?\]\(note-image:[^)]+\)/g, '〔图片〕')
        .replace(/^#+\s*/gm, '')
        .replace(/[*_`~]/g, '')
        .replace(/^-\s*/gm, '• ')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      if (lines[0] === note.value?.title) lines.shift();
      return lines.slice(0, 3).join('\n');
    });
    return { state, daily, icon, note, preview, launch };
  },
  template: `
    <div class="widget-card widget-notes" @click="launch('notes',{action:'show',id:note?.id})">
      <div class="wn-small" v-html="icon" aria-hidden="true"></div>
      <div class="wn-header">
        <MacSymbol name="folder" :size="18" />备忘录
        <button v-if="note" class="wn-eye" :aria-pressed="state.notesPrivacyMask"
          @click.stop="state.notesPrivacyMask = !state.notesPrivacyMask"
          :title="state.notesPrivacyMask ? '显示预览' : '隐藏预览'">
          <MacSymbol :name="state.notesPrivacyMask ? 'eyeOff' : 'eye'" :size="18" />
        </button>
      </div>
      <div v-if="note && !state.notesPrivacyMask" class="wn-body">
        <strong>{{ note.title || '无标题' }}</strong>
        <p v-if="!daily.noteTitleOnly">{{ preview }}</p>
      </div>
      <div v-else class="wn-empty">
        <MacSymbol :name="note ? 'eyeOff' : 'compose'" :size="34" />
        {{ note ? '预览已隐藏' : '暂无备忘录' }}
      </div>
    </div>
  `
};

export const CountdownWidget = {
  setup() {
    const metrics = computed(() => buildCountdownMetrics(state.now));
    return { metrics, openApp };
  },
  template: `
    <div class="widget-card widget-countdown" role="group" aria-label="时间倒计时" @click="openApp('countdown')">
      <img class="widget-landscape" src="../assets/ui/widgets/countdown-forest.webp" alt="" draggable="false" loading="lazy" />
      <div class="wcd-content">
        <svg class="wcd-rings" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="11" aria-hidden="true">
          <g v-for="(item, index) in metrics.items" :key="item.id" :data-countdown="item.id" transform="rotate(-90 50 50)">
            <circle cx="50" cy="50" :r="44 - index * 13" stroke-opacity=".22" />
            <circle cx="50" cy="50" :r="44 - index * 13" stroke-linecap="round"
              pathLength="100" :stroke-dasharray="item.percent + ' 100'" />
          </g>
        </svg>
        <div class="wcd-legend">
          <div v-for="item in metrics.items" :key="item.id" class="wcd-row" :data-countdown="item.id"
            role="progressbar" :aria-label="item.title" aria-valuemin="0" aria-valuemax="100"
            :aria-valuenow="item.displayPct" :aria-valuetext="'还剩 ' + item.days + ' 天，剩余 ' + item.percentText">
            <span class="wcd-title">{{ item.title }}</span>
            <span class="wcd-stats"><strong>{{ item.days }}</strong>天<span class="wcd-pct">{{ item.percentText }}</span></span>
          </div>
        </div>
      </div>
    </div>
  `
};

export const WalletWidget = CountdownWidget;

export const CalendarWidget = {
  components: { MacSymbol },
  setup() {
    const showTodos = ref(false);
    const todoTab = ref('pending');
    const pendingCount = computed(() => state.todos.filter(t => !t.done).length);
    const showQuickAdd = ref(false);
    const newTodoText = ref('');
    const newTodoRemind = ref(false);
    const todoTime = ref('09:00');
    const todoDate = ref(dateKey());
    const advance = ref(0);

    // Only rebuild the month and lunar date when the local calendar day changes.
    const today = computed(() => new Date(state.now).setHours(0, 0, 0, 0));
    const calMeta = computed(() => {
      const d = new Date(today.value);
      const year = d.getFullYear();
      const month = d.getMonth();
      const firstWeekday = new Date(year, month, 1).getDay();
      const dayCount = new Date(year, month + 1, 0).getDate();
      const dayOfYear = (Date.UTC(year, month, d.getDate()) - Date.UTC(year, 0, 0)) / 86400000;
      const weekOfYear = Math.ceil((dayOfYear + new Date(year, 0, 1).getDay()) / 7);
      const lunarInfo = formatLiteLunar(d);
      const holidays = {};
      for (let dayNum = 1; dayNum <= dayCount; dayNum++) {
        const h = getHolidayInfo(year, month, dayNum);
        if (h) holidays[dayNum] = h;
      }
      return {
        yearMonth: `${year}年${month + 1}月`,
        day: d.getDate(),
        weekday: '星期' + '日一二三四五六'[d.getDay()],
        lunar: lunarInfo.monthDay,
        todayHoliday: holidays[d.getDate()] || null,
        holidays,
        dayWeekCount: `第${dayOfYear}天 · 第${weekOfYear}周`,
        firstWeekday,
        dayCount
      };
    });

    const filteredTodos = computed(() =>
      state.todos.filter((t) => (todoTab.value === 'pending' ? !t.done : t.done))
    );

    async function addQuickTodo() {
      const title = newTodoText.value.trim();
      if (!title) return;
      if (!await saveTodo({ title, date: todoDate.value, time: todoTime.value, remind: newTodoRemind.value,
        advance: advance.value, repeat: 'none', category:'个人' })) return;
      todoTab.value = 'pending';
      newTodoText.value = '';
      showQuickAdd.value = false;
      notify('已新建待办', title);
    }

    async function deleteWidgetTodo(id) {
      const todo = state.todos.find(t => t.id === id);
      if (!todo || !await confirmAction({
        title: '删除待办事项？', message: '“' + todo.title + '”将被永久删除。', confirmLabel: '删除', destructive: true
      })) return;
      const idx = state.todos.findIndex((t) => t.id === id);
      if (idx !== -1) state.todos.splice(idx, 1);
      await removeTodo(id);
    }

    return {
      showTodos,
      todoTab,
      pendingCount,
      showQuickAdd,
      newTodoText,
      newTodoRemind, todoTime, todoDate, advance, advances, snooze,
      calMeta,
      filteredTodos,
      addQuickTodo,
      toggleTodoDone: completeTodo,
      deleteWidgetTodo,
      openApp
    };
  },
  template: `
    <div class="widget-card widget-calendar" :class="{ 'wcal-editing':showTodos && showQuickAdd && newTodoRemind }" @click="openApp('calendar')">
      <div class="wcal-left">
        <div class="wcal-ym">{{ calMeta.yearMonth }}</div>
        <div class="wcal-weekday">
          <span>{{ calMeta.weekday }}</span>
          <i v-if="calMeta.todayHoliday" class="wcal-today-tag" :class="'is-' + calMeta.todayHoliday.kind">{{ calMeta.todayHoliday.badge }}</i>
        </div>
        <div class="wcal-day">{{ calMeta.day }}</div>
        <div class="wcal-lunar">{{ calMeta.todayHoliday?.festivalLabel || calMeta.lunar }}</div>
        <div class="wcal-weeknum">{{ calMeta.dayWeekCount }}</div>
        <div class="wcal-shortcuts">
          <button class="wcal-toggle" :aria-expanded="showTodos" @click.stop="showTodos = !showTodos">
            <MacSymbol :name="showTodos ? 'calendar' : 'list'" :size="14" />
            {{ showTodos ? '月历' : '待办' }}<span v-if="!showTodos && pendingCount">{{ pendingCount }}</span>
          </button>
          <button v-if="!showTodos" class="wcal-circle-btn" title="新建待办" @click.stop="showTodos = true; showQuickAdd = true">
            <MacSymbol name="plus" :size="14" />
          </button>
        </div>
      </div>

      <div v-if="!showTodos" class="wcal-month">
        <div class="wcal-grid">
          <span v-for="label in '日一二三四五六'" :key="label" class="wcal-label">{{ label }}</span>
          <span v-for="n in calMeta.firstWeekday" :key="'blank' + n"></span>
          <span
            v-for="day in calMeta.dayCount"
            :key="day"
            :aria-current="day === calMeta.day ? 'date' : null"
            :data-holiday="calMeta.holidays[day]?.kind || null"
            :data-badge="calMeta.holidays[day]?.badge || null"
            :title="calMeta.holidays[day]?.summary || null"
          >{{ day }}</span>
        </div>
      </div>

      <div v-else class="wcal-right" @click.stop>
        <div class="wcal-toolbar">
          <div class="wcal-tabs">
            <button :class="{ active: todoTab === 'pending' }" @click="todoTab = 'pending'">进行中</button>
            <button :class="{ active: todoTab === 'done' }" @click="todoTab = 'done'">已完成</button>
          </div>
          <div class="wcal-actions">
            <button class="wcal-circle-btn" :aria-pressed="newTodoRemind" :class="{ active: newTodoRemind }" title="设提醒" @click="newTodoRemind = !newTodoRemind; showQuickAdd = true">
              <MacSymbol name="bell" :size="15" />
            </button>
            <button class="wcal-circle-btn" :title="showQuickAdd ? '取消新建' : '新建待办'" @click="showQuickAdd = !showQuickAdd">
              <MacSymbol :name="showQuickAdd ? 'close' : 'plus'" :size="14" />
            </button>
          </div>
        </div>

        <form v-if="showQuickAdd" class="wcal-quick-form" @submit.prevent="addQuickTodo">
          <input v-model="newTodoText" placeholder="新建待办" aria-label="待办内容" autofocus />
          <button type="submit">保存</button>
          <template v-if="newTodoRemind">
            <input type="date" aria-label="待办日期" required v-model="todoDate" />
            <input type="time" aria-label="待办时间" required v-model="todoTime" />
            <select v-model.number="advance" aria-label="提前提醒">
              <option v-for="(label,key) in advances" :key="key" :value="key">{{label}}</option>
            </select>
          </template>
        </form>

        <div v-else-if="filteredTodos.length" class="wcal-todo-list">
          <div v-for="td in filteredTodos.slice(0, 3)" :key="td.id" class="wcal-todo-item" style="justify-content:space-between;">
            <label style="display:flex;align-items:center;gap:6px;min-width:0;cursor:pointer;flex:1;">
              <input type="checkbox" :checked="td.done" @change="toggleTodoDone(td)" />
              <span :class="{ done: td.done }" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"><MacSymbol v-if="td.remind" name="bell" :size="11" /> {{ td.title }}</span>
            </label>
            <button v-if="td.lastAlert && !td.done" class="icon-btn" title="延迟 10 分钟" @click="snooze(td)"><MacSymbol name="clock"/></button>
            <button v-if="!td.contactId" class="icon-btn" title="删除待办" @click="deleteWidgetTodo(td.id)"><MacSymbol name="close" :size="13" /></button>
          </div>
        </div>

        <div v-else class="wcal-empty">{{ todoTab === 'pending' ? '暂无待办' : '暂无已完成事项' }}</div>
      </div>
    </div>
  `
};

export const CalculatorWidget = {
  setup() {
    const icon = resolveIconSvg({ iconKey: 'calculator' });
    return { state, icon, openApp };
  },
  template: `
    <div class="widget-card widget-calculator" @click="openApp('calculator')">
      <div class="wcalc-glyph" v-html="icon" aria-hidden="true"></div>
      <span class="wcalc-value" :style="{ '--digits': state.calculatorDisplay.length }"
        :title="state.calculatorDisplay">{{ state.calculatorDisplay }}</span>
    </div>
  `
};

export const FolderWidget = {
  components: { MacSymbol },
  props: ['item'],
  setup(props) {
    const dimensions = computed(() => folderDimensions(props.item));
    const columns = computed(() => {
      const [w, h] = dimensions.value;
      return w === 2 && h === 1 ? 4 : Math.min(6, Math.max(2, w));
    });
    const rows = computed(() => {
      const [w, h] = dimensions.value;
      return Math.min(6, w === 1 ? h * 2 : h);
    });
    const previewChildren = computed(() => (props.item.children || []).slice(0, columns.value * rows.value));
    return { columns, rows, previewChildren, resolveIconSvg };
  },
  template: `
    <div
      class="widget-card widget-folder"
      role="button" tabindex="0" :aria-label="item.title"
      @keydown.enter.space.prevent="$event.currentTarget.click()"
      :class="'folder-' + item.folderStyle"
      :style="{ '--folder-columns': columns, '--folder-rows': rows }"
    >
      <MacSymbol v-if="!previewChildren.length" class="folder-outline" name="folder" :size="30" />
      <div
        v-for="child in previewChildren"
        :key="child.id"
        class="folder-mini-icon"
        v-html="resolveIconSvg(child)"
      ></div>
    </div>
  `
};
