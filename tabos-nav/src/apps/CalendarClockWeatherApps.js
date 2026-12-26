/**
 * Built-in Apps: CalendarApp (农历日历与待办), ClockApp (闹钟/世界时钟/秒表/计时器), WeatherApp (天气中心)
 */
import { ref, computed, onMounted } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { WeatherSymbol } from '../components/Widgets.js';
import { confirmAction } from '../components/Dialogs.js';
import { formatLiteLunar, ensureFullLunar, fullLunarReady } from '../data/lunar-lite.js';
import { getHolidayInfo, getYearHolidays, getAvailableHolidayYears } from '../data/holidays.js';
import {
  state,
  persistTodo,
  removeTodo,
  refreshLiveWeather,
  notify
} from '../store/state.js';

export const CalendarApp = {
  components: { MacSymbol },
  setup() {
    const navTab = ref('month');
    const viewYear = ref(state.now.getFullYear());
    const viewMonth = ref(state.now.getMonth()); // 0-11
    const selectedDate = ref(new Date(state.now.getFullYear(), state.now.getMonth(), state.now.getDate()));
    const scheduleYear = ref(2027);
    const newTodoInput = ref('');
    const newTodoRemind = ref(false);
    const holidayYears = getAvailableHolidayYears();
    onMounted(() => { ensureFullLunar(); });

    const sidebarHolidays = computed(() => getYearHolidays(scheduleYear.value));

    const todoDateSet = computed(() => new Set(state.todos.filter(t => !t.done && t.date).map(t => t.date)));

    function buildCell(dt, isOutside) {
      const hasFull = fullLunarReady.value && !!window.Lunar;
      const y = dt.getFullYear();
      const m = dt.getMonth();
      const d = dt.getDate();
      const weekday = dt.getDay();
      const holiday = getHolidayInfo(y, m, d);
      const lite = formatLiteLunar(dt);
      let sub = '';
      let isFest = false;
      let isTerm = false;

      if (holiday?.festivalLabel) {
        sub = holiday.festivalLabel;
        isFest = true;
      } else {
        try {
          if (hasFull) {
            const l = window.Lunar.fromDate(dt);
            const jq = l.getJieQi();
            // Use Lunar solar terms; use Intl lunar day so 2027 Lunar New Year stays astronomically exact.
            if (jq) {
              sub = jq;
              isTerm = true;
            }
          }
        } catch {}
        if (!sub) {
          sub = lite.dayNum === 1 ? `${lite.monthCn}月` : lite.dayCn;
        }
      }

      const isToday =
        d === state.now.getDate() &&
        m === state.now.getMonth() &&
        y === state.now.getFullYear();
      const isSelected =
        d === selectedDate.value.getDate() &&
        m === selectedDate.value.getMonth() &&
        y === selectedDate.value.getFullYear();
      const isWeekend = weekday === 0 || weekday === 6;
      const hasTodo = todoDateSet.value.has(dt.toLocaleDateString('zh-CN'));

      const ariaParts = [
        dt.toLocaleDateString('zh-CN'),
        sub,
        holiday ? (holiday.kind === 'off' ? `${holiday.name}休` : `${holiday.name}调休班`) : ''
      ].filter(Boolean);

      return {
        key: `${y}-${m + 1}-${d}`,
        day: d,
        monthNum: m + 1,
        dt,
        sub,
        holiday,
        isFest,
        isTerm,
        isToday,
        isSelected,
        isOutside,
        isWeekend,
        hasTodo,
        ariaLabel: ariaParts.join(' ')
      };
    }

    const monthCells = computed(() => {
      const y = viewYear.value;
      const m = viewMonth.value;
      const firstWeekday = new Date(y, m, 1).getDay();
      const daysInMonth = new Date(y, m + 1, 0).getDate();
      const cells = [];

      // Leading days from previous month (completes week row, e.g. 2027-01-31 班 above Feb 2027)
      for (let i = firstWeekday - 1; i >= 0; i--) {
        cells.push(buildCell(new Date(y, m, -i), true));
      }
      for (let d = 1; d <= daysInMonth; d++) {
        cells.push(buildCell(new Date(y, m, d), false));
      }
      const trailing = (7 - (cells.length % 7)) % 7;
      for (let d = 1; d <= trailing; d++) {
        cells.push(buildCell(new Date(y, m + 1, d), true));
      }
      return cells;
    });

    const monthHolidayStats = computed(() => {
      let offDays = 0;
      let workDays = 0;
      for (const cell of monthCells.value) {
        if (cell.isOutside || !cell.holiday) continue;
        if (cell.holiday.kind === 'off') offDays++;
        else if (cell.holiday.kind === 'work') workDays++;
      }
      return { offDays, workDays };
    });

    const selectedLunarDetail = computed(() => {
      const dt = selectedDate.value;
      const hasFull = fullLunarReady.value && !!window.Lunar;
      const weekday = '星期' + '日一二三四五六'[dt.getDay()];
      const holiday = getHolidayInfo(dt.getFullYear(), dt.getMonth(), dt.getDate());
      const lite = formatLiteLunar(dt);
      const yearPart = lite.yearGanZhi ? ` · ${lite.yearGanZhi}${lite.shengXiao}年` : '';
      let yi = '祈福 · 出行 · 纳财 · 会友';
      let ji = '动土 · 破土';
      let monthGanZhi = '';
      try {
        if (hasFull) {
          const l = window.Lunar.fromDate(dt);
          monthGanZhi = ` ${l.getMonthInGanZhi()}月`;
          yi = (l.getDayYi() || []).slice(0, 6).join(' · ') || '诸事皆宜';
          ji = (l.getDayJi() || []).slice(0, 6).join(' · ') || '百无禁忌';
        }
      } catch {}
      return {
        title: `${dt.getFullYear()}年${dt.getMonth() + 1}月${dt.getDate()}日 ${weekday}`,
        lunar: `${lite.monthDay ? '农历' + lite.monthDay : ''}${yearPart}${monthGanZhi} ${lite.dayGanZhi}日`.trim(),
        holiday,
        yi,
        ji
      };
    });

    function selectCell(cell) {
      selectedDate.value = cell.dt;
      if (cell.isOutside) {
        viewYear.value = cell.dt.getFullYear();
        viewMonth.value = cell.dt.getMonth();
        if (holidayYears.includes(viewYear.value)) scheduleYear.value = viewYear.value;
      }
    }

    function shiftMonth(delta) {
      const d = new Date(viewYear.value, viewMonth.value + delta, 1);
      viewYear.value = d.getFullYear();
      viewMonth.value = d.getMonth();
      if (holidayYears.includes(viewYear.value)) scheduleYear.value = viewYear.value;
    }

    function jumpToday() {
      navTab.value = 'month';
      viewYear.value = state.now.getFullYear();
      viewMonth.value = state.now.getMonth();
      selectedDate.value = new Date(state.now.getFullYear(), state.now.getMonth(), state.now.getDate());
    }

    function jumpToHoliday(h) {
      navTab.value = 'month';
      scheduleYear.value = h.year;
      viewYear.value = h.year;
      viewMonth.value = h.festivalMonthIndex;
      selectedDate.value = new Date(h.year, h.festivalMonthIndex, h.festivalDay);
    }

    function isHolidayActive(h) {
      return navTab.value === 'month' &&
        viewYear.value === h.year &&
        viewMonth.value === h.festivalMonthIndex &&
        selectedDate.value.getFullYear() === h.year &&
        getHolidayInfo(selectedDate.value.getFullYear(), selectedDate.value.getMonth(), selectedDate.value.getDate())?.name === h.name;
    }

    async function createTodo() {
      const title = newTodoInput.value.trim();
      if (!title) return;
      const item = {
        id: 'td-' + Date.now(),
        title,
        done: false,
        remind: newTodoRemind.value,
        date: selectedDate.value.toLocaleDateString('zh-CN')
      };
      state.todos.unshift(item);
      await persistTodo(item);
      newTodoInput.value = '';
      notify('已添加日程待办', title);
    }

    async function toggleDone(td) {
      td.done = !td.done;
      await persistTodo(td);
    }

    async function delTodo({ id, title }) {
      if (!await confirmAction({
        title: '删除待办事项？',
        message: `“${title}”将从日历和桌面小组件中删除。此操作无法撤销。`,
        confirmLabel: '删除',
        destructive: true
      })) return;
      const idx = state.todos.findIndex((t) => t.id === id);
      if (idx !== -1) state.todos.splice(idx, 1);
      await removeTodo(id);
    }

    return {
      state,
      navTab,
      viewYear,
      viewMonth,
      selectedDate,
      scheduleYear,
      holidayYears,
      sidebarHolidays,
      monthHolidayStats,
      newTodoInput,
      newTodoRemind,
      monthCells,
      selectedLunarDetail,
      selectCell,
      shiftMonth,
      jumpToday,
      jumpToHoliday,
      isHolidayActive,
      createTodo,
      toggleDone,
      delTodo
    };
  },
  template: `
    <div class="app-split-layout calendar-app">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">日历视图</div>
        <button class="sidebar-nav-btn" :class="{ active: navTab === 'month' }"
          :aria-current="navTab === 'month'" @click="navTab = 'month'">
          <span class="cal-nav-tile is-red"><MacSymbol name="calendar" :size="14" /></span>
          <span>月历与黄历</span>
        </button>
        <button class="sidebar-nav-btn" :class="{ active: navTab === 'todos' }"
          :aria-current="navTab === 'todos'" @click="navTab = 'todos'">
          <span class="cal-nav-tile is-blue"><MacSymbol name="list" :size="14" /></span>
          <span>待办事项</span>
          <small class="cal-nav-count">{{ state.todos.length }}</small>
        </button>

        <div class="cal-sidebar-head">
          <span class="sidebar-group-title">法定节假日</span>
          <div class="cal-year-switch" role="group" aria-label="节假日年份">
            <button
              v-for="yr in holidayYears"
              :key="yr"
              type="button"
              :class="{ active: scheduleYear === yr }"
              :aria-pressed="scheduleYear === yr"
              @click="scheduleYear = yr"
            >{{ yr }}</button>
          </div>
        </div>
        <button
          v-for="h in sidebarHolidays"
          :key="h.id"
          type="button"
          class="sidebar-nav-btn cal-holiday-nav"
          :class="{ active: isHolidayActive(h) }"
          :title="h.summary"
          @click="jumpToHoliday(h)"
        >
          <span class="cal-nav-tile is-holiday"><MacSymbol name="flag" :size="13" /></span>
          <span class="cal-holiday-meta">
            <strong>{{ h.name }}</strong>
            <small>{{ h.shortRange }}<template v-if="h.workdays.length"> · 补班{{ h.workdays.length }}天</template></small>
          </span>
          <span class="cal-days-pill">休 {{ h.daysCount }}天</span>
        </button>
      </aside>

      <main class="app-main-pane">
        <template v-if="navTab === 'month'">
          <div class="calendar-toolbar">
            <div class="cal-heading-group">
              <strong class="cal-ym-heading">{{ viewYear }}年<span>{{ viewMonth + 1 }}月</span></strong>
              <div v-if="holidayYears.includes(viewYear)" class="cal-legend" aria-label="节假日图例">
                <span class="cal-legend-item">
                  <i class="cal-badge-chip is-off">休</i>法定休假<template v-if="monthHolidayStats.offDays"> {{ monthHolidayStats.offDays }}天</template>
                </span>
                <span class="cal-legend-item">
                  <i class="cal-badge-chip is-work">班</i>周末上班<template v-if="monthHolidayStats.workDays"> {{ monthHolidayStats.workDays }}天</template>
                </span>
              </div>
            </div>
            <div class="calendar-stepper">
              <button class="icon-btn cal-step-btn" aria-label="上月" title="上月" @click="shiftMonth(-1)"><MacSymbol name="back" :size="15" /></button>
              <button class="apple-btn secondary cal-today-btn" @click="jumpToday">今天</button>
              <button class="icon-btn cal-step-btn" aria-label="下月" title="下月" @click="shiftMonth(1)"><MacSymbol name="forward" :size="15" /></button>
            </div>
          </div>

          <div class="calendar-grid">
            <span v-for="(w, wi) in ['日','一','二','三','四','五','六']" :key="w" class="cal-weekday-head" :class="{ 'is-weekend': wi === 0 || wi === 6 }">{{ w }}</span>
            <button
              v-for="cell in monthCells"
              :key="cell.key"
              type="button"
              class="calendar-date"
              :class="{
                'is-outside': cell.isOutside,
                'is-weekend': cell.isWeekend,
                'is-holiday-off': cell.holiday?.kind === 'off',
                'is-holiday-work': cell.holiday?.kind === 'work'
              }"
              :aria-current="!cell.isOutside && cell.isToday ? 'date' : null"
              :aria-pressed="cell.isSelected"
              :aria-label="cell.ariaLabel"
              :title="cell.holiday?.summary || cell.ariaLabel"
              @click="selectCell(cell)"
            >
              <i v-if="cell.holiday" class="cal-corner-badge" :class="'is-' + cell.holiday.kind" aria-hidden="true">{{ cell.holiday.badge }}</i>
              <span class="cal-day-num">{{ cell.isOutside && cell.day === 1 ? cell.monthNum + '/1' : cell.day }}</span>
              <small :class="{ festival: cell.isFest, 'solar-term': cell.isTerm }" :title="cell.sub">{{ cell.sub }}</small>
              <i v-if="cell.hasTodo" class="cal-todo-dot" aria-hidden="true"></i>
            </button>
          </div>
        </template>

        <div class="glass-panel-card calendar-detail">
          <div class="cal-detail-top">
            <span class="cal-detail-icon" :class="selectedLunarDetail.holiday ? ('is-' + selectedLunarDetail.holiday.kind) : 'is-normal'">
              <MacSymbol :name="selectedLunarDetail.holiday?.kind === 'work' ? 'briefcase' : selectedLunarDetail.holiday?.kind === 'off' ? 'flag' : 'calendar'" :size="17" />
            </span>
            <div class="cal-detail-titles">
              <strong>{{ selectedLunarDetail.title }}</strong>
              <span>{{ selectedLunarDetail.lunar }}</span>
            </div>
            <span v-if="selectedLunarDetail.holiday" class="cal-detail-status" :class="'is-' + selectedLunarDetail.holiday.kind">
              <i>{{ selectedLunarDetail.holiday.badge }}</i>
              {{ selectedLunarDetail.holiday.kind === 'off' ? (selectedLunarDetail.holiday.name + '假期') : (selectedLunarDetail.holiday.name + '调休补班') }}
            </span>
          </div>
          <div v-if="selectedLunarDetail.holiday" class="cal-holiday-banner" :class="'is-' + selectedLunarDetail.holiday.kind">
            <MacSymbol :name="selectedLunarDetail.holiday.kind === 'work' ? 'briefcase' : 'info'" :size="14" />
            <span>{{ selectedLunarDetail.holiday.summary }}</span>
          </div>
          <div class="cal-almanac-row"><b class="almanac-tag is-yi">宜</b> <span>{{ selectedLunarDetail.yi }}</span></div>
          <div class="cal-almanac-row"><b class="almanac-tag is-ji">忌</b> <span>{{ selectedLunarDetail.ji }}</span></div>
        </div>

        <div class="glass-panel-card">
          <strong>待办与提醒清单</strong>
          <form @submit.prevent="createTodo" class="calendar-create">
            <input v-model="newTodoInput" class="apple-input" aria-label="待办事项" placeholder="添加待办事项…" required />
            <button type="button" class="apple-btn" :class="{ secondary: !newTodoRemind }"
              :aria-pressed="newTodoRemind" @click="newTodoRemind = !newTodoRemind">
              <MacSymbol name="bell" /> {{ newTodoRemind ? '已设提醒' : '提醒' }}
            </button>
            <button type="submit" class="apple-btn" :disabled="!newTodoInput.trim()"><MacSymbol name="plus" /> 新建</button>
          </form>
          <div v-if="!state.todos.length" class="media-empty">新建的待办事项会同步到桌面「日历」小组件</div>
          <div v-for="td in state.todos" :key="td.id" class="setting-row todo-row">
            <label>
              <input type="checkbox" :checked="td.done" @change="toggleDone(td)" />
              <MacSymbol v-if="td.remind" name="bell" />
              <span :class="{ done: td.done }">{{ td.title }}</span>
              <time>{{ td.date }}</time>
            </label>
            <button class="icon-btn media-delete" title="删除待办事项" :aria-label="'删除 ' + td.title" @click="delTodo(td)">
              <MacSymbol name="trash" />
            </button>
          </div>
        </div>
      </main>
    </div>
  `
};

