// Isolated navigation regressions. No real mail, calls, WebDAV or outside assets.
import assert from 'node:assert/strict';
import { statSync, mkdirSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { calculate, convert } from '../tabos-nav/src/data/calculate.js';
import { makeWav } from '../tabos-nav/src/store/audio-clips.js';

assert.equal(calculate('128×35'),4480);
assert.equal(calculate('1-2*(3-4)'),3);
assert.equal(calculate('2/0'),null);
assert.equal(calculate('alert(1)'),null);
assert.equal(convert(32,'温度','华氏度','摄氏度'),0);
assert.equal(makeWav({sampleRate:8000,length:8000,numberOfChannels:1,getChannelData:()=>new Float32Array(8000)},.25,.75).size,8044);
const site='https://site.example';
const root=fileURLToPath(new URL('../',import.meta.url));
const check=resolve(root,'tools/.check');
mkdirSync(check,{recursive:true});
const browser=await chromium.launch({channel:'chrome'}).catch(()=>chromium.launch({channel:'msedge'})).catch(()=>chromium.launch());
try {
  for(const width of [1366,390]){
    const mobile=width<760;
    const page=await browser.newPage({viewport:{width,height:mobile?844:850},reducedMotion:'reduce',
      isMobile:mobile,hasTouch:mobile,colorScheme:mobile?'dark':'light'});
    page.setDefaultTimeout(5000);
    const errors=[],outside=[];
    let dav='',writes=0,gistStore=null,gistWrites=0;
    page.on('pageerror',e=>{errors.push(e);console.error(e.stack)});
    await page.route('**/*',r=>{
      const url=new URL(r.request().url());
      if (url.origin==='https://api.github.com') {
        const auth=r.request().headers()['authorization']||'';
        if (auth!=='Bearer ghp_TestOnlyToken123456') return r.fulfill({status:401,json:{message:'Bad credentials'}});
        const method=r.request().method();
        if (url.pathname==='/user') return r.fulfill({status:200,json:{login:'li-tester'}});
        if (url.pathname==='/gists' && method==='GET') {
          const list=gistStore?[{id:gistStore.id,owner:{login:'li-tester'},updated_at:gistStore.updated_at,files:{'Li-Desktop.json':{filename:'Li-Desktop.json'}}}]:[];
          return r.fulfill({status:200,json:list});
        }
        if (url.pathname==='/gists' && method==='POST') {
          const body=JSON.parse(r.request().postData()||'{}');
          assert.equal(body.public,false);
          gistWrites++;
          gistStore={id:'gist9876543210abcdef',html_url:'https://gist.github.com/li-tester/gist9876543210abcdef',owner:{login:'li-tester'},updated_at:'2027-01-02T00:00:00Z',content:body.files['Li-Desktop.json'].content};
          return r.fulfill({status:201,json:{...gistStore,files:{'Li-Desktop.json':{filename:'Li-Desktop.json',content:gistStore.content,truncated:false}}}});
        }
        if (url.pathname==='/gists/gist9876543210abcdef') {
          if (method==='PATCH') {
            const body=JSON.parse(r.request().postData()||'{}');
            gistWrites++;
            gistStore.content=body.files['Li-Desktop.json'].content;
          }
          if (!gistStore) return r.fulfill({status:404,json:{message:'Not Found'}});
          return r.fulfill({status:200,json:{...gistStore,files:{'Li-Desktop.json':{filename:'Li-Desktop.json',content:gistStore.content,truncated:false}}}});
        }
        return r.fulfill({status:404,json:{message:'Not Found'}});
      }
      if (url.origin!==site) {outside.push(decodeURIComponent(url.href));return r.abort();}
      if (url.pathname==='/private/Li-Desktop.json'){
        const method=r.request().method();
        if (method==='PUT'){
          assert.equal(r.request().headers()['if-none-match'],'*');
          dav=r.request().postData();writes++;
          return r.fulfill({status:201,headers:{etag:'"local"'}});
        }
        return dav?r.fulfill({body:dav,headers:{etag:'"local"'}}):r.fulfill({status:404});
      }
      const f=resolve(root,decodeURIComponent(url.pathname.slice(1)));
      return f.startsWith(resolve(root)+sep)&&statSync(f,{throwIfNoEntry:false})?.isFile()?r.fulfill({path:f}):r.abort();
    });
    const shot=name=>page.screenshot({path:resolve(check,'li-'+name+'-'+width+'.png'),animations:'disabled'});
    const button=(label,scope='body')=>page.locator(scope).getByRole('button',{name:label,exact:true});
    const tap=async(label,scope)=>button(label,scope).click();
    const open=async (app,opts={})=>{
      await page.evaluate(async([key,settings])=>(await import('./src/store/state.js')).openApp(key,settings),[app,opts]);
      await page.locator('[data-app="'+app+'"] .app-main-pane, [data-app="'+app+'"] .calculator-app, [data-app="'+app+'"] .recorder-app').first().waitFor();
    };
    const close=async app=>page.evaluate(async key=>{
      const {state,closeWindow}=await import('./src/store/state.js');
      const win=state.windows.find(w=>w.appId===key);
      if(win)closeWindow(win.id);
    },app);
    try {
      await page.goto(site+'/tabos-nav/index.html');
      await page.locator('#liquid-boot').waitFor({state:'detached'});
      await shot('desktop');
      const add = button('添加书签','.toolbar-actions');
      if (mobile) {
        await add.dispatchEvent('pointerdown', {pointerType:'touch', isPrimary:true});
        await page.getByRole('tooltip').waitFor();
        await add.dispatchEvent('pointerup', {pointerType:'touch'});
        await add.dispatchEvent('click', {detail:1});
        assert.equal(await page.locator('.li-quick').count(), 0);
      } else {
        await page.keyboard.press('Tab');
        await add.focus();
        await page.getByRole('tooltip').waitFor();
      }
      await tap('添加书签','.toolbar-actions');
      for (const itemLabel of ['添加自定义网址','新建待办事项','新建倒计时','更换桌面壁纸','导入/导出与云同步']) {
        await page.locator('.context-menu').getByRole('button',{name:itemLabel,exact:true}).waitFor();
      }
      await tap('新建倒计时','.context-menu');
      await page.locator('.event-editor').waitFor();
      await page.locator('.event-editor input[placeholder="输入名称"]').fill('跨设备纪念日');
      await tap('保存','.event-editor');
      await page.locator('.event-editor').waitFor({state:'detached'});
      await tap('添加书签','.toolbar-actions');
      await tap('管理书签','.context-menu');
      const mgr='.li-bookmarks';
      await page.locator(mgr+' input[type=search]').fill('https://linux.do/');
      await page.locator(mgr+' .li-site-name').first().waitFor();
      await shot('manager');
      await page.locator(mgr+' .li-row').filter({hasText:'LINUX DO'}).first().getByText('编辑',{exact:true}).click();
      await page.locator('.bookmark-form input[placeholder="网站名称"]').fill('我的站点');
      await tap('保存更改','.bookmark-form');
      await page.getByRole('button',{name:'返回常用网站'}).click();
      await page.locator('.directory-section-title .text-action').first().click();
      await page.locator('.nav-editor input').fill('我的站点');
      await page.locator('.nav-editor .nav-options button').first().click();
      await tap('完成','.nav-editor');
      await page.locator('[aria-label="我的站点"]').first().waitFor();
      await page.locator('.search-engine-toggle').first().click();
      await tap('本机搜索','.search-engine-picker');
      const q=page.locator('#tabos-hero-search-input');
      await q.fill('我的站点');
      const match = page.locator('.li-match.has-pin').filter({hasText:'我的站点'}).first();
      assert.equal(await match.locator('.search-source').innerText(), 'linux.do');
      await match.locator('.li-pin').click();
      assert.equal(await match.locator('.li-pin').getAttribute('aria-pressed'), 'false');
      await page.locator('.toast').filter({hasText:'已从常用网站移除'}).getByText('撤销').click();
      await q.focus();
      assert.equal(await match.locator('.li-pin').getAttribute('aria-pressed'), 'true');
      await q.fill('128×35');
      await page.locator('.search-result-row').filter({hasText:'4480'}).waitFor();
      await page.evaluate(async()=>{(await import('./src/store/state.js')).state.contacts.push({id:'sample',name:'王老师',phone:'6218',email:'wang@example.com'})});
      await q.fill('王老师');
      const write=page.locator('.search-result-row').filter({hasText:'写邮件给王老师'});
      await write.waitFor();
      await shot('search');
      await write.click();
      await page.locator('.mail-compose').waitFor();
      assert.ok((await page.locator('.mail-compose input').evaluateAll(els=>els.map(e=>e.value))).some(v=>v.includes('wang@example.com')));
      assert.ok(!outside.some(url=>url.includes('王老师')));
      await shot('compose');
      await close('mail');
      // Seed a custom todo and custom HTTPS wallpaper, then verify JSON export/import and GitHub Gist sync.
      await page.evaluate(async origin=>{
        const { saveTodo } = await import('./src/store/daily.js');
        const { state } = await import('./src/store/state.js');
        await saveTodo({ title:'跨设备待办事项', date:'2027-01-15', time:'10:30', remind:true, advance:15, repeat:'none', category:'工作' });
        state.settings.customWallpaperUrl = origin + '/assets/wallpapers/scenery-2.webp';
      }, site);
      if (!mobile) {
        await tap('配置导入导出与云同步','.toolbar-actions');
      } else {
        await tap('添加书签','.toolbar-actions');
        await tap('导入/导出与云同步','.context-menu');
      }
      const syncModal = page.locator('.li-sync-dialog');
      await syncModal.waitFor();
      await shot('sync-modal');
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        tap('导出 JSON','.li-sync-dialog')
      ]);
      const exportedPath = resolve(check, 'exported-' + width + '.json');
      await download.saveAs(exportedPath);
      await tap('完成','.li-sync-dialog');
      await syncModal.waitFor({state:'detached'});

      await open('settings',{settingsTab:'backup'});
      await page.locator('.li-backup').waitFor();
      await shot('backup');
      const saved=await page.evaluate(async()=>{
        const {backupData}=await import('./src/store/backup.js');
        return backupData({desktop:true,schedule:true,appearance:true});
      });
      assert.ok(!saved.includes('wang@example.com'));
      assert.ok(saved.includes('我的站点'));
      assert.ok(saved.includes('跨设备待办事项'));
      assert.ok(saved.includes('跨设备纪念日'));
      assert.ok(saved.includes('/assets/wallpapers/scenery-2.webp'));
      const b=page.locator('.li-backup');

      // Test GitHub Gist Personal Access Token cloud sync & auto-discovery restore
      await b.getByLabel('个人访问令牌 (GitHub Token)').fill('ghp_TestOnlyToken123456');
      await tap('连接 GitHub Gist','.li-backup');
      await b.getByText(/云端尚无备份/).waitFor();
      await tap('同步到 Gist','.li-backup');
      await tap('同步到 Gist','.confirm-dialog');
      await b.getByText(/已同步到 GitHub 私密 Gist/).waitFor();
      assert.equal(gistWrites, 1);
      assert.equal(gistStore.content.includes('ghp_TestOnlyToken123456'), false);
      assert.ok(gistStore.content.includes('跨设备待办事项'));
      assert.ok(gistStore.content.includes('跨设备纪念日'));

      // Simulate clearing/changing local data on another device, then auto-discover & pull from Gist
      await tap('断开连接','.li-backup');
      await page.evaluate(async()=>{
        const { state } = await import('./src/store/state.js');
        const { replaceUserTodos, kvSet } = await import('./src/store/db.js');
        await replaceUserTodos([]);
        state.todos.splice(0, state.todos.length);
        await kvSet('countdownEvents', []);
        state.countdownEvents = [];
        state.settings.customWallpaperUrl = '';
      });
      await b.getByLabel('Gist ID（可选）').fill('');
      await b.getByLabel('个人访问令牌 (GitHub Token)').fill('ghp_TestOnlyToken123456');
      await tap('连接 GitHub Gist','.li-backup');
      await b.getByText(/已连接 GitHub Gist/).waitFor();
      await tap('从 Gist 恢复','.li-backup');
      await tap('恢复','.confirm-dialog');
      await b.getByText('已恢复。').waitFor();
      const restoredCheck = await page.evaluate(async()=>{
        const { state } = await import('./src/store/state.js');
        return {
          todos: state.todos.map(t=>t.title),
          events: (state.countdownEvents||[]).map(e=>e.title),
          wall: state.settings.customWallpaperUrl
        };
      });
      assert.ok(restoredCheck.todos.includes('跨设备待办事项'));
      assert.ok(restoredCheck.events.includes('跨设备纪念日'));
      assert.ok(restoredCheck.wall.endsWith('/assets/wallpapers/scenery-2.webp'));

      // Also verify JSON file import
      await page.evaluate(async()=>{
        const { state } = await import('./src/store/state.js');
        state.todos.splice(0, state.todos.length);
      });
      await b.locator('input[type="file"]').setInputFiles(exportedPath);
      await tap('恢复','.confirm-dialog');
      await b.getByText('已恢复。').waitFor();
      assert.ok(await page.evaluate(async()=>(await import('./src/store/state.js')).state.todos.some(t=>t.title==='跨设备待办事项')));

      await b.getByLabel('云盘文件夹').fill(site+'/private');
      await b.getByLabel('用户名').fill('test');
      await b.getByLabel('应用密码').fill('demo-only');
      await tap('登录并查看备份','.li-backup');
      await tap('上传至云盘','.li-backup');
      await tap('上传备份','.confirm-dialog');
      await b.getByText(/已上传/).waitFor();
      assert.equal(writes,1);
      assert.equal(dav.includes('demo-only'),false);
      await tap('恢复到本机','.li-backup');
      await tap('恢复','.confirm-dialog');
      await b.getByText('已恢复。').waitFor();
      await close('settings');
      await open('calculator');
      await tap('换算','.calculator-app');
      assert.equal(await page.locator('.li-calc-pane strong').innerText(),'0.001');
      await shot('convert');
      await close('calculator');
      await open('photos');
      await page.locator('.photo-grid button').first().click();
      await tap('幻灯片','.photos-app');
      await tap('暂停','.photos-app');
      await shot('photos');
      await close('photos');
      await open('wallpaper');
      await page.locator('.li-fav-wall').first().click();
      await tap('个人收藏','.wallpaper-app');
      assert.equal(await page.locator('.li-wall-item').count(),1);
      await page.getByRole('switch',{name:'日夜壁纸'}).click();
      await shot('wallpaper');
      await close('wallpaper');
      await open('settings',{settingsTab:'desktop'});
      await tap('日常','.settings-layout');
      await close('settings');
      await page.waitForTimeout(350);
      await page.reload();
      await page.locator('#liquid-boot').waitFor({state:'detached'});
      await page.locator('[aria-label="我的站点"]').first().waitFor();
      assert.equal(await page.locator('.home-widgets .home-widget').count(),5);
      await tap('进度','.li-upcoming');
      await page.locator('.li-upcoming-list').getByText('本周',{exact:true}).waitFor();
      await tap('倒计时','.li-upcoming');
      await page.locator('.li-upcoming-list').getByText(/还剩|添加倒计时|今天/).first().waitFor();
      await tap('假期','.li-upcoming');
      await page.locator('.li-upcoming').evaluate(el=>el.scrollIntoView({block:'center'}));
      await shot('daily');
      assert.equal(errors.length,0);
      console.log(width+'px · bookmarks, quick actions, private search, mail, WebDAV backup and restore, conversion, photos, wallpaper and layout passed');
    } catch(error) {
      await shot('failed');
      throw error;
    } finally { await page.close(); }
  }
} finally {await browser.close()}
