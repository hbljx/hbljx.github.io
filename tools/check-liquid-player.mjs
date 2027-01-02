// Browser regression for the liquid player and header. No external requests.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const site = new URL(process.argv[2] || readFileSync(new URL('.serve-url', import.meta.url), 'utf8').trim());
const args = ['--mute-audio'];
const browser = await chromium.launch({ channel: 'chrome', args })
  .catch(() => chromium.launch({ channel: 'msedge', args })).catch(() => chromium.launch({ args }));
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
async function check(page, width) {
  const errors = [];
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
  await page.addInitScript(() => {
    window.Audio = new Proxy(Audio, {
      construct(target, args) { return window.playerAudio = new target(...args); }
    });
  });
  await page.goto(new URL('tabos-nav/index.html', site).href);
  await page.locator('[data-pane="widgets"] .classic-grid').waitFor();
  if (width > 700) {
    const menu = page.locator('.context-menu');
    for (const selector of ['.top-menubar', '.menubar-app-name', '.hero-clock-time', '.hero-clock-lunar', '.search-engine-toggle']) {
      // The center of the header is the island's own context-menu target.
      const position = selector === '.top-menubar' ? { x: 420, y: 14 } : undefined;
      await page.locator(selector).first().click({ button: 'right', position });
      await button(menu, '打开访达').waitFor();
      assert(await button(menu, '显示与网格…').isVisible());
      await page.keyboard.press('Escape');
      await menu.waitFor({ state: 'hidden' });
    }
    await page.locator('#tabos-hero-search-input').click({ button: 'right' });
    assert(!await menu.isVisible());
    await page.keyboard.press('Escape');
  }
  const widget = page.locator('.widget-music');
  const app = page.locator('.music-app');
  const player = app.locator('.music-player');
  const library = app.locator('.music-library');
  const title = () => player.locator('.media-title').textContent();
  const mode = button(player, '播放模式');
  const island = page.locator('.di-collapsed .lyric-strip');
  const setPosition = async (scope, name) => {
    const trigger = button(scope, '桌面歌词');
    await trigger.click();
    const menu = page.getByRole('menu', { name: '桌面歌词位置' });
    await menu.getByRole('menuitemradio', { name, exact: true }).click();
    assert.equal(await trigger.getAttribute('aria-description'), name);
  };
  const order = page.getByRole('menu', { name: '播放顺序' });
  const selectMode = async (name, trigger = mode) => {
    await trigger.click();
    await order.getByRole('menuitemradio', { name, exact: true }).click();
    assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
    assert.equal(await trigger.getAttribute('aria-description'), name);
  };
  const playing = () => page.waitForFunction(() => window.playerAudio && !playerAudio.paused && playerAudio.currentTime > 0);
  const finish = () => page.evaluate(() => { playerAudio.currentTime = playerAudio.duration - .2; });
  const menu = page.locator('.context-menu');
  await button(widget, '降低音量').click();
  assert.equal(await widget.locator('.wm-volume').innerText(), '75%');
  await button(widget, '增加音量').click();
  assert.equal(await widget.locator('.wm-volume').innerText(), '80%');
  await widget.locator('.wm-title').click({button:'right'});
  await button(menu, '下一首').waitFor();
  await button(menu, '上一首').waitFor();
  await button(menu, '播放').click();
  await playing();
  await island.waitFor();
  assert.equal(await page.locator('.desktop-lyrics').count(), 0);
  const overview = page.locator('.di-overview');
  const controls = overview.getByRole('group', { name: '音乐播放控制' });
  const currentTitle = () => widget.locator('.wm-title').innerText();
  const firstSong = await currentTitle();
  await island.click();
  await button(controls, '暂停').click();
  assert(await page.evaluate(() => playerAudio.paused));
  await button(overview, '收起').click();
  await page.locator('.di-collapsed').click();
  await button(controls, '播放').click();
  await playing();
  await button(controls, '下一首').click();
  await playing();
  assert.notEqual(await currentTitle(), firstSong);
  await button(controls, '上一首').click();
  await playing();
  assert.equal(await currentTitle(), firstSong);
  assert(await overview.evaluate(el => el.scrollWidth <= el.clientWidth));
  await button(overview, '收起').click();
  await setPosition(widget, '底部横排');
  await page.locator('.desktop-lyrics[data-position="bottom"]').waitFor();
  await setPosition(widget, '顶部灵动岛');
  await widget.locator('.wm-title').click({button:'right'});
  await button(menu, '暂停').click();
  assert(!await menu.isVisible());
  const widgetMode = button(widget, '播放模式');
  await widgetMode.click();
  assert.deepEqual(await order.getByRole('menuitemradio').allInnerTexts(),
    ['顺序播放', '列表循环', '单曲循环', '随机播放', '随机循环', '自动连播']);
  assert.equal(await order.getByRole('menuitemradio', { checked: true }).innerText(), '顺序播放');
  await page.keyboard.press('End');
  assert.equal(await order.locator(':focus').innerText(), '自动连播');
  await page.keyboard.press('Escape');
  await order.waitFor({ state: 'hidden' });
  assert(await widgetMode.evaluate(el => document.activeElement === el));
  await selectMode('随机循环', widgetMode);
  await selectMode('自动连播', widgetMode);
  await selectMode('单曲循环', widgetMode);
  assert(!await app.isVisible());
  await button(widget, '打开音乐播放器').click();
  await library.locator('.music-track').first().waitFor();
  const titles = await library.locator('.media-title').allTextContents();
  assert(titles.length >= 3);
  assert.equal(await mode.getAttribute('aria-description'), '单曲循环');
  await button(player, '播放').click();
  await playing();
  await finish();
  await page.waitForFunction(() => !playerAudio.paused && playerAudio.currentTime < 2);
  assert.equal(await title(), titles[0]);
  await button(player, '下一首').click();
  assert.equal(await title(), titles[1]);
  await selectMode('顺序播放');
  await playing();
  await finish();
  await player.getByText(titles[2], { exact: true }).waitFor();
  await library.locator('.track-select').last().click();
  await playing();
  await finish();
  await button(player, '播放').waitFor();
  assert.equal(await title(), titles.at(-1));
  await selectMode('列表循环');
  await button(player, '播放').click();
  await playing();
  await finish();
  await player.getByText(titles[0], { exact: true }).waitFor();

  await selectMode('随机播放');
  const played = [await title()];
  for (let i = 1; i < titles.length; i++) {
    await button(player, '下一首').click();
    played.push(await title());
  }
  assert.equal(new Set(played).size, titles.length);
  await button(player, '上一首').click();
  assert.equal(await title(), played.at(-2));
  await button(player, '暂停').click();
  await selectMode('顺序播放');
  console.log('PASS header, repeat one/all, sequential stop, shuffle and previous', width);

  await button(library, '播放全部').click();
  await playing();
  await button(player, '暂停').click();
  assert.equal(await island.count(), 0);
  await library.locator('.track-more').last().click();
  await button(library, '下一首播放').click();
  await button(player, '待播清单').click();
  const queue = app.locator('.music-queue');
  const pending = queue.locator('.media-title');
  assert.equal(await pending.first().textContent(), titles.at(-1));
  await button(queue, '下移').first().click();
  assert.equal(await pending.nth(1).textContent(), titles.at(-1));
  await button(queue, '移出待播清单').first().click();
  assert.equal(await pending.first().textContent(), titles.at(-1));
  await button(queue, '清空待播清单').click();
  assert.equal(await pending.count(), 0);
  await button(app, '我的歌单').click();
  await button(library, '新建歌单').click();
  await app.getByLabel('歌单名称').fill('音乐测试');
  await button(app, '创建').click();
  await library.locator('.track-select').first().click();
  await library.locator('.track-select').last().click();
  await button(library, '完成').click();
  assert.equal(await library.locator('.track-select').count(), 2);
  await button(library, '播放全部').click();
  await playing();
  await button(player, '下一首').click();
  assert.equal(await title(), titles.at(-1));
  // History records successful playback, not a selection cancelled during loading.
  await playing();
  await button(player, '暂停').click();
  await player.locator('.track-like').click();
  await button(app, '最近播放').click();
  assert.equal(await library.locator('.media-title').first().textContent(), titles.at(-1));
  console.log('PASS queue editing, playlists and history', width);

  await button(player, '完整歌词').click();
  await app.locator('.music-full-lyrics input[type=file]').setInputFiles({
    name: 'lines.lrc', mimeType: 'text/plain', buffer: Buffer.from('[00:00.00]First line\n[00:08.00]Second line')
  });
  await app.locator('.music-lyric-line').filter({ hasText: 'Second line' }).click();
  assert.equal(await page.evaluate(() => playerAudio.currentTime), 8);
  await button(player, '播放').click();
  await playing();
  await island.getByText('Second line', { exact: true }).waitFor();
  await app.locator('.music-lyric-line').filter({ hasText: 'First line' }).click();
  await island.getByText('First line', { exact: true }).waitFor();
  await app.locator('.music-lyric-line').filter({ hasText: 'Second line' }).click();
  await island.getByText('Second line', { exact: true }).waitFor();
  for (const [position, name] of [['left','左侧竖排'], ['right','右侧竖排'], ['bottom','底部横排']]) {
    await setPosition(player, name);
    const strip = page.locator('.desktop-lyrics[data-position="' + position + '"] .lyric-strip');
    assert.equal(await strip.innerText(), 'Second line');
    assert.equal(await strip.evaluate(el => getComputedStyle(el).writingMode), position === 'bottom' ? 'horizontal-tb' : 'vertical-rl');
    assert.equal(await island.count(), 0);
  }
  await page.getByTitle('关闭桌面歌词').click();
  assert.equal(await page.locator('.lyric-strip').count(), 0);
  await setPosition(player, '顶部灵动岛');
  await button(player, '暂停').click();
  await button(player, '播放选项').click();
  const options = app.locator('.music-options');
  await options.getByLabel('播放速度').selectOption('1.25');
  assert.equal(await page.evaluate(() => playerAudio.playbackRate), 1.25);
  await options.getByRole('switch', { name: '均衡器' }).click();
  await options.getByLabel('均衡器预设').selectOption('人声突出');
  assert.equal(await options.getByLabel('中音', { exact: true }).inputValue(), '4');
  await button(options, '本曲结束').click();
  await selectMode('单曲循环');
  await button(player, '播放').click();
  await playing();
  await finish();
  await button(player, '播放').waitFor();
  await button(options, '开始定时').click();
  await button(options, '取消定时').click();
  assert.equal(await button(player, '迷你播放器').count(), 0);
  await button(app, '在线找歌').click();
  const platforms = app.getByRole('group', { name: '音乐平台' }).getByRole('button');
  assert.deepEqual(await platforms.allInnerTexts(), ['QQ 音乐', '酷狗音乐', '网易云音乐', 'Audius']);
  await button(player, '上一首').click();
  await playing();
  await setPosition(player, '右侧竖排');
  await page.locator('.desktop-lyrics[data-position="right"]').waitFor();
  await button(player, '暂停').click();
  assert.equal(await title(), titles[0]);
  await page.waitForTimeout(350);
  await page.reload();
  assert.equal(await button(widget, '桌面歌词').getAttribute('aria-description'), '右侧竖排');
  await button(widget, '打开音乐播放器').click();
  await library.locator('.music-track').first().waitFor();
  assert.equal(await mode.getAttribute('aria-description'), '单曲循环');
  assert(await button(player, '播放').isVisible());
  await button(app, '我的歌单').click();
  assert.equal(await library.locator('.track-select').count(), 2);
  await button(app, '我喜欢').click();
  assert.equal(await library.locator('.media-title').first().textContent(), titles.at(-1));
  assert(await app.locator('.app-main-pane').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  assert.deepEqual(errors, []);
  console.log('PASS lyrics, EQ, timer, music platforms, persistence and layout', width);
}
try {
  for (const width of [1280, 360]) {
    const page = await browser.newPage({ viewport: { width, height: 820 }, reducedMotion: 'reduce', hasTouch: width < 500 });
    await check(page, width);
    await page.close();
  }
} finally {
  await browser.close();
}
