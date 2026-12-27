import { computed, nextTick, onMounted, ref } from '../../vendor/vue.esm-browser.prod.js';
import { state, notify } from '../store/state.js';
import { kvSet } from '../store/db.js';
import { calendarDay, formatDuration } from '../data/countdown.js';
import { dayISO, defaultEvents, eventStatus } from '../data/event-dates.js';
import { MacDialog, confirmAction } from './Dialogs.js';
import { MacSymbol } from './MacSymbol.js';

const covers = ['雪山', '湖畔', '星空', '山谷', '秋日', '晨曦'].map((name, i) => ({
  name, url: '../assets/wallpapers/scenery-' + [1, 5, 2, 4, 3, 6][i] + '.webp'
}));
const repeats = { none: '不重复', weekly: '每周', monthly: '每月', yearly: '每年' };
const dayFormat = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'full', timeZone: 'UTC' });

function makeDraft(events) {
  return events.map((event, index) => ({
    cover: index % covers.length, repeat: 'none', time: null, note: '', ...event
  }));
}

function duration(status) {
  if (!status) return null;
  const { days, delta } = status;
  if (delta == null) return { days: Math.abs(days), past: days < 0 };
  const seconds = Math.abs(Math.ceil(delta / 1000));
  const clock = formatDuration((seconds % 86400) * 1000);
  return { days: Math.floor(seconds / 86400), past: delta < 0, clock };
}

