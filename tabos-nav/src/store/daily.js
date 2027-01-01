import { reactive, watch } from '../../vendor/vue.esm-browser.prod.js';
import { kvGet, kvSet, storeGetAll, storePut, storeDelete } from './db.js';
import { state, notify, playDtmfTone, refreshLiveWeather } from './state.js';
import { launch } from './intent.js';
import { dateKey, asDate, nextDate, dueAt, addDays } from './schedule.js';
import { warnForRain } from './weather-details.js';

export const daily = reactive({
  timers: [], focusCount: 0, focusDay: '', pinnedNote: '', noteTitleOnly: false,
  cities: [], favorites: [], rain: false, warned: {}, world: ['北京 / 厦门', '东京', '悉尼', '伦敦', '巴黎', '纽约']
});

export function nextAlarm(time, from = new Date()) {
  const target = new Date(dateKey(from) + 'T' + time);
  if (target <= from) target.setDate(target.getDate() + 1);
  return target.getTime();
}
export function addTimer(seconds, label, phase = '') {
  if (!Number.isFinite(seconds) || seconds <= 0) return;
  daily.timers.unshift({
    id: crypto.randomUUID?.() || String(Date.now()) + Math.random(),
    label, seconds, phase, end: Date.now() + seconds * 1000, left: seconds
  });
}
export function remaining(timer) {
  return timer.end ? Math.max(0, Math.ceil((timer.end - Date.now()) / 1000)) : timer.left;
}
export async function saveTodo(values) {
  const item = {
    id: 'td-' + (crypto.randomUUID?.() || Date.now()), done: false, ...values,
    next: nextDate(values), lastAlert: 0, snoozedUntil: 0
  };
  if (!await storePut('todos', item)) {
    notify('待办保存失败', '请检查浏览器存储空间', 'warn');
    return false;
  }
  const existing = state.todos.find(t => t.id === item.id);
  if (existing) Object.assign(existing, item);
  else state.todos.unshift(item);
  checkReminders();
  return true;
}
export async function syncBirthday(contact) {
  if (!contact?.id) return;
  if (!contact.birthday) return deleteBirthday(contact.id);
  const old = state.todos.find(t => t.contactId === contact.id);
  const title = contact.name + '的生日';
  const repeat = contact.lunar ? 'lunar' : 'yearly';
  if (old?.date === contact.birthday && old.title === title && old.repeat === repeat) return;
  return saveTodo({
    id: 'birthday-' + contact.id, contactId: contact.id, category: '生日', time: '09:00',
    advance: 1440, remind: true, ...old, title, repeat, date: contact.birthday
  });
}
export async function deleteBirthday(id) {
  const entry = state.todos.find(t => t.contactId === id);
  if (entry && await storeDelete('todos', entry.id)) state.todos.splice(state.todos.indexOf(entry), 1);
}
export function completeTodo(todo, occurrence) {
  if (todo.repeat && todo.repeat !== 'none') {
    const current = occurrence || todo.next || todo.date;
    if (current === todo.completedOn) {
      todo.next = current;
      todo.completedOn = '';
      return storePut('todos', todo);
    }
    todo.completedOn = current;
    todo.next = nextDate(todo, addDays(asDate(current > dateKey() ? current : dateKey()), 1));
    todo.snoozedUntil = todo.lastAlert = 0;
    notify('已完成本次', '下次 ' + todo.next);
  } else todo.done = !todo.done;
  return storePut('todos', todo);
}
export function snooze(todo) {
  todo.snoozedUntil = Date.now() + 600000;
  todo.lastAlert = 0;
  storePut('todos', todo);
  notify('将在 10 分钟后提醒', todo.title);
}
function ring(title, message, action) {
  if (state.settings.soundVolume > 0 && !document.hidden) playDtmfTone(880);
  notify(title, message, 'info', action);
}
export function checkReminders() {
  if (document.hidden || state.isScreenLocked) return;
  const now = Date.now();
  for (const t of state.todos) {
    if (t.done || !t.remind || !t.time || !t.date) continue;
    let at = dueAt(t);
    if (at > now || !Number.isFinite(at)) continue;
    if (t.repeat && t.repeat !== 'none' && !t.snoozedUntil && t.next < dateKey()) {
      // Catch up at most once per series, even after months away.
      const next = nextDate(t);
      if (dueAt({ ...t, next }) <= now || t.lastAlert === at) {
        t.next = next;
        at = dueAt(t);
        storePut('todos', t);
      }
    }
    if (at > now || t.lastAlert === at) continue;
    t.snoozedUntil = 0;
    t.lastAlert = dueAt(t);
    storePut('todos', t);
    const alert = t.lastAlert;
    const valid = () => !t.done && t.lastAlert === alert && state.todos.includes(t);
    ring(now - at > 60000 ? '错过的提醒' : '日历提醒', t.title + ' · ' + (t.next || t.date) + ' ' + t.time, {
      label: '延迟 10 分钟', run: () => { if (valid()) snooze(t); },
      secondary: { label:'完成', run: () => { if (valid()) completeTodo(t); } }
    });
  }
  for (const alarm of state.alarms) {
    if (!alarm.enabled || !alarm.nextAt || now < alarm.nextAt) continue;
    ring(now - alarm.nextAt > 60000 ? '错过的闹钟' : '闹钟', alarm.time + ' · ' + alarm.label, {
      label: '稍后提醒', run: () => { alarm.nextAt = Date.now() + 600000; }
    });
    alarm.nextAt = nextAlarm(alarm.time);
  }
  for (const timer of daily.timers) {
    if (!timer.end || now < timer.end) continue;
    timer.end = timer.left = 0;
    if (timer.phase === 'work') {
      if (daily.focusDay !== dateKey()) daily.focusCount = 0;
      daily.focusDay = dateKey();
      daily.focusCount++;
    }
    ring(timer.label + '结束', timer.phase === 'work' ? '专注完成，休息一下吧' : '计时结束', {
      label: '查看', run: () => launch('clock', { action: timer.phase ? 'focus' : 'timer' })
    });
  }
}

