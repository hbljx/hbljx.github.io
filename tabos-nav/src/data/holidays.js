import { kvGet, kvSet, storePut } from '../store/db.js';

// Add a year only after the State Council publishes its notice. Keep newest first.
// Rows contain: [festivalName, festivalDate, firstDayOff, lastDayOff, ...makeUpWorkdays]
export const HOLIDAY_SCHEDULES = [
  {
    year: 2027,
    notice: '国办发明电〔2026〕10号',
    source: 'https://gaj.wuhan.gov.cn/jmzx/gwyxx/202611/t20261106_2875651.html',
    eves: { '02-05': '除夕' },
    holidays: [
      ['元旦', '01-01', '01-01', '01-03'],
      ['春节', '02-06', '02-05', '02-13', '01-31', '02-14'],
      ['清明节', '04-05', '04-03', '04-05'],
      ['劳动节', '05-01', '05-01', '05-05', '05-08'],
      ['端午节', '06-09', '06-09', '06-09'],
      ['中秋节', '09-15', '09-15', '09-15'],
      ['国庆节', '10-01', '10-01', '10-07', '09-26', '10-09']
    ]
  }
];

const pad2 = (n) => String(n).padStart(2, '0');
const fmtMd = (md) => `${Number(md.slice(0, 2))}月${Number(md.slice(3))}日`;
const parseUtc = (year, md) => new Date(`${year}-${md}T00:00:00Z`);
const fmtWeekday = (year, md) => `${fmtMd(md)}（周${'日一二三四五六'[parseUtc(year, md).getUTCDay()]}）`;

let holidayDayMap = null;
let yearHolidayListMap = null;

function ensureMaps() {
  if (holidayDayMap) return;
  holidayDayMap = new Map();
  yearHolidayListMap = new Map();

  for (const entry of HOLIDAY_SCHEDULES) {
    const { year, eves = {}, holidays } = entry;
    const list = [];

    for (const [name, festival, start, end, ...workdays] of holidays) {
      const sDate = parseUtc(year, start);
      const eDate = parseUtc(year, end);
      const daysCount = Math.round((eDate - sDate) / 86400000) + 1;
      const actionText = workdays.length ? '放假调休' : '放假';
      const rangeText = daysCount === 1
        ? `${fmtWeekday(year, start)}${actionText}，共1天`
        : `${fmtWeekday(year, start)}至${fmtWeekday(year, end)}${actionText}，共${daysCount}天`;
      const workText = workdays.length
        ? `${workdays.map((w) => fmtWeekday(year, w)).join('、')}上班`
        : '';
      const fullSummary = workText ? `${name}：${rangeText}。${workText}。` : `${name}：${rangeText}。`;

      for (let t = sDate.getTime(); t <= eDate.getTime(); t += 86400000) {
        const dt = new Date(t);
        const mm = pad2(dt.getUTCMonth() + 1);
        const dd = pad2(dt.getUTCDate());
        const md = `${mm}-${dd}`;
        const key = `${year}-${md}`;
        const festivalLabel = md === festival ? name : (eves[md] || '');
        holidayDayMap.set(key, {
          kind: 'off',
          badge: '休',
          name,
          festivalLabel,
          daysCount,
          rangeText,
          workText,
          summary: fullSummary
        });
      }

      for (const wMd of workdays) {
        const key = `${year}-${wMd}`;
        holidayDayMap.set(key, {
          kind: 'work',
          badge: '班',
          name,
          festivalLabel: eves[wMd] || '',
          daysCount,
          rangeText: `${fmtWeekday(year, wMd)}调休上班`,
          workText,
          summary: `${name}调休：${fmtWeekday(year, wMd)}上班（${fmtMd(start)}至${fmtMd(end)}放假，共${daysCount}天）。`
        });
      }

      const [startMonth, startDay] = start.split('-').map(Number);
      const [festMonth, festDay] = festival.split('-').map(Number);
      list.push({
        id: `${year}-${name}`,
        year,
        name,
        startMd: start,
        endMd: end,
        festivalMd: festival,
        monthIndex: startMonth - 1,
        day: startDay,
        festivalMonthIndex: festMonth - 1,
        festivalDay: festDay,
        daysCount,
        shortRange: start === end
          ? `${startMonth}月${startDay}日`
          : `${startMonth}月${startDay}日–${Number(end.slice(0, 2)) === startMonth ? '' : Number(end.slice(0, 2)) + '月'}${Number(end.slice(3))}日`,
        workdays: workdays.map(fmtMd),
        summary: fullSummary
      });
    }

    yearHolidayListMap.set(year, list);
  }
}

