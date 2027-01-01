import { reactive, computed } from '../../vendor/vue.esm-browser.prod.js';
import { marketSession } from '../data/market-hours.js';
import {
  STOCK_INDICES,
  STOCK_MARKETS,
  REFRESH_INTERVAL_MS,
  POST_CLOSE_SETTLE_MS,
  expectedSessionSlots,
  fetchStockQuotes,
  planMarketRefresh,
  formatIndexPrice,
  formatSignedNumber,
  resolveTrendTone,
  marketStateLabel,
  overallMarketStatus
} from '../data/stocks-feed.js';

const STORAGE_KEY = 'li_stocks_cache_v1';

export const stocksState = reactive({
  selectedId: 'ndx',
  colorScheme: 'cn', // 'cn' (红涨绿跌, Apple China region default) | 'us' (绿涨红跌)
  quotes: {},
  markets: {
    us: { lastFetchedAt: 0, settledUntilOpen: 0, failedUntilOpen: 0, refreshing: false, error: false },
    cn: { lastFetchedAt: 0, settledUntilOpen: 0, failedUntilOpen: 0, refreshing: false, error: false }
  },
  updatedAt: '',
  source: ''
});

function marketIndices(market) {
  return STOCK_INDICES.filter(item => item.market === market);
}

function marketHasAllQuotes(market) {
  return marketIndices(market).every(item => {
    const q = stocksState.quotes[item.id];
    return Number.isFinite(q?.price) && Number.isFinite(q?.prevClose);
  });
}

function readCachedStocks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed?.colorScheme === 'us' || parsed?.colorScheme === 'cn') {
      stocksState.colorScheme = parsed.colorScheme;
    }
    if (parsed?.quotes && typeof parsed.quotes === 'object') {
      for (const def of STOCK_INDICES) {
        const q = parsed.quotes[def.id];
        if (Number.isFinite(q?.price) && q.price > 0 && Number.isFinite(q?.prevClose) && q.prevClose > 0) {
          stocksState.quotes[def.id] = q;
        }
      }
    }
    for (const market of STOCK_MARKETS) {
      const m = parsed?.markets?.[market];
      if (!m || !marketHasAllQuotes(market)) continue;
      stocksState.markets[market].lastFetchedAt = Number(m.lastFetchedAt) || 0;
      stocksState.markets[market].settledUntilOpen = Number(m.settledUntilOpen) || 0;
    }
    if (typeof parsed?.updatedAt === 'string') stocksState.updatedAt = parsed.updatedAt;
    if (typeof parsed?.source === 'string') stocksState.source = parsed.source;
  } catch {}
}

function writeCachedStocks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      colorScheme: stocksState.colorScheme,
      quotes: stocksState.quotes,
      markets: {
        us: {
          lastFetchedAt: stocksState.markets.us.lastFetchedAt,
          settledUntilOpen: stocksState.markets.us.settledUntilOpen
        },
        cn: {
          lastFetchedAt: stocksState.markets.cn.lastFetchedAt,
          settledUntilOpen: stocksState.markets.cn.settledUntilOpen
        }
      },
      updatedAt: stocksState.updatedAt,
      source: stocksState.source
    }));
  } catch {}
}

export function setStocksColorScheme(scheme) {
  if (scheme !== 'cn' && scheme !== 'us') return;
  stocksState.colorScheme = scheme;
  writeCachedStocks();
}

export function buildStockRow(def, now = new Date()) {
  const quote = stocksState.quotes[def.id] || null;
  const session = marketSession(def.market, now);
  const ready = !!quote;
  const slots = expectedSessionSlots(def.market, session);
  const progress = ready && session.open && quote.rawCount > 2
    ? Math.min(1, Math.max(0.06, quote.rawCount / slots))
    : 1;
  return {
    ...def,
    ready,
    sessionOpen: session.open,
    sessionLabel: marketStateLabel(def.market, now),
    nextOpen: session.nextOpen,
    lastTradingDay: session.lastTradingDay,
    price: quote?.price ?? null,
    prevClose: quote?.prevClose ?? null,
    open: quote?.open ?? null,
    high: quote?.high ?? null,
    low: quote?.low ?? null,
    change: quote?.change ?? null,
    changePct: quote?.changePct ?? null,
    points: quote?.points || [],
    progress,
    quoteTime: quote?.quoteTime || '',
    source: quote?.source || '',
    priceText: ready ? formatIndexPrice(quote.price) : '—',
    prevCloseText: ready ? formatIndexPrice(quote.prevClose) : '—',
    openText: ready ? formatIndexPrice(quote.open) : '—',
    highText: ready ? formatIndexPrice(quote.high) : '—',
    lowText: ready ? formatIndexPrice(quote.low) : '—',
    changeText: ready ? formatSignedNumber(quote.change) : '--',
    pctText: ready ? formatSignedNumber(quote.changePct, '%') : '--',
    tone: ready ? resolveTrendTone(quote.change, stocksState.colorScheme) : 'flat'
  };
}

export const stocksRefreshing = computed(() =>
  stocksState.markets.us.refreshing || stocksState.markets.cn.refreshing
);

export const stocksHasData = computed(() =>
  STOCK_INDICES.some(def => !!stocksState.quotes[def.id])
);

export const stocksAllFailed = computed(() =>
  !stocksHasData.value && (stocksState.markets.us.error || stocksState.markets.cn.error)
);

let refreshTimer = null;
let initialized = false;
let suspended = false;
const inFlightByMarket = { us: null, cn: null };

