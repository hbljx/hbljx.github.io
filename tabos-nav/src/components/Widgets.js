import { confirmAction } from './Dialogs.js';
import { MacSymbol } from './MacSymbol.js';
import { ref, computed } from '../../vendor/vue.esm-browser.prod.js';
import {
  state,
  openApp,
  currentTrack,
  togglePlayMusic,
  nextTrack,
  prevTrack,
  seekMusic,
  persistTodo,
  removeTodo,
  notify
} from '../store/state.js';
import { resolveIconSvg } from '../data/icons.js';
import { buildCountdownMetrics } from '../data/countdown.js';

function formatSec(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = String(s % 60).padStart(2, '0');
  return `${m}:${r}`;
}

const CLOUDY_ICON_FALLBACK =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="19" cy="12" r="6" fill="#ffd60a"/><path d="M9,24 L23,24 C26.2,24 28.5,21.8 28.5,19 C28.5,16.4 26.5,14.3 23.8,14 C23,10.6 19.8,8.2 16,8.2 C11.8,8.2 8.3,11.4 8,15.6 C5.4,16 3.5,18.1 3.5,20.6 C3.5,22.6 5.8,24 9,24 Z" fill="#ffffff"/></svg>`
  );

const CALC_ICON_FALLBACK =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect x="8" y="4" width="32" height="40" rx="7" fill="#1c1c1e"/><rect x="13" y="9" width="22" height="9" rx="2.5" fill="#48484a"/><circle cx="16" cy="24" r="2.6" fill="#a1a1aa"/><circle cx="24" cy="24" r="2.6" fill="#a1a1aa"/><circle cx="32" cy="24" r="2.6" fill="#ff9f0a"/><circle cx="16" cy="31" r="2.6" fill="#71717a"/><circle cx="24" cy="31" r="2.6" fill="#71717a"/><circle cx="32" cy="31" r="2.6" fill="#ff9f0a"/><circle cx="16" cy="38" r="2.6" fill="#71717a"/><circle cx="24" cy="38" r="2.6" fill="#71717a"/><circle cx="32" cy="38" r="2.6" fill="#ff9f0a"/></svg>`
  );

