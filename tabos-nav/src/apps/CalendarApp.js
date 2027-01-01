import { ref, computed, onMounted, watch, nextTick } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { confirmAction } from '../components/Dialogs.js';
import { formatLiteLunar, ensureFullLunar, fullLunarReady } from '../data/lunar-lite.js';
import { getHolidayInfo, getYearHolidays, getAvailableHolidayYears } from '../data/holidays.js';
import { state, removeTodo, notify } from '../store/state.js';
import { onIntent } from '../store/intent.js';
import { saveTodo, completeTodo, snooze } from '../store/daily.js';
import { asDate, dateKey, occurs, addDays, categories, advances, repeats } from '../store/schedule.js';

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
    const todayKey = computed(() => dateKey(state.now));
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

      // Keep month data independent of clock ticks and selection changes.
      const key = dateKey(dt);
      const isWeekend = weekday === 0 || weekday === 6;
      const event = pending.value.find(t => t.completedOn !== key && occurs(t, dt));
      const hasTodo = !!event;

      const ariaParts = [
        dt.toLocaleDateString('zh-CN'),
        sub,
        holiday ? (holiday.kind === 'off' ? `${holiday.name}休` : `${holiday.name}调休班`) : ''
      ].filter(Boolean);

      return {
        key,
        day: d,
        monthNum: m + 1,
        dt,
        sub,
        holiday,
        isFest,
        isTerm,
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
      let yi = '—';
      let ji = '—';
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
      scope, filter, draft, titleInput, todayKey, selectedKey, visibleTodos, week, yearMonths, choose, asDate,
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
              :aria-current="!cell.isOutside && cell.key === todayKey ? 'date' : null"
              :aria-pressed="cell.key === selectedKey"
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
