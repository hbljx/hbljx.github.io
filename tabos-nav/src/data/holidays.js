import { kvGet, kvSet, storePut } from '../store/db.js';

// Add a year only after the State Council publishes its notice. Keep newest first.
// Rows contain festival, day, first day off, last day off and any make-up workdays.
const schedules = [
  {
    year: 2027,
    notice: '国办发明电〔2026〕10号',
    source: 'https://gaj.wuhan.gov.cn/jmzx/gwyxx/202611/t20261106_2875651.html',
    holidays: [
      ['元旦', '01-01', '01-01', '01-03'],
      ['春节', '02-06', '02-05', '02-13', '01-31', '02-14'],
      ['清明节', '04-05', '04-03', '04-05'],
      ['劳动节', '05-01', '05-01', '05-05', '05-08'],
      ['端午节', '06-09', '06-09', '06-09'],
      ['中秋节', '09-15', '09-15', '09-15'],
      ['国庆节', '10-01', '10-01', '10-07', '09-26', '10-09']
    ]
  },
  {
    year: 2026,
    notice: '国办发明电〔2025〕7号',
    source: 'https://www.beijing.gov.cn/zhengce/zhengcefagui/202511/t20251104_4258873.html',
    holidays: [
      ['元旦', '01-01', '01-01', '01-03', '01-04'],
      ['春节', '02-17', '02-15', '02-23', '02-14', '02-28'],
      ['清明节', '04-05', '04-04', '04-06'],
      ['劳动节', '05-01', '05-01', '05-05', '05-09'],
      ['端午节', '06-19', '06-19', '06-21'],
      ['中秋节', '09-25', '09-25', '09-27'],
      ['国庆节', '10-01', '10-01', '10-07', '09-20', '10-10']
    ]
  }
];

function scheduleText({ year, notice, source, holidays }) {
  const date = md => new Date(year + '-' + md + 'T00:00:00Z');
  const day = md => (Number(md.slice(0, 2)) + '月' + Number(md.slice(3)) + '日');
  const weekday = md => day(md) + '（周' + '日一二三四五六'[date(md).getUTCDay()] + '）';
  const rows = holidays.map(([name, festival, start, end, ...work]) => {
    const count = (date(end) - date(start)) / 86400000 + 1;
    const range = count === 1 ? '当天' : day(start) + '至' + day(end);
    const heading = '**' + name + '**　' + weekday(festival) + (name === '春节' ? ' · 正月初一' : '');
    const makeup = work.length ? '  \n' + work.map(weekday).join('、') + '补班。' : '';
    const action = work.length ? '放假调休' : '放假';
    return heading + '  \n' + range + action + '，共' + count + '天。' + makeup;
  });
  const calendar = 'https://www.hko.gov.hk/tc/gts/time/calendar/pdf/files/' + year + '.pdf';
  return ['## ' + year + ' 年', ...rows,
    '[国务院办公厅 · ' + notice + '](' + source + ')　[公历与农历对照表](' + calendar + ')'
  ].join('\n\n');
}

// Keep the user's title and previous text. The separate marker survives deletion.
export async function includeHolidayNote(notes) {
  const id = 'note-cn-holidays';
  const existing = notes.find(note => note.id === id);
  if (!existing && await kvGet('holidayNoteCreated')) return notes;
  const note = existing || { id, title: '全国节假日安排', content: '', pinned: false, holidayThrough: 0 };
  const additions = schedules.filter(schedule => schedule.year > note.holidayThrough);
  if (!additions.length) return notes;
  note.content = [...additions.map(scheduleText), note.content].filter(Boolean).join('\n\n');
  note.holidayThrough = additions[0].year;
  note.updatedAt = new Date().toLocaleString('zh-CN');
  if (!existing) notes.push(note);
  if (await storePut('notes', note) && !existing) await kvSet('holidayNoteCreated', true);
  return notes;
}