export const ClockApp = {
  components: { MacSymbol },
  setup() {
    const tab = ref('world'); // 'alarm' | 'world' | 'stopwatch' | 'timer'
    const newAlarmTime = ref('07:30');
    const newAlarmLabel = ref('工作提醒');
    const timerMinsInput = ref(5);

    const worldCities = computed(() => {
      const utc = state.now.getTime() + state.now.getTimezoneOffset() * 60000;
      const list = [
        { city: '北京 / 厦门', offset: 8, diff: '本地时间' },
        { city: '东京', offset: 9, diff: '早 1 小时' },
        { city: '悉尼', offset: 11, diff: '早 3 小时' },
        { city: '伦敦', offset: 0, diff: '晚 8 小时' },
        { city: '巴黎', offset: 1, diff: '晚 7 小时' },
        { city: '纽约', offset: -5, diff: '晚 13 小时' }
      ];
      return list.map((c) => {
        const dt = new Date(utc + c.offset * 3600000);
        return {
          ...c,
          time: `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}:${String(dt.getSeconds()).padStart(2, '0')}`
        };
      });
    });

    const swFormatted = computed(() => {
      const ms = state.stopwatch.elapsedMs;
      const mins = String(Math.floor(ms / 60000)).padStart(2, '0');
      const secs = String(Math.floor((ms % 60000) / 1000)).padStart(2, '0');
      const cs = String(Math.floor((ms % 1000) / 10)).padStart(2, '0');
      return `${mins}:${secs}.${cs}`;
    });

    const timerFormatted = computed(() => {
      const s = state.timer.remainSec;
      const hh = String(Math.floor(s / 3600)).padStart(2, '0');
      const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
      const ss = String(s % 60).padStart(2, '0');
      return `${hh}:${mm}:${ss}`;
    });

    function addAlarm() {
      state.alarms.push({
        id: 'al-' + Date.now(),
        time: newAlarmTime.value,
        label: newAlarmLabel.value || '闹钟',
        enabled: true
      });
      notify('已添加闹钟', `${newAlarmTime.value} · ${newAlarmLabel.value}`);
    }

    async function deleteAlarm({ id, time, label }) {
      if (!await confirmAction({
        title: '删除闹钟？',
        message: `将删除“${time} · ${label}”闹钟。此操作无法撤销。`,
        confirmLabel: '删除',
        destructive: true
      })) return;
      const index = state.alarms.findIndex((alarm) => alarm.id === id);
      if (index !== -1) state.alarms.splice(index, 1);
    }

    function toggleSw() {
      if (!state.stopwatch.running) {
        state.stopwatch.startedAt = Date.now() - state.stopwatch.elapsedMs;
        state.stopwatch.running = true;
      } else {
        state.stopwatch.running = false;
      }
    }

    function lapSw() {
      if (state.stopwatch.running) {
        state.stopwatch.laps.unshift(swFormatted.value);
      } else {
        state.stopwatch.elapsedMs = 0;
        state.stopwatch.laps = [];
      }
    }

    function startPresetTimer(mins) {
      state.timer.totalSec = mins * 60;
      state.timer.remainSec = mins * 60;
      state.timer.running = true;
    }

    return {
      state,
      tab,
      newAlarmTime,
      newAlarmLabel,
      timerMinsInput,
      worldCities,
      swFormatted,
      timerFormatted,
      addAlarm,
      deleteAlarm,
      toggleSw,
      lapSw,
      startPresetTimer
    };
  },
  template: `
    <div class="app-main-pane clock-app">
      <div class="pill-tabs" role="group" aria-label="时钟功能">
        <button v-for="(label, id) in { world: '世界时钟', alarm: '闹钟', stopwatch: '秒表', timer: '计时器' }"
          :key="id" :class="{ active: tab === id }" :aria-pressed="tab === id" @click="tab = id">{{ label }}</button>
      </div>

      <div v-if="tab === 'world'" class="world-cities">
        <div v-for="c in worldCities" :key="c.city" class="glass-panel-card">
          <div>{{ c.diff }}</div>
          <strong>{{ c.city }}</strong>
          <time>{{ c.time }}</time>
        </div>
      </div>

      <div v-else-if="tab === 'alarm'" class="glass-panel-card">
        <form @submit.prevent="addAlarm" class="alarm-create">
          <input type="time" v-model="newAlarmTime" class="apple-input" aria-label="闹钟时间" required />
          <input v-model="newAlarmLabel" class="apple-input" aria-label="闹钟标签" placeholder="闹钟标签" />
          <button type="submit" class="apple-btn"><MacSymbol name="plus" /> 添加闹钟</button>
        </form>
        <div v-if="!state.alarms.length" class="media-empty">暂无闹钟</div>
        <div v-for="al in state.alarms" :key="al.id" class="setting-row alarm-row">
          <div>
            <time>{{ al.time }}</time>
            <div>{{ al.label }}</div>
          </div>
          <button class="apple-switch" :class="{ on: al.enabled }" role="switch"
            :aria-label="al.time + ' ' + al.label" :aria-checked="al.enabled" @click="al.enabled = !al.enabled"></button>
          <button class="icon-btn media-delete" title="删除闹钟" :aria-label="'删除 ' + al.label" @click="deleteAlarm(al)">
            <MacSymbol name="trash" />
          </button>
        </div>
      </div>

      <div v-else-if="tab === 'stopwatch'" class="glass-panel-card clock-counter">
        <time>{{ swFormatted }}</time>
        <div class="clock-controls">
          <button class="apple-btn secondary" @click="lapSw"
            :disabled="!state.stopwatch.running && !state.stopwatch.elapsedMs">{{ state.stopwatch.running ? '计次' : '复位' }}</button>
          <button class="apple-btn" :class="{ danger: state.stopwatch.running }" @click="toggleSw">
            {{ state.stopwatch.running ? '停止' : '启动' }}
          </button>
        </div>
        <div v-for="(lap, idx) in state.stopwatch.laps" :key="idx" class="setting-row">
          <span>计次 {{ state.stopwatch.laps.length - idx }}</span>
          <span>{{ lap }}</span>
        </div>
      </div>

      <div v-else class="glass-panel-card clock-counter">
        <time>{{ timerFormatted }}</time>
        <div class="clock-controls">
          <button v-for="m in [1, 5, 10, 25, 45]" :key="m" class="apple-btn secondary"
            @click="startPresetTimer(m)">{{ m }} 分钟</button>
        </div>
        <form @submit.prevent="startPresetTimer(timerMinsInput)" class="clock-controls">
          <input type="number" min="1" max="240" required v-model.number="timerMinsInput" class="apple-input" aria-label="计时分钟数" />
          <button class="apple-btn" type="submit">开始自定义计时</button>
          <button type="button" class="apple-btn secondary" :disabled="!state.timer.remainSec"
            @click="state.timer.running = !state.timer.running">
            {{ state.timer.running ? '暂停' : '继续' }}
          </button>
        </form>
      </div>
    </div>
  `
};

