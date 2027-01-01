// Offline browser regression. Run with node tools/check-liquid-studio.mjs.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const site = 'https://site.example';
const api = 'https://models.example';
const token = 'studio-test-key-not-for-storage';
const png = readFileSync(resolve(root, 'assets/ui/star.png'));
const models = ['test-chat', 'test-image', 'test-edit', 'test-video'];

// Use a tiny, playable fixture so the test also exercises the video element
// and blob URL restoration, without needing a provider or a local encoder.
async function videoFixture(page) {
  const bytes = await page.evaluate(async () => {
    const image = new Image();
    image.src = '/assets/ui/star.png';
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const stream = canvas.captureStream(10);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const result = new Promise(resolve => { recorder.ondataavailable = e => resolve(e.data); });
    recorder.start();
    canvas.getContext('2d').drawImage(image, 0, 0, 32, 32);
    await new Promise(resolve => setTimeout(resolve, 350));
    recorder.stop();
    stream.getTracks().forEach(track => track.stop());
    return Array.from(new Uint8Array(await (await result).arrayBuffer()));
  });
  assert(bytes.length);
  return Buffer.from(bytes);
}

const browser = await chromium.launch({ channel: 'chrome' })
  .catch(() => chromium.launch({ channel: 'msedge' })).catch(() => chromium.launch());
