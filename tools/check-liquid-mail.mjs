// Run with node tools/check-liquid-mail.mjs. No browser navigation to mail apps,
// no live providers, and no SMTP helper, Google account, or external calls.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const site = 'https://site.example';
const clientId = '1111-test.apps.googleusercontent.com';
const token = 'TEST_TOKEN';
const pairingCode = 'a'.repeat(32);
const draft = {
  to: 'friend+test@example.org',
  subject: '你好，世界 & 100% + # ?',
  body: '测试草稿 🌏\n正文 &cc=other@example.org ? # + %'
};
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
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const remoteActions = [];
    const sends = { gmail: [], smtp: [] };
    await context.addInitScript(() => {
      window.open = (url, target, features) => { window.handoff = { url, target, features }; };
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.copied = text; } } });
    });
    await context.route('**/*', async route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin === site) {
        const file = resolve(root, decodeURIComponent(url.pathname.slice(1)));
        if (!file.startsWith(resolve(root) + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) return route.abort();
        if (url.pathname.endsWith('/MailCompose.js')) {
          // mailto: is dispatched outside the browser transport. Replace just the
          // native invocation in this test response to avoid opening a real mail app.
          const source = readFileSync(file, 'utf8');
          const body = source.replace('window.location.href = url;', 'window.handoff = { url };');
          assert.notEqual(body, source);
          return route.fulfill({ contentType: 'text/javascript', body });
        }
        if (url.pathname === '/home.config.js') {
          const body = readFileSync(file, 'utf8').replace(/gmailClientId:\s*['"][^'"]*['"],?/, '')
            .replace('export default {', 'export default { gmailClientId: ' + JSON.stringify(mobile ? clientId : '') + ',');
          return route.fulfill({ contentType: 'text/javascript', body });
        }
        return route.fulfill({ path: file });
      }
      if (url.href === 'https://accounts.google.com/gsi/client') {
        return route.fulfill({ contentType: 'text/javascript', body:
          "window.google = { accounts: { oauth2: { initTokenClient: config => ({ requestAccessToken() { " +
          "window.testClientId = config.client_id; config.callback({scope:config.scope, access_token:'" + token +
          "', expires_in:3600}); } }) } } };" });
      }
      const auth = req.headers().authorization;
      if (url.href === 'https://www.googleapis.com/oauth2/v2/userinfo') {
        return route.fulfill({ json: { email: 'sender@gmail.com' } });
      }
      if (url.href === 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send') {
        sends.gmail.push({ auth, mime: Buffer.from(req.postDataJSON().raw, 'base64url').toString() });
        return sends.gmail.length === 1 ? route.fulfill({ status: 403, json: { error: 'forbidden' } })
          : route.fulfill({ json: { id: 'ok' } });
      }
      const cloud = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';
      if (url.href.startsWith(cloud)) {
        assert.equal(auth, 'Bearer ' + token);
        if (req.method() === 'POST') {
          remoteActions.push(url.pathname.split('/').at(-1));
          return route.fulfill({ json: { id:'remote' } });
        }
        if (url.pathname.endsWith('/messages')) return route.fulfill({ json: { messages:[{id:'remote'}] } });
        return route.fulfill({json:{id:'remote',labelIds:['INBOX','UNREAD'],internalDate:'1770000000000',payload:{
          mimeType:'text/plain',headers:[{name:'Subject',value:'同步测试'},{name:'From',value:'demo@example.org'}],
          body:{data:Buffer.from('客户端同步演示').toString('base64url')}
        }}});
      }
      if (url.href === 'http://127.0.0.1:8681/account') {
        return auth === 'Bearer ' + pairingCode
          ? route.fulfill({ json: { email: mobile ? 'sender@163.com' : 'sender@qq.com' } })
          : route.fulfill({ status: 401, json: {} });
      }
      if (url.href === 'http://127.0.0.1:8681/send') {
        sends.smtp.push({ auth, payload: req.postDataJSON() });
        return sends.smtp.length === 1 ? route.fulfill({ status: 502, json: { error: '发件被拒绝' } })
          : route.fulfill({ json: { accepted: true } });
      }
      return route.abort();
    });

    const compose = page.locator('.mail-compose');
    const method = compose.locator('select');
    const submit = compose.locator('button[type=submit]');
    const alert = compose.locator('[role=alert]');
    const button = name => compose.getByRole('button', { name, exact: true });
    const write = () => page.locator('.mail-app .app-sidebar').getByRole('button', { name: '写邮件' }).click();
    const open = async () => {
      await page.locator('#liquid-boot').waitFor({ state: 'detached' });
      await page.evaluate(async () => { (await import('./src/store/state.js')).state.homePane = 'apps'; });
      await page.locator('.classic-grid .app-icon-box[aria-label="邮箱"]').click();
      const portal = page.locator('.mail-app .mail-open-default');
      await portal.waitFor();
      const pos = await portal.boundingBox();
      assert(pos.x >= 0 && pos.x + pos.width <= width, 'Show the default webmail shortcut without scrolling');
      assert.equal(await page.locator('.mail-list .unread').count(), 0, 'Do not count sample mail as unread');
      await page.locator('.mail-home').getByText(/这里只显示本浏览器保存的内容/).waitFor();
      assert.equal(await page.locator('.mail-list button').count(), 0, 'Samples do not belong in local inbox');
      const firstVisit = await page.locator('.mail-home-choices').isVisible();
      if (firstVisit) {
        assert.equal(await page.locator('.mail-home-choices a').count(), 4);
        await shot('home');
      }
      await write();
    };
    const confirmSubmit = async () => {
      await submit.click();
      await page.locator('.confirm-dialog').getByRole('button', {name: /继续打开|确认发送/}).click();
    };
    const fill = async () => {
      await compose.getByLabel('收件人', { exact: true }).fill(draft.to);
      await compose.getByLabel('主题', { exact: true }).fill(draft.subject);
      await compose.locator('textarea').fill(draft.body);
    };
    const checkDraft = async count => {
      assert.equal(await compose.locator('textarea').inputValue(), draft.body);
      const sent = await page.evaluate(async () => {
        const { state } = await import('/tabos-nav/src/store/state.js');
        return state.emails.filter(m => m.folder === 'sent').length;
      });
      assert.equal(sent, count);
    };
    const shot = name => page.locator('[data-app="mail"]').screenshot({
      path: resolve(root, 'tools/.check/liquid-mail-' + name + '-' + width + '.png'), animations: 'disabled'
    });

    await page.goto(site + '/tabos-nav/index.html');
    await open();
    assert.equal(await method.inputValue(), 'system');
    assert(await submit.isDisabled());
    await fill();
    await shot('compose');
    for (const which of ['system', 'gmailWeb', 'outlook']) {
      await method.selectOption(which);
      if (which === 'gmailWeb') {
        await button('去 Gmail 继续').waitFor();
        await compose.getByText(/还需在 Gmail 确认发送/).waitFor();
      }
      await confirmSubmit();
      const { url, target, features } = await page.evaluate(() => window.handoff);
      const parsed = new URL(url);
      if (which === 'system') {
        assert.equal(parsed.protocol, 'mailto:');
        assert.equal(decodeURIComponent(parsed.pathname), draft.to);
      } else {
        assert.equal(parsed.origin + parsed.pathname, which === 'gmailWeb' ? 'https://mail.google.com/mail/' : 'https://outlook.live.com/mail/0/deeplink/compose');
        assert.equal(target, '_blank');
        assert.match(features, /noopener/);
        assert.equal(parsed.searchParams.get('to'), draft.to);
        if (which === 'gmailWeb') assert.equal(parsed.searchParams.get('view'), 'cm');
      }
      assert.equal(parsed.searchParams.get(which === 'gmailWeb' ? 'su' : 'subject'), draft.subject);
      assert.equal(parsed.searchParams.get('body'), draft.body.replace('\n', '\r\n'));
      assert(!parsed.searchParams.has('cc'));
      await checkDraft(0);
      await button('复制正文').click();
      assert.equal(await page.evaluate(() => window.copied), draft.body);
    }
    await shot('web');
    await page.evaluate(() => { window.handoff = null; });
    const longBody = '超长草稿'.repeat(1000);
    await compose.locator('textarea').fill(longBody);
    await submit.click();
    await alert.filter({ hasText: '邮件较长' }).waitFor();
    assert.equal(await page.evaluate(() => window.handoff), null);
    assert.equal(await compose.locator('textarea').inputValue(), longBody);
    assert.deepEqual(sends, { gmail: [], smtp: [] });

    await page.reload();
    await open();
    assert.equal(await method.inputValue(), 'outlook');
    await fill();
    await checkDraft(0);

    await method.selectOption('smtp');
    const code = compose.locator('input[type=password]');
    await code.fill('c'.repeat(32));
    await button('配对').click();
    await alert.filter({ hasText: '配对失败' }).waitFor();
    assert(await submit.isDisabled());
    await code.fill(pairingCode);
    await button('配对').click();
    await compose.locator('.mail-account').waitFor();
    await confirmSubmit();
    await alert.filter({ hasText: '发件被拒绝' }).waitFor();
    await checkDraft(0);
    await confirmSubmit();
    await page.locator('.mail-reader').waitFor();
    assert.equal(sends.smtp.length, 2);
    assert.deepEqual(sends.smtp[1], { auth: 'Bearer ' + pairingCode, payload: draft });
    assert.equal(await page.locator('.mail-list button').count(), 1);

    await write();
    await fill();
    await method.selectOption('gmail');
    const client = compose.getByLabel('Google 客户端 ID');
    if (mobile) assert.equal(await client.count(), 0);
    else await client.fill(clientId);
    await button('登录 Gmail').click();
    await compose.locator('.mail-account').waitFor();
    assert.equal(await page.evaluate(() => window.testClientId), clientId);
    await confirmSubmit();
    await alert.filter({ hasText: '没有发信权限' }).waitFor();
    await checkDraft(1);
    await confirmSubmit();
    await page.locator('.mail-reader').waitFor();
    assert.equal(sends.gmail.length, 2);
    assert.equal(sends.gmail[1].auth, 'Bearer ' + token);
    const [headers, body] = sends.gmail[1].mime.split('\r\n\r\n');
    assert(headers.includes('From: sender@gmail.com\r\nTo: ' + draft.to + '\r\nSubject: =?UTF-8?B?'));
    assert.equal(Buffer.from(body, 'base64').toString(), draft.body.replace('\n', '\r\n'));
    assert.equal(await page.locator('.mail-list button').count(), 2);
    const persisted = await page.evaluate(async () => {
      const { kvGet } = await import('/tabos-nav/src/store/db.js');
      return JSON.stringify([await kvGet('mailbox_v1'), localStorage]);
    });
    assert(!persisted.includes(token));
    assert(!persisted.includes(pairingCode));
    await page.reload();
    await open();
    assert.equal(await method.inputValue(), 'outlook', 'Only external handoff preferences persist');
    await page.locator('.mail-app .app-sidebar').getByRole('button', { name: '已发送' }).click();
    assert.equal(await page.locator('.mail-list button').count(), 2);
    // New drafts from contacts must preserve the existing draft, including local attachments.
    const side = name => page.locator('.mail-app .app-sidebar').getByRole('button', { name, exact: true }).click();
    const launch = payload => page.evaluate(async p => (await import('/tabos-nav/src/store/intent.js')).launch('mail', p), payload);
    await side('邮箱入口与签名');
    const settings = page.locator('.mail-settings');
    await settings.getByLabel('邮件签名').fill('署名');
    await settings.getByLabel('邮箱名称').fill('个人入口');
    await settings.getByLabel('邮箱网址').fill('https://mail.example.org/');
    await settings.getByText('添加入口').click();
    await settings.getByRole('button', { name: '设为默认邮箱 个人入口' }).click();
    assert.equal(await page.getByRole('link', { name: '打开个人入口' }).getAttribute('href'), 'https://mail.example.org/');
    await launch({action:'compose'});
    assert.equal((await compose.locator('textarea').inputValue()).trim(), '署名');
    await page.evaluate(async () => {
      const { state } = await import('/tabos-nav/src/store/state.js');
      state.contacts.push({id:'sample',name:'小明',email:'friend@example.org'});
    });
    await compose.getByLabel('收件人', {exact:true}).fill('小明');
    await compose.getByRole('button',{name:/小明/}).click();
    assert.equal(await compose.getByLabel('收件人',{exact:true}).inputValue(), 'friend@example.org');
    await button('抄送 / 密送').click();
    await compose.getByLabel('抄送', {exact:true}).fill('cc@example.org');
    await compose.getByLabel('密送', {exact:true}).fill('hidden@example.org');
    await compose.getByLabel('主题',{exact:true}).fill('保留的本机草稿');
    await compose.locator('textarea').fill('请查看附件');
    await submit.click();
    await page.locator('.confirm-dialog').getByText(/请到邮箱中添加/).waitFor();
    await page.locator('.confirm-dialog').getByRole('button',{name:'取消'}).click();
    await compose.locator('textarea').selectText();
    await button('粗体').click();
    await compose.locator('.mail-editor b').waitFor();
    await compose.locator('input[type=file][multiple]').setInputFiles({ name:'local.txt',mimeType:'text/plain',buffer:Buffer.from('file') });
    await compose.locator('input[accept^="image/"]').setInputFiles({name:'tiny.png',mimeType:'image/png',
      buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2NkYGD4DwABBAEAHnOcQAAAAABJRU5ErkJggg==','base64')});
    await compose.locator('.mail-editor img').waitFor();
    await compose.getByText(/草稿已保存 \d\d:\d\d/).waitFor();
    await button('存稿并关闭').click();
    await side('收件箱');
    await page.locator('.mail-draft-resume').filter({hasText:'继续给小明写信'}).click();
    await compose.locator('.mail-editor img').waitFor();
    await shot('rich');
    await launch({action:'compose',to:'second@example.org'});
    assert.equal(await compose.getByLabel('收件人', {exact:true}).inputValue(), 'second@example.org');
    await side('草稿箱');
    await page.reload();
    await open();
    await side('草稿箱');
    const saved = await page.evaluate(async () => {
      const {state} = await import('/tabos-nav/src/store/state.js');
      return state.emails.filter(m=>m.folder==='drafts');
    });
    assert(saved.some(m=>m.to==='second@example.org'));
    const old = saved.find(m=>m.subject==='保留的本机草稿');
    assert.equal(old.files.length,2);
    assert(old.body.includes('请查看附件'));
    assert(old.html.includes('<b>请查看附件'));
    assert(old.html.includes('cid:image-'));
    await launch({action:'show',id:old.id});
    await compose.locator('.mail-editor img').waitFor();
    assert.equal(await compose.getByLabel('密送',{exact:true}).inputValue(),'hidden@example.org');
    await side('收件箱');
    await shot('new-inbox');
    await side('使用示例');
    assert.equal(await page.locator('.mail-list button').count(), 2);
    assert.equal(await page.locator('.mail-list .unread').count(), 0);
    const article=page.locator('.mail-reader');
    const localAction = name => article.getByRole('button',{name,exact:true}).click();
    await localAction('删除');
    await side('已删除');
    await localAction('恢复');
    await localAction('回复');
    assert.match(await compose.getByLabel('主题',{exact:true}).inputValue(),/^Re:/);
    await side('使用示例');
    await localAction('转发');
    assert.match(await compose.getByLabel('主题',{exact:true}).inputValue(),/^Fwd:/);
    await side('所有文件夹');
    await page.locator('.mail-folder-bar').getByText('添加文件夹').click();
    await page.getByPlaceholder('文件夹名称').fill('本机归档');
    await page.locator('dialog[open]').getByRole('button',{name:'完成'}).click();
    await page.locator('.mail-folder-grid').getByRole('button',{name:'本机归档'}).waitFor();

    await side('Gmail 同步');
    const sync = page.locator('.gmail-sync');
    await sync.getByRole('button', {name:'授权并同步 Gmail'}).click();
    await sync.locator('.mail-reader h3').filter({hasText:'同步测试'}).waitFor();
    assert.equal(await sync.locator('.mail-reader p').textContent(), '客户端同步演示');
    await sync.getByRole('button', {name:'标为已读'}).click();
    await sync.getByRole('button', {name:'标星'}).click();
    await sync.getByRole('button', {name:'取消星标'}).waitFor();
    await shot('cloud');
    await sync.getByRole('button', {name:'移到已删除'}).click();
    await page.locator('.confirm-dialog').getByRole('button',{name:'移到已删除'}).click();
    await sync.getByText('没有邮件').waitFor();
    await sync.getByRole('button',{name:'断开连接'}).click();
    assert.deepEqual(remoteActions,['modify','modify','trash']);
    assert.equal(sends.gmail.length,2);
    assert.equal(sends.smtp.length,2);
    assert.deepEqual(errors, []);
    await context.close();
    console.log('Liquid Mail handoff and provider mocks OK, width ' + width);
  }
} finally {
  await browser.close();
}