export const WeatherApp = {
  components: { MacSymbol, WeatherSymbol },
  setup() {
    const cityData = computed(() => state.weather.cities[state.weather.currentCity] || state.weather.cities['厦门']);
    const night = computed(() => cityData.value.night ?? (state.now.getHours() < 6 || state.now.getHours() >= 18));

    function selectCity(name) {
      state.weather.currentCity = name;
      refreshLiveWeather();
    }

    return { state, cityData, selectCity, night };
  },
  template: `
    <div class="app-split-layout weather-app">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">城市列表</div>
        <button v-for="(info, name) in state.weather.cities" :key="name" class="sidebar-nav-btn"
          :class="{ active: state.weather.currentCity === name }" :aria-current="state.weather.currentCity === name"
          @click="selectCity(name)">
          <MacSymbol name="location" /> {{ name }}
          <strong>{{ info.isExample ? '—' : info.temp + '°' }}</strong>
        </button>
      </aside>

      <main class="app-main-pane">
        <div class="weather-summary">
          <div>
            <strong>{{ cityData.city }}</strong>
            <span class="weather-source">{{ cityData.isExample ? '示例天气' : 'Open-Meteo · ' + cityData.updatedAt + ' 更新' }}</span>
            <div class="weather-temp">{{ cityData.temp }}°</div>
            <div>{{ cityData.condition }} · 最高 {{ cityData.high }}° 最低 {{ cityData.low }}°</div>
          </div>
          <div>
            <WeatherSymbol width="44" :condition="cityData.condition" :night="night" />
            <div>体感 {{ cityData.feelsLike }}° · {{ cityData.wind }}</div>
            <button class="apple-btn" :disabled="cityData.refreshing" @click="selectCity(cityData.city)" aria-live="polite">
              <MacSymbol name="refresh" />
              {{ cityData.refreshing ? '正在刷新…' : cityData.refreshFailed ? '刷新失败，重试' : '刷新天气' }}
            </button>
          </div>
        </div>

        <div class="glass-panel-card">
          <strong>逐小时预报</strong>
          <div class="weather-hours">
            <div v-for="h in cityData.hourly" :key="h.label">
              <span>{{ h.label }}</span>
              <div role="img" :aria-label="h.icon"><WeatherSymbol :condition="h.icon" /></div>
              <strong>{{ h.temp }}°</strong>
            </div>
          </div>
        </div>

        <div class="glass-panel-card">
          <strong>6 日天气预报</strong>
          <div v-for="d in cityData.daily" :key="d.label" class="setting-row weather-day">
            <span>{{ d.label }}</span>
            <span role="img" :aria-label="d.icon"><WeatherSymbol :condition="d.icon" /></span>
            <span>最低 {{ d.low }}° — 最高 {{ d.high }}°</span>
          </div>
        </div>

        <div class="setting-row">
          <span>桌面小组件</span>
          <div class="pill-tabs" role="group" aria-label="桌面小组件预报">
            <button v-for="(label, mode) in { hourly: '逐小时', daily: '多日' }" :key="mode"
              :class="{ active: state.weather.forecastMode === mode }"
              :aria-pressed="state.weather.forecastMode === mode"
              @click="state.weather.forecastMode = mode">{{ label }}</button>
          </div>
        </div>
      </main>
    </div>
  `
};