try {
  for (const width of [1340, 390]) {
    const mobile = width < 760;
    const context = await browser.newContext({
      viewport: { width, height: 844 }, isMobile: mobile, hasTouch: mobile,
      reducedMotion: 'reduce', colorScheme: mobile ? 'light' : 'dark', serviceWorkers: 'block'
    });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const errors = [], requests = [], chat = [];
    let clip, imageRequest, editRequest, videoRequest;
    page.on('pageerror', error => errors.push(error.message));
    await context.route('**/*', async route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin === site) {
        const path = resolve(root, decodeURIComponent(url.pathname.slice(1)));
        if (!path.startsWith(resolve(root) + sep) || !statSync(path, { throwIfNoEntry: false })?.isFile()) return route.abort();
        return route.fulfill({ path });
      }
      if (url.origin !== api) return route.abort();
      const headers = { 'Access-Control-Allow-Origin': site, 'Access-Control-Allow-Headers': 'authorization, content-type' };
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      const json = data => route.fulfill({ json: data, headers });
      requests.push(url.pathname);
      if (req.headers().authorization !== 'Bearer ' + token) {
        errors.push('Unexpected or missing API credentials');
        return route.fulfill({ status: 401, headers, json: {} });
      }
      switch (url.pathname) {
        case '/v1/models':
          return json({ data: models.map(id => ({ id })) });
        case '/v1/chat/completions': {
          const body = req.postDataJSON();
          chat.push(body);
          const task = body.messages.at(-1).content;
          const content = task.includes('择优整合') ? '整合完成的主视觉' : task.includes('两种有区别') ? '策划方案'
            : task.includes('画面方案') ? '设计方案' : '以金色星星为主体';
          return json({ choices: [{ message: { content } }] });
        }
        case '/v1/images/generations':
          imageRequest = req.postDataJSON();
          return json({ data: Array(imageRequest.n).fill({ b64_json: png.toString('base64') }) });
        case '/v1/images/edits':
          editRequest = req.postDataBuffer();
          return json({ data: [{ b64_json: png.toString('base64') }] });
        case '/v1/videos':
          videoRequest = req.postDataBuffer();
          return json({ id: 'demo', status: 'queued', progress: 12 });
        case '/v1/videos/demo':
          return json({ id: 'demo', status: 'completed' });
        case '/v1/videos/demo/content':
          return route.fulfill({ contentType: 'video/webm', body: clip, headers });
        default:
          errors.push('Unexpected route ' + url.pathname);
          return route.abort();
      }
    });
    const app = page.locator('.studio-app');
    const settings = page.locator('dialog.studio-settings');
    const button = (scope, name) => scope.getByRole('button', { name, exact: true });
    const mode = label => button(app.getByRole('group', { name: '创作模式' }), label).click();
    const input = app.getByLabel('创作指令');
    const submit = async prompt => {
      await input.fill(prompt);
      await app.locator('.studio-input button[type=submit]').click();
    };
    const open = async () => {
      await page.locator('#liquid-boot').waitFor({ state: 'detached' });
      await page.evaluate(async () => { (await import('./src/store/state.js')).state.homePane = 'apps'; });
      await page.locator('.classic-grid .app-icon-box[aria-label="AI 助手"]').click();
      await app.waitFor();
    };
    const mediaReady = expected => page.waitForFunction(count => {
      const video = document.querySelector('.studio-node video');
      const images = [...document.querySelectorAll('.studio-node img')];
      return video?.videoWidth === 32 && images.length === count && images.every(img => img.naturalWidth);
    }, expected);

    await page.goto(site + '/tabos-nav/index.html');
    await open();
    clip = await videoFixture(page);
    await app.getByText('连接模型，开始创作').click();
    await settings.getByLabel('服务渠道').selectOption('newapi');
    await settings.getByLabel('接口地址').fill(api + '/v1/');
    await settings.getByLabel('API 密钥').fill(token);
    await button(settings, '获取模型').click();
    await settings.getByRole('status').filter({ hasText: '4 个模型' }).waitFor();
    for (const [index, label] of ['对话模型', '图片模型', '编辑模型', '视频模型'].entries()) {
      await settings.getByLabel(label, { exact: true }).fill(models[index]);
    }
    await button(settings, '完成').click();
    await submit('帮我构思');
    await app.locator('.chat-bubble').filter({ hasText: '以金色星星为主体' }).waitFor();
    assert.equal(chat[0].model, models[0]);
    await app.locator('.chat-message:not(.outgoing)').getByText('添加到画布').click();
    await mode('图片');
    const imageTrigger = button(app, '图像设置');
    assert.match(await imageTrigger.innerText(), /图像设置/);
    await imageTrigger.click();
    const imgPanel = app.getByRole('dialog', { name: '图像设置' });
    await imgPanel.waitFor();
    const option = (group, label) => button(imgPanel.getByRole('group', { name: group }), label);
    const w = imgPanel.getByLabel('宽度 W'), h = imgPanel.getByLabel('高度 H');
    const align = imgPanel.getByRole('switch', { name: '16 倍数对齐' });
    assert.deepEqual(await imgPanel.getByRole('group', { name: '质量' }).locator('button').allTextContents(),
      ['自动', '低', '中', '高', '极高', '最高']);
    assert.deepEqual(await imgPanel.getByRole('group', { name: '分辨率' }).locator('button').allTextContents(),
      ['1K', '2K', '4K', '自动']);
    assert.deepEqual(await imgPanel.getByRole('group', { name: '宽高比' }).locator('button').evaluateAll(btns =>
      btns.map(b => b.textContent.trim())), ['1:1', '2:3', '3:2', '4:3', '3:4', '16:9', '9:16', '21:9', '9:21', '自动']);
    assert.deepEqual(await imgPanel.getByRole('group', { name: '生成张数' }).locator('button').allTextContents(),
      ['1 张', '2 张', '3 张', '4 张', '5 张', '6 张']);
    await option('分辨率', '2K').click();
    await option('宽高比', '16:9').click();
    assert.equal(await w.inputValue(), '2048');
    assert.equal(await h.inputValue(), '1152');
    await button(imgPanel, '交换宽高').click();
    assert.equal(await option('宽高比', '9:16').getAttribute('aria-pressed'), 'true');
    assert.equal(await w.inputValue(), '1152');
    assert.equal(await h.inputValue(), '2048');
    await option('分辨率', '自动').click();
    assert.equal(await w.inputValue(), '');
    assert.equal(await h.inputValue(), '');
    await button(imgPanel, '交换宽高').click();
    await w.fill('1530');
    await w.press('Enter');
    assert.equal(await w.inputValue(), '1536');
    assert.equal(await h.inputValue(), '864');
    await align.press('ArrowLeft');
    await w.fill('1001');
    await w.blur();
    assert.equal(await w.inputValue(), '1001');
    assert.equal(await imgPanel.locator('.img-ratio-tile.active').count(), 0);
    await align.press('ArrowRight');
    assert.equal(await w.inputValue(), '1008');
    await option('宽高比', '自动').click();
    assert.equal(await w.inputValue(), '');
    await h.fill('1025');
    await h.blur();
    assert.equal(await h.inputValue(), '1040');
    await button(imgPanel, '恢复默认').click();
    assert.equal(await w.inputValue(), '1024');
    assert.equal(await h.inputValue(), '1024');
    await option('质量', '高').click();
    await option('宽高比', '3:2').click();
    await imgPanel.getByRole('switch', { name: '透明背景' }).click();
    await imgPanel.getByRole('button', { name: '关闭图像设置' }).click();
    await submit('柔和光线');
    await app.locator('.studio-node.selected img').waitFor();
    assert.deepEqual(imageRequest, {
      model: models[1], prompt: '以金色星星为主体\n\n柔和光线', n: 1,
      size: '1536x1024', quality: 'high', background: 'transparent'
    });
    await imageTrigger.click();
    await option('生成张数', '2 张').click();
    await page.keyboard.press('Escape');
    await imgPanel.waitFor({ state: 'hidden' });
    await submit('调整背景');
    await app.locator('.studio-node[aria-label="参考图编辑"] img').waitFor();
    assert(editRequest.includes(png));
    assert(editRequest.includes('name="image"'));
    assert(editRequest.includes(models[2]));
    assert(editRequest.includes('name="n"\r\n\r\n2'));
    assert(editRequest.includes('name="background"\r\n\r\ntransparent'));
    await app.getByRole('alert').filter({ hasText: '只返回了 1 张' }).waitFor();
    assert.equal(requests.filter(path => path === '/v1/images/edits').length, 1);
    await button(app.getByRole('alert'), '关闭').click();
    await mode('视频');
    await app.getByLabel('视频时长').selectOption('8');
    await submit('镜头慢慢拉远');
    await mediaReady(2);
    assert(videoRequest.includes('name="input_reference"'));
    assert(videoRequest.includes(png));
    assert(videoRequest.includes(models[3]));
    assert(videoRequest.includes('name="seconds"\r\n\r\n8'));
    assert.deepEqual(requests.slice(-3), ['/v1/videos', '/v1/videos/demo', '/v1/videos/demo/content']);

    await app.getByTitle('取消引用').click();
    await mode('协作');
    await submit('创作一张海报');
    await button(page.locator('.confirm-dialog'), '开始').click();
    await app.locator('.studio-node[aria-label="创作总监"]').filter({ hasText: '整合完成的主视觉' }).waitFor();
    assert.equal(chat.length, 4);
    for (const body of chat.slice(1, 3)) assert(body.messages.at(-1).content.includes('创作一张海报'));
    assert(chat[3].messages.at(-1).content.includes('策划方案'));
    assert(chat[3].messages.at(-1).content.includes('设计方案'));
    assert.equal(await app.locator('.studio-node').count(), 8);
    assert.equal(await app.locator('.studio-edges path').count(), 7);
    await input.fill('留白，暖光');
    await app.getByTitle('存入提示词库').click();
    await settings.getByLabel('名称').fill('收藏的提示词');
    await button(settings, '完成').click();
    await app.getByText('收藏的提示词').waitFor();
    const saved = await page.evaluate(async () => {
      const { kvGet } = await import('/tabos-nav/src/store/db.js');
      const deadline = performance.now() + 5000;
      do {
        const studio = await kvGet('studio_v1');
        if (studio?.prompts.length) return JSON.stringify([await kvGet('settings_v2'), studio, localStorage, sessionStorage]);
        await new Promise(resolve => setTimeout(resolve, 50));
      } while (performance.now() < deadline);
      throw new Error('The new prompt was never persisted');
    });
    assert(!saved.includes(token));
    await app.locator('.app-sidebar').getByText('无限画布').click();
    await mode('图片');
    if (await app.getByTitle('取消引用').isVisible()) await app.getByTitle('取消引用').click();
    await imageTrigger.click();
    await option('质量', '最高').click();
    await option('分辨率', '4K').click();
    await option('宽高比', '21:9').click();
    await option('生成张数', '6 张').click();
    await button(imgPanel, '关闭图像设置').click();
    await submit('全景海岸');
    await app.locator('.studio-node[aria-label="生成图片 6"] img').waitFor();
    assert.deepEqual(imageRequest, {
      model: models[1], prompt: '全景海岸', n: 6, size: '3840x1648', quality: 'max', background: 'transparent'
    });
    const layout = await app.locator('.studio-node[aria-label^="生成图片 "]').evaluateAll(cards =>
      cards.map(card => card.getBoundingClientRect()).map(({ x, y }) => [Math.round(x), Math.round(y)]));
    assert.equal(layout.length, 6);
    assert.equal(new Set(layout.map(([x]) => x)).size, mobile ? 2 : 3);
    assert.equal(new Set(layout.map(([, y]) => y)).size, mobile ? 3 : 2);
    const count = requests.length;
    await page.reload();
    await open();
    await app.locator('.chat-bubble').filter({ hasText: '以金色星星为主体' }).waitFor();
    await app.locator('.app-sidebar').getByText('无限画布').click();
    await mediaReady(8);
    assert.equal(await app.locator('.studio-edges path').count(), 7);
    await mode('图片');
    assert.match(await imageTrigger.getAttribute('title'), /4K.*21:9.*最高.*透明.*6 张/);
    await app.locator('.app-sidebar').getByText('素材库').click();
    assert.equal(await app.locator('.studio-asset-card').count(), 9);
    await app.locator('.app-sidebar').getByText('提示词库').click();
    await app.locator('.studio-asset-card').filter({ hasText: '收藏的提示词' }).getByText('使用提示词').click();
    assert.equal(await input.inputValue(), '留白，暖光');
    await mode('对话');
    await submit('请继续');
    await settings.waitFor();
    assert.equal(await settings.getByLabel('API 密钥').inputValue(), '');
    assert.equal(await settings.getByLabel('接口地址').inputValue(), api + '/v1');
    assert.equal(requests.length, count, 'No requests before the user supplies a new key');
    await button(settings, '取消').click();
    // Reload immediately after confirming an edit. No artificial persistence delay.
    await app.getByTitle('重新命名画布').click();
    await settings.getByLabel('名称').fill('已重命名的画布');
    await button(settings, '完成').click();
    await page.reload();
    await open();
    assert.equal(await app.locator('.studio-project-name span').textContent(), '已重命名的画布');
    assert.deepEqual(errors, []);
    await context.close();
    console.log('Liquid Studio offline workflows OK, width ' + width);
  }
} finally {
  await browser.close();
}
