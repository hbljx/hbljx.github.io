import { ref, reactive, computed, onBeforeUnmount } from '../../vendor/vue.esm-browser.prod.js';
import { backupData, restoreBackup, getRollback, webDav } from '../store/backup.js';
import { confirmAction } from '../components/Dialogs.js';

export const BackupPanel={
  setup() {
    const options=reactive({desktop:true,appearance:true}), url=ref(''), name=ref(''), pass=ref('');
    const busy=ref(false), status=ref(''), account=ref(''), remote=ref(''), writable=ref(false);
    const valid=computed(()=>options.desktop||options.appearance);
    let dav, closed=false;
    function logout(){
      dav=null;
      account.value=remote.value=pass.value=status.value='';
      writable.value=false;
    }
    onBeforeUnmount(()=>{closed=true;logout()});
    async function run(action,file){
      if(busy.value)return;
      busy.value=true;
      try {
        status.value='';
        if(action==='export'){
          const a=document.createElement('a');
          a.download='Li-Desktop-'+new Date().toISOString().slice(0,10)+'.json';
          a.href=URL.createObjectURL(new Blob([backupData(options)],{type:'application/json'}));
          a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
          status.value='已导出所选模块。';
        } else if (action==='login'||action==='refresh') {
          const client=action==='login'?webDav(url.value,name.value,pass.value):dav;
          pass.value='';
          const json=await client.read();
          if (closed)return;
          dav=client;
          account.value=dav.name;
          remote.value=json;
          writable.value=dav.writable;
          status.value=json?'云端版本 · '+new Date(JSON.parse(json).created).toLocaleString('zh-CN'):'云端尚无备份，可以首次上传。';
        } else if(action==='push'){
          if (!await confirmAction({title:'上传所选内容？',message:'将书签网址及所选设置保存到 '+dav.name+' 的 Li-Desktop.json 中。请确认这是你的私人云盘。',confirmLabel:'上传备份'})||closed)return;
          const data=JSON.stringify({...JSON.parse(remote.value||'{}'),...JSON.parse(backupData(options))});
          await dav.write(data);
          if (closed)return;
          remote.value=data;
          writable.value=dav.writable;
          status.value='已上传，其他设备登录同一账号后可恢复。';
        } else {
          if (file?.size>20971520) throw new Error('文件超过 20 MB。');
          const text=action==='undo'?await getRollback():action==='pull'?remote.value:await file.text();
          if (!text) throw new Error('还没有可用的恢复副本。');
          if (!closed && await restoreBackup(text,options)) status.value='已恢复。';
        }
      } catch(e) {
        status.value=e instanceof SyntaxError?'无法识别备份文件。':e instanceof TypeError?'请检查备份、云盘地址和跨域访问权限。':e.message;
      } finally {busy.value=false;}
    }
    return {options,url,name,pass,busy,valid,account,remote,writable,status,run,logout};
  },
  template:`
  <div class="li-backup">
    <section class="glass-panel-card">
      <h3>选择备份与恢复内容</h3>
      <label class="li-row"><input type="checkbox" v-model="options.desktop"/>桌面、书签、文件夹和程序坞</label>
      <label class="li-row"><input type="checkbox" v-model="options.appearance"/>外观、玻璃效果和预设壁纸</label>
      <small>不含联系人、笔记、邮件、密码、本地照片和文件。恢复外观会切回预设壁纸。</small>
      <div class="li-row">
        <button class="apple-btn" :disabled="busy||!valid" @click="run('export')">导出备份</button>
        <button class="apple-btn secondary" :disabled="busy||!valid" @click="$refs.pick.click()">从文件恢复</button>
        <input hidden type="file" ref="pick" accept=".json" @change="$event.target.files[0]&&run('import',$event.target.files[0]);$event.target.value=''"/>
        <button class="text-action" :disabled="busy||!valid" @click="run('undo')">恢复上次副本</button>
      </div>
    </section>
    <section class="glass-panel-card">
      <h3>WebDAV 账号与设备同步</h3>
      <small>使用已有私人云盘账号。需要支持跨域请求的 HTTPS 文件夹。登录后手动选择上传或恢复，关闭此面板即退出。</small>
      <form v-if="!account" class="system-fields" @submit.prevent="run('login')" autocomplete="off">
        <label>云盘文件夹<input class="apple-input" v-model.trim="url" type="url" placeholder="https://…/dav/" required /></label>
        <label>用户名<input class="apple-input" v-model.trim="name" required/></label>
        <label>应用密码<input class="apple-input" v-model="pass" type="password" autocomplete="off" required /></label>
        <button class="apple-btn" :disabled="busy">登录并查看备份</button>
      </form>
      <template v-else>
        <div class="li-row"><strong>{{account}}</strong><button class="text-action" :disabled="busy" @click="logout">退出登录</button></div>
        <div class="li-row">
          <button class="apple-btn" :disabled="busy||!valid||!writable" @click="run('push')">上传至云盘</button>
          <button class="apple-btn secondary" :disabled="busy||!valid||!remote" @click="run('pull')">恢复到本机</button>
          <button class="text-action" :disabled="busy" @click="run('refresh')">刷新版本</button>
        </div>
        <small v-if="!writable">未读取到版本标记。请刷新版本，或让云盘允许读取 ETag 后再覆盖。</small>
      </template>
    </section>
    <p role="status" class="li-hint">{{busy?'正在处理…':status}}</p>
  </div>`
};
