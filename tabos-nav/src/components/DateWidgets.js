import { computed } from '../../vendor/vue.esm-browser.prod.js';
import { state, openApp } from '../store/state.js';
import { getAvailableHolidayYears, getYearHolidays } from '../data/holidays.js';
import { calendarDay, isoDay } from '../data/countdown.js';
import { defaultEvents, eventCoverIndex, eventCovers, eventStatus } from '../data/event-dates.js';

const today = computed(() => calendarDay(state.now));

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
    const rows = computed(() => (state.countdownEvents ?? defaultEvents).slice(0, 3).map((event, i) => ({
      ...event, ...eventStatus(event, state.now), coverUrl: eventCovers[eventCoverIndex(i, event.cover)].url
    })));
    return { rows, openApp };
  },
  template: `
    <div class="widget-card widget-events" @click="openApp('events')" title="编辑倒计时">
      <img v-if="!rows.length" class="event-sky" src="../assets/scenes/hero-05-orbit.webp" alt="" draggable="false" />
      <div class="date-widget-list">
        <div v-for="(row, i) in rows" :key="i" class="date-widget-row"
          @click.stop="openApp('events', { eventIndex: i })"
          :title="[row.title, row.date, row.time, row.note].filter(Boolean).join(' · ')">
          <img class="event-sky" :src="row.coverUrl" alt="" draggable="false" />
          <div class="date-widget-info">
            <strong>{{ row.title }}</strong>
            <time :datetime="row.date">{{ row.date.replaceAll('-', '/') }}</time>
          </div>
          <span v-if="row.days" class="date-widget-value">
            <small v-if="row.days < 0">已过</small><b>{{ Math.abs(row.days) }}</b>天
          </span>
          <span v-else class="date-widget-today">{{ row.label }}</span>
        </div>
        <span v-if="!rows.length" class="date-widget-empty">添加倒计时</span>
      </div>
    </div>
  `
};
