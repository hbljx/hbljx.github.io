import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarDay, isoDay } from '../tabos-nav/src/data/countdown.js';
import { dayISO, eventDate, eventStatus, upcomingEvents } from '../tabos-nav/src/data/event-dates.js';

const next = (date, repeat, today) => eventDate({ date, repeat }, isoDay(today));

test('upcoming countdowns skip expired items, honor an empty list and retain editor indices', () => {
  const now = new Date(2027, 0, 1, 10);
  assert.deepEqual(upcomingEvents([], now), []);
  const rows = upcomingEvents([
    { date: '2027-01-01', time: '09:59' },
    { date: '2027-01-03' },
    { date: '2026-12-25', repeat: 'weekly' },
    { date: '2027-01-01', time: '10:30' }
  ], now);
  assert.deepEqual(rows.map(row => row.eventIndex), [2, 3, 1]);
});

test('saved events keep past dates and recurrence starts on the original day', () => {
  const saved = { title: '高级面审通知', date: '2027-09-15' };
  assert.equal(eventDate(saved, isoDay('2027-09-16')), saved.date);
  assert.equal(next(saved.date, 'none', '2027-09-16'), saved.date);
  for (const repeat of ['weekly', 'monthly', 'yearly']) {
    assert.equal(next(saved.date, repeat, '2026-01-01'), saved.date);
    assert.equal(next(saved.date, repeat, saved.date), saved.date);
  }
});

test('weekly events use the local day across time zones and clock changes', t => {
  const zone = process.env.TZ;
  t.after(() => {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  });
  for (const tz of ['Asia/Shanghai', 'America/New_York', 'Pacific/Auckland']) {
    process.env.TZ = tz;
    const event = { date: '2026-03-01', repeat: 'weekly' };
    assert.equal(eventDate(event, calendarDay(new Date(2026, 2, 8, 23, 59))), '2026-03-08');
    assert.equal(eventDate(event, calendarDay(new Date(2026, 2, 9, 0, 1))), '2026-03-15');
  }
});

test('monthly and yearly events clamp short months without drifting', () => {
  const monthly = today => next('2026-01-31', 'monthly', today);
  assert.equal(monthly('2026-02-28'), '2026-02-28');
  assert.equal(monthly('2026-03-01'), '2026-03-31');
  assert.equal(monthly('2028-02-01'), '2028-02-29');
  assert.equal(next('2026-01-15', 'monthly', '2026-12-16'), '2027-01-15');
  assert.equal(next('2024-02-29', 'yearly', '2027-01-01'), '2027-02-28');
  assert.equal(next('2024-02-29', 'yearly', '2027-03-01'), '2028-02-29');
  assert.equal(next('2000-02-29', 'yearly', '2100-02-01'), '2100-02-28');
});

test('invalid dates and recurrences beyond the date picker limits return an empty value', () => {
  for (const date of ['', '0000-01-01', '2026-02-29', '2026-04-31', '10000-01-01', null]) {
    assert.equal(next(date, 'monthly', '2026-12-01'), '');
  }
  assert.equal(dayISO(isoDay('0001-01-01')), '0001-01-01');
  assert.equal(dayISO(isoDay('9999-12-31')), '9999-12-31');
  for (const day of [NaN, Infinity, 0.5, isoDay('0001-01-01') - 1, isoDay('9999-12-31') + 1]) {
    assert.equal(dayISO(day), '');
    assert.equal(eventDate({ date: '2026-01-01' }, day), '');
  }
  assert.equal(next('0001-01-31', 'monthly', '0004-02-01'), '0004-02-29');
  for (const repeat of ['weekly', 'monthly', 'yearly']) {
    assert.equal(next('9999-12-30', repeat, '9999-12-31'), '');
  }
});

test('timed events use local time and repeat after their target minute', () => {
  const event = { date: '2027-09-15', time: '09:30', repeat: 'weekly' };
  const now = new Date(2027, 8, 15, 9, 29, 59);
  assert.equal(eventStatus(event, now).delta, 1000);
  assert.equal(eventStatus(event, new Date(2027, 8, 15, 9, 30, 45)).label, '已到时');
  const later = new Date(2027, 8, 15, 9, 31);
  assert.equal(eventStatus(event, later).date, '2027-09-22');
  assert.equal(eventStatus({ ...event, time: null }, later).label, '今天');
  assert.equal(eventStatus({ ...event, repeat: 'none' }, later).delta, -60000);
  assert.equal(eventStatus({ ...event, time: '25:00' }, now), null);
});
