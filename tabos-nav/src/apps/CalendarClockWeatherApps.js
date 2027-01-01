import { ref, computed, onMounted } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { WeatherSymbol } from '../components/Widgets.js';
import { confirmAction } from '../components/Dialogs.js';
import { state, currentWeather as cityData, weatherSummary, refreshLiveWeather, notify } from '../store/state.js';
import { onIntent } from '../store/intent.js';
import { daily, addTimer, remaining, nextAlarm } from '../store/daily.js';
import { dateKey } from '../store/schedule.js';
import { clothing, airLabel, refreshConditions, findCities } from '../store/weather-details.js';

export { CalendarApp } from './CalendarApp.js';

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
        state.weather.cities[entry.city] = { ...entry };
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
    return { state, daily, cityData, weatherSummary, selectCity, night, query, results, status, cityNames, toggleFavorite,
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
          <strong>{{ state.weather.cities[name].forecastAt ? state.weather.cities[name].temp + '°' : '—' }}</strong>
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
            <span class="weather-source">{{ cityData.forecastAt ? 'Open-Meteo · ' + cityData.updatedAt + ' 更新' : weatherSummary }}</span>
            <div class="weather-temp">{{ cityData.forecastAt ? cityData.temp + '°' : '—' }}</div>
            <div v-if="cityData.forecastAt">{{ cityData.condition }} · 最高 {{ cityData.high }}° 最低 {{ cityData.low }}°</div>
          </div>
          <div>
            <WeatherSymbol v-if="cityData.forecastAt" width="44" :condition="cityData.condition" :night="night" />
            <div v-if="cityData.forecastAt">体感 {{ cityData.feelsLike }}° · {{ cityData.wind }}</div>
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
        <div v-if="cityData.forecastAt" class="glass-panel-card">
          <strong>逐小时预报</strong>
          <div class="weather-hours">
            <div v-for="h in cityData.hourly" :key="h.label">
              <span>{{ h.label }}</span>
              <div role="img" :aria-label="h.icon"><WeatherSymbol :condition="h.icon" /></div>
              <strong>{{ h.temp }}°</strong>
            </div>
          </div>
        </div>

        <div v-if="cityData.forecastAt" class="glass-panel-card">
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
