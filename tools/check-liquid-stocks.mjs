// Regression check for Apple Stocks widget, Eastmoney/Tencent fallback, and market-hours refresh.
import assert from 'node:assert/strict';
import { statSync, mkdirSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import {
  STOCK_INDICES,
  REFRESH_INTERVAL_MS,
  parseEastmoneyUlist,
  parseEastmoneyTrends,
  fetchStockQuotes,
  planMarketRefresh,
  buildSparklineGeometry
} from '../tabos-nav/src/data/stocks-feed.js';
import { addStocksWidget, defaultPages } from '../tabos-nav/src/data/workspaces.js';

// 1. Unit assertions on Eastmoney 100.NDX100 strict matching, SSE auction filtering, Tencent fallback & refresh planner.
{
  const parsed = parseEastmoneyUlist({
    rc: 0,
    data: {
      diff: [
        { f13: 100, f12: 'NDX', f2: 23000.12, f18: 23100.0, f3: -0.43, f4: -99.88 },
        { f13: 100, f12: 'NDX100', f2: 27264.36, f18: 27555.18, f17: 27521.29, f15: 27536.72, f16: 27027.94, f3: -1.06, f4: -290.82, f124: 1798750800 },
        { f13: 100, f12: 'SPX', f2: 7265.61, f18: 7331.44, f17: 7314.37, f15: 7322.6, f16: 7217.92, f3: -0.9, f4: -65.83, f124: 1798750785 },
        { f13: 1, f12: '000001', f2: 3610.97, f18: 3583.57, f17: 3578.37, f15: 3616.71, f16: 3577.32, f3: 0.76, f4: 27.4, f124: 1798704717 }
      ]
    }
  });
  assert.equal(parsed.get('ndx')?.price, 27264.36, 'Must match 100.NDX100 and ignore 100.NDX');
  assert.equal(parsed.get('spx')?.price, 7265.61);
  assert.equal(parsed.get('sse')?.price, 3610.97);

  const sseDef = STOCK_INDICES.find(d => d.id === 'sse');
  const sseSeries = parseEastmoneyTrends({
    data: [
      { f1: 2, f2: 2612310915, f3: 358355 },
      { f1: 2, f2: 2612310929, f3: 357797 },
      { f1: 2, f2: 2612310930, f3: 357837 },
      { f1: 2, f2: 2612311500, f3: 361097 }
    ]
  }, sseDef);
  assert.deepEqual(sseSeries, [3578.37, 3610.97], 'Exclude pre-open call auction before 09:30');

  // Verify automatic fallback to Tencent when Eastmoney fails.
  const fallbackMap = await fetchStockQuotes([sseDef], async url => {
    if (url.includes('eastmoney.com')) throw new Error('network down');
    return {
      ok: true,
      status: 200,
      async json() {
        const qt = Array(38).fill('0');
        qt[1] = '上证指数';
        qt[2] = '000001';
        qt[3] = '3610.97';
        qt[4] = '3583.57';
        qt[5] = '3578.37';
        qt[30] = '20261231150000';
        qt[31] = '27.40';
        qt[32] = '0.76';
        qt[33] = '3616.71';
        qt[34] = '3577.32';
        return {
          code: 0,
          data: {
            sh000001: {
              data: { data: ['0925 3577.00 100', '0930 3578.37 100', '1500 3610.97 200'] },
              qt: { sh000001: qt }
            }
          }
        };
      }
    };
  });
  assert.equal(fallbackMap.get('sse')?.source, '腾讯行情');
  assert.equal(fallbackMap.get('sse')?.price, 3610.97);
  assert.deepEqual(fallbackMap.get('sse')?.points, [3578.37, 3610.97]);

  // Verify planner: closed markets stop polling once settled; open markets poll every 5 minutes.
  const sat = Date.parse('2027-01-02T10:00:00+08:00');
  const coldPlan = planMarketRefresh({ us: { hasQuotes: false }, cn: { hasQuotes: false } }, sat);
  assert.deepEqual(coldPlan.dueMarkets, ['us', 'cn']);

  const monOpenCn = Date.parse('2027-01-04T09:30:00+08:00');
  const monOpenUs = Date.parse('2027-01-04T14:30:00Z');
  const settledClosedPlan = planMarketRefresh({
    us: { hasQuotes: true, settledUntilOpen: monOpenUs, lastFetchedAt: sat },
    cn: { hasQuotes: true, settledUntilOpen: monOpenCn, lastFetchedAt: sat }
  }, sat);
  assert.deepEqual(settledClosedPlan.dueMarkets, []);

  const duringCn = Date.parse('2027-01-04T10:00:00+08:00');
  const activeCnPlan = planMarketRefresh({
    us: { hasQuotes: true, settledUntilOpen: monOpenUs, lastFetchedAt: sat },
    cn: { hasQuotes: true, settledUntilOpen: 0, lastFetchedAt: duringCn - REFRESH_INTERVAL_MS }
  }, duringCn);
  assert.deepEqual(activeCnPlan.dueMarkets, ['cn'], 'Only refresh the open market after 5 minutes');

  const geom = buildSparklineGeometry([27501.81, 27375, 27264.36], 27555.18);
  assert.equal(geom.hasCurve, true);
  assert.ok(geom.linePath.startsWith('M0.0 '));

  // Verify upgrade migration adds w-stocks right after w-calendar once and respects trash.
  const legacyPages = defaultPages();
  legacyPages[0].items = legacyPages[0].items.filter(i => i.id !== 'w-stocks');
  assert.equal(addStocksWidget(legacyPages, []), true);
  const calIdx = legacyPages[0].items.findIndex(i => i.id === 'w-calendar');
  assert.equal(legacyPages[0].items[calIdx + 1]?.id, 'w-stocks');
  assert.equal(addStocksWidget(legacyPages, []), false);
}

// 2. Browser UI, layout, 5-minute open-market polling, closed-market pause, and Tencent fallback check.
const root = fileURLToPath(new URL('../', import.meta.url));
const site = 'https://site.example';
const checkDir = resolve(root, 'tools/.check');
mkdirSync(checkDir, { recursive: true });

function emUlistResponse(step = 0) {
  return {
    rc: 0,
    data: {
      total: 3,
      diff: [
        { f13: 100, f12: 'NDX100', f14: '纳斯达克100', f2: 27264.36 + step * 10, f18: 27555.18, f17: 27521.29, f15: 27536.72, f16: 27027.94, f4: -290.82 + step * 10, f3: -1.06, f124: 1798750800 },
        { f13: 100, f12: 'SPX', f14: '标普500', f2: 7265.61 + step * 5, f18: 7331.44, f17: 7314.37, f15: 7322.6, f16: 7217.92, f4: -65.83 + step * 5, f3: -0.9, f124: 1798750785 },
        { f13: 1, f12: '000001', f14: '上证指数', f2: 3610.97 + step * 8, f18: 3583.57, f17: 3578.37, f15: 3616.71, f16: 3577.32, f4: 27.4 + step * 8, f3: 0.76 + step * 0.2, f124: 1798704717 }
      ]
    }
  };
}

function emTrendsResponse(secid, step = 0) {
  const base = secid === '100.NDX100' ? [2752129, 2741212, 2734203, 2720772, 2726436 + step * 1000]
    : secid === '100.SPX' ? [731437, 729944, 728422, 725455, 726561 + step * 500]
    : [357837, 358890, 359620, 360480, 361097 + step * 800];
  return {
    rc: 0,
    data: base.map((f3, idx) => ({ f1: 2, f2: 2612310930 + idx * 30, f3 }))
  };
}

function tencentMinuteResponse(code) {
  const meta = code === 'us.NDX'
    ? ['纳斯达克100', '.NDX', '27288.00', '27555.18', '27521.29', '-267.18', '-0.97', '27536.72', '27027.94', ['0930 27521.29 0', '1200 27390.10 10', '1600 27288.00 20']]
    : code === 'us.INX'
    ? ['标普500', '.INX', '7270.00', '7331.44', '7314.37', '-61.44', '-0.84', '7322.60', '7217.92', ['0930 7314.37 0', '1200 7288.00 10', '1600 7270.00 20']]
    : ['上证指数', '000001', '3620.00', '3583.57', '3578.37', '36.43', '1.02', '3625.00', '3577.32', ['0930 3578.37 10', '1130 3602.15 20', '1500 3620.00 30']];
  const qt = Array(38).fill('0');
  qt[1] = meta[0];
  qt[2] = meta[1];
  qt[3] = meta[2];
  qt[4] = meta[3];
  qt[5] = meta[4];
  qt[30] = '2026-12-31 16:00:00';
  qt[31] = meta[5];
  qt[32] = meta[6];
  qt[33] = meta[7];
  qt[34] = meta[8];
  return {
    code: 0,
    data: {
      [code]: {
        data: { date: '20261231', data: meta[9] },
        qt: { [code]: qt }
      }
    }
  };
}

const browser = await chromium.launch({ channel: 'chrome' })
  .catch(() => chromium.launch({ channel: 'msedge' }))
  .catch(() => chromium.launch());

try {
  for (const width of [1366, 390]) {
    const mobile = width < 760;
    const page = await browser.newPage({
      viewport: { width, height: mobile ? 844 : 850 },
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: 'reduce',
      colorScheme: 'dark'
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));

    let ulistCalls = [];
    let failEastmoney = false;
    let step = 0;

    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.hostname === 'push2.eastmoney.com') {
        if (failEastmoney) return route.abort();
        if (url.pathname.endsWith('/ulist.np/get')) {
          const secids = url.searchParams.get('secids') || '';
          ulistCalls.push(secids);
          return route.fulfill({ json: emUlistResponse(step) });
        }
        if (url.pathname.endsWith('/stock/trends/get')) {
          const secid = url.searchParams.get('secid') || '';
          return route.fulfill({ json: emTrendsResponse(secid, step) });
        }
      }
      if (url.hostname === 'web.ifzq.gtimg.cn') {
        const code = url.searchParams.get('code') || '';
        return route.fulfill({ json: tencentMinuteResponse(code) });
      }
      if (url.origin !== site) return route.abort();
      const file = resolve(root, decodeURIComponent(url.pathname.slice(1)));
      if (!file.startsWith(resolve(root) + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
        return route.abort();
      }
      return route.fulfill({ path: file });
    });

    // Start on Saturday (both markets closed): initial fetch runs once, then zero polling!
    await page.clock.install({ time: new Date('2027-01-02T10:00:00+08:00') });
    await page.goto(site + '/tabos-nav/index.html');
    await page.locator('#liquid-boot').waitFor({ state: 'detached' });
    const widget = page.locator('.classic-page[data-pane="widgets"] .widget-stocks');
    await widget.locator('.wst-price').filter({ hasText: '27,264.36' }).waitFor();

    assert.deepEqual(
      await widget.locator('.wst-name').allTextContents(),
      ['纳斯达克 100', '标普 500']
    );
    assert.deepEqual(
      await widget.locator('.wst-price').allTextContents(),
      ['27,264.36', '7,265.61']
    );
    assert.deepEqual(
      await widget.locator('.wst-list .wst-badge').allTextContents(),
      ['−1.06%', '−0.90%']
    );
    assert.equal(await widget.locator('.wst-list path.stk-curve').count(), 2);
    assert.equal((await widget.locator('.wst-status').textContent()).trim(), '美股已休市');

    // Check first-screen alignment and overflow.
    const box = await widget.boundingBox();
    assert.ok(box && box.width > 220 && box.x >= 0 && box.x + box.width <= width);
    if (!mobile) {
      const calBox = await page.locator('.classic-page[data-pane="widgets"] .widget-calendar').boundingBox();
      assert.ok(Math.abs(box.y - calBox.y) < 2, 'Stocks sits on Row 2 beside Calendar');
      assert.ok(Math.abs(box.height - calBox.height) < 2, 'Stocks matches Calendar panel height');
      assert.ok(box.x > calBox.x + calBox.width, 'Stocks sits to the right of Calendar without overlap');
    } else {
      const musicBox = await page.locator('.classic-page[data-pane="widgets"] .widget-music').boundingBox();
      assert.ok(Math.abs(box.width - musicBox.width) < 2, 'Stocks spans all 4 mobile columns');
    }

    await widget.scrollIntoViewIfNeeded();
    const rows = await widget.locator('.wst-row').evaluateAll(items => items.map(item => {
      const { top, bottom, height } = item.getBoundingClientRect();
      const { top: start, bottom: end } = item.closest('.widget-stocks').getBoundingClientRect();
      const meta = item.querySelector('.wst-meta');
      const chart = item.querySelector('.wst-chart').getBoundingClientRect();
      const price = item.querySelector('.wst-price').getBoundingClientRect();
      return {
        height, top, bottom, right: price.right,
        fits: top >= start && bottom <= end && meta.scrollWidth <= meta.clientWidth &&
          chart.width > 0 && chart.right < price.left
      };
    }));
    assert.ok(rows.every(row => row.fits), 'Names, charts and prices fit within each row');
    assert.ok(rows[0].bottom <= rows[1].top && Math.abs(rows[0].height - rows[1].height) < 1);
    assert.ok(Math.abs(rows[0].right - rows[1].right) < 1, 'Prices are right aligned');

    await page.screenshot({
      path: resolve(checkDir, `stocks-mock-${width}.png`),
      animations: 'disabled'
    });

    assert.equal(ulistCalls.length, 1);
    // Advance 30 minutes while closed: zero additional fetches!
    await page.clock.fastForward(30 * 60 * 1000);
    await page.waitForTimeout(50);
    assert.equal(ulistCalls.length, 1, 'Closed markets must not poll every 5 minutes');

    const win = page.locator('.app-window[data-app="stocks"]');
    const title = win.locator('.stocks-title-line h3');
    await widget.locator('.wst-row[data-symbol="spx"]').click();
    await title.filter({ hasText: '标普 500' }).waitFor();
    assert.deepEqual(await win.locator('.stocks-side-top strong').allTextContents(),
      ['纳斯达克 100', '标普 500', '上证指数']);
    await win.locator('.stocks-side-row').filter({ hasText: '上证指数' }).click();
    await title.filter({ hasText: '上证指数' }).waitFor();
    await win.locator('.stocks-big-price').filter({ hasText: '3,610.97' }).waitFor();

    if (!mobile) {
      // Jump to Monday 09:30 Shanghai open: only CN ('1.000001') refreshes, US stays quiet!
      step = 1;
      await page.clock.setSystemTime(new Date('2027-01-04T09:30:10+08:00'));
      await page.clock.fastForward(60 * 1000);
      await win.locator('.stocks-big-price').filter({ hasText: '3,618.97' }).waitFor();
      assert.equal((await widget.locator('.wst-status').textContent()).trim(), '美股已休市');
      assert.equal(await widget.locator('.wst-row[data-symbol="sse"]').count(), 0);
      assert.equal(ulistCalls.at(-1), '1.000001', 'Only Shanghai refreshes during Shanghai hours');
      const countAtOpen = ulistCalls.length;

      // Advance 4 minutes (< 5 min): no poll yet.
      step = 2;
      await page.clock.fastForward(4 * 60 * 1000);
      await page.waitForTimeout(40);
      assert.equal(ulistCalls.length, countAtOpen);

      // Advance 1 more minute (total 5 min): Shanghai refreshes again!
      await page.clock.fastForward(60 * 1000 + 200);
      await win.locator('.stocks-big-price').filter({ hasText: '3,626.97' }).waitFor();
      assert.equal(ulistCalls.at(-1), '1.000001');

      // Tencent fallback works on manual refresh in the three-index window.
      failEastmoney = true;
      await win.getByRole('button', { name: '刷新行情' }).click();
      await win.locator('.stocks-big-price').filter({ hasText: '3,620.00' }).waitFor();
      await win.locator('.stocks-source-label').filter({ hasText: '腾讯行情' }).waitFor();

      // Test color scheme toggle (红涨绿跌 <-> 绿涨红跌)
      const badge = widget.locator('.wst-row[data-symbol="ndx"] .wst-badge');
      assert.equal(await badge.getAttribute('data-tone'), 'green');
      await win.getByRole('button', { name: '绿涨红跌' }).click();
      assert.equal(await badge.getAttribute('data-tone'), 'red');
      await win.getByRole('button', { name: '红涨绿跌' }).click();
      await page.screenshot({
        path: resolve(checkDir, 'stocks-window-1366.png'),
        animations: 'disabled'
      });
      await win.locator('.tl-close').click();
      await widget.locator('.wst-row[data-symbol="ndx"]').click();
      await title.filter({ hasText: '纳斯达克 100' }).waitFor();
      await win.locator('.tl-close').click();
    }

    assert.deepEqual(errors, []);
    await page.close();
    console.log(`Stocks layout, market-hours 5-min refresh & Tencent fallback OK (${width}px)`);
  }
} finally {
  await browser.close();
}