export default {
  components: { MacDialog, MacSymbol },
  setup() {
    const draft = ref(makeDraft(state.countdownEvents ?? defaultEvents));
    const original = JSON.stringify(draft.value);
    const index = ref(state.editCountdown.index);
    const active = computed(() => draft.value[index.value]);
    const statuses = computed(() => draft.value.map(event => eventStatus(event, state.now)));
    const current = computed(() => statuses.value[index.value]);
    const remaining = computed(() => duration(current.value));
    const invalid = computed(() => draft.value.findIndex((event, i) => !event.title.trim() || !statuses.value[i]));
    const saving = ref(false);
    const list = ref(null);
    const details = ref(null);
    const nameField = ref(null);

    async function select(i) {
      index.value = i;
      await nextTick();
      list.value?.children[i]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (details.value) details.value.scrollTop = 0;
    }
    onMounted(() => select(index.value));

    async function add() {
      draft.value.push({
        title: '', date: dayISO(calendarDay(state.now) + 1), time: null,
        repeat: 'none', note: '', cover: draft.value.length % covers.length
      });
      await select(draft.value.length - 1);
      nameField.value?.focus();
    }

    function move(step) {
      const dest = index.value + step;
      if (!draft.value[dest]) return;
      const [row] = draft.value.splice(index.value, 1);
      draft.value.splice(dest, 0, row);
      select(dest);
    }

    async function remove() {
      if (active.value.title.trim() && !await confirmAction({
        title: '删除倒计时？', message: '将从列表中移除“' + active.value.title.trim() + '”。',
        confirmLabel: '删除', destructive: true
      })) return;
      draft.value.splice(index.value, 1);
      select(Math.max(0, Math.min(index.value, draft.value.length - 1)));
    }

    async function restore() {
      if (!await confirmAction({
        title: '恢复默认倒计时？', message: '当前列表将替换为两项默认面审日期。保存后生效。',
        confirmLabel: '恢复默认', destructive: true
      })) return;
      draft.value = makeDraft(defaultEvents);
      select(0);
    }

    async function dismiss() {
      if (saving.value) return;
      if (JSON.stringify(draft.value) !== original && !await confirmAction({
        title: '放弃更改？', message: '本次修改还没有保存。', confirmLabel: '放弃更改', destructive: true
      })) return;
      state.editCountdown = null;
    }

    async function save() {
      if (saving.value) return;
      if (invalid.value !== -1) {
        await select(invalid.value);
        if (!active.value.title.trim()) nameField.value?.focus();
        return;
      }
      saving.value = true;
      const rows = draft.value.map(event => ({ ...event, title: event.title.trim(), note: event.note.trim() }));
      if (!await kvSet('countdownEvents', rows)) {
        notify('倒计时仅在本次访问有效', '无法保存到本机，请检查浏览器存储空间。', 'warn');
      }
      state.countdownEvents = rows;
      state.editCountdown = null;
    }

    return {
      draft, active, index, statuses, current, remaining, saving, invalid, list, details, nameField,
      covers, repeats, dayFormat, select, move, add, remove, restore, save, dismiss,
      cancel() { if (!saving.value) state.editCountdown = null; }
    };
  },
  template: `
    <MacDialog class="event-editor" title="倒计时" @dismiss="dismiss">
      <form class="event-layout" @submit.prevent="save" :inert="saving">
        <header class="event-top">
          <h2>倒计时</h2>
          <button class="event-add" type="button" title="添加倒计时" aria-label="添加倒计时" @click="add">
            <MacSymbol name="plus" :size="20" />
          </button>
        </header>
        <aside class="event-sidebar">
          <div ref="list" class="event-list" role="group" aria-label="倒计时列表">
            <button v-for="(row, i) in draft" type="button" :key="i" :aria-pressed="i === index"
              :aria-invalid="!statuses[i] || !row.title.trim()" @click="select(i)">
              <span v-if="statuses[i]" class="event-calendar" aria-hidden="true">
                <small>{{ Number(statuses[i].date.slice(5, 7)) }}月</small>{{ Number(statuses[i].date.slice(8)) }}
              </span>
              <span v-else class="event-calendar"><MacSymbol name="calendar" :size="22" /></span>
              <span class="event-description">
                <strong>{{ row.title.trim() || '新倒计时' }}</strong>
                <small>{{ !row.title.trim() ? '请填写事件名称' : statuses[i]?.label || '请检查日期和时间' }}</small>
              </span>
            </button>
          </div>
          <p v-if="draft.length > 3" class="event-hint">桌面显示前 3 项</p>
        </aside>
        <button type="button" class="event-restore" @click="restore">
          <MacSymbol name="undo" />恢复默认
        </button>

        <div v-if="active" ref="details" class="event-details">
          <section class="event-preview" aria-label="倒计时预览">
            <img :src="covers[active.cover].url" alt="" draggable="false" />
            <h3>{{ active.title.trim() || '新倒计时' }}</h3>
            <template v-if="current">
              <div class="event-number" :class="{ precise: remaining.clock, large: remaining.days >= 10000 }">
                <strong v-if="!remaining.clock && !remaining.days">今天</strong>
                <template v-else>
                  <span>{{ remaining.past ? '已过' : '还有' }}</span>
                  <template v-if="remaining.days"><strong>{{ remaining.days }}</strong>天</template>
                  <b v-if="remaining.clock">{{ remaining.clock }}</b>
                </template>
              </div>
              <time :datetime="current.date">
                {{ dayFormat.format(new Date(current.date)).replace('星期', '  星期') }} {{ active.time }}
              </time>
            </template>
            <p v-else>请填写有效的日期和时间</p>
          </section>
          <div role="group" aria-label="选择倒计时封面" class="event-covers">
            <button v-for="(cover, i) in covers" :key="i" type="button" :title="cover.name" :aria-label="cover.name"
              :aria-pressed="active.cover === i" @click="active.cover = i">
              <img :src="cover.url" alt="" draggable="false" />
              <MacSymbol v-if="active.cover === i" name="check" :size="16" />
            </button>
          </div>

          <div class="event-fields" :key="index">
            <label>
              <span class="event-symbol"><MacSymbol name="compose" /></span>事件名称
              <input ref="nameField" type="text" v-model="active.title" :aria-label="'事件名称 ' + (index + 1)"
                maxlength="32" required placeholder="输入名称" />
            </label>
            <label>
              <span class="event-symbol"><MacSymbol name="calendar" /></span>{{ active.repeat === 'none' ? '目标日期' : '起始日期' }}
              <input type="date" v-model="active.date" :aria-label="'目标日期 ' + (index + 1)"
                required min="0001-01-01" max="9999-12-31" />
            </label>
            <div>
              <span class="event-symbol"><MacSymbol name="clock" /></span>指定时间
              <input v-if="active.time !== null" type="time" v-model="active.time" aria-label="目标时间" required />
              <button type="button" role="switch" class="event-switch" aria-label="指定时间" :aria-checked="active.time !== null"
                @click="active.time = active.time === null ? '09:00' : null">
                <span class="apple-switch" :class="{ on: active.time !== null }"></span>
              </button>
            </div>
            <div>
              <span class="event-symbol"><MacSymbol name="refresh" /></span>重复
              <div class="pill-tabs" role="group" aria-label="重复周期">
                <button v-for="(label, id) in repeats" type="button" :key="id" :class="{ active: active.repeat === id }"
                  :aria-pressed="active.repeat === id" @click="active.repeat = id">{{ label }}</button>
              </div>
            </div>
            <label>
              <span class="event-symbol"><MacSymbol name="notes" /></span>备注
              <input type="text" v-model="active.note" maxlength="120" aria-label="备注" placeholder="可选" />
            </label>
          </div>
        </div>
        <div v-else class="event-empty">
          <MacSymbol name="calendar" :size="44" />
          <h3>暂无倒计时</h3>
          <button type="button" class="apple-btn" @click="add">新建倒计时</button>
        </div>

        <div class="event-tools" v-if="active">
          <button type="button" title="删除倒计时" aria-label="删除倒计时" @click="remove"><MacSymbol name="trash" :size="18" /></button>
          <button type="button" title="上移" aria-label="上移" :disabled="index === 0" @click="move(-1)"><MacSymbol name="up" /></button>
          <button type="button" title="下移" aria-label="下移" :disabled="index === draft.length - 1" @click="move(1)"><MacSymbol name="up" /></button>
        </div>
        <div class="event-actions">
          <button type="button" class="apple-btn secondary" @click="cancel">取消</button>
          <button type="submit" class="apple-btn" :disabled="invalid === index">{{ saving ? '保存中…' : '保存' }}</button>
        </div>
      </form>
    </MacDialog>
  `
};
