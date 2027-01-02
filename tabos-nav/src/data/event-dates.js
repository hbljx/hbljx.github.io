import { calendarDay, isoDay } from './countdown.js';

export const defaultEvents = [
  { title: '高级面审通知', date: '2027-09-15' },
  { title: '线下高级面审', date: '2027-11-30' }
];

export const defaultEventCover = { name: '挑灯夜读', url: '../assets/ui/widgets/events-study.webp' };

// Append new choices so indices in saved events and backups stay valid.
export const eventCovers = ['雪山', '湖畔', '星空', '山谷', '秋日', '晨曦'].map((name, i) => ({
  name, url: '../assets/wallpapers/scenery-' + [1, 5, 2, 4, 3, 6][i] + '.webp'
})).concat(defaultEventCover);

export function eventCoverIndex(cover) {
  return Number.isInteger(cover) && eventCovers[cover] ? cover : eventCovers.indexOf(defaultEventCover);
}

const DAY = 86400000;
const firstDay = isoDay('0001-01-01');
const lastDay = isoDay('9999-12-31');
const validDay = day => Number.isInteger(day) && day >= firstDay && day <= lastDay;

// Integer days represent local calendar dates, even across daylight saving changes.
export function dayISO(day) {
  return validDay(day) ? new Date(day * DAY).toISOString().slice(0, 10) : '';
}

export function eventDate(event, today) {
  const { date, repeat = 'none' } = event ?? {};
  if (!validDay(today) || !date || typeof date !== 'string' ||
      !['none', 'weekly', 'monthly', 'yearly'].includes(repeat)) return '';
  const start = isoDay(date);
  if (dayISO(start) !== date) return ''; // Reject dates normalized by Date.parse, e.g. Feb 30.
  if (repeat === 'none' || start >= today) return date;
  if (repeat === 'weekly') return dayISO(start + 7 * Math.ceil((today - start) / 7));

  // Clamp each occurrence independently so February never changes the original date.
  const month = repeat === 'monthly' ? new Date(today * DAY).getUTCMonth() : Number(date.slice(5, 7)) - 1;
  const day = Number(date.slice(8));
  function occurrence(m) {
    const end = new Date(today * DAY);
    end.setUTCMonth(m + 1, 0);
    return end.setUTCDate(Math.min(day, end.getUTCDate())) / DAY;
  }
  const candidate = occurrence(month);
  return dayISO(candidate >= today ? candidate : occurrence(month + (repeat === 'monthly' ? 1 : 12)));
}

// Date-only events stay on “今天” all day. Timed events roll over only after
// their target minute. Keep the original date as the recurrence anchor.
export function eventStatus(event, now) {
  const today = calendarDay(now);
  const timed = event.time != null;
  if (timed && !/^([01]\d|2[0-3]):[0-5]\d$/.test(event.time)) return null;
  let date = eventDate(event, today);
  if (!date) return null;
  const at = day => Date.parse(day + 'T' + event.time);
  if (timed && event.repeat && event.repeat !== 'none' && at(date) + 60000 <= now) {
    date = eventDate(event, today + 1);
    if (!date) return null;
  }
  const days = isoDay(date) - today;
  const delta = timed ? at(date) - now : null;
  const label = days === 0
    ? timed ? (delta <= 0 ? '已到时' : '今天 ' + event.time) : '今天'
    : (days < 0 ? '已过 ' : '还剩 ') + Math.abs(days) + ' 天';
  return { date, days, label, delta };
}

// Keep the desktop and the island in the same order, including recurring events.
export function upcomingEvents(events, now) {
  return (events ?? defaultEvents)
    .map((event, eventIndex) => ({ event, eventIndex, status: eventStatus(event, now) }))
    .filter(({ status }) => status && status.days >= 0 && (status.delta == null || status.delta > -60000))
    .sort((a, b) => a.status.days - b.status.days || (a.status.delta ?? 0) - (b.status.delta ?? 0));
}
