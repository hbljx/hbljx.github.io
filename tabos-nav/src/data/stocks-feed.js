import { marketSession } from './market-hours.js';

export const REFRESH_INTERVAL_MS = 5 * 60 * 1000;
export const POST_CLOSE_SETTLE_MS = 6000;
export const MAX_TIMER_MS = 6 * 3600 * 1000;

// Use 100.NDX100 on Eastmoney so Nasdaq-100 is never confused with Nasdaq Composite.
export const STOCK_INDICES = [
  {
    id: 'ndx',
    title: '纳斯达克 100',
    shortTitle: '纳指 100',
    symbol: 'NDX',
    exchange: 'NASDAQ',
    market: 'us',
    secid: '100.NDX100',
    txMinuteCode: 'us.NDX',
    txQuoteCode: 'usNDX',
    detailUrl: 'https://quote.eastmoney.com/gb/zsNDX100.html'
  },
  {
    id: 'spx',
    title: '标普 500',
    shortTitle: '标普 500',
    symbol: 'SPX',
    exchange: 'S&P 500',
    market: 'us',
    secid: '100.SPX',
    txMinuteCode: 'us.INX',
    txQuoteCode: 'usINX',
    detailUrl: 'https://quote.eastmoney.com/gb/zsSPX.html'
  },
  {
    id: 'sse',
    title: '上证指数',
    shortTitle: '上证指数',
    symbol: '000001',
    exchange: '上交所',
    market: 'cn',
    secid: '1.000001',
    txMinuteCode: 'sh000001',
    txQuoteCode: 'sh000001',
    detailUrl: 'https://quote.eastmoney.com/zs000001.html'
  }
];

export const STOCK_MARKETS = ['us', 'cn'];

const nyHourFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23'
});
const shTimeFmt = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

function round2(value) {
  return Math.round(value * 100) / 100;
}

