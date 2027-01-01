// Regular cash-index sessions. Refresh these weekday exceptions when exchanges
// publish new calendars. A weekend makeup workday never opens the SSE.
// https://www.sse.com.cn/disclosure/dealinstruc/closed/
// https://english.sse.com.cn/start/trading/schedule/
// https://www.nasdaq.com/market-activity/stock-market-holiday-schedule
// https://www.nyse.com/trade/hours-calendars
const holidays = {
  cn: {
    2026: '01-01 01-02 02-16 02-17 02-18 02-19 02-20 02-23 04-06 05-01 05-04 05-05 06-19 09-25 10-01 10-02 10-05 10-06 10-07',
    2027: '01-01 02-05 02-08 02-09 02-10 02-11 02-12 04-05 05-03 05-04 05-05 06-09 09-15 10-01 10-04 10-05 10-06 10-07'
  },
  us: {
    2026: '01-01 01-19 02-16 04-03 05-25 06-19 07-03 09-07 11-26 12-25',
    2027: '01-01 01-18 02-15 03-26 05-31 06-18 07-05 09-06 11-25 12-24',
    2028: '01-17 02-21 04-14 05-29 06-19 07-04 09-04 11-23 12-25',
    2029: '01-01 01-15 02-19 03-30 05-28 06-19 07-04 09-03 11-22 12-25'
  }
};
const halfDays = new Set([
  '2026-11-27', '2026-12-24', '2027-11-26', '2028-07-03', '2028-11-24',
  '2029-07-03', '2029-11-23', '2029-12-24'
]);
const dayMs = 86400000;
const firstOpen = 9 * 60 + 30;
const shanghai = [[firstOpen, 11 * 60 + 30], [13 * 60, 15 * 60]];
const iso = date => new Date(date).toISOString().slice(0, 10);
const clock = timeZone => new Intl.DateTimeFormat('en-US', {
  timeZone, year: 'numeric', month: 'numeric', day: 'numeric',
  hour: 'numeric', minute: 'numeric', hourCycle: 'h23'
});
const clocks = { cn: clock('Asia/Shanghai'), us: clock('America/New_York') };

// Do calendar arithmetic on exchange wall time, independent of the device zone.
function wallTime(market, instant) {
  const p = {};
  for (const { type, value } of clocks[market].formatToParts(instant)) p[type] = Number(value);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
}

function tradingDay(market, date) {
  const weekday = new Date(date).getUTCDay();
  if (!weekday || weekday === 6) return false;
  const day = iso(date);
  return !holidays[market][day.slice(0, 4)]?.includes(day.slice(5));
}

export function marketSession(market, now = new Date()) {
  const local = wallTime(market, now);
  const today = Math.floor(local / dayMs) * dayMs;
  const day = iso(today);
  const minute = (local - today) / 60000;
  const sessions = !tradingDay(market, today) ? []
    : market === 'cn' ? shanghai : [[firstOpen, (halfDays.has(day) ? 13 : 16) * 60]];
  const active = sessions.find(([start, end]) => minute >= start && minute < end);
  const next = sessions.find(([start]) => minute < start);
  let lastDate = today;
  if (!sessions.length || minute < firstOpen) {
    do { lastDate -= dayMs; } while (!tradingDay(market, lastDate));
  }
  let nextDate = today;
  if (!next) {
    do { nextDate += dayMs; } while (!tradingDay(market, nextDate));
  }
  // Recompute the offset for each target weekday, including across DST weekends.
  const instant = wall => wall + (wall - wallTime(market, wall));
  return {
    open: !!active, day, lastTradingDay: iso(lastDate),
    nextOpen: instant(nextDate + (next?.[0] ?? firstOpen) * 60000),
    close: active ? instant(today + active[1] * 60000) : 0
  };
}
