import { computed, ref } from '../../vendor/vue.esm-browser.prod.js';
import { state, openApp } from '../store/state.js';
import { getAvailableHolidayYears, getYearHolidays } from '../data/holidays.js';
import { calendarDay, isoDay, buildCountdownMetrics } from '../data/countdown.js';
import { defaultEvents, eventCoverIndex, eventCovers, eventStatus } from '../data/event-dates.js';

const today = computed(() => calendarDay(state.now));

const holidays = getAvailableHolidayYears().flatMap(getYearHolidays);
const upcoming = computed(() => holidays
  .filter(h => isoDay(h.year + '-' + h.endMd) >= today.value)
  .slice(0, 3)
  .map(h => {
    const date = h.year + '-' + h.startMd;
    return { ...h, date, days: isoDay(date) - today.value };
  }));

// A compact alternative to three separate date cards on the everyday home screen.
export const UpcomingWidget = {
  setup() {
    const tab = ref('假期');
    const items = computed(() => {
      if (tab.value === '进度') {
        return buildCountdownMetrics(state.now).items.map(m => ({
          title: m.shortTitle, detail: m.progressLabel, value: '剩余 ' + m.percentText, app: 'countdown'
        }));
      }
      if (tab.value === '倒计时') {
        return (state.countdownEvents ?? defaultEvents)
          .map((event, eventIndex) => ({ event, eventIndex, status: eventStatus(event, state.now) }))
          .filter(({status}) => status && status.days >= 0 && (status.delta == null || status.delta > -60000))
          .sort((a,b) => a.status.days - b.status.days || (a.status.delta ?? 0) - (b.status.delta ?? 0))
          .slice(0,3)
          .map(({event,eventIndex,status}) => ({
            title: event.title, detail: status.date.replaceAll('-', '/'), value: status.label,
            app: 'events', options: {eventIndex}
          }));
      }
      return upcoming.value.map(h => ({
        title: h.name, detail: h.startMd.replace('-', '/'),
        value: h.days > 0 ? '还有 ' + h.days + ' 天' : h.days ? '休假中' : '今天', app: 'calendar'
      }));
    });
    return {tab, items, openApp};
  },
  template: `
    <section class="widget-card li-upcoming">
      <div class="li-upcoming-head">
        <strong>接下来</strong>
        <div class="pill-tabs" role="group" aria-label="接下来">
          <button v-for="label in ['假期','倒计时','进度']" :key="label" :class="{active:tab===label}"
            :aria-pressed="tab===label" @click="tab=label">{{label}}</button>
        </div>
      </div>
      <div class="li-upcoming-list">
        <button v-for="(item,i) in items" :key="i" @click="openApp(item.app,item.options)">
          <span>{{item.title}}</span><small>{{item.detail}}</small><b>{{item.value}}</b>
        </button>
        <button v-if="!items.length" @click="openApp(tab === '倒计时' ? 'events' : 'calendar')">
          {{tab === '倒计时' ? '添加倒计时' : '查看日历'}}
        </button>
      </div>
    </section>
  `
};

export const HolidayWidget = {
  setup() {
    return { upcoming, openApp };
  },
  template: `
    <div class="widget-card widget-holidays" @click="openApp('calendar')" title="查看放假和调休安排">
      <img class="widget-landscape" src="../assets/wallpapers/scenery-5.webp" alt="" draggable="false" />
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
