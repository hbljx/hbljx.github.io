import { computed, nextTick, ref } from '../../vendor/vue.esm-browser.prod.js';
import { state, openApp, notify } from '../store/state.js';
import { kvSet } from '../store/db.js';
import { getAvailableHolidayYears, getYearHolidays } from '../data/holidays.js';
import { calendarDay, isoDay } from '../data/countdown.js';
import { MacDialog } from './Dialogs.js';
import { MacSymbol } from './MacSymbol.js';

const defaults = [
  { title: '高级面审通知', date: '2027-09-15' },
  { title: '线下高级面审', date: '2027-11-30' }
];
const today = computed(() => calendarDay(state.now));
const events = computed(() => state.countdownEvents ?? defaults);

export const HolidayWidget = {
  setup() {
    const holidays = getAvailableHolidayYears().flatMap(getYearHolidays);
    const upcoming = computed(() => holidays
      .filter(h => isoDay(h.year + '-' + h.endMd) >= today.value)
      .slice(0, 3)
      .map(h => {
        const date = h.year + '-' + h.startMd;
        return { ...h, date, days: isoDay(date) - today.value };
      }));
    return { upcoming, openApp };
  },
  template: `
    <div class="widget-card widget-holidays" @click="openApp('calendar')" title="查看放假和调休安排">
      <div class="date-widget-list">
        <div v-for="h in upcoming" :key="h.id" class="date-widget-row" :title="h.summary">
          <div class="date-widget-info">
            <strong>{{ h.name }}</strong>
            <time :datetime="h.date">{{ h.startMd.replace('-', '/') }}</time>
          </div>
          <span class="date-widget-value" v-if="h.days > 0"><b>{{ h.days }}</b>天</span>
          <span v-else class="date-widget-today">{{ h.days === 0 ? '今天' : '休假中' }}</span>
        </div>
        <span v-if="!upcoming.length" class="date-widget-empty">暂无新的放假安排</span>
      </div>
    </div>
  `
};

export const CountdownWidget = {
  setup() {
    const rows = computed(() => events.value.map(event => ({
      ...event, days: isoDay(event.date) - today.value
    })));
    return { rows, openApp };
  },
  template: `
    <div class="widget-card widget-events" @click="openApp('events')" title="编辑倒计时">
      <img class="event-sky" src="../assets/scenes/hero-05-orbit.webp" alt="" draggable="false" />
      <div class="date-widget-list">
        <div v-for="(row, i) in rows" :key="i" class="date-widget-row" :title="row.title + ' · ' + row.date">
          <div class="date-widget-info">
            <strong>{{ row.title }}</strong>
            <time :datetime="row.date">{{ row.date.replaceAll('-', '/') }}</time>
          </div>
          <span v-if="row.days" class="date-widget-value">
            <small v-if="row.days < 0">已过</small><b>{{ Math.abs(row.days) }}</b>天
          </span>
          <span v-else class="date-widget-today">今天</span>
        </div>
        <span v-if="!rows.length" class="date-widget-empty">添加倒计时</span>
      </div>
    </div>
  `
};

export const CountdownEditor = {
  components: { MacDialog, MacSymbol },
  setup() {
    const copy = rows => rows.map(event => ({ ...event }));
    const draft = ref(copy(events.value));
    const form = ref(null);
    const saving = ref(false);
    const valid = computed(() => !saving.value && draft.value.every(event => event.title.trim() && event.date));
    async function add() {
      draft.value.push({ title: '', date: '' });
      await nextTick();
      form.value?.querySelectorAll('input[type="text"]')[draft.value.length - 1]?.focus();
    }
    async function save() {
      if (!valid.value) return;
      saving.value = true;
      const rows = draft.value.map(({ title, date }) => ({ title: title.trim(), date }));
      if (!await kvSet('countdownEvents', rows)) {
        notify('倒计时仅在本次访问有效', '无法保存到本机，请检查浏览器存储空间。', 'warn');
      }
      state.countdownEvents = rows;
      state.editCountdown = false;
    }
    function restore() { draft.value = copy(defaults); }
    return { state, draft, saving, valid, form, add, save, restore };
  },
  template: `
    <MacDialog class="event-editor" title="编辑倒计时" @dismiss="!saving && (state.editCountdown = false)">
      <form ref="form" @submit.prevent="save" :inert="saving">
        <div class="event-fields" v-for="(event, i) in draft" :key="i">
          <input class="apple-input" type="text" v-model="event.title" :aria-label="'事件名称 ' + (i + 1)"
            placeholder="事件名称" required maxlength="32" />
          <input class="apple-input" type="date" v-model="event.date" :aria-label="'目标日期 ' + (i + 1)"
            required min="0001-01-01" max="9999-12-31" />
          <button type="button" class="icon-btn" :aria-label="'移除' + (event.title || '倒计时 ' + (i + 1))"
            title="移除" @click="draft.splice(i, 1)"><MacSymbol name="trash" :size="17" /></button>
        </div>
        <div class="event-actions">
          <button v-if="draft.length < 3" type="button" @click="add"><MacSymbol name="plus" :size="15" />添加倒计时</button>
          <span v-else>最多显示 3 个倒计时</span>
          <button type="button" @click="restore">恢复默认</button>
        </div>
        <div class="dialog-actions">
          <button type="button" class="apple-btn secondary" @click="state.editCountdown = false">取消</button>
          <button type="submit" class="apple-btn" :disabled="!valid">保存</button>
        </div>
      </form>
    </MacDialog>
  `
};