function finitePositive(value) {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function finiteNumber(value) {
  if (value === '' || value === '-' || value == null) return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function withTimeout(ms = 7500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Request timeout')), ms);
  return {
    signal: controller.signal,
    done: () => clearTimeout(timer)
  };
}

async function requestJson(url, fetchImpl = fetch, timeoutMs = 7500) {
  const { signal, done } = withTimeout(timeoutMs);
  try {
    const res = await fetchImpl(url, { cache: 'no-store', signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    done();
  }
}

async function requestText(url, encoding = 'utf-8', fetchImpl = fetch, timeoutMs = 7500) {
  const { signal, done } = withTimeout(timeoutMs);
  try {
    const res = await fetchImpl(url, { cache: 'no-store', signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const buffer = await res.arrayBuffer();
    return new TextDecoder(encoding).decode(buffer);
  } finally {
    done();
  }
}

// Keep first, last and local extrema per bucket so sparklines stay sharp and compact.
export function compactSeries(values, maxPoints = 84) {
  const clean = values.filter(v => Number.isFinite(v) && v > 0).map(round2);
  if (clean.length <= maxPoints) return clean;
  const out = [clean[0]];
  const interior = clean.length - 2;
  const buckets = Math.max(2, Math.floor((maxPoints - 2) / 2));
  for (let b = 0; b < buckets; b++) {
    const start = 1 + Math.floor((b * interior) / buckets);
    const end = Math.min(clean.length - 1, 1 + Math.floor(((b + 1) * interior) / buckets));
    if (start >= end) continue;
    let minIdx = start;
    let maxIdx = start;
    for (let i = start + 1; i < end; i++) {
      if (clean[i] < clean[minIdx]) minIdx = i;
      if (clean[i] > clean[maxIdx]) maxIdx = i;
    }
    if (minIdx === maxIdx) {
      out.push(clean[minIdx]);
    } else if (minIdx < maxIdx) {
      out.push(clean[minIdx], clean[maxIdx]);
    } else {
      out.push(clean[maxIdx], clean[minIdx]);
    }
  }
  out.push(clean[clean.length - 1]);
  return out;
}

export function expectedSessionSlots(market, session) {
  if (market === 'cn') return 241;
  if (session?.open && session.close) {
    const closeHour = Number(nyHourFmt.format(session.close));
    if (closeHour === 13) return 211;
  }
  return 391;
}

export function isCnLunchBreak(cnSession, nowMs) {
  return !cnSession.open &&
    cnSession.lastTradingDay === cnSession.day &&
    cnSession.nextOpen - nowMs > 0 &&
    cnSession.nextOpen - nowMs <= 95 * 60 * 1000;
}

export function marketStateLabel(market, now = new Date()) {
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const session = marketSession(market, nowMs);
  if (session.open) return '交易中';
  if (market === 'cn' && isCnLunchBreak(session, nowMs)) return '午间休市';
  return '已休市';
}

export function overallMarketStatus(now = new Date()) {
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const us = marketSession('us', nowMs);
  const cn = marketSession('cn', nowMs);
  if (us.open && cn.open) return { open: true, label: '交易中' };
  if (cn.open) return { open: true, label: '沪市交易中' };
  if (us.open) return { open: true, label: '美股交易中' };
  if (isCnLunchBreak(cn, nowMs)) return { open: false, label: '午间休市' };
  return { open: false, label: '已休市' };
}

function formatEpochLabel(epochMs) {
  if (!Number.isFinite(epochMs) || epochMs <= 0) return '';
  return shTimeFmt.format(epochMs).replace('/', '-');
}

function formatTencentTimestamp(raw) {
  if (!raw) return '';
  const text = String(raw).trim();
  if (/^\d{14}$/.test(text)) {
    return `${text.slice(4, 6)}-${text.slice(6, 8)} ${text.slice(8, 10)}:${text.slice(10, 12)}`;
  }
  const m = text.match(/(\d{2}-\d{2})\s+(\d{2}:\d{2})/);
  return m ? `${m[1]} ${m[2]}` : text.slice(0, 16);
}

function normalizeQuote(def, raw) {
  const price = finitePositive(raw.price);
  const prevClose = finitePositive(raw.prevClose);
  if (!price || !prevClose) return null;
  const change = raw.change != null ? round2(raw.change) : round2(price - prevClose);
  const changePct = raw.changePct != null
    ? round2(raw.changePct)
    : round2(((price - prevClose) / prevClose) * 100);
  const open = finitePositive(raw.open) || prevClose;
  const series = Array.isArray(raw.series) ? raw.series.filter(v => Number.isFinite(v) && v > 0) : [];
  if (series.length) {
    series[series.length - 1] = price;
  } else {
    series.push(open, price);
  }
  const high = Math.max(finitePositive(raw.high) || price, price, ...series);
  const low = Math.min(finitePositive(raw.low) || price, price, ...series);
  return {
    id: def.id,
    price: round2(price),
    prevClose: round2(prevClose),
    open: round2(open),
    high: round2(high),
    low: round2(low),
    change,
    changePct,
    rawCount: raw.rawCount || series.length,
    points: compactSeries(series),
    quoteTime: raw.quoteTime || '',
    source: raw.source || '东方财富'
  };
}

export function parseEastmoneyUlist(payload, targets = STOCK_INDICES) {
  const diff = payload?.data?.diff;
  if (payload?.rc !== 0 || !Array.isArray(diff)) return new Map();
  const bySecid = new Map(targets.map(item => [item.secid, item]));
  const result = new Map();
  for (const row of diff) {
    if (!row || typeof row !== 'object') continue;
    const secid = `${row.f13}.${row.f12}`;
    const def = bySecid.get(secid);
    if (!def) continue;
    const price = finitePositive(row.f2);
    const prevClose = finitePositive(row.f18);
    if (!price || !prevClose) continue;
    const epochMs = finitePositive(row.f124) ? Number(row.f124) * 1000 : 0;
    result.set(def.id, {
      price,
      prevClose,
      open: finitePositive(row.f17),
      high: finitePositive(row.f15),
      low: finitePositive(row.f16),
      change: finiteNumber(row.f4),
      changePct: finiteNumber(row.f3),
      quoteTime: formatEpochLabel(epochMs),
      source: '东方财富'
    });
  }
  return result;
}

export function parseEastmoneyTrends(payload, def) {
  const rows = payload?.data;
  if (Array.isArray(rows)) {
    const series = [];
    for (const item of rows) {
      if (!item || typeof item !== 'object') continue;
      if (def.market === 'cn' && Number(item.f2) % 10000 < 930) continue;
      const scale = 10 ** (Number(item.f1) || 2);
      const val = Number(item.f3) / scale;
      if (Number.isFinite(val) && val > 0) series.push(round2(val));
    }
    return series;
  }
  if (Array.isArray(rows?.trends)) {
    const series = [];
    for (const line of rows.trends) {
      if (typeof line !== 'string') continue;
      const parts = line.split(',');
      const val = finitePositive(parts[2] ?? parts[1]);
      if (val) series.push(round2(val));
    }
    return series;
  }
  return [];
}

export function parseTencentMinutePayload(payload, def) {
  const node = payload?.data?.[def.txMinuteCode];
  if (!node || typeof node !== 'object') return null;
  const lines = node.data?.data;
  const series = [];
  if (Array.isArray(lines)) {
    for (const line of lines) {
      if (typeof line !== 'string') continue;
      const parts = line.trim().split(/\s+/);
      if (def.market === 'cn' && Number(parts[0]) < 930) continue;
      const val = finitePositive(parts[1]);
      if (val) series.push(round2(val));
    }
  }
  const qt = node.qt?.[def.txMinuteCode] || node.qt?.[def.txQuoteCode];
  const spot = Array.isArray(qt) ? parseTencentFields(qt) : null;
  return { spot, series };
}

export function parseTencentFields(fields) {
  if (!Array.isArray(fields) || fields.length < 35) return null;
  const price = finitePositive(fields[3]);
  const prevClose = finitePositive(fields[4]);
  if (!price || !prevClose) return null;
  return {
    price,
    prevClose,
    open: finitePositive(fields[5]),
    high: finitePositive(fields[33]),
    low: finitePositive(fields[34]),
    change: finiteNumber(fields[31]),
    changePct: finiteNumber(fields[32]),
    quoteTime: formatTencentTimestamp(fields[30]),
    source: '腾讯行情'
  };
}

export function parseTencentQtScript(scriptText, targets = STOCK_INDICES) {
  const out = new Map();
  if (typeof scriptText !== 'string') return out;
  for (const def of targets) {
    const pattern = new RegExp(`v_${def.txQuoteCode}="([^"]+)"`);
    const match = scriptText.match(pattern);
    if (!match) continue;
    const parsed = parseTencentFields(match[1].split('~'));
    if (parsed) out.set(def.id, parsed);
  }
  return out;
}

async function fetchTencentQuotes(targets, fetchImpl = fetch) {
  const minuteEntries = await Promise.all(targets.map(async def => {
    const endpoint = def.market === 'us'
      ? `https://web.ifzq.gtimg.cn/appstock/app/UsMinute/query?code=${encodeURIComponent(def.txMinuteCode)}`
      : `https://web.ifzq.gtimg.cn/appstock/app/minute/query?code=${encodeURIComponent(def.txMinuteCode)}`;
    try {
      const json = await requestJson(endpoint, fetchImpl);
      return [def.id, parseTencentMinutePayload(json, def)];
    } catch {
      return [def.id, null];
    }
  }));
  const byId = new Map(minuteEntries);
  const missingSpot = targets.filter(def => !byId.get(def.id)?.spot);
  let fallbackSpots = new Map();
  if (missingSpot.length) {
    try {
      const codes = missingSpot.map(def => def.txQuoteCode).join(',');
      const text = await requestText(`https://qt.gtimg.cn/q=${codes}`, 'gbk', fetchImpl);
      fallbackSpots = parseTencentQtScript(text, missingSpot);
    } catch {}
  }
  const quotes = new Map();
  for (const def of targets) {
    const entry = byId.get(def.id);
    const spot = entry?.spot || fallbackSpots.get(def.id);
    if (!spot) continue;
    const series = entry?.series || [];
    const normalized = normalizeQuote(def, {
      ...spot,
      series,
      rawCount: series.length,
      source: '腾讯行情'
    });
    if (normalized) quotes.set(def.id, normalized);
  }
  return quotes;
}

// Primary source: Eastmoney (100.NDX100, 100.SPX, 1.000001). Automatic per-index fallback: Tencent.
// Sequential requests reuse a single keep-alive connection to push2.eastmoney.com and avoid burst throttling.
export async function fetchStockQuotes(targets = STOCK_INDICES, fetchImpl = fetch) {
  if (!targets.length) return new Map();
  const secids = targets.map(item => item.secid).join(',');
  const ulistUrl = `https://push2.eastmoney.com/api/qt/ulist.np/get?fltt=2&invt=2&fields=f2,f3,f4,f12,f13,f14,f15,f16,f17,f18,f124,f292&secids=${secids}`;

  const ulistMap = await requestJson(ulistUrl, fetchImpl, 3500)
    .then(json => parseEastmoneyUlist(json, targets))
    .catch(() => new Map());

  const trendsById = new Map();
  if (ulistMap.size > 0) {
    for (const def of targets) {
      if (!ulistMap.has(def.id)) continue;
      const trendUrl = `https://push2.eastmoney.com/api/qt/stock/trends/get?fields=f1,f2,f3&ndays=1&iscr=0&secid=${def.secid}`;
      try {
        const json = await requestJson(trendUrl, fetchImpl, 3500);
        trendsById.set(def.id, parseEastmoneyTrends(json, def));
      } catch {
        trendsById.set(def.id, []);
      }
    }
  }
  const quotes = new Map();
  const needTencent = [];

  for (const def of targets) {
    const spot = ulistMap.get(def.id);
    const series = trendsById.get(def.id) || [];
    if (!spot) {
      needTencent.push(def);
      continue;
    }
    if (!series.length) {
      needTencent.push(def);
    }
    const normalized = normalizeQuote(def, {
      ...spot,
      series,
      rawCount: series.length,
      source: '东方财富'
    });
    if (normalized) quotes.set(def.id, normalized);
    else if (!needTencent.includes(def)) needTencent.push(def);
  }

  if (needTencent.length) {
    const txQuotes = await fetchTencentQuotes(needTencent, fetchImpl);
    for (const def of needTencent) {
      const tx = txQuotes.get(def.id);
      const existing = quotes.get(def.id);
      if (!existing && tx) {
        quotes.set(def.id, tx);
      } else if (existing && existing.rawCount <= 2 && tx && tx.rawCount > 2) {
        // Keep Eastmoney's exact spot quote while borrowing Tencent's intraday curve if trends failed.
        existing.points = compactSeries([...tx.points.slice(0, -1), existing.price]);
        existing.rawCount = tx.rawCount;
      }
    }
  }

  return quotes;
}

// Compute which markets need a fetch right now and when the next wakeup should fire.
export function planMarketRefresh(marketState, now = new Date(), { manual = false } = {}) {
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const dueMarkets = [];
  let nextWakeMs = Infinity;

  for (const market of STOCK_MARKETS) {
    const session = marketSession(market, nowMs);
    const info = marketState[market] || {};
    const hasQuotes = !!info.hasQuotes;

    if (manual) {
      dueMarkets.push(market);
      continue;
    }

    if (session.open) {
      const last = Number(info.lastFetchedAt) || 0;
      const settleAt = session.close + POST_CLOSE_SETTLE_MS;
      if (!hasQuotes || !last || nowMs - last >= REFRESH_INTERVAL_MS) {
        dueMarkets.push(market);
      } else {
        nextWakeMs = Math.min(nextWakeMs, last + REFRESH_INTERVAL_MS, settleAt);
      }
    } else {
      // Closed market: fetch at most once to settle the latest session, then sleep until nextOpen.
      const settled = hasQuotes && info.settledUntilOpen === session.nextOpen;
      if (settled) {
        nextWakeMs = Math.min(nextWakeMs, session.nextOpen);
      } else if (info.failedUntilOpen === session.nextOpen) {
        nextWakeMs = Math.min(nextWakeMs, session.nextOpen);
      } else {
        dueMarkets.push(market);
      }
    }
  }

  return {
    dueMarkets,
    nextDelayMs: Number.isFinite(nextWakeMs)
      ? Math.min(MAX_TIMER_MS, Math.max(250, nextWakeMs - nowMs))
      : null
  };
}

export function formatIndexPrice(value) {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatSignedNumber(value, suffix = '') {
  if (!Number.isFinite(value)) return '--';
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return sign + Math.abs(value).toFixed(2) + suffix;
}

export function resolveTrendTone(change, scheme = 'cn') {
  if (!Number.isFinite(change) || Math.abs(change) < 0.0001) return 'flat';
  const positive = change > 0;
  if (scheme === 'us') return positive ? 'green' : 'red';
  return positive ? 'red' : 'green';
}

export function buildSparklineGeometry(points, prevClose, {
  width = 72,
  height = 26,
  padY = 2.5,
  progress = 1
} = {}) {
  const clean = Array.isArray(points) ? points.filter(v => Number.isFinite(v) && v > 0) : [];
  if (!clean.length || !Number.isFinite(prevClose) || prevClose <= 0) {
    const mid = Number((height / 2).toFixed(2));
    return { hasCurve: false, baselineY: mid, linePath: '', areaPath: '', lastX: 0, lastY: mid, min: 0, max: 0 };
  }
  const series = clean.length === 1 ? [clean[0], clean[0]] : clean;
  let min = prevClose;
  let max = prevClose;
  for (const v of series) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const span = Math.max(max - min, prevClose * 0.0006, 0.02);
  const innerH = height - padY * 2;
  const yOf = v => padY + (1 - (v - min) / span) * innerH;
  const baselineY = Number(yOf(prevClose).toFixed(2));
  const clampedProgress = Math.min(1, Math.max(0.05, Number.isFinite(progress) ? progress : 1));
  const drawW = Math.max(4, width * clampedProgress);
  const step = drawW / (series.length - 1);
  const coords = series.map((v, idx) => [idx * step, yOf(v)]);
  const linePath = 'M' + coords.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
  const [lastX, lastY] = coords[coords.length - 1];
  const areaPath = `${linePath}L${lastX.toFixed(1)} ${height}L0 ${height}Z`;
  return {
    hasCurve: true,
    baselineY,
    linePath,
    areaPath,
    lastX: Number(lastX.toFixed(1)),
    lastY: Number(lastY.toFixed(1)),
    min: round2(min),
    max: round2(max)
  };
}
