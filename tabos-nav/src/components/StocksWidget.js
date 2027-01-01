import { computed } from '../../vendor/vue.esm-browser.prod.js';
import { state, openApp } from '../store/state.js';
import { buildSparklineGeometry } from '../data/stocks-feed.js';
import {
  STOCK_INDICES,
  stocksState,
  stocksRefreshing,
  stocksHasData,
  stocksAllFailed,
  buildStockRow,
  refreshStocks,
  overallMarketStatus
} from '../store/stocks.js';
import { MacSymbol } from './MacSymbol.js';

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
    const rows = computed(() => STOCK_INDICES.map(def => buildStockRow(def, state.now)));
    const status = computed(() => overallMarketStatus(state.now));
    const lead = computed(() => rows.value[0]);

    const statusTooltip = computed(() => {
      const parts = ['每 5 分钟自动更新（休市暂停）'];
      if (stocksState.source) parts.unshift(stocksState.source);
      if (stocksState.updatedAt) parts.splice(1, 0, stocksState.updatedAt + ' 更新');
      return parts.join(' · ');
    });

    function openIndex(id) {
      stocksState.selectedId = id;
      openApp('stocks', { symbolId: id });
    }

    function retry() {
      refreshStocks({ manual: true });
    }

    return {
      rows,
      lead,
      status,
      statusTooltip,
      stocksState,
      stocksRefreshing,
      stocksHasData,
      stocksAllFailed,
      openApp,
      openIndex,
      retry
    };
  },
  template: `
    <div class="widget-card widget-stocks" role="group" aria-label="股市"
      :title="statusTooltip" @click="openApp('stocks')">
      <div class="wst-small" aria-hidden="true">
        <svg class="wst-mini-glyph" viewBox="0 0 24 24" fill="none">
          <path d="M2 17.5 6.2 14l3.2 2.4 4.8-7.2 3.1 3.3L22 6.5" stroke="#64d2ff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
          <line x1="14.2" y1="3" x2="14.2" y2="21" stroke="#5ac8fa" stroke-width="1.3" stroke-opacity=".75"/>
          <circle cx="14.2" cy="9.2" r="2.2" fill="#64d2ff" stroke="#fff" stroke-width="1"/>
        </svg>
        <strong class="wst-small-code">{{ lead.shortTitle }}</strong>
        <span class="wst-badge" :data-tone="lead.tone">{{ lead.pctText }}</span>
      </div>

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

        <button v-if="stocksAllFailed && !stocksRefreshing" type="button" class="wst-retry"
          aria-label="重新加载股市行情" @click.stop="retry">
          <MacSymbol name="refresh" :size="12" />点按重试
        </button>
        <span v-else class="wst-status" :class="{ 'is-open': status.open }">
          <i class="wst-dot" aria-hidden="true"></i>
          {{ stocksRefreshing && !stocksHasData ? '正在更新' : status.label }}
        </span>
      </header>

      <div class="wst-list">
        <button v-for="item in rows" :key="item.id" type="button" class="wst-row"
          :data-symbol="item.id"
          :aria-label="item.title + '，' + (item.ready ? '最新点位 ' + item.priceText + '，涨跌幅 ' + item.pctText : '暂无行情')"
          @click.stop="openIndex(item.id)">
          <span class="wst-meta">
            <span class="wst-name">{{ item.title }}</span>
            <span class="wst-sub">{{ item.symbol }}<template v-if="item.ready"> · {{ item.changeText }}</template></span>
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
