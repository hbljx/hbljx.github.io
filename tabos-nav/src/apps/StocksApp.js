import { computed } from '../../vendor/vue.esm-browser.prod.js';
import { state } from '../store/state.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { StockSparkline } from '../components/StocksWidget.js';
import {
  STOCK_INDICES,
  stocksState,
  stocksRefreshing,
  buildStockRow,
  refreshStocks,
  setStocksColorScheme
} from '../store/stocks.js';

const nextOpenFmt = new Intl.DateTimeFormat('zh-CN', {
  month: 'numeric', day: 'numeric', weekday: 'short',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

export const StocksApp = {
  components: { MacSymbol, StockSparkline },
  setup() {
    const rows = computed(() => STOCK_INDICES.map(def => buildStockRow(def, state.now)));
    const current = computed(() =>
      rows.value.find(r => r.id === stocksState.selectedId) || rows.value[0]
    );
    const nextOpenText = computed(() => {
      const c = current.value;
      if (!c || c.sessionOpen || !Number.isFinite(c.nextOpen)) return '';
      return '下次开市 ' + nextOpenFmt.format(c.nextOpen);
    });
    const sessionRangeText = computed(() =>
      current.value.market === 'cn'
        ? ['09:30', '11:30 / 13:00', '15:00']
        : ['09:30 ET', '12:45 ET', '16:00 ET']
    );

    function selectIndex(id) {
      stocksState.selectedId = id;
    }

    function manualRefresh() {
      refreshStocks({ manual: true });
    }

    return {
      rows,
      current,
      nextOpenText,
      sessionRangeText,
      stocksState,
      stocksRefreshing,
      selectIndex,
      manualRefresh,
      setStocksColorScheme
    };
  },
  template: `
    <div class="app-split-layout stocks-app">
      <aside class="app-sidebar stocks-sidebar">
        <div class="sidebar-group-title">主要指数</div>
        <button v-for="item in rows" :key="item.id" type="button" class="stocks-side-row"
          :class="{ active: current.id === item.id }"
          :aria-current="current.id === item.id ? 'true' : null"
          @click="selectIndex(item.id)">
          <div class="stocks-side-top">
            <strong>{{ item.title }}</strong>
            <span class="stocks-side-price">{{ item.priceText }}</span>
          </div>
          <div class="stocks-side-bottom">
            <small>{{ item.symbol }}</small>
            <span class="stocks-side-spark">
              <StockSparkline :points="item.points" :prev-close="item.prevClose"
                :progress="item.progress" :tone="item.tone" :uid="'side-' + item.id" :width="54" :height="18" />
            </span>
            <span class="wst-badge" :data-tone="item.tone">{{ item.pctText }}</span>
          </div>
        </button>
        <div class="stocks-side-note">
          交易时段每 5 分钟自动更新，休市时段暂停请求。
        </div>
      </aside>

      <main class="app-main-pane stocks-main">
        <header class="stocks-hero">
          <div class="stocks-hero-title">
            <div class="stocks-title-line">
              <h3>{{ current.title }}</h3>
              <span class="stocks-market-pill" :class="{ 'is-open': current.sessionOpen }">
                <i class="wst-dot" aria-hidden="true"></i>{{ current.sessionLabel }}
              </span>
            </div>
            <p class="stocks-subtitle">
              {{ current.symbol }} · {{ current.exchange }}
              <template v-if="current.quoteTime"> · {{ current.quoteTime }}</template>
              <template v-if="nextOpenText"> · {{ nextOpenText }}</template>
            </p>
          </div>

          <div class="stocks-hero-actions">
            <button type="button" class="apple-btn secondary" :disabled="stocksRefreshing" @click="manualRefresh">
              <MacSymbol name="refresh" :size="15" />
              {{ stocksRefreshing ? '正在刷新…' : '刷新行情' }}
            </button>
            <a class="apple-btn secondary" :href="current.detailUrl" target="_blank" rel="noopener noreferrer">
              东方财富 ↗
            </a>
          </div>
        </header>

        <section class="stocks-price-banner">
          <strong class="stocks-big-price">{{ current.priceText }}</strong>
          <span class="stocks-big-delta" :data-tone="current.tone">
            {{ current.changeText }} ({{ current.pctText }})
          </span>
        </section>

        <section class="stocks-chart-card" aria-label="当日分时走势">
          <div class="stocks-chart-top">
            <span>分时走势</span>
            <span v-if="current.ready">昨收 {{ current.prevCloseText }}</span>
          </div>
          <div class="stocks-chart-stage">
            <StockSparkline :points="current.points" :prev-close="current.prevClose"
              :progress="current.progress" :tone="current.tone" :show-dot="current.sessionOpen"
              :uid="'detail-' + current.id" :width="520" :height="176" />
          </div>
          <div class="stocks-chart-axis" aria-hidden="true">
            <span v-for="label in sessionRangeText" :key="label">{{ label }}</span>
          </div>
        </section>

        <section class="stocks-metrics-grid" aria-label="关键行情指标">
          <div class="stocks-metric"><span>今开</span><strong>{{ current.openText }}</strong></div>
          <div class="stocks-metric"><span>昨收</span><strong>{{ current.prevCloseText }}</strong></div>
          <div class="stocks-metric"><span>最高</span><strong>{{ current.highText }}</strong></div>
          <div class="stocks-metric"><span>最低</span><strong>{{ current.lowText }}</strong></div>
          <div class="stocks-metric"><span>涨跌额</span><strong :data-tone="current.tone">{{ current.changeText }}</strong></div>
          <div class="stocks-metric"><span>涨跌幅</span><strong :data-tone="current.tone">{{ current.pctText }}</strong></div>
        </section>

        <footer class="stocks-footer-bar">
          <div class="stocks-color-toggle">
            <span>涨跌配色</span>
            <div class="pill-tabs" role="group" aria-label="涨跌配色">
              <button type="button" :class="{ active: stocksState.colorScheme === 'cn' }"
                :aria-pressed="stocksState.colorScheme === 'cn'"
                @click="setStocksColorScheme('cn')">红涨绿跌</button>
              <button type="button" :class="{ active: stocksState.colorScheme === 'us' }"
                :aria-pressed="stocksState.colorScheme === 'us'"
                @click="setStocksColorScheme('us')">绿涨红跌</button>
            </div>
          </div>
          <small class="stocks-source-label">
            数据源：{{ current.source || stocksState.source || '东方财富（腾讯行情备用）' }}
            <template v-if="stocksState.updatedAt"> · {{ stocksState.updatedAt }} 同步</template>
          </small>
        </footer>
      </main>
    </div>
  `
};

export default StocksApp;
