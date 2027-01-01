import assert from 'node:assert/strict';
import { test } from 'node:test';
import { marketSession } from '../tabos-nav/src/data/market-hours.js';

function check(market, time, lastTradingDay, nextOpen, close) {
  const expected = {
    day: time.slice(0, 10), lastTradingDay, open: !!close,
    nextOpen: Date.parse(nextOpen), close: close ? Date.parse(close) : 0
  };
  assert.deepEqual(marketSession(market, new Date(time)), expected, time);
}

test('Shanghai sessions start on the minute and pause for lunch', () => {
  const date = '2027-01-04';
  const morning = date + 'T09:30+08:00';
  const afternoon = date + 'T13:00+08:00';
  const tomorrow = '2027-01-05T09:30+08:00';
  check('cn', date + 'T09:29:59+08:00', '2026-12-31', morning);
  check('cn', morning, date, afternoon, date + 'T11:30+08:00');
  check('cn', date + 'T11:30+08:00', date, afternoon);
  check('cn', date + 'T12:59:59+08:00', date, afternoon);
  check('cn', afternoon, date, tomorrow, date + 'T15:00+08:00');
  check('cn', date + 'T15:00+08:00', date, tomorrow);
});

test('Shanghai closures include makeup weekends and multi-day holidays', () => {
  check('cn', '2026-02-23T10:00+08:00', '2026-02-13', '2026-02-24T09:30+08:00');
  check('cn', '2027-02-14T10:00+08:00', '2027-02-04', '2027-02-15T09:30+08:00');
  check('cn', '2027-10-05T14:00+08:00', '2027-09-30', '2027-10-08T09:30+08:00');
});

test('US sessions follow New York daylight saving across weekends', () => {
  check('us', '2027-03-12T09:30-05:00', '2027-03-12', '2027-03-15T13:30Z', '2027-03-12T21:00Z');
  check('us', '2027-03-15T09:29:59-04:00', '2027-03-12', '2027-03-15T13:30Z');
  check('us', '2027-11-05T15:59:59-04:00', '2027-11-05', '2027-11-08T14:30Z', '2027-11-05T20:00Z');
  check('us', '2027-11-05T16:00-04:00', '2027-11-05', '2027-11-08T14:30Z');
});

test('US holidays and 13:00 early closes use market dates', () => {
  check('us', '2026-12-24T12:59-05:00', '2026-12-24', '2026-12-28T14:30Z', '2026-12-24T18:00Z');
  check('us', '2027-01-01T14:00-05:00', '2026-12-31', '2027-01-04T14:30Z');
  check('us', '2027-11-25T12:00-05:00', '2027-11-24', '2027-11-26T14:30Z');
  check('us', '2027-11-26T13:00-05:00', '2027-11-26', '2027-11-29T14:30Z');
  check('us', '2027-12-31T14:00-05:00', '2027-12-31', '2028-01-03T14:30Z', '2027-12-31T21:00Z');
  check('us', '2028-07-03T12:59-04:00', '2028-07-03', '2028-07-05T13:30Z', '2028-07-03T17:00Z');
  check('us', '2029-12-24T13:00-05:00', '2029-12-24', '2029-12-26T14:30Z');
  assert.equal(marketSession('us', Date.parse('2027-01-05T00:00+08:00')).day, '2027-01-04');
});
