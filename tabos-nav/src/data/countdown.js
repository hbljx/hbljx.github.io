import { getCountdownPeriods } from '../../../navigation/about-countdown.js';

const DAY = 86400000;
export const calendarDay = (date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY;
// ISO dates from the date picker name a local day, not a moment in time.
export const isoDay = (date) => Date.parse(date + 'T00:00:00Z') / DAY;

export function formatRemainingPercent(percent) {
  return percent === 100 ? '100' : Math.min(99.9, Math.max(0.1, percent)).toFixed(1);
}

export function formatDuration(ms) {
  const wholeDays = Math.floor(ms / DAY);
  const pad = n => String(n).padStart(2, '0');
  const hh = pad(Math.floor((ms % DAY) / 3600000));
  const mm = pad(Math.floor((ms % 3600000) / 60000));
  const ss = pad(Math.floor((ms % 60000) / 1000));
  return wholeDays ? `${wholeDays} 天 ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`;
}

export function buildCountdownMetrics(now = new Date()) {
  const base = getCountdownPeriods(now);
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  const weekdayIndex = (now.getDay() + 6) % 7; // 0 = Monday .. 6 = Sunday
  const monday = day - weekdayIndex;

  const ranges = {
    week: [new Date(year, month, monday), new Date(year, month, monday + 7)],
    month: [new Date(year, month, 1), new Date(year, month + 1, 1)],
    year: [new Date(year, 0, 1), new Date(year + 1, 0, 1)]
  };

  const fmtMonthDay = (dt) => `${dt.getMonth() + 1}月${dt.getDate()}日`;
  const sundayDate = new Date(year, month, monday + 6);

  const meta = {
    week: {
      title: '本周倒计时',
      shortTitle: '本周',
      next: '下周',
      rangeLabel: () => `${fmtMonthDay(ranges.week[0])} – ${fmtMonthDay(sundayDate)}`
    },
    month: {
      title: '本月倒计时',
      shortTitle: '本月',
      next: '下个月',
      rangeLabel: (totalDays) => `${year}年${month + 1}月 · 共 ${totalDays} 天`
    },
    year: {
      title: '今年倒计时',
      shortTitle: '今年',
      next: '明年',
      rangeLabel: (totalDays) => `${year}年 · 共 ${totalDays} 天`
    }
  };

  const items = ['week', 'month', 'year'].map((id) => {
    const [start, end] = ranges[id];
    const { days, percent } = base[id];
    const totalDays = calendarDay(end) - calendarDay(start);
    const currentDay = totalDays - days + 1;
    const displayPct = formatRemainingPercent(percent);
    const elapsedPct = percent === 100 ? '0' : (100 - Number(displayPct)).toFixed(1);

    const info = meta[id];
    return {
      id,
      title: info.title,
      shortTitle: info.shortTitle,
      next: info.next,
      days,
      totalDays,
      currentDay,
      percent,
      displayPct,
      percentText: `${displayPct}%`,
      elapsedText: `${elapsedPct}%`,
      start,
      end,
      exactClock: formatDuration(Math.ceil((end - now) / 1000) * 1000),
      rangeText: info.rangeLabel(totalDays),
      progressLabel: `第 ${currentDay} / ${totalDays} 天`
    };
  });

  const weekLabels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  const weekCells = weekLabels.map((label, idx) => ({
    key: idx,
    label,
    day: new Date(year, month, monday + idx).getDate(),
    state: idx < weekdayIndex ? 'past' : idx === weekdayIndex ? 'current' : 'future'
  }));

  const monthTotalDays = calendarDay(ranges.month[1]) - calendarDay(ranges.month[0]);
  const monthCells = Array.from({ length: monthTotalDays }, (_, i) => {
    const d = i + 1;
    return {
      key: d,
      label: String(d),
      state: d < day ? 'past' : d === day ? 'current' : 'future'
    };
  });

  const yearCells = Array.from({ length: 12 }, (_, m) => ({
    key: m + 1,
    label: `${m + 1}月`,
    state: m < month ? 'past' : m === month ? 'current' : 'future'
  }));

  return {
    items,
    weekCells,
    monthStart: (ranges.month[0].getDay() + 6) % 7,
    monthCells,
    yearCells
  };
}