function snapshotPlannerState() {
  const out = {};
  for (const market of STOCK_MARKETS) {
    out[market] = {
      hasQuotes: marketHasAllQuotes(market),
      lastFetchedAt: stocksState.markets[market].lastFetchedAt,
      settledUntilOpen: stocksState.markets[market].settledUntilOpen,
      failedUntilOpen: stocksState.markets[market].failedUntilOpen
    };
  }
  return out;
}

function scheduleNextTick() {
  clearTimeout(refreshTimer);
  refreshTimer = null;
  if (!initialized || suspended || (typeof document !== 'undefined' && document.hidden)) return;
  if (stocksRefreshing.value) return;

  const now = Date.now();
  const plan = planMarketRefresh(snapshotPlannerState(), now);
  if (plan.dueMarkets.length) {
    refreshTimer = setTimeout(() => { refreshStocks(); }, 50);
    return;
  }
  if (plan.nextDelayMs != null) {
    refreshTimer = setTimeout(() => { refreshStocks(); }, plan.nextDelayMs);
  }
}

export async function refreshStocks({ manual = false, markets = null } = {}) {
  clearTimeout(refreshTimer);
  refreshTimer = null;

  const startedAt = Date.now();
  const targetMarkets = markets || planMarketRefresh(snapshotPlannerState(), startedAt, { manual }).dueMarkets;
  const toFetch = targetMarkets.filter(m => !inFlightByMarket[m]);

  if (!toFetch.length) {
    const activePromises = targetMarkets.map(m => inFlightByMarket[m]).filter(Boolean);
    if (activePromises.length) await Promise.all(activePromises);
    scheduleNextTick();
    return;
  }

  // Track which markets were already closed BEFORE the request started so we know
  // the returned quote settles that closed session and needs no 5-min polling.
  const closedSnapshot = {};
  for (const m of toFetch) {
    const session = marketSession(m, startedAt);
    closedSnapshot[m] = !session.open ? session.nextOpen : 0;
    stocksState.markets[m].refreshing = true;
    stocksState.markets[m].error = false;
    if (manual) stocksState.markets[m].failedUntilOpen = 0;
  }

  const targets = STOCK_INDICES.filter(def => toFetch.includes(def.market));
  const batchPromise = (async () => {
    try {
      const map = await fetchStockQuotes(targets);
      const finishedAt = Date.now();
      const sources = new Set();

      for (const m of toFetch) {
        const defs = marketIndices(m);
        const allOk = defs.every(d => map.has(d.id));
        for (const d of defs) {
          const q = map.get(d.id);
          if (q) {
            stocksState.quotes[d.id] = q;
            if (q.source) sources.add(q.source);
          }
        }
        const nowSession = marketSession(m, finishedAt);
        if (allOk) {
          stocksState.markets[m].lastFetchedAt = finishedAt;
          stocksState.markets[m].error = false;
          stocksState.markets[m].failedUntilOpen = 0;
          // Only mark settled if the market was already closed when the request began.
          stocksState.markets[m].settledUntilOpen = closedSnapshot[m] && !nowSession.open
            ? nowSession.nextOpen
            : 0;
        } else {
          stocksState.markets[m].error = true;
          // Do not spin in a tight loop while closed or offline; retry on manual click, online, or next session.
          stocksState.markets[m].failedUntilOpen = !nowSession.open
            ? nowSession.nextOpen
            : 0;
          if (nowSession.open) {
            stocksState.markets[m].lastFetchedAt = finishedAt;
          }
        }
      }

      if (map.size > 0) {
        stocksState.updatedAt = new Date(finishedAt).toLocaleTimeString('zh-CN', {
          hour: '2-digit', minute: '2-digit', hour12: false
        });
        const allSources = new Set(
          STOCK_INDICES.map(d => stocksState.quotes[d.id]?.source).filter(Boolean)
        );
        stocksState.source = [...(allSources.size ? allSources : sources)].join(' / ');
        writeCachedStocks();
      }
    } finally {
      for (const m of toFetch) {
        stocksState.markets[m].refreshing = false;
        inFlightByMarket[m] = null;
      }
    }
  })();

  for (const m of toFetch) inFlightByMarket[m] = batchPromise;
  await batchPromise;
  scheduleNextTick();
}

export function setStocksSuspended(nextSuspended) {
  suspended = !!nextSuspended;
  if (suspended) {
    clearTimeout(refreshTimer);
    refreshTimer = null;
  } else {
    scheduleNextTick();
  }
}

export function checkStocksSchedule() {
  if (!initialized || suspended || stocksRefreshing.value) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const plan = planMarketRefresh(snapshotPlannerState(), Date.now());
  if (plan.dueMarkets.length) {
    refreshStocks();
  } else {
    scheduleNextTick();
  }
}

export function initStocksStore() {
  if (initialized) return;
  initialized = true;
  readCachedStocks();

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        clearTimeout(refreshTimer);
        refreshTimer = null;
      } else if (!suspended) {
        checkStocksSchedule();
      }
    });
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('focus', () => {
      if (!suspended) checkStocksSchedule();
    });
    window.addEventListener('online', () => {
      for (const market of STOCK_MARKETS) {
        if (stocksState.markets[market].error || !marketHasAllQuotes(market)) {
          stocksState.markets[market].failedUntilOpen = 0;
        }
      }
      if (!suspended && !document.hidden) checkStocksSchedule();
    });
  }

  checkStocksSchedule();
}

export {
  STOCK_INDICES,
  REFRESH_INTERVAL_MS,
  POST_CLOSE_SETTLE_MS,
  overallMarketStatus
};
