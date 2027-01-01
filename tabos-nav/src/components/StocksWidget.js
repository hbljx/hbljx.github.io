import { computed } from '../../vendor/vue.esm-browser.prod.js';
import { state, openApp } from '../store/state.js';
import { buildSparklineGeometry } from '../data/stocks-feed.js';
import {
  STOCK_INDICES,
  stocksState,
  buildStockRow,
  refreshStocks
} from '../store/stocks.js';
import { MacSymbol } from './MacSymbol.js';

const widgetIndices = STOCK_INDICES.filter(({ id }) => id === 'ndx' || id === 'spx');

export const StockSparkline = {
  props: {
    points: { type: Array, default: () => [] },
    prevClose: Number,
    progress: { type: Number, default: 1 },
    tone: { type: String, default: 'flat' },
    uid: { type: String, required: true },
    width: { type: Number, default: 72 },
    height: { type: Number, default: 26 },
    showDot: Boolean
  },
  setup(props) {
    const geom = computed(() => buildSparklineGeometry(props.points, props.prevClose, {
      width: props.width,
      height: props.height,
      padY: props.height > 80 ? 8 : 2.5,
      progress: props.progress
    }));
    const gradId = computed(() => 'stk-grad-' + props.uid);
    return { geom, gradId };
  },
  template: `
    <svg class="stk-spark" :viewBox="'0 0 ' + width + ' ' + height" preserveAspectRatio="none"
      :data-tone="tone" aria-hidden="true">
      <defs>
        <linearGradient :id="gradId" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="currentColor" stop-opacity="0.32" />
          <stop offset="92%" stop-color="currentColor" stop-opacity="0.02" />
          <stop offset="100%" stop-color="currentColor" stop-opacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" :y1="geom.baselineY" :x2="width" :y2="geom.baselineY"
        class="stk-baseline" vector-effect="non-scaling-stroke" />
      <path v-if="geom.hasCurve" :d="geom.areaPath" :fill="'url(#' + gradId + ')'" />
      <path v-if="geom.hasCurve" :d="geom.linePath" class="stk-curve" vector-effect="non-scaling-stroke" />
      <circle v-if="showDot && geom.hasCurve" :cx="geom.lastX" :cy="geom.lastY" r="3.2" fill="currentColor" stroke="#fff" stroke-width="1.2" />
    </svg>
  `
};

export const StocksWidget = {
  components: { StockSparkline, MacSymbol },
  setup() {
    const rows = computed(() => widgetIndices.map(def => buildStockRow(def, state.now)));
    const market = stocksState.markets.us;
    const loading = computed(() => market.refreshing && !rows.value.some(row => row.ready));

    const statusTooltip = computed(() => {
      const parts = [...new Set(rows.value.map(row => row.source).filter(Boolean))];
      if (market.lastFetchedAt && !market.error) {
        const time = new Date(market.lastFetchedAt).toLocaleTimeString('zh-CN', {
          hour: '2-digit', minute: '2-digit', hour12: false
        });
        parts.push(time + ' 更新');
      }
      parts.push('美股交易时段每 5 分钟自动更新');
      return parts.join(' · ');
    });

    function retry() {
      refreshStocks({ manual: true, markets: ['us'] });
    }

    return { rows, market, loading, statusTooltip, openApp, retry };
  },
  template: `
    <div class="widget-card widget-stocks" role="group" aria-label="股市"
      :title="statusTooltip" @click="openApp('stocks')">
      <header class="wst-head">
        <span class="wst-brand">
          <svg class="wst-app-mark" viewBox="0 0 24 24" aria-hidden="true">
            <rect width="24" height="24" rx="6" fill="#23252b" stroke="rgba(255,255,255,0.22)" stroke-width="0.8"/>
            <line x1="7" y1="3" x2="7" y2="21" stroke="rgba(255,255,255,0.1)" stroke-width="0.8"/>
            <line x1="17" y1="3" x2="17" y2="21" stroke="rgba(255,255,255,0.1)" stroke-width="0.8"/>
            <path d="M2.5 16.8 6.4 13.8l2.8 2.1 4.8-7.1 2.9 3 4.6-4.8v13.5h-19Z" fill="rgba(90,200,250,0.28)"/>
            <line x1="14" y1="3.2" x2="14" y2="20.8" stroke="#5ac8fa" stroke-width="1.1"/>
            <path d="M2.5 16.8 6.4 13.8l2.8 2.1 4.8-7.1 2.9 3 4.6-4.8" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            <circle cx="14" cy="8.8" r="1.7" fill="#64d2ff" stroke="#ffffff" stroke-width="0.8"/>
          </svg>
          <strong>股市</strong>
        </span>

        <button v-if="market.error && !market.refreshing" type="button" class="wst-retry"
          aria-label="重新加载股市行情" @click.stop="retry">
          <MacSymbol name="refresh" :size="12" />点按重试
        </button>
        <span v-else class="wst-status" :class="{ 'is-open': rows[0].sessionOpen && !loading }">
          <i class="wst-dot" aria-hidden="true"></i>
          {{ loading ? '正在更新' : '美股' + rows[0].sessionLabel }}
        </span>
      </header>

      <div class="wst-list">
        <button v-for="item in rows" :key="item.id" type="button" class="wst-row"
          :data-symbol="item.id"
          :aria-label="item.title + '，' + (item.ready ? '最新点位 ' + item.priceText + '，涨跌幅 ' + item.pctText : '暂无行情')"
          @click.stop="openApp('stocks', { symbolId: item.id })">
          <span class="wst-meta">
            <span class="wst-name">{{ item.title }}</span>
            <span class="wst-sub">{{ item.symbol }}<span v-if="item.ready" class="wst-change"> · {{ item.changeText }}</span></span>
          </span>
          <span class="wst-chart">
            <StockSparkline :points="item.points" :prev-close="item.prevClose"
              :progress="item.progress" :tone="item.tone" :uid="'w-' + item.id" />
          </span>
          <span class="wst-quote">
            <span class="wst-price">{{ item.priceText }}</span>
            <span class="wst-badge" :data-tone="item.tone">{{ item.pctText }}</span>
          </span>
        </button>
      </div>
    </div>
  `
};
