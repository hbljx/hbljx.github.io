/**
 * Lightweight 0-KB Chinese Lunar Date & GanZhi formatter using built-in Intl,
 * plus on-demand loader for full vendor/lunar.js when CalendarApp opens.
 */
import { ref } from '../../vendor/vue.esm-browser.prod.js';

const LUNAR_DAYS = [
  '', '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'
];
const GAN = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const SHENG_XIAO = '鼠牛虎兔龙蛇马羊猴鸡狗猪';

let chineseFormatter = null;
function getFormatter() {
  if (!chineseFormatter) {
    try {
      chineseFormatter = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch {
      chineseFormatter = null;
    }
  }
  return chineseFormatter;
}

const dayCache = new Map();

export function formatLiteLunar(date) {
  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  const key = `${y}-${m}-${d}`;
  if (dayCache.has(key)) return dayCache.get(key);
  if (dayCache.size > 120) dayCache.clear();

  const utcDays = Math.floor(Date.UTC(y, m, d) / 86400000);
  const gzIdx = ((utcDays + 17) % 60 + 60) % 60;
  const dayGanZhi = GAN[gzIdx % 10] + ZHI[gzIdx % 12];

  let monthCn = '';
  let dayCn = '';
  let dayNum = 1;
  let yearGanZhi = '';
  let shengXiao = '';

  const fmt = getFormatter();
  if (fmt) {
    try {
      const parts = fmt.formatToParts(date);
      let rawMonth = parts.find((p) => p.type === 'month')?.value.replace('月', '') || '';
      if (rawMonth === '十一') rawMonth = '冬';
      else if (rawMonth === '十二') rawMonth = '腊';
      else if (rawMonth === '闰十一') rawMonth = '闰冬';
      else if (rawMonth === '闰十二') rawMonth = '闰腊';
      monthCn = rawMonth;
      dayNum = Number(parts.find((p) => p.type === 'day')?.value) || 1;
      dayCn = LUNAR_DAYS[dayNum] || String(dayNum);
      yearGanZhi = parts.find((p) => p.type === 'yearName')?.value || '';
      if (yearGanZhi.length === 2) {
        const zIdx = ZHI.indexOf(yearGanZhi[1]);
        if (zIdx >= 0) shengXiao = SHENG_XIAO[zIdx];
      }
    } catch {}
  }

  if (!monthCn && window.Lunar) {
    try {
      const l = window.Lunar.fromDate(date);
      monthCn = l.getMonthInChinese();
      dayCn = l.getDayInChinese();
      dayNum = l.getDay();
      yearGanZhi = l.getYearInGanZhi();
      shengXiao = l.getYearShengXiao();
    } catch {}
  }

  // GB/T 33661-2017 (Purple Mountain Observatory): 2027 Spring Festival new moon falls at
  // 2027-02-06 23:56 CST (UTC+8), making 2027-02-06..2027-03-07 正月初一..正月三十 (丁未羊年).
  const cny2027Start = 20855; // Date.UTC(2027, 1, 6) / 86400000
  if (utcDays >= cny2027Start && utcDays < cny2027Start + 30) {
    monthCn = '正';
    dayNum = utcDays - cny2027Start + 1;
    dayCn = LUNAR_DAYS[dayNum];
    yearGanZhi = '丁未';
    shengXiao = '羊';
  }

  const info = {
    monthCn,
    dayCn,
    dayNum,
    monthDay: monthCn && dayCn ? `${monthCn}月${dayCn}` : '',
    dayGanZhi,
    yearGanZhi,
    shengXiao
  };
  dayCache.set(key, info);
  return info;
}

export const fullLunarReady = ref(typeof window !== 'undefined' && !!window.Lunar);
let lunarLoadPromise = null;

export function ensureFullLunar() {
  if (window.Lunar) {
    fullLunarReady.value = true;
    return Promise.resolve(window.Lunar);
  }
  if (lunarLoadPromise) return lunarLoadPromise;
  const src = document.documentElement.dataset.lunarSrc || './vendor/lunar.js';
  lunarLoadPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => {
      fullLunarReady.value = !!window.Lunar;
      resolve(window.Lunar || null);
    };
    script.onerror = () => {
      lunarLoadPromise = null;
      resolve(null);
    };
    document.head.append(script);
  });
  return lunarLoadPromise;
}