export function getHolidayInfo(year, monthIndex, day) {
  ensureMaps();
  const key = `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
  return holidayDayMap.get(key) || null;
}

export function getAvailableHolidayYears() {
  return HOLIDAY_SCHEDULES.map((s) => s.year).sort((a, b) => a - b);
}

export function getYearHolidays(year) {
  ensureMaps();
  return yearHolidayListMap.get(year) || [];
}

function scheduleText({ year, notice, source, holidays }) {
  const rows = holidays.map(([name, festival, start, end, ...work]) => {
    const count = (parseUtc(year, end) - parseUtc(year, start)) / 86400000 + 1;
    const range = count === 1 ? '当天' : fmtMd(start) + '至' + fmtMd(end);
    const heading = '**' + name + '**　' + fmtWeekday(year, festival) + (name === '春节' ? ' · 正月初一' : '');
    const makeup = work.length ? '  \n' + work.map((w) => fmtWeekday(year, w)).join('、') + '上班。' : '';
    const action = work.length ? '放假调休' : '放假';
    return heading + '  \n' + range + action + '，共' + count + '天。' + makeup;
  });
  const calendar = 'https://www.hko.gov.hk/tc/gts/time/calendar/pdf/files/' + year + '.pdf';
  return ['## ' + year + ' 年', ...rows,
    '[国务院办公厅 · ' + notice + '](' + source + ')　[公历与农历对照表](' + calendar + ')'
  ].join('\n\n');
}

// Older installations saved the schedule as editable Markdown. Keep personal
// lines, even when inserted between the holiday entries.
function remove2026Schedule(content = '') {
  const heading = '## 2026 年\n\n';
  const footer = '[国务院办公厅 · 国办发明电〔2025〕7号](https://www.beijing.gov.cn/zhengce/zhengcefagui/202511/t20251104_4258873.html)'
    + '　[公历与农历对照表](https://www.hko.gov.hk/tc/gts/time/calendar/pdf/files/2026.pdf)';
  const end = content.indexOf(footer);
  if (end < 0) return content;
  const start = content.lastIndexOf(heading, end);
  if (start < 0 || (start && content[start - 1] !== '\n')) return content;
  const section = content.slice(start + heading.length, end);
  if (/^## \d{4} 年$/m.test(section)) return content;
  const personal = section
    .replace(/^\*\*(元旦|春节|清明节|劳动节|端午节|中秋节|国庆节)\*\*　\d+月\d+日（周.）( · 正月初一)? *\n/gm, '')
    .replace(/^\d+月\d+日至\d+月\d+日放假(调休)?，共\d+天。 *\n+/gm, '')
    .replace(/^\d+月\d+日（周.）(、\d+月\d+日（周.）)?[上补]班。\n+/gm, '');
  return [
    content.slice(0, start).replace(/\n\n$/, ''),
    personal.replace(/\n+$/, ''),
    content.slice(end + footer.length).replace(/^\n\n/, '')
  ].filter(Boolean).join('\n\n');
}

// Keep the user's title and previous text. The separate marker survives deletion.
export async function includeHolidayNote(notes, holidayNoteCreated) {
  const id = 'note-cn-holidays';
  const existing = notes.find(note => note.id === id);
  const alreadyCreated = holidayNoteCreated !== undefined ? holidayNoteCreated : await kvGet('holidayNoteCreated');
  if (!existing && alreadyCreated) return notes;
  const note = existing || { id, title: '全国节假日安排', content: '', pinned: false, holidayThrough: 0 };
  const additions = HOLIDAY_SCHEDULES.filter(schedule => schedule.year > note.holidayThrough);
  const content = remove2026Schedule(note.content);
  if (!additions.length && content === note.content) return notes;
  note.content = [...additions.map(scheduleText), content].filter(Boolean).join('\n\n');
  if (additions.length) note.holidayThrough = additions[0].year;
  note.updatedAt = new Date().toLocaleString('zh-CN');
  if (!existing) notes.push(note);
  if (await storePut('notes', note) && !existing) await kvSet('holidayNoteCreated', true);
  return notes;
}
