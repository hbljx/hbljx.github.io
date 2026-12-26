/**
 * Built-in Apps: CalendarApp (农历日历与待办), ClockApp (闹钟/世界时钟/秒表/计时器), WeatherApp (天气中心)
 */
import { ref, computed } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { WeatherSymbol } from '../components/Widgets.js';
import { confirmAction } from '../components/Dialogs.js';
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
    const newTodoInput = ref('');
    const newTodoRemind = ref(false);

    const monthCells = computed(() => {
      const y = viewYear.value;
      const m = viewMonth.value;
      const firstDay = new Date(y, m, 1).getDay();
      const daysInMonth = new Date(y, m + 1, 0).getDate();
      const cells = [];
      for (let i = 0; i < firstDay; i++) cells.push(null);
      for (let d = 1; d <= daysInMonth; d++) {
        const dt = new Date(y, m, d);
        let sub = '';
        let isFest = false;
        try {
          if (window.Lunar) {
            const l = window.Lunar.fromDate(dt);
            const jq = l.getJieQi();
            const fests = l.getFestivals();
            if (fests && fests.length) { sub = fests[0]; isFest = true; }
            else if (jq) { sub = jq; isFest = true; }
            else if (l.getDay() === 1) sub = l.getMonthInChinese() + '月';
            else sub = l.getDayInChinese();
          }
        } catch {}
        const isToday =
          d === state.now.getDate() &&
          m === state.now.getMonth() &&
          y === state.now.getFullYear();
        const isSelected =
          d === selectedDate.value.getDate() &&
          m === selectedDate.value.getMonth() &&
          y === selectedDate.value.getFullYear();
        cells.push({ day: d, dt, sub, isFest, isToday, isSelected });
      }
      return cells;
    });

    const selectedLunarDetail = computed(() => {
      const dt = selectedDate.value;
      try {
        if (window.Lunar) {
          const l = window.Lunar.fromDate(dt);
          return {
            title: `${dt.getFullYear()}年${dt.getMonth() + 1}月${dt.getDate()}日`,
            lunar: `农历${l.getMonthInChinese()}月${l.getDayInChinese()} · ${l.getYearInGanZhi()}${l.getYearShengXiao()}年 ${l.getMonthInGanZhi()}月 ${l.getDayInGanZhi()}日`,
            yi: (l.getDayYi() || []).slice(0, 6).join(' · ') || '诸事皆宜',
            ji: (l.getDayJi() || []).slice(0, 6).join(' · ') || '百无禁忌'
          };
        }
      } catch {}
      return {
        title: `${dt.getFullYear()}年${dt.getMonth() + 1}月${dt.getDate()}日`,
        lunar: '冬月十五 辛未日',
        yi: '祈福 · 出行 · 纳财',
        ji: '动土 · 破土'
      };
    });

    function shiftMonth(delta) {
      const d = new Date(viewYear.value, viewMonth.value + delta, 1);
      viewYear.value = d.getFullYear();
      viewMonth.value = d.getMonth();
    }

    function jumpToday() {
      viewYear.value = state.now.getFullYear();
      viewMonth.value = state.now.getMonth();
      selectedDate.value = new Date(state.now.getFullYear(), state.now.getMonth(), state.now.getDate());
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
      newTodoInput,
      newTodoRemind,
      monthCells,
      selectedLunarDetail,
      shiftMonth,
      jumpToday,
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
          <MacSymbol name="calendar" /> 月历与黄历
        </button>
        <button class="sidebar-nav-btn" :class="{ active: navTab === 'todos' }"
          :aria-current="navTab === 'todos'" @click="navTab = 'todos'">
          <MacSymbol name="list" /> 待办事项 ({{ state.todos.length }})
        </button>
      </aside>

      <main class="app-main-pane">
        <template v-if="navTab === 'month'">
          <div class="calendar-toolbar">
            <strong>{{ viewYear }} 年 {{ viewMonth + 1 }} 月</strong>
            <div class="calendar-stepper">
              <button class="icon-btn" aria-label="上月" title="上月" @click="shiftMonth(-1)"><MacSymbol name="back" /></button>
              <button class="apple-btn secondary" @click="jumpToday">今天</button>
              <button class="icon-btn" aria-label="下月" title="下月" @click="shiftMonth(1)"><MacSymbol name="forward" /></button>
            </div>
          </div>
          <div class="calendar-grid">
            <span v-for="w in ['日','一','二','三','四','五','六']" :key="w">{{ w }}</span>
            <template v-for="(cell, idx) in monthCells" :key="idx">
              <button v-if="cell" class="calendar-date"
                :aria-current="cell.isToday ? 'date' : null" :aria-pressed="cell.isSelected"
                :aria-label="cell.dt.toLocaleDateString('zh-CN') + ' ' + cell.sub"
                @click="selectedDate = cell.dt">
                <span>{{ cell.day }}</span>
                <small :class="{ festival: cell.isFest }" :title="cell.sub">{{ cell.sub }}</small>
              </button>
              <span v-else aria-hidden="true"></span>
            </template>
          </div>
        </template>

        <div class="glass-panel-card calendar-detail">
          <strong>{{ selectedLunarDetail.title }}</strong>
          <span>{{ selectedLunarDetail.lunar }}</span>
          <div><b>宜</b> {{ selectedLunarDetail.yi }}</div>
          <div><b>忌</b> {{ selectedLunarDetail.ji }}</div>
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