export const MusicWidget = {
  components: { MacSymbol },
  setup() {
    const tr = computed(() => currentTrack());
    const musicIcon = resolveIconSvg({ iconKey: 'music' });
    const isLiked = computed(() => tr.value && state.music.likedIds.includes(tr.value.id));

    function toggleLike() {
      if (!tr.value) return;
      const idx = state.music.likedIds.indexOf(tr.value.id);
      if (idx === -1) {
        state.music.likedIds.push(tr.value.id);
        notify('已加入我喜欢', tr.value.title);
      } else {
        state.music.likedIds.splice(idx, 1);
      }
    }

    function toggleLyrics() {
      state.music.showDesktopLyrics = !state.music.showDesktopLyrics;
      notify('桌面歌词', state.music.showDesktopLyrics ? '已开启悬浮桌面歌词' : '已关闭桌面歌词');
    }

    return {
      state,
      tr,
      musicIcon,
      isLiked,
      formatSec,
      toggleLike,
      seekMusic,
      toggleLyrics,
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
          <span class="wm-cover" v-html="musicIcon" aria-hidden="true"></span>
          <div class="wm-meta">
            <div class="wm-title">{{ tr?.title || '唱片机歌单' }}</div>
            <div class="wm-artist">{{ tr?.artist }}</div>
          </div>
          <button class="wm-more" title="音乐设置" aria-label="打开音乐播放器" @click.stop="openApp('music')">
            <MacSymbol name="ellipsis" :size="18" />
          </button>
        </div>

        <div class="wm-progress-row" @click.stop>
          <input type="range" v-slider aria-label="播放进度" min="0" :max="tr?.duration || 1" step="0.1"
            :value="state.music.currentTime" :disabled="!tr?.duration" :aria-valuetext="formatSec(state.music.currentTime)"
            @input="seekMusic($event.target.valueAsNumber)" />
          <span>{{ formatSec(state.music.currentTime) }}</span>
          <span>−{{ formatSec((tr?.duration || 0) - state.music.currentTime) }}</span>
        </div>

        <div class="wm-controls" @click.stop>
          <button class="wm-like" title="喜欢" :aria-pressed="!!isLiked" :disabled="!tr" @click="toggleLike">
            <MacSymbol name="heart" :size="20" />
          </button>
          <button class="wm-skip" title="上一首" :disabled="!tr" @click="prevTrack">
            <MacSymbol name="rewind" :size="24" />
          </button>
          <button class="wm-play" :title="state.music.playing ? '暂停' : '播放'" :disabled="!tr" @click="togglePlayMusic()">
            <MacSymbol :name="state.music.playing ? 'pause' : 'play'" :size="30" />
          </button>
          <button class="wm-skip" title="下一首" :disabled="!tr" @click="nextTrack">
            <MacSymbol name="fastForward" :size="24" />
          </button>
          <button class="wm-lyrics" title="桌面歌词" :aria-pressed="state.music.showDesktopLyrics" @click="toggleLyrics">
            <MacSymbol name="lyrics" :size="21" />
          </button>
        </div>
      </div>
    </div>
  `
};

export const WeatherWidget = {
  setup() {
    const cityData = computed(() => state.weather.cities[state.weather.currentCity] || state.weather.cities['厦门']);
    const bgUrl = 'https://ios.25pan.com/backgrounds/cloudy.png';
    const iconDayUrl = 'https://ios.25pan.com/icons/cloudy.png';

    function onIconErr(e) {
      e.target.onerror = null;
      e.target.src = CLOUDY_ICON_FALLBACK;
    }

    function toggleForecastMode() {
      state.weather.forecastMode = state.weather.forecastMode === 'hourly' ? 'daily' : 'hourly';
    }

    function cycleCity() {
      const names = Object.keys(state.weather.cities);
      const idx = names.indexOf(state.weather.currentCity);
      state.weather.currentCity = names[(idx + 1) % names.length];
    }

    return { state, cityData, bgUrl, iconDayUrl, onIconErr, toggleForecastMode, cycleCity, openApp };
  },
  template: `
    <div
      class="widget-card widget-weather"
      :style="{ backgroundImage: 'url(' + bgUrl + '), linear-gradient(155deg, #5ba2e6 0%, #82bef5 55%, #65aaec 100%)' }"
      @click="toggleForecastMode"
      @dblclick.stop="openApp('weather')"
      title="点击切换逐小时/多日预报 · 双击打开天气详情"
    >
      <img
        class="ww-top-icon"
        :src="iconDayUrl"
        alt=""
        @error="onIconErr"
        @click.stop="openApp('weather')"
      />

      <div class="ww-header">
        <button class="ww-city" @click.stop="cycleCity" title="点击切换城市">
          <span>{{ cityData.city }}</span>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>
          </svg>
        </button>
      </div>

      <div class="ww-main-row">
        <div class="ww-temp">{{ cityData.temp }}<span class="ww-deg">°</span></div>
        <div class="ww-sub-badges">
          <span class="ww-aqi">{{ cityData.aqi }}</span>
          <div class="ww-feel">体感{{ cityData.feelsLike }}°&nbsp;&nbsp;{{ cityData.wind }}</div>
        </div>
        <div class="ww-cond">{{ cityData.condition }} {{ cityData.low }}° / {{ cityData.high }}°</div>
      </div>

      <div v-if="state.weather.forecastMode === 'hourly'" class="ww-forecast-grid">
        <div v-for="(h, idx) in cityData.hourly" :key="idx" class="ww-fc-col">
          <span class="ww-fc-lbl">{{ h.label }}</span>
          <img class="ww-fc-img" :src="iconDayUrl" alt="" @error="onIconErr" />
          <span class="ww-fc-val">{{ h.temp }}°</span>
        </div>
      </div>
      <div v-else class="ww-forecast-grid">
        <div v-for="(d, idx) in cityData.daily" :key="idx" class="ww-fc-col">
          <span class="ww-fc-lbl">{{ d.label }}</span>
          <img class="ww-fc-img" :src="iconDayUrl" alt="" @error="onIconErr" />
          <span class="ww-fc-val">{{ d.low }}°/{{ d.high }}°</span>
        </div>
      </div>
    </div>
  `
};

export const ClockWidget = {
  setup() {
    const angles = computed(() => {
      const d = state.now;
      const sec = d.getSeconds();
      const min = d.getMinutes() + sec / 60;
      const hr = (d.getHours() % 12) + min / 60;
      const weeks = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
      return {
        secDeg: sec * 6,
        minDeg: min * 6,
        hrDeg: hr * 30,
        weekStr: weeks[d.getDay()],
        dayNum: d.getDate()
      };
    });

    const ticks = Array.from({ length: 60 }, (_, i) => ({
      deg: i * 6,
      major: i % 5 === 0
    }));

    const numbers = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n, i) => {
      const rad = ((i * 30 - 90) * Math.PI) / 180;
      return {
        n,
        major: n % 3 === 0,
        x: 100 + Math.cos(rad) * 70,
        y: 100 + Math.sin(rad) * 70 + 6.5
      };
    });

    return { angles, ticks, numbers, openApp };
  },
  template: `
    <div class="widget-card widget-clock" @click="openApp('clock')">
      <svg viewBox="0 0 200 200" class="wc-svg">
        <circle cx="100" cy="100" r="97" fill="#1c1c1e"/>
        <!-- 60 Radial Ticks (12 Major + 48 Minor) -->
        <g v-for="t in ticks" :key="t.deg" :transform="'rotate(' + t.deg + ' 100 100)'">
          <line
            x1="100"
            y1="8"
            x2="100"
            :y2="t.major ? 18 : 13.5"
            :stroke="t.major ? '#f5f6fa' : 'rgba(245,246,250,0.34)'"
            :stroke-width="t.major ? 2.6 : 1.4"
            stroke-linecap="round"
          />
        </g>
        <!-- Numerals 1..12 -->
        <text
          v-for="num in numbers"
          :key="num.n"
          :x="num.x"
          :y="num.y"
          text-anchor="middle"
          fill="#f5f6fa"
          :font-size="num.major ? 19 : 17"
          :font-weight="num.major ? 680 : 550"
          letter-spacing="-0.5"
        >{{ num.n }}</text>
        <!-- Rounded Date Slot (x=74 y=126 w=52 h=18 rx=5) -->
        <rect x="73" y="126" width="54" height="18" rx="5" fill="#353539"/>
        <text x="90" y="138.8" text-anchor="middle" fill="#e5e7eb" font-size="10.5" font-weight="650">{{ angles.weekStr }}</text>
        <text x="115" y="139" text-anchor="middle" fill="#ff965c" font-size="11.5" font-weight="700">{{ angles.dayNum }}</text>

        <!-- Apple Two-Stage Hour Baton Hand -->
        <g :transform="'rotate(' + angles.hrDeg + ' 100 100)'">
          <line x1="100" y1="100" x2="100" y2="82" stroke="#f5f6fa" stroke-width="3.2" stroke-linecap="round"/>
          <rect x="96.3" y="48" width="7.4" height="37" rx="3.7" fill="#ffffff"/>
        </g>
        <!-- Apple Two-Stage Minute Baton Hand -->
        <g :transform="'rotate(' + angles.minDeg + ' 100 100)'">
          <line x1="100" y1="100" x2="100" y2="80" stroke="#f5f6fa" stroke-width="2.8" stroke-linecap="round"/>
          <rect x="97" y="25" width="6" height="58" rx="3" fill="#ffffff"/>
        </g>
        <!-- Sweeping Orange Second Hand -->
        <g :transform="'rotate(' + angles.secDeg + ' 100 100)'">
          <line x1="100" y1="118" x2="100" y2="14" stroke="#ff8343" stroke-width="1.9" stroke-linecap="round"/>
          <circle cx="100" cy="119" r="3.2" fill="#ff8343"/>
        </g>
        <circle cx="100" cy="100" r="5.2" fill="#f5f6fa"/>
        <circle cx="100" cy="100" r="2.2" fill="#1c1c1e"/>
      </svg>
    </div>
  `
};

export const NotesWidget = {
  setup() {
    const previewLines = computed(() => {
      if (!state.notes.length) return [];
      const first = state.notes[0];
      return (first.content || '')
        .replace(/^#+\s*/gm, '')
        .replace(/[*_`~]/g, '')
        .replace(/^-\s*/gm, '• ')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 3);
    });

    function toggleMask() {
      state.notesPrivacyMask = !state.notesPrivacyMask;
    }

    return { state, previewLines, toggleMask, openApp };
  },
  template: `
    <div class="widget-card widget-notes" @click="openApp('notes')">
      <div class="wn-header">
        <button class="wn-eye" :aria-pressed="state.notesPrivacyMask" @click.stop="toggleMask" title="隐藏/显示备忘录预览">
          <svg v-if="!state.notesPrivacyMask" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/>
            <circle cx="12" cy="12" r="3"/>
          </svg>
          <svg v-else width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/>
            <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/>
            <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/>
            <path d="m2 2 20 20"/>
          </svg>
        </button>
      </div>
      <div class="wn-dots"></div>
      <div class="wn-body" :class="{ 'is-masked': state.notesPrivacyMask }">
        <template v-if="state.notes.length">
          <div class="wn-note-title">• {{ state.notes[0].title }}</div>
          <div v-for="(line, i) in previewLines.slice(0, 2)" :key="i" class="wn-note-line">{{ line }}</div>
        </template>
        <div v-else class="wn-empty">暂无备忘录</div>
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
      const lunar = window.Lunar?.fromDate(d);
      return {
        yearMonth: `${year}年${month + 1}月`,
        day: d.getDate(),
        weekday: '星期' + '日一二三四五六'[d.getDay()],
        lunar: lunar ? `${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}` : '',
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
      const item = {
        id: 'td-' + Date.now(),
        title,
        done: false,
        remind: newTodoRemind.value,
        date: new Date().toLocaleDateString('zh-CN')
      };
      state.todos.unshift(item);
      await persistTodo(item);
      newTodoText.value = '';
      showQuickAdd.value = false;
      notify('已新建待办', title);
    }

    async function toggleTodoDone(todo) {
      todo.done = !todo.done;
      await persistTodo(todo);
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
      newTodoRemind,
      calMeta,
      filteredTodos,
      addQuickTodo,
      toggleTodoDone,
      deleteWidgetTodo,
      openApp
    };
  },
  template: `
    <div class="widget-card widget-calendar" @click="openApp('calendar')">
      <div class="wcal-left">
        <div class="wcal-weekday">{{ calMeta.weekday }}</div>
        <div class="wcal-day">{{ calMeta.day }}</div>
        <div class="wcal-lunar">{{ calMeta.lunar }}</div>
        <div class="wcal-weeknum">{{ calMeta.dayWeekCount }}</div>
        <button class="wcal-toggle" :aria-expanded="showTodos" @click.stop="showTodos = !showTodos">
          <MacSymbol :name="showTodos ? 'calendar' : 'list'" :size="15" />
          {{ showTodos ? '月历' : '待办' }}<span v-if="!showTodos && pendingCount">{{ pendingCount }}</span>
        </button>
      </div>

      <div v-if="!showTodos" class="wcal-month">
        <div class="wcal-ym">
          {{ calMeta.yearMonth }}
          <button class="wcal-circle-btn" title="新建待办" @click.stop="showTodos = true; showQuickAdd = true">
            <MacSymbol name="plus" :size="16" />
          </button>
        </div>
        <div class="wcal-grid">
          <span v-for="label in '日一二三四五六'" :key="label" class="wcal-label">{{ label }}</span>
          <span v-for="n in calMeta.firstWeekday" :key="'blank' + n"></span>
          <span v-for="day in calMeta.dayCount" :key="day" :aria-current="day === calMeta.day ? 'date' : null">{{ day }}</span>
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
            <button class="wcal-circle-btn" title="新建待办" @click="showQuickAdd = !showQuickAdd"><MacSymbol name="plus" :size="14" /></button>
          </div>
        </div>

        <form v-if="showQuickAdd" class="wcal-quick-form" @submit.prevent="addQuickTodo">
          <input v-model="newTodoText" placeholder="新建待办" aria-label="待办内容" autofocus />
          <button type="submit">保存</button>
        </form>

        <div v-else-if="filteredTodos.length" class="wcal-todo-list">
          <div v-for="td in filteredTodos.slice(0, 3)" :key="td.id" class="wcal-todo-item" style="justify-content:space-between;">
            <label style="display:flex;align-items:center;gap:6px;min-width:0;cursor:pointer;flex:1;">
              <input type="checkbox" :checked="td.done" @change="toggleTodoDone(td)" />
              <span :class="{ done: td.done }" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"><MacSymbol v-if="td.remind" name="bell" :size="11" /> {{ td.title }}</span>
            </label>
            <button class="icon-btn" title="删除待办" @click="deleteWidgetTodo(td.id)"><MacSymbol name="close" :size="13" /></button>
          </div>
        </div>

        <div v-else class="wcal-empty">{{ todoTab === 'pending' ? '暂无待办' : '暂无已完成事项' }}</div>
      </div>
    </div>
  `
};

export const CalculatorWidget = {
  setup() {
    const calcImgUrl = 'https://ios.25pan.com/icons/app_jsq.png';
    function onCalcErr(e) {
      e.target.onerror = null;
      e.target.src = CALC_ICON_FALLBACK;
    }
    return { calcImgUrl, onCalcErr, openApp };
  },
  template: `
    <div class="widget-card widget-calculator" @click="openApp('calculator')">
      <img class="wcalc-glyph" :src="calcImgUrl" alt="" @error="onCalcErr" />
      <div class="wcalc-label">计算器</div>
      <img class="wcalc-watermark" :src="calcImgUrl" alt="" @error="onCalcErr" />
    </div>
  `
};

export const FolderWidget = {
  props: ['item'],
  setup(props) {
    const previewChildren = computed(() => {
      const limit = props.item.folderStyle === '2x1' ? 3 : 4;
      return (props.item.children || []).slice(0, limit);
    });
    return { previewChildren, resolveIconSvg };
  },
  template: `
    <div
      class="widget-card widget-folder"
      role="button" tabindex="0" :aria-label="item.title"
      @keydown.enter.space.prevent="$event.currentTarget.click()"
      :class="item.folderStyle === '2x1' ? 'folder-2x1' : 'folder-2x2'"
    >
      <div
        v-for="child in previewChildren"
        :key="child.id"
        class="folder-mini-icon"
        v-html="resolveIconSvg(child)"
      ></div>
    </div>
  `
};
