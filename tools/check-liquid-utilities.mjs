// Run with node tools/check-liquid-utilities.mjs. No external requests or real mail.
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const site = 'https://site.example';
const sizes = ['1x1', '3x2', '2x1', '4x2', '2x2', '1x2'];
const desktopSizes = ['1x1', '1x2', '2x1', '2x2', '3x1', '3x2', '3x3', '4x2'];
const browser = await chromium.launch({ channel: 'chrome' })
  .catch(() => chromium.launch({ channel: 'msedge' })).catch(() => chromium.launch());

function forecast(temp) {
  const days = Array.from({ length: 6 }, (_, i) => '2026-12-' + (26 + i));
  const hours = days.map((_, i) => days[0] + 'T' + (10 + i) + ':00');
  const temps = days.map((_, i) => temp + i);
  const weather_code = [0, 2, 3, 51, 77, 96];
  return {
    current: { time: hours[0], temperature_2m: temp, apparent_temperature: temp + 3,
      is_day: 1, weather_code: 0, wind_speed_10m: 15 },
    hourly: { time: hours, temperature_2m: temps, weather_code },
    daily: { time: days, temperature_2m_min: temps, temperature_2m_max: temps.map(t => t + 6), weather_code }
  };
}

try {
  for (const width of [1366, 390]) {
    const mobile = width < 760;
    const page = await browser.newPage({
      viewport: { width, height: mobile ? 844 : 930 }, isMobile: mobile, hasTouch: mobile,
      reducedMotion: 'reduce', colorScheme: mobile ? 'light' : 'dark'
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    let calls = 0;
    let response;
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.hostname === 'api.open-meteo.com') {
        calls++;
        return response ? response(route) : route.fulfill({ json: forecast(12 + calls) });
      }
      if (url.origin !== site) return route.abort();
      const file = resolve(root, decodeURIComponent(url.pathname.slice(1)));
      if (!file.startsWith(resolve(root) + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) return route.abort();
      return route.fulfill({ path: file });
    });
    const click = selector => mobile ? page.locator(selector).tap() : page.locator(selector).click();
    const close = app => click('[data-app="' + app + '"] ' + (mobile ? '.win-back' : '.tl-close'));
    const shot = name => page.screenshot({ path: root + 'tools/.check/liquid-' + name + '-' + width + '.png', animations: 'disabled' });
    const button = (scope, name) => page.locator(scope).getByRole('button', { name, exact: true });
    const hold = () => new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('No weather request')), 10000);
      response = route => { clearTimeout(timer); resolve(route); };
    });
    const reading = temp => page.locator('.weather-temp').getByText(temp + '°', { exact: true }).waitFor();

    const startup = hold();
    await page.goto(site + '/tabos-nav/index.html');
    const initialWeather = await startup;
    response = null;
    assert.equal((await page.locator('.widget-weather .ww-city').textContent()).trim(), '厦门');
    assert.doesNotMatch(await page.locator('.widget-weather').textContent(), /示例|°/);
    assert.doesNotMatch(await page.locator('.di-collapsed').textContent(), /示例/);
    await initialWeather.fulfill({ json: forecast(13) });
    await page.locator('.ww-temp').filter({ hasText: '13°' }).waitFor();
    await page.locator('#liquid-boot').waitFor({ state: 'detached' });
    assert.equal(calls, 1);
    // Leave the request pending. A single tap must already show the window.
    const first = hold();
    await click('.ww-temp');
    await page.locator('.weather-app button:disabled').filter({ hasText: '刷新' }).waitFor();
    await reading(13);
    const cities = page.locator('.weather-app .sidebar-nav-btn');
    await cities.first().click();
    assert.equal(calls, 2, 'same-city refreshes must coalesce');
    const second = hold();
    await cities.nth(1).click();
    await (await second).fulfill({ json: forecast(28) });
    await (await first).fulfill({ json: forecast(35) });
    await cities.first().filter({ hasText: '35°' }).waitFor();
    await reading(28);
    await shot('weather');
    response = route => route.fulfill({ json: { current: {} } });
    await click('.weather-summary button');
    await page.locator('.weather-summary button').filter({ hasText: '重试' }).waitFor();
    await reading(28);
    response = null;
    await click('.weather-summary button');
    await reading(17);
    await button('.weather-app', '多日').click();
    await close('weather');
    await click('.ww-forecast-grid.is-daily');
    await reading(18);
    if (!mobile) {
      await click('[data-app="weather"] .tl-min');
      await page.locator('.weather-app').waitFor({ state: 'hidden' });
      await click('[data-dock-app="weather"]');
      await reading(19);
    }
    await close('weather');
    await click('.ww-city');
    await close('weather');

    const setHomePane = pane => page.evaluate(async id => { (await import('./src/store/state.js')).state.homePane = id; }, pane);
    const calculate = async (keys, expected) => {
      for (const key of keys) await page.keyboard.press(key);
      await page.locator('.calculator-readout output').filter({ hasText: expected }).waitFor();
      assert.equal(await page.locator('.calculator-readout output').textContent(), expected);
    };
    await setHomePane('apps');
    await click('[data-item-id="a-calculator"] .app-icon-box');
    await page.locator('.calculator-app').waitFor();
    await calculate('123', '123');
    await calculate(['Backspace', '+', '3', 'Enter'], '15');
    await calculate(['Numpad1', 'Numpad2', 'NumpadDecimal', 'Numpad5', 'NumpadMultiply', 'Numpad4', 'NumpadEnter'], '50');
    await calculate(['Escape', ...'0.1+0.2='], '0.3');
    await calculate(['Delete', ...'8/0', 'Enter'], '错误');
    await calculate('4+5+6=', '15');
    await button('.calculator-keys', '7').click();
    await calculate(['-', '1', 'Enter'], '6');
    await calculate('8%', '0.08');
    await calculate('123456789012345', '123456789012345');
    await page.waitForFunction(() => {
      const el = document.querySelector('.calculator-readout output');
      return el.scrollWidth <= el.clientWidth + 1;
    });
    await calculate(['Escape', ...'42*9', 'Enter'], '378');
    await shot('calculator');
    if (!mobile) {
      // Double-click the empty desktop margin, then restore over the hidden window.
      const layers = ['.top-menubar', '.desktop-workspace', '.calculator-app', '.dock-wrapper'];
      await page.mouse.dblclick(8, 200);
      for (const layer of layers) await page.locator(layer).waitFor({ state: 'hidden' });
      assert.equal(await page.locator('.wallpaper-layer').isVisible(), true);
      await page.keyboard.press('9');
      await page.mouse.click(8, 200, { button: 'right' });
      assert.equal(await page.locator('.context-menu').count(), 0);
      await page.mouse.dblclick(width / 2, 400);
      for (const layer of layers) await page.locator(layer).waitFor();
      assert.equal(await page.locator('.calculator-readout output').textContent(), '378');

      // The open calculator can cover the desktop field on a short screen.
      await page.keyboard.press('Control+k');
      await page.locator('#spotlight-search').waitFor();
      await calculate('47', '378');
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await page.locator('#spotlight-search').waitFor({ state: 'detached' });
      await click('[data-app="calculator"] .tl-min');
      await page.locator('.calculator-app').waitFor({ state: 'hidden' });
      await page.keyboard.press('5');
      await click('[data-dock-app="calculator"]');
      await calculate('8', '8');
    }
    await close('calculator');

    // On an empty profile the address book still needs a working way back.
    await setHomePane('apps');
    await click('[data-item-id="a-phone"] .app-icon-box');
    await button('.phone-home', '查看通讯录').click();
    await page.locator('.phone-home').getByText('暂无联系人').waitFor();
    for (const name of ['最近拨号', '常用收藏', '公益热线', '通讯录', '拨号键盘']) {
      const tab = button('.phone-home .people-tabs', name);
      await tab.click();
      assert.equal(await tab.getAttribute('aria-pressed'), 'true');
    }
    await page.locator('.phone-home .dialer').waitFor();
    await close('phone');
    for (const [app, content] of [['camera', '.camera-viewfinder'], ['photos', '.photo-grid']]) {
      await click('[data-item-id="a-' + app + '"] ' + (mobile ? '.app-icon-box' : '.tile-caption'));
      await page.locator(content).waitFor();
      await close(app);
      assert.equal(await page.evaluate(async () => (await import('./src/store/state.js')).state.homePane), 'apps');
    }
    await setHomePane('widgets');
    const dialog = page.locator('dialog[open]');
    const save = async (name, size) => {
      await dialog.getByPlaceholder('文件夹名称').fill(name);
      const options = dialog.locator('.folder-sizes input');
      assert.deepEqual(await options.evaluateAll(nodes => nodes.map(input => input.value)), name.startsWith('桌面') ? desktopSizes : sizes);
      await click('dialog[open] input[value="' + size + '"]');
      const cells = size.split('x').map(Number).reduce((a, b) => a * b);
      assert.equal(await dialog.locator('.folder-sizes label:has(:checked) rect').count(), cells);
      if (size === '3x2') await shot(name.startsWith('桌面') ? 'new-folder' : 'mail-folder');
      await dialog.locator('.dialog-actions .apple-btn:not(.secondary)').click();
      await dialog.waitFor({ state: 'detached' });
    };
    const checkSpan = async (cell, size) => {
      await cell.waitFor();
      const [w, h] = size.split('x');
      assert.deepEqual(await cell.evaluate(el => [el.style.gridColumn, el.style.gridRow]), ['span ' + w, 'span ' + h]);
    };
    const folder = size => page.locator('.widget-folder[aria-label="桌面' + size + '"]');
    const checkRatio = async (cell, size) => {
      const [w, h] = size.split('x').map(Number);
      const { x, width: cardWidth, height } = await cell.boundingBox();
      assert.ok(cardWidth > 0 && x >= 0 && x + cardWidth <= width, size + ' fits the screen');
      assert.ok(Math.abs(cardWidth - height * w / h) < .5, size + ' preserves the visible aspect ratio');
    };
    const newFolder = async () => {
      if (mobile) await click('.menubar-apple-btn');
      else await button('.menubar-left', '文件').click();
      await page.getByRole('menuitem', { name: /新建文件夹/ }).click();
    };
    for (const size of desktopSizes) {
      await newFolder();
      await save('桌面' + size, size);
      await checkSpan(folder(size).locator('xpath=ancestor::*[contains(@class,"desk-tile")]'), size);
      await checkRatio(folder(size), size);
      await folder(size).locator('.folder-outline').waitFor();
      await click('[title="关闭通知"]');
    }
    await newFolder();
    await dialog.getByPlaceholder('文件夹名称').fill('桌面5x3');
    const customWidth = dialog.getByLabel('文件夹宽度');
    const create = dialog.locator('[type="submit"]');
    for (const invalid of ['0', '1.5', '21', '']) {
      await customWidth.fill(invalid);
      assert.ok(await create.isDisabled());
    }
    await customWidth.fill('5');
    await dialog.getByLabel('文件夹高度').fill('3');
    await create.click();
    await folder('5x3').waitFor();
    await checkRatio(folder('5x3'), '5x3');
    await click('[title="关闭通知"]');
    await folder('5x3').click({ button: 'right' });
    await button('.context-menu', '自定义大小…').click();
    await customWidth.fill('7');
    await dialog.getByRole('button', { name: '完成' }).click();
    await click('[title="关闭通知"]');
    await checkRatio(folder('5x3'), '7x3');
    await folder('1x2').click();
    await click('.folder-add-btn');
    await dialog.getByLabel('网站名称').fill('示例');
    await dialog.getByLabel('网址', { exact: true }).fill('https://example.com');
    await button('.folder-add-form', '添加').click();
    await dialog.locator('.folder-child-item').waitFor();
    await click('[title="关闭文件夹"]');
    await folder('1x2').locator('.folder-mini-icon').waitFor();
    await click('[title="关闭通知"]');
    await shot('desktop-folders');

    const mail = name => button('.mail-app .app-sidebar', name).click();
    const box = size => button('.mail-folder-grid', '归档' + size);
    await click('.classic-grid .app-icon-box[aria-label="邮箱"]');
    await mail('使用示例');
    await page.locator('.mail-reader').waitFor();
    assert.equal(await page.locator('.mail-move').count(), 0);
    await shot('mail-examples');
    await mail('所有文件夹');
    assert.equal(await button('.mail-app', '新建文件夹').count(), 0);

    // Simulate both the original desktop and the revision with date cards at the front.
    const wasEmpty = await page.evaluate(async sizes => {
      const { kvGet, kvSet, storeGetAll, storePut } = await import('./src/store/db.js');
      const { DEFAULT_EMAILS } = await import('./src/data/defaults.js');
      const desktop = await kvGet('pages_v4');
      const home = desktop.pages.find(p => p.id === 'home');
      const dateCard = item => ['w-holidays', 'w-events'].includes(item.id);
      const cards = home.items.filter(dateCard);
      home.items = home.items.filter(item => !dateCard(item));
      desktop.desktopRevision = window.innerWidth < 760 ? 1 : 2;
      if (desktop.desktopRevision === 2) home.items.unshift(...cards);
      await kvSet('pages_v4', desktop);
      const folders = sizes.map(size => {
        const [w, h] = size.split('x').map(Number);
        return { id: 'box-' + size, title: '归档' + size, size, w, h };
      });
      await kvSet('mailbox_v1', { folders, messages: DEFAULT_EMAILS });
      const wasEmpty = !(await storeGetAll('notes')).length;
      const current = ['## 2027 年', '**中秋节**　9月15日（周三）  \n当天放假，共1天。',
        '个人备注', '[国务院办公厅 · 国办发明电〔2026〕10号](https://gaj.wuhan.gov.cn/jmzx/gwyxx/202611/t20261106_2875651.html)　[公历与农历对照表](https://www.hko.gov.hk/tc/gts/time/calendar/pdf/files/2027.pdf)'];
      const old = ['## 2026 年', '**元旦**　1月1日（周四）  \n1月1日至1月3日放假调休，共3天。  \n1月4日（周日）上班。',
        '我的计划', '[国务院办公厅 · 国办发明电〔2025〕7号](https://www.beijing.gov.cn/zhengce/zhengcefagui/202511/t20251104_4258873.html)　[公历与农历对照表](https://www.hko.gov.hk/tc/gts/time/calendar/pdf/files/2026.pdf)'];
      await storePut('notes', { id: 'note-cn-holidays', holidayThrough: 2027, title: '我的假期',
        content: [...current, ...old].join('\n\n') });
      return wasEmpty;
    }, sizes);
    assert.equal(wasEmpty, true);
    await page.clock.install({ time: new Date(2026, 1, 17, 12) });
    await page.reload();
    await page.locator('#liquid-boot').waitFor({ state: 'detached' });
    const widgetOrder = await page.locator('.classic-grid .tile-caption').allTextContents();
    const clockIndex = widgetOrder.indexOf('时钟');
    assert.deepEqual(widgetOrder.slice(clockIndex, clockIndex + 3), ['时钟', '下一个假期', '倒计时']);
    await setHomePane('apps');
    await checkRatio(folder('5x3'), '7x3');
    await setHomePane('widgets');
    // The first calendar window must be usable even if new scripts cannot load.
    const blockApp = route => route.abort();
    await page.route('**/src/apps/*.js', blockApp);
    await click('.widget-calendar .wcal-day');
    await page.locator('.calendar-app .cal-ym-heading').filter({ hasText: '2026年2月' }).waitFor();
    await page.unroute('**/src/apps/*.js', blockApp);
    assert.equal(await page.locator('.widget-calendar [data-holiday], .cal-corner-badge, .cal-legend, .cal-holiday-banner').count(), 0);
    assert.deepEqual(await page.locator('.cal-year-switch button').allTextContents(), ['2027']);
    await shot('calendar');
    await page.locator('.cal-holiday-nav').filter({ hasText: '春节' }).click();
    await page.locator('.cal-holiday-banner').filter({ hasText: '春节' }).waitFor();
    await page.locator('.cal-legend').waitFor();
    await close('calendar');
    await setHomePane('apps');
    await click('[data-item-id="a-notes"] .app-icon-box');
    await page.locator('.notes-app').waitFor();
    assert.equal(await page.getByLabel('笔记内容').inputValue(), '个人备注\n\n我的计划');
    assert.equal(await page.getByLabel('笔记标题').inputValue(), '我的假期');
    const saved = await page.evaluate(async () => {
      const { storeGetAll } = await import('./src/store/db.js');
      const [note] = await storeGetAll('notes');
      return note;
    });
    assert.equal(saved.content, '个人备注\n\n我的计划');
    assert.equal(saved.holidayThrough, undefined);
    await close('notes');

    await page.clock.setSystemTime(new Date(2026, 11, 27, 12));
    await page.reload();
    await page.locator('#liquid-boot').waitFor({ state: 'detached' });
    await page.locator('.widget-holidays').waitFor();
    assert.deepEqual(await page.locator('.widget-holidays time').allTextContents(), ['01/01', '02/05', '04/03']);
    assert.deepEqual(await page.locator('.widget-holidays b').allTextContents(), ['5', '40', '97']);
    assert.deepEqual(await page.locator('.widget-events strong').allTextContents(), ['高级面审通知', '线下高级面审']);
    assert.deepEqual(await page.locator('.widget-events b').allTextContents(), ['262', '338']);
    assert(await page.locator('.widget-calendar .wcal-left').evaluate(el => {
      const left = node => node.getBoundingClientRect().x;
      const base = left(el.querySelector('.wcal-ym'));
      return ['.wcal-weekday', '.wcal-day', '.wcal-lunar', '.wcal-shortcuts'].every(selector =>
        Math.abs(base - left(el.querySelector(selector))) < 1);
    }), 'Left-align the day summary and shortcuts in the calendar column');
    assert(await page.locator('.classic-grid .tile-caption').evaluateAll(labels =>
      labels.length && labels.every(label => Number(getComputedStyle(label).fontWeight) >= 700)));

    // A timer takes the first slot, then shares the island with the daily cards.
    await page.clock.pauseAt(new Date(2026, 11, 27, 12, 1));
    await page.evaluate(async () => {
      const { state } = await import('./src/store/state.js');
      Object.assign(state.timer, { running: true, remainSec: 90 });
    });
    const pill = page.locator('.di-collapsed');
    assert.match(await pill.textContent(), /计时器1:30/);
    for (const expected of [/晴 \d+°/, /高级面审通知还剩 262 天/, /线下高级面审还剩 338 天/, /12月27日 周日/, /本周倒计时/, /计时器1:00/]) {
      await page.clock.runFor(5000);
      assert.match(await pill.textContent(), expected);
    }
    await page.clock.resume();
    await click('.di-collapsed');
    await button('.di-activity-row', '结束').click();
    await click('.di-overview [title="收起"]');
    const widgetCovers = async () => {
      await page.locator('.widget-events').scrollIntoViewIfNeeded();
      return page.locator('.widget-events img').evaluateAll(images =>
        Promise.all(images.map(async img => { await img.decode(); return img.currentSrc; })));
    };
    const studyCover = site + '/assets/ui/widgets/events-study.webp';
    assert.deepEqual(await widgetCovers(), [studyCover]);
    for (const [widget, file] of [['countdown', 'countdown-forest'], ['holidays', 'holidays-orbit']]) {
      const image = page.locator('.widget-' + widget + ' .widget-landscape');
      await image.scrollIntoViewIfNeeded();
      assert.equal(await image.evaluate(async img => { await img.decode(); return img.currentSrc; }),
        site + '/assets/ui/widgets/' + file + '.webp');
    }
    await click('.widget-events .date-widget-row:last-child');
    const eventEditor = page.locator('.event-editor');
    const eventAction = name => button('.event-editor', name).click();
    const previewCover = () => eventEditor.locator('.event-preview img').evaluate(async img => {
      await img.decode();
      return img.currentSrc;
    });
    await eventEditor.waitFor();
    assert(await eventEditor.evaluate(el => el.scrollWidth <= el.clientWidth));
    if (!mobile) {
      assert.equal(await page.locator('.app-window[data-app="events"] .win-traffic-lights .tl-btn').count(), 3);
    }
    await shot('events');
    assert.equal(await previewCover(), studyCover);
    assert.equal(await button('.event-editor', '挑灯夜读').getAttribute('aria-pressed'), 'true');
    await eventAction('晨曦');
    const newCover = await previewCover();
    assert.notEqual(newCover, studyCover);
    await button('.event-editor', '添加倒计时').click();
    assert(await button('.event-editor', '保存').isDisabled());
    await eventEditor.getByLabel('事件名称 3').fill('测试');
    await eventEditor.getByLabel('目标日期 3').fill('2026-12-27');
    await eventAction('每月');
    await eventEditor.getByLabel('备注').fill('会议室');
    await eventAction('湖畔');
    const savedCovers = [studyCover, newCover, await previewCover()];
    await eventAction('保存');
    await page.locator('.widget-events .date-widget-today').filter({ hasText: '今天' }).waitFor();
    assert.deepEqual(await widgetCovers(), savedCovers);
    await click('.widget-events .date-widget-row:last-child');
    assert.equal(await eventEditor.getByLabel('备注').inputValue(), '会议室');
    assert.equal(await button('.event-editor', '每月').getAttribute('aria-pressed'), 'true');
    await eventAction('上移');
    assert.equal(await eventEditor.getByLabel('事件名称 2').inputValue(), '测试');
    assert.equal(await previewCover(), savedCovers[2]);
    await eventEditor.getByRole('switch', { name: '指定时间' }).click();
    await eventEditor.getByLabel('目标时间').fill('16:00');
    assert.match(await eventEditor.locator('.event-number b').textContent(), /^0[34]:\d\d:\d\d$/);
    await eventAction('删除倒计时');
    await button('.confirm-dialog', '删除').click();
    assert.equal(await eventEditor.locator('.event-list button').count(), 2);
    await eventAction('星空');
    await eventAction('取消');
    assert.equal(await page.locator('.widget-events strong').last().textContent(), '测试');
    assert.deepEqual(await widgetCovers(), savedCovers);

    await setHomePane('apps');
    await click('.classic-grid .app-icon-box[aria-label="邮箱"]');
    await mail('所有文件夹');
    for (const size of sizes) await checkSpan(box(size), size);
    assert.equal(await button('.mail-app', '新建文件夹').count(), 0);
    await shot('mail-folders');
    await mail('使用示例');
    const subject = await page.locator('.mail-reader h3').innerText();
    await page.getByLabel('移动邮件', { exact: true }).selectOption({ label: '归档4x2' });
    await mail('所有文件夹');
    await box('4x2').filter({ hasText: '1 封' }).click();
    assert.equal(await page.locator('.mail-reader h3').innerText(), subject);
    await shot('mail-reader');
    await page.reload();
    await page.locator('#liquid-boot').waitFor({ state: 'detached' });
    await setHomePane('apps');
    await folder('1x2').locator('.folder-mini-icon').waitFor();
    await checkRatio(folder('5x3'), '7x3');
    await setHomePane('widgets');
    await page.locator('.widget-events strong').filter({ hasText: '测试' }).waitFor();
    assert.deepEqual(await widgetCovers(), savedCovers);
    await click('.widget-events .date-widget-row:last-child');
    assert.equal(await eventEditor.getByLabel('备注').inputValue(), '会议室');
    assert.equal(await button('.event-editor', '湖畔').getAttribute('aria-pressed'), 'true');
    await eventAction('取消');
    await setHomePane('apps');
    await click('.classic-grid .app-icon-box[aria-label="邮箱"]');
    await mail('所有文件夹');
    for (const size of sizes) await checkSpan(box(size), size);
    await box('4x2').click();
    assert.equal(await page.locator('.mail-reader h3').innerText(), subject);
    await button('.mail-folder-bar', '编辑文件夹').click();
    await save('归档4x2', '1x1');
    await checkSpan(box('4x2'), '1x1');
    await box('4x2').click();
    await button('.mail-folder-bar', '删除文件夹').click();
    await button('.confirm-dialog', '删除').click();
    await mail('使用示例');
    assert.equal(await page.locator('.mail-reader h3').innerText(), subject);
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Liquid weather, calculator, holidays and folders OK, width ' + width);
  }
} finally {
  await browser.close();
}
