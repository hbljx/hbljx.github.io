/**
 * Built-in Apps: CalendarApp (农历日历与待办), ClockApp (闹钟/世界时钟/秒表/计时器), WeatherApp (天气中心)
 */
import { ref, computed } from '../../vendor/vue.esm-browser.prod.js';
import {
  state,
  persistTodo,
  removeTodo,
  refreshLiveWeather,
  notify
} from '../store/state.js';

export const CalendarApp = {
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

    async function delTodo(id) {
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
    <div class="app-split-layout">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">日历视图</div>
        <button class="sidebar-nav-btn" :class="{ active: navTab === 'month' }" @click="navTab = 'month'">📅 月历与黄历</button>
        <button class="sidebar-nav-btn" :class="{ active: navTab === 'todos' }" @click="navTab = 'todos'">✅ 待办事项 ({{ state.todos.length }})</button>

        <div class="glass-panel-card" style="margin-top:12px;font-size:12px;line-height:1.6;">
          <div style="font-weight:700;font-size:13.5px;margin-bottom:4px;">{{ selectedLunarDetail.title }}</div>
          <div style="color:var(--text-secondary);margin-bottom:8px;">{{ selectedLunarDetail.lunar }}</div>
          <div style="color:#30d158;"><b>宜：</b>{{ selectedLunarDetail.yi }}</div>
          <div style="color:#ff453a;margin-top:3px;"><b>忌：</b>{{ selectedLunarDetail.ji }}</div>
        </div>
      </aside>

      <main class="app-main-pane">
        <template v-if="navTab === 'month'">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
            <div style="font-size:20px;font-weight:700;">{{ viewYear }} 年 {{ viewMonth + 1 }} 月</div>
            <div style="display:flex;gap:6px;">
              <button class="apple-btn secondary" @click="shiftMonth(-1)">◀ 上月</button>
              <button class="apple-btn secondary" @click="jumpToday">今天</button>
              <button class="apple-btn secondary" @click="shiftMonth(1)">下月 ▶</button>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;text-align:center;margin-bottom:6px;font-size:12px;color:var(--text-muted);font-weight:600;">
            <span v-for="w in ['日','一','二','三','四','五','六']" :key="w">{{ w }}</span>
          </div>

          <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-bottom:16px;">
            <div
              v-for="(cell, idx) in monthCells"
              :key="idx"
              style="height:64px;border-radius:11px;padding:6px;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;"
              :style="!cell ? 'pointer-events:none;' : cell.isToday ? 'background:var(--accent-red);color:#fff;' : cell.isSelected ? 'background:rgba(10,132,255,0.28);border:1px solid var(--accent-blue);' : 'background:var(--surface-card);border:1px solid var(--border-subtle);'"
              @click="cell && (selectedDate = cell.dt)"
            >
              <template v-if="cell">
                <span style="font-size:16px;font-weight:700;">{{ cell.day }}</span>
                <span style="font-size:10.5px;margin-top:2px;" :style="!cell.isToday && cell.isFest ? 'color:var(--accent-blue);font-weight:600;' : 'opacity:0.78;'">{{ cell.sub }}</span>
              </template>
            </div>
          </div>
        </template>

        <!-- Todo Creator & List -->
        <div class="glass-panel-card">
          <div style="font-weight:700;margin-bottom:10px;">待办与提醒清单</div>
          <form @submit.prevent="createTodo" style="display:flex;gap:8px;margin-bottom:12px;">
            <input v-model="newTodoInput" class="apple-input" style="flex:1;" placeholder="添加新的待办事项或提醒…" />
            <button type="button" class="apple-btn secondary" :style="newTodoRemind ? 'border-color:var(--accent-orange);color:var(--accent-orange);' : ''" @click="newTodoRemind = !newTodoRemind">
              ⏰ {{ newTodoRemind ? '已设提醒' : '提醒' }}
            </button>
            <button type="submit" class="apple-btn">＋ 新建</button>
          </form>

          <div v-if="!state.todos.length" style="padding:18px;text-align:center;color:var(--text-muted);font-size:13px;">
            暂无待办事项，新建后会实时同步到桌面「日历」小组件
          </div>

          <div v-for="td in state.todos" :key="td.id" class="setting-row">
            <label style="display:flex;align-items:center;gap:10px;cursor:pointer;flex:1;">
              <input type="checkbox" :checked="td.done" @change="toggleDone(td)" />
              <span :style="td.done ? 'text-decoration:line-through;opacity:0.5;' : 'font-weight:500;'">
                {{ td.remind ? '⏰ ' : '' }}{{ td.title }}
              </span>
              <span style="font-size:11.5px;color:var(--text-muted);">{{ td.date }}</span>
            </label>
            <button class="apple-btn secondary" style="padding:4px 10px;font-size:12px;" @click="delTodo(td.id)">删除</button>
          </div>
        </div>
      </main>
    </div>
  `
};

export const ClockApp = {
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
      toggleSw,
      lapSw,
      startPresetTimer
    };
  },
  template: `
    <div class="app-main-pane" style="display:flex;flex-direction:column;gap:16px;">
      <div style="display:flex;justify-content:center;">
        <div class="pill-tabs">
          <button :class="{ active: tab === 'world' }" @click="tab = 'world'">🌍 世界时钟</button>
          <button :class="{ active: tab === 'alarm' }" @click="tab = 'alarm'">⏰ 闹钟</button>
          <button :class="{ active: tab === 'stopwatch' }" @click="tab = 'stopwatch'">⏱ 秒表</button>
          <button :class="{ active: tab === 'timer' }" @click="tab = 'timer'">⏳ 计时器</button>
        </div>
      </div>

      <!-- World Clock -->
      <div v-if="tab === 'world'" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px;">
        <div v-for="c in worldCities" :key="c.city" class="glass-panel-card" style="margin:0;">
          <div style="font-size:12px;color:var(--text-secondary);">{{ c.diff }}</div>
          <div style="font-size:16px;font-weight:700;margin:3px 0 8px;">{{ c.city }}</div>
          <div style="font-size:28px;font-weight:300;font-variant-numeric:tabular-nums;">{{ c.time }}</div>
        </div>
      </div>

      <!-- Alarms -->
      <div v-else-if="tab === 'alarm'" class="glass-panel-card">
        <form @submit.prevent="addAlarm" style="display:flex;gap:8px;margin-bottom:14px;">
          <input type="time" v-model="newAlarmTime" class="apple-input" required />
          <input v-model="newAlarmLabel" class="apple-input" style="flex:1;" placeholder="闹钟标签" />
          <button type="submit" class="apple-btn">＋ 添加闹钟</button>
        </form>
        <div v-for="(al, i) in state.alarms" :key="al.id" class="setting-row">
          <div>
            <div style="font-size:26px;font-weight:300;">{{ al.time }}</div>
            <div style="font-size:12px;color:var(--text-secondary);">{{ al.label }}</div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <button class="apple-switch" :class="{ on: al.enabled }" @click="al.enabled = !al.enabled"></button>
            <button class="apple-btn secondary" @click="state.alarms.splice(i,1)">删除</button>
          </div>
        </div>
      </div>

      <!-- Stopwatch -->
      <div v-else-if="tab === 'stopwatch'" class="glass-panel-card" style="text-align:center;padding:28px;">
        <div style="font-size:56px;font-weight:300;font-variant-numeric:tabular-nums;margin-bottom:18px;">{{ swFormatted }}</div>
        <div style="display:flex;justify-content:center;gap:12px;margin-bottom:18px;">
          <button class="apple-btn secondary" @click="lapSw">{{ state.stopwatch.running ? '计次' : '复位' }}</button>
          <button class="apple-btn" :class="{ danger: state.stopwatch.running }" @click="toggleSw">
            {{ state.stopwatch.running ? '停止' : '启动' }}
          </button>
        </div>
        <div style="max-height:180px;overflow-y:auto;text-align:left;">
          <div v-for="(lap, idx) in state.stopwatch.laps" :key="idx" class="setting-row">
            <span>计次 {{ state.stopwatch.laps.length - idx }}</span>
            <span style="font-variant-numeric:tabular-nums;">{{ lap }}</span>
          </div>
        </div>
      </div>

      <!-- Timer -->
      <div v-else-if="tab === 'timer'" class="glass-panel-card" style="text-align:center;padding:28px;">
        <div style="font-size:54px;font-weight:300;font-variant-numeric:tabular-nums;margin-bottom:16px;">{{ timerFormatted }}</div>
        <div style="display:flex;justify-content:center;gap:8px;margin-bottom:16px;flex-wrap:wrap;">
          <button v-for="m in [1, 5, 10, 25, 45]" :key="m" class="apple-btn secondary" @click="startPresetTimer(m)">{{ m }} 分钟</button>
        </div>
        <div style="display:flex;justify-content:center;gap:10px;">
          <input type="number" min="1" max="240" v-model.number="timerMinsInput" class="apple-input" style="width:90px;text-align:center;" />
          <button class="apple-btn" @click="startPresetTimer(timerMinsInput || 5)">开始自定义计时</button>
          <button class="apple-btn secondary" @click="state.timer.running = !state.timer.running">
            {{ state.timer.running ? '暂停' : '继续' }}
          </button>
        </div>
      </div>
    </div>
  `
};

export const WeatherApp = {
  setup() {
    const cityData = computed(() => state.weather.cities[state.weather.currentCity] || state.weather.cities['厦门']);

    async function selectCity(name) {
      state.weather.currentCity = name;
      await refreshLiveWeather().catch(() => {});
    }

    return { state, cityData, selectCity, refreshLiveWeather };
  },
  template: `
    <div class="app-split-layout">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">城市列表</div>
        <button
          v-for="(info, name) in state.weather.cities"
          :key="name"
          class="sidebar-nav-btn"
          :class="{ active: state.weather.currentCity === name }"
          style="justify-content:space-between;"
          @click="selectCity(name)"
        >
          <span>📍 {{ name }}</span>
          <span style="font-weight:700;">{{ info.temp }}°</span>
        </button>
      </aside>

      <main class="app-main-pane">
        <div style="border-radius:18px;padding:24px;background:linear-gradient(145deg,#3b82f6,#60a5fa);color:#fff;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-size:22px;font-weight:700;">{{ cityData.city }}</div>
            <div style="font-size:58px;font-weight:300;line-height:1.05;">{{ cityData.temp }}°</div>
            <div style="font-size:14px;margin-top:4px;">{{ cityData.condition }} · 最高 {{ cityData.high }}° 最低 {{ cityData.low }}°</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:48px;">⛅</div>
            <div style="margin-top:6px;font-size:13px;">空气质量 {{ cityData.aqi }} · {{ cityData.wind }}</div>
            <button class="apple-btn" style="margin-top:10px;background:rgba(255,255,255,0.22);" @click="refreshLiveWeather()">↻ 联网刷新实时气温</button>
          </div>
        </div>

        <div class="glass-panel-card">
          <div style="font-weight:700;margin-bottom:10px;">逐小时预报</div>
          <div style="display:grid;grid-template-columns:repeat(6,1fr);text-align:center;gap:8px;">
            <div v-for="(h, i) in cityData.hourly" :key="i" style="padding:10px;border-radius:10px;background:var(--surface-input);">
              <div style="font-size:12px;color:var(--text-secondary);">{{ h.label }}</div>
              <div style="font-size:22px;margin:6px 0;">{{ h.icon }}</div>
              <div style="font-weight:700;">{{ h.temp }}°</div>
            </div>
          </div>
        </div>

        <div class="glass-panel-card">
          <div style="font-weight:700;margin-bottom:10px;">未来 6 日天气趋势</div>
          <div v-for="(d, i) in cityData.daily" :key="i" class="setting-row">
            <span style="width:60px;font-weight:600;">{{ d.label }}</span>
            <span style="font-size:18px;">{{ d.icon }}</span>
            <span style="color:var(--text-secondary);">最低 {{ d.low }}°  —  最高 {{ d.high }}°</span>
          </div>
        </div>
      </main>
    </div>
  `
};
