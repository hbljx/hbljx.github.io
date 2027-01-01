import { formatLiteLunar } from '../data/lunar-lite.js';

export const categories = { 个人: '#007aff', 工作: '#ff9500', 学习: '#af52de', 生日: '#ff375f', 家庭: '#20ad7c' };
export const repeats = { none: '不重复', daily: '每天', weekly: '每周', monthly: '每月', yearly: '每年', lunar: '每年农历生日' };
export const advances = { 0: '准时', 5: '提前 5 分钟', 15: '提前 15 分钟', 60: '提前 1 小时', 1440: '提前 1 天' };

const pad = n => String(n).padStart(2, '0');
export function dateKey(date = new Date()) {
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
}
export function asDate(key) {
  const [y, m, d] = key.split(/[/-]/).map(Number);
  return new Date(y, m - 1, d, 12);
}
export function addDays(date, count) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + count, 12);
}
export function dayOffset(a, b) {
  const utc = dt => Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate());
  return (utc(a) - utc(b)) / 86400000;
}

// Match the calendar's lunar labels, even when the same lunar month occurs twice.
// A leap-month birthday uses its regular month in years with no matching leap month.
const lunarCache = new Map();
function lunarDays(year) {
  if (!lunarCache.has(year)) {
    const dates = new Map();
    for (let d = new Date(year, 0, 1, 12); d.getFullYear() === year; d = addDays(d, 1)) {
      const { monthCn, dayNum } = formatLiteLunar(d);
      if (!monthCn) continue;
      if (!dates.has(monthCn)) dates.set(monthCn, []);
      dates.get(monthCn).push({ key: dateKey(d), dayNum });
    }
    if (lunarCache.size > 7) lunarCache.clear();
    lunarCache.set(year, dates);
  }
  return lunarCache.get(year);
}
export function occurs(todo, date) {
  const anchor = asDate(todo.date);
  if (dayOffset(date, anchor) < 0) return false;
  const days = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const sameDay = date.getDate() === Math.min(days, anchor.getDate());
  switch (todo.repeat) {
    case 'daily': return true;
    case 'weekly': return date.getDay() === anchor.getDay();
    case 'monthly': return sameDay;
    case 'yearly': return sameDay && date.getMonth() === anchor.getMonth();
    case 'lunar': {
      const birth = formatLiteLunar(anchor);
      const months = lunarDays(date.getFullYear());
      const matches = months.get(birth.monthCn) || months.get(birth.monthCn.replace('闰', ''));
      return matches?.some(({ key, dayNum }, i) => key === dateKey(date) &&
        (dayNum === birth.dayNum || (dayNum === 29 && birth.dayNum === 30 && matches[i + 1]?.dayNum !== 30))) || false;
    }
    default: return dateKey(date) === dateKey(anchor);
  }
}
export function nextDate(todo, from = new Date()) {
  const start = asDate(todo.date);
  if (!todo.repeat || todo.repeat === 'none' || start >= from) return dateKey(start);
  let d = from;
  // A lunar year can last up to 385 days. Keep damaged records from hanging the UI.
  for (let i = 0; i < 400; i++, d = addDays(d, 1)) if (occurs(todo, d)) return dateKey(d);
  return dateKey(start);
}
export function dueAt(todo) {
  const key = todo.next || dateKey(asDate(todo.date));
  return todo.snoozedUntil || new Date(key + 'T' + (todo.time || '09:00')).getTime() - (todo.advance || 0) * 60000;
}
