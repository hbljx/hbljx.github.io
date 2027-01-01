/**
 * Built-in Apps: CalendarApp (农历日历与待办), ClockApp (闹钟/世界时钟/秒表/计时器), WeatherApp (天气中心)
 */
import { ref, computed, onMounted, watch, nextTick } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { WeatherSymbol } from '../components/Widgets.js';
import { confirmAction } from '../components/Dialogs.js';
import { formatLiteLunar, ensureFullLunar, fullLunarReady } from '../data/lunar-lite.js';
import { getHolidayInfo, getYearHolidays, getAvailableHolidayYears } from '../data/holidays.js';
import {
  state,
  removeTodo,
  refreshLiveWeather,
  notify
} from '../store/state.js';

import { onIntent } from '../store/intent.js';
import { daily, saveTodo, completeTodo, snooze, addTimer, remaining, nextAlarm } from '../store/daily.js';
import { asDate, dateKey, occurs, addDays, categories, advances, repeats } from '../store/schedule.js';
import { clothing, airLabel, refreshConditions, findCities } from '../store/weather-details.js';

export const CalendarApp = {
  components: { MacSymbol },
  setup() {
    const navTab = ref('month');
    const viewYear = ref(state.now.getFullYear());
    const viewMonth = ref(state.now.getMonth()); // 0-11
    const selectedDate = ref(new Date(state.now.getFullYear(), state.now.getMonth(), state.now.getDate()));
    const scheduleYear = ref(2027);
    const scope = ref('month');
    const filter = ref('');
    const titleInput = ref(null);
    const selectedKey = computed(() => dateKey(selectedDate.value));
    const blank = () => ({
      title: '', date: dateKey(selectedDate.value), time: '09:00', remind: false,
      advance: 0, repeat: 'none', category: '个人'
    });
    const draft = ref(blank());
    const lunarBirthday = computed(() => draft.value.date ? formatLiteLunar(asDate(draft.value.date)).monthDay : '');
    const visibleTodos = computed(() => state.todos.filter(t => (!filter.value || (t.category || '个人') === filter.value) &&
      (navTab.value === 'todos' || !t.date || occurs(t, selectedDate.value) || t.next === selectedKey.value))
      .sort((a,b) => Number(a.done) - Number(b.done) || ((a.next || a.date) + a.time).localeCompare((b.next || b.date) + b.time)));
    const week = computed(() => Array.from({ length: 7 }, (_, index) => {
      const day = addDays(selectedDate.value, index - selectedDate.value.getDay());
      return buildCell(day, day.getMonth() !== viewMonth.value);
    }));
    const yearMonths = computed(() => Array.from({ length: 12 }, (_, month) => {
      const start = new Date(viewYear.value, month, 1);
      const days = new Date(viewYear.value, month + 1, 0).getDate();
      return { month, days, weekday: start.getDay() };
    }));
    function choose(date) {
      if (!date || isNaN(date.getTime())) return;
      selectedDate.value = date;
      viewMonth.value = date.getMonth();
      viewYear.value = date.getFullYear();
      if (holidayYears.includes(viewYear.value)) scheduleYear.value = viewYear.value;
    }
    watch(selectedKey, key => { if (!draft.value.id) draft.value.date = key; });
    function editTodo(todo) {
      draft.value = { ...blank(), ...todo, date: dateKey(asDate(todo.date)) };
      nextTick(() => titleInput.value?.focus());
    }
    onIntent('calendar', intent => {
      if (intent.action === 'show') { navTab.value = 'todos'; filter.value = ''; return; }
      if (!['birthday', 'new'].includes(intent.action)) return;
      navTab.value = 'todos';
      if (intent.date) choose(asDate(intent.date));
      const linked = intent.id && state.todos.find(t => t.contactId === intent.id);
      if (linked) return editTodo(linked);
      draft.value = { ...blank(), title: intent.title || '' };
      if (intent.action === 'birthday') Object.assign(draft.value, {
        title: intent.name + '的生日', category: '生日', repeat: intent.lunar ? 'lunar' : 'yearly',
        remind: true, advance: 1440
      });
      nextTick(() => titleInput.value?.focus());
    });
    const holidayYears = getAvailableHolidayYears();
    onMounted(() => { ensureFullLunar(); });

    const sidebarHolidays = computed(() => getYearHolidays(scheduleYear.value));

    const pending = computed(() => state.todos.filter(t => !t.done && t.date));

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
      const event = pending.value.find(t => t.completedOn !== dateKey(dt) && occurs(t, dt));
      const hasTodo = !!event;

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
        hasTodo, color: categories[event?.category],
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
      if (scope.value === 'day' || scope.value === 'week') {
        choose(addDays(selectedDate.value, delta * (scope.value === 'day' ? 1 : 7)));
      } else {
        const m = viewMonth.value + (scope.value === 'year' ? 12 : 1) * delta;
        const last = new Date(viewYear.value, m + 1, 0).getDate();
        choose(new Date(viewYear.value, m, Math.min(last, selectedDate.value.getDate())));
      }
    }

    function jumpToday() {
      navTab.value = 'month';
      viewYear.value = state.now.getFullYear();
      viewMonth.value = state.now.getMonth();
      selectedDate.value = new Date(state.now.getFullYear(), state.now.getMonth(), state.now.getDate());
    }

    function jumpToHoliday(h) {
      scope.value = 'month';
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
      const item = { ...draft.value, title: draft.value.title.trim() };
      if (!item.title || !item.date) return;
      if (!await saveTodo(item)) return;
      choose(asDate(item.date));
      draft.value = blank();
      filter.value = '';
      notify(item.id ? '待办已更新' : '已添加日程待办', item.title);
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
      if (draft.value.id === id) draft.value = blank();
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
      scope, filter, draft, titleInput, selectedKey, visibleTodos, week, yearMonths, choose, asDate,
      categories, repeats, advances, editTodo, blank, lunarBirthday, snooze,
      monthCells,
      selectedLunarDetail,
      selectCell,
      shiftMonth,
      jumpToday,
      jumpToHoliday,
      isHolidayActive,
      createTodo,
      toggleDone: completeTodo,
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

        <div class="cal-holiday-strip">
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
        </div>
      </aside>

      <main class="app-main-pane">
        <template v-if="navTab === 'month'">
          <div class="daily-flex cal-scope">
            <div class="pill-tabs" role="group" aria-label="日历视图">
              <button v-for="(name,key) in {day:'日',week:'周',month:'月',year:'年'}" :key="key"
                :class="{active:scope===key}" :aria-pressed="scope===key" @click="scope=key">{{ name }}</button>
            </div>
            <input type="date" class="apple-input" aria-label="跳转日期" :value="selectedKey"
              @change="choose(asDate($event.target.value))" />
          </div>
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

          <div v-if="scope === 'year'" class="year-months">
            <button v-for="m in yearMonths" :key="m.month" @click="choose(new Date(viewYear, m.month, 1)); scope='month'">
              <strong>{{m.month+1}} 月</strong>
              <span v-for="d in m.days" :key="d" :style="d === 1 ? {gridColumn:m.weekday+1}:null">{{ d }}</span>
            </button>
          </div>
          <div v-else-if="scope !== 'day'" class="calendar-grid">
            <span v-for="(w, wi) in ['日','一','二','三','四','五','六']" :key="w" class="cal-weekday-head" :class="{ 'is-weekend': wi === 0 || wi === 6 }">{{ w }}</span>
            <button
              v-for="cell in scope==='week' ? week : monthCells"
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
              <i v-if="cell.hasTodo" class="cal-todo-dot" :style="{background:cell.color}" aria-hidden="true"></i>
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
          <div class="daily-flex">
            <strong>{{ navTab==='month' ? '当日事项' : '全部待办' }}</strong>
            <select class="apple-input" aria-label="按分类筛选" v-model="filter">
              <option value="">全部分类</option>
              <option v-for="(_,name) in categories" :key="name">{{name}}</option>
            </select>
          </div>
          <form @submit.prevent="createTodo" class="calendar-create daily-editor">
            <input ref="titleInput" v-model="draft.title" class="apple-input" aria-label="待办事项"
              placeholder="添加待办事项…" :readonly="!!draft.contactId" required />
            <button type="button" class="apple-btn" :class="{ secondary: !draft.remind }"
              :aria-pressed="draft.remind" @click="draft.remind = !draft.remind">
              <MacSymbol name="bell" /> {{ draft.remind ? '已设提醒' : '提醒' }}
            </button>
            <button type="submit" class="apple-btn" :disabled="!draft.title.trim()">{{ draft.id ? '保存' : '新建' }}</button>
            <button v-if="draft.id" type="button" class="apple-btn secondary" @click="draft=blank()">取消</button>
            <div class="daily-fields">
              <input type="date" required class="apple-input" aria-label="待办日期" v-model="draft.date" :readonly="!!draft.contactId"/>
              <input type="time" required class="apple-input" aria-label="待办时间" v-model="draft.time"/>
              <select class="apple-input" aria-label="重复周期" v-model="draft.repeat" :disabled="!!draft.contactId">
                <option v-for="(name,key) in repeats" :value="key" :key="key">{{name}}</option>
              </select>
              <select class="apple-input" aria-label="待办分类" v-model="draft.category" :style="{borderLeft:'5px solid '+categories[draft.category]}">
                <option v-for="(_,name) in categories" :key="name">{{name}}</option>
              </select>
              <select v-if="draft.remind" class="apple-input" aria-label="提前提醒" v-model.number="draft.advance">
                <option v-for="(name,key) in advances" :value="key" :key="key">{{name}}</option>
              </select>
            </div>
            <small v-if="draft.repeat==='lunar'">选择出生当天的公历日期，每年农历{{ lunarBirthday }}提醒。</small>
            <small v-if="draft.remind">页面打开时提醒，错过后在下次打开时补报。</small>
          </form>
          <div v-if="!visibleTodos.length" class="media-empty">暂无待办事项</div>
          <div v-for="td in visibleTodos" :key="td.id" class="setting-row todo-row daily-item">
            <label>
              <input type="checkbox" :checked="td.done || (navTab==='month' && td.completedOn===selectedKey)"
                @change="toggleDone(td, navTab==='month' ? selectedKey : undefined)" :aria-label="'完成 '+td.title" />
              <i :style="{background:categories[td.category || '个人']}"></i>
              <span :class="{ done: td.done || (navTab==='month' && td.completedOn===selectedKey) }">{{ td.title }}
                <time>{{ navTab==='month' ? selectedKey : td.next || td.date }} {{ td.time }} · {{td.category || '个人'}} {{td.repeat && td.repeat!=='none'? repeats[td.repeat]:''}}
                  <template v-if="td.remind"> · {{advances[td.advance || 0]}}</template>
                  <template v-if="td.snoozedUntil && !td.lastAlert"> · 已延迟</template>
                </time>
              </span>
            </label>
            <button v-if="td.remind && !td.done && td.lastAlert" class="apple-btn secondary" @click="snooze(td)">延迟 10 分钟</button>
            <button class="icon-btn" :aria-label="'编辑 '+td.title" @click="editTodo(td)"><MacSymbol name="compose" /></button>
            <button v-if="!td.contactId" class="icon-btn media-delete" title="删除待办事项" :aria-label="'删除 ' + td.title" @click="delTodo(td)">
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

    const zones = {
      '北京 / 厦门': 'Asia/Shanghai', 东京: 'Asia/Tokyo', 首尔: 'Asia/Seoul', 新加坡: 'Asia/Singapore',
      悉尼: 'Australia/Sydney', 伦敦: 'Europe/London', 巴黎: 'Europe/Paris', 纽约: 'America/New_York',
      旧金山: 'America/Los_Angeles', 芝加哥: 'America/Chicago', 多伦多: 'America/Toronto', 迪拜: 'Asia/Dubai',
      曼谷: 'Asia/Bangkok', 柏林: 'Europe/Berlin', 新德里: 'Asia/Kolkata', 奥克兰: 'Pacific/Auckland'
    };
    const formatters = new Map();
    const worldCities = computed(() => daily.world.map(city => {
      if (!formatters.has(city)) formatters.set(city, new Intl.DateTimeFormat('zh-CN', {
        timeZone: zones[city], hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit',
        month: 'numeric', day: 'numeric', weekday: 'short', timeZoneName: 'shortOffset'
      }));
      const parts = formatters.get(city).formatToParts(state.now);
      const get = key => parts.find(p => p.type === key)?.value;
      return { city, time: ['hour','minute','second'].map(get).join(':'),
        diff: get('month') + '月' + get('day') + '日 ' + get('weekday') + ' · ' + get('timeZoneName') };
    }));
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
        enabled: true, nextAt: nextAlarm(newAlarmTime.value)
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

    function changeAlarm(alarm) {
      alarm.enabled = !alarm.enabled;
      if (alarm.enabled) alarm.nextAt = nextAlarm(alarm.time);
    }
    const customLabel = ref('');
    const customSeconds = ref(0);
    const workMinutes = ref(25);
    const restMinutes = ref(5);
    const focusTimer = computed(() => daily.timers.find(t => t.phase));
    const timers = computed(() => daily.timers.filter(t => !t.phase));
    function startFocus(phase) {
      if (focusTimer.value) removeTimer(focusTimer.value);
      const work = phase === 'work';
      addTimer((work ? workMinutes.value : restMinutes.value) * 60, work ? '番茄专注' : '短休息', phase);
    }
    function createTimer() {
      const duration = timerMinsInput.value * 60 + Number(customSeconds.value);
      addTimer(duration, customLabel.value.trim() || '计时器 ' + (timers.value.length + 1));
      customLabel.value = '';
    }
    function timerText(timer) {
      const sec = timer.end ? Math.max(0, Math.ceil((timer.end - state.now.getTime()) / 1000)) : timer.left;
      return [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60].map(n => String(n).padStart(2,'0')).join(':');
    }
    function toggleTimer(timer) {
      if (timer.end) { timer.left = remaining(timer); timer.end = 0; }
      else timer.end = Date.now() + 1000 * (timer.left || timer.seconds);
    }
    function removeTimer(timer) { daily.timers = daily.timers.filter(t => t !== timer); }
    onIntent('clock', ({ action, seconds }) => {
      if (action === 'focus') tab.value = 'focus';
      if (action === 'timer') {
        tab.value = 'timer';
        if (seconds > 0) addTimer(Number(seconds), '快捷计时');
      }
    });
    return {
      state, daily, zones, changeAlarm, timers, customLabel, customSeconds, createTimer,
      workMinutes, restMinutes, focusTimer, startFocus, timerText, toggleTimer, removeTimer, dateKey,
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
        <button v-for="(label, id) in { world: '世界时钟', alarm: '闹钟', stopwatch: '秒表', timer: '计时器', focus: '番茄钟' }"
          :key="id" :class="{ active: tab === id }" :aria-pressed="tab === id" @click="tab = id">{{ label }}</button>
      </div>

      <div v-if="tab==='world'" class="daily-flex">
        <strong>世界时钟</strong>
        <select class="apple-input" aria-label="添加世界时钟" @change="daily.world.push($event.target.value); $event.target.value=''">
          <option value="" disabled selected>＋ 添加城市</option>
          <option v-for="(_,city) in zones" :key="city" :disabled="daily.world.includes(city)">{{ city }}</option>
        </select>
      </div>
      <div v-if="tab === 'world'" class="world-cities">
        <div v-for="c in worldCities" :key="c.city" class="glass-panel-card">
          <div>{{ c.diff }}</div>
          <div class="daily-flex"><strong>{{ c.city }}</strong>
            <button class="icon-btn" :aria-label="'移除时钟 '+c.city" @click="daily.world=daily.world.filter(name=>name!==c.city)">
              <MacSymbol name="minus"/>
            </button>
          </div>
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
            :aria-label="al.time + ' ' + al.label" :aria-checked="al.enabled" @click="changeAlarm(al)"></button>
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

      <div v-else-if="tab==='focus'" class="glass-panel-card clock-counter daily-focus">
        <strong>今日已完成 {{ daily.focusDay === dateKey(state.now) ? daily.focusCount : 0 }} 次专注</strong>
        <div class="daily-focus-ring" :class="{rest:focusTimer?.phase==='rest'}">
          <span>{{focusTimer?.label || '准备专注'}}</span>
          <time>{{ focusTimer ? timerText(focusTimer).slice(workMinutes >= 60 ? 0 : 3) : workMinutes + ':00' }}</time>
        </div>
        <form v-if="!focusTimer || (!focusTimer.end && !focusTimer.left)" class="clock-controls"
          @submit.prevent="startFocus(focusTimer?.phase==='work' ? 'rest' : 'work')">
          <label>专注 <input v-model.number="workMinutes" class="apple-input" type="number" required min="1" max="90" /> 分钟</label>
          <label>休息 <input v-model.number="restMinutes" class="apple-input" type="number" required min="1" max="30" /> 分钟</label>
          <button class="apple-btn">{{focusTimer?.phase==='work' ? '开始休息' : '开始专注'}}</button>
        </form>
        <div v-if="focusTimer" class="clock-controls">
          <button v-if="focusTimer.end || focusTimer.left" class="apple-btn" @click="toggleTimer(focusTimer)">{{focusTimer.end ? '暂停' : '继续'}}</button>
          <button class="apple-btn secondary" @click="removeTimer(focusTimer)">结束</button>
        </div>
      </div>
      <div v-else class="glass-panel-card clock-counter">
        <time>{{ timerFormatted }}</time>
        <div class="clock-controls">
          <button v-for="m in [1, 5, 10, 25, 45]" :key="m" class="apple-btn secondary"
            @click="startPresetTimer(m)">{{ m }} 分钟</button>
        </div>
        <div class="clock-controls">
          <button type="button" class="apple-btn secondary" :disabled="!state.timer.remainSec"
            @click="state.timer.running = !state.timer.running">{{ state.timer.running ? '暂停' : '继续' }}</button>
          <button class="apple-btn secondary" @click="state.timer.running=false; state.timer.remainSec=state.timer.totalSec">复位</button>
        </div>
        <form @submit.prevent="createTimer" class="clock-controls daily-timer-form">
          <input v-model="customLabel" placeholder="计时器名称" aria-label="计时器名称" class="apple-input" maxlength="40"/>
          <label><input type="number" min="0" max="1440" required v-model.number="timerMinsInput" class="apple-input" aria-label="计时分钟数" /> 分</label>
          <label><input type="number" min="0" max="59" required v-model.number="customSeconds" class="apple-input" aria-label="计时秒数" /> 秒</label>
          <button class="apple-btn" :disabled="!timerMinsInput && !customSeconds">添加计时器</button>
        </form>
        <div v-for="t in timers" :key="t.id" class="setting-row daily-timer">
          <strong>{{ t.label }}</strong>
          <time>{{ timerText(t) }}</time>
          <button class="apple-btn secondary" @click="toggleTimer(t)">{{ t.end ? '暂停' : t.left ? '继续' : '重新开始' }}</button>
          <button class="icon-btn" :aria-label="'删除计时器 '+t.label" @click="removeTimer(t)"><MacSymbol name="trash" /></button>
        </div>
      </div>
    </div>
  `
};

export const WeatherApp = {
  components: { MacSymbol, WeatherSymbol },
  setup() {
    const cityData = computed(() => state.weather.cities[state.weather.currentCity] || state.weather.cities['厦门']);
    const night = computed(() => cityData.value.night ?? (state.now.getHours() < 6 || state.now.getHours() >= 18));

    const query = ref('');
    const results = ref([]);
    const status = ref('');
    const cityNames = computed(() => Object.keys(state.weather.cities).sort((a,b) =>
      Number(daily.favorites.includes(b)) - Number(daily.favorites.includes(a))));
    function toggleFavorite(city) {
      if (daily.favorites.includes(city)) daily.favorites = daily.favorites.filter(c => c !== city);
      else daily.favorites.push(city);
    }
    async function searchCities() {
      const term = query.value.trim();
      if (!term) return;
      status.value = '正在查找…';
      try {
        results.value = await findCities(term);
        status.value = results.value.length ? '' : '未找到城市';
      } catch { status.value = '查询失败，请稍后重试'; }
    }
    function addCity(entry) {
      if (!Object.hasOwn(state.weather.cities, entry.city)) {
        const city = { ...entry, isExample: true, temp: '—', condition: '等待更新',
          low: '—', high: '—', feelsLike: '—', wind: '', hourly: [], daily: [] };
        state.weather.cities[city.city] = city;
        daily.cities.push(entry);
      }
      query.value = status.value = '';
      results.value = [];
      selectCity(entry.city);
    }
    function selectCity(name) {
      state.weather.currentCity = name;
      refreshLiveWeather();
      refreshConditions(cityData.value, daily, true);
    }
    onMounted(() => refreshConditions(cityData.value, daily));
    return { state, daily, cityData, selectCity, night, query, results, status, cityNames, toggleFavorite,
      searchCities, addCity, clothing, airLabel, refreshConditions };
  },
  template: `
    <div class="app-split-layout weather-app">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">城市列表</div>
        <button v-for="name in cityNames" :key="name" class="sidebar-nav-btn"
          :class="{ active: state.weather.currentCity === name }" :aria-current="state.weather.currentCity === name"
          @click="selectCity(name)">
          <MacSymbol :name="daily.favorites.includes(name) ? 'heart' : 'location'" /> {{ name }}
          <strong>{{ state.weather.cities[name].isExample ? '—' : state.weather.cities[name].temp + '°' }}</strong>
        </button>
      </aside>

      <main class="app-main-pane">
        <form class="daily-weather-search" @submit.prevent="searchCities">
          <input type="search" class="apple-input" v-model="query" aria-label="查找城市" placeholder="查找城市" required />
          <button class="apple-btn secondary">搜索</button>
          <button class="icon-btn" type="button" title="收藏城市" aria-label="收藏城市"
            :aria-pressed="daily.favorites.includes(cityData.city)" @click="toggleFavorite(cityData.city)">
            <MacSymbol name="heart" :size="19" />
          </button>
        </form>
        <p v-if="status" class="daily-status">{{ status }}</p>
        <div v-if="results.length" class="daily-fields">
          <button v-for="city in results" :key="city.lat + ',' + city.lng" class="apple-btn secondary"
            @click="addCity(city)">{{city.city}} · {{city.region}}</button>
        </div>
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
          <div class="daily-flex"><strong>未来 6 小时降雨概率</strong>
            <span>{{ cityData.rainChance == null ? '暂无数据' : cityData.rainChance + '%' }}</span>
          </div>
          <div class="daily-flex">
            <span>降雨提醒 · 概率达到 60% 时提醒</span>
            <button role="switch" class="apple-switch" :class="{on:daily.rain}" aria-label="降雨提醒" :aria-checked="daily.rain"
              @click="daily.rain=!daily.rain; if(daily.rain) refreshConditions(cityData,daily)"></button>
          </div>
          <div class="daily-air">
            <div><small>空气质量 · 美标 AQI</small><strong>{{ airLabel(cityData.aqi) }}</strong>
              <span v-if="cityData.pm != null">PM2.5 · {{cityData.pm}} µg/m³</span></div>
            <div><small>穿衣建议</small><strong>{{clothing(cityData)}}</strong></div>
          </div>
          <small class="daily-status">Open-Meteo · CAMS 空气质量预报</small>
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