let running = false;
export async function startDaily() {
  if (running) return;
  running = true;
  const [saved, contacts] = await Promise.all([kvGet('daily_v1'), storeGetAll('contacts')]);
  if (saved?.daily) Object.assign(daily, saved.daily);
  if (saved?.alarms) state.alarms = saved.alarms;
  for (const c of daily.cities) state.weather.cities[c.city] = {
    ...c, isExample:true, condition:'等待更新', temp:'—', high:'—', low:'—', hourly:[], daily:[], wind:'', feelsLike:'—'
  };
  if (state.weather.cities[saved?.city]) state.weather.currentCity = saved.city;
  if (state.weather.currentCity !== '厦门') refreshLiveWeather();
  if (saved?.mode) state.weather.forecastMode = saved.mode;
  const snapshot = () => ({ daily, alarms: state.alarms, city: state.weather.currentCity, mode: state.weather.forecastMode });
  watch(snapshot, value => kvSet('daily_v1', value), { deep: true });
  for (const alarm of state.alarms) if (alarm.enabled && !alarm.nextAt) alarm.nextAt = nextAlarm(alarm.time);
  for (const contact of contacts) if (contact.birthday) await syncBirthday(contact);
  checkReminders();
  // The desktop's clock pauses while hidden. Reconcile persisted deadlines on wake.
  watch([() => state.now, () => state.isScreenLocked], checkReminders);
  let timeout;
  function schedule() {
    clearTimeout(timeout);
    const due = [
      ...daily.timers.map(t => t.end),
      ...state.alarms.filter(a => a.enabled).map(a => a.nextAt),
      ...state.todos.filter(t => !t.done && t.remind && t.time && t.date && t.lastAlert !== dueAt(t)).map(dueAt)
    ].filter(at => at > 0 && Number.isFinite(at));
    if (due.length && !document.hidden && !state.isScreenLocked) {
      timeout = setTimeout(() => { checkReminders(); schedule(); },
        Math.min(86400000, Math.max(50, Math.min(...due) - Date.now())));
    }
  }
  watch([() => state.todos, () => state.alarms, () => daily.timers, () => state.isScreenLocked], schedule, { deep: true, immediate: true });
  function wake() {
    if (document.hidden) return;
    checkReminders();
    schedule();
    if (daily.rain && Date.now() - (state.weather.cities[state.weather.currentCity]?.forecastAt || 0) >= 1800000) refreshLiveWeather();
  }
  watch(() => state.weather.cities[state.weather.currentCity]?.forecastAt, () => {
    const city = state.weather.cities[state.weather.currentCity];
    if (city) warnForRain(city, daily);
  }, { immediate:true });
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('pageshow', wake);
  setInterval(wake, 1800000);
  wake();
}
