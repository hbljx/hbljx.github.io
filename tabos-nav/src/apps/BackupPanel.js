import { ref, reactive, computed, onMounted, onBeforeUnmount } from '../../vendor/vue.esm-browser.prod.js';
import {
  backupData,
  restoreBackup,
  getRollback,
  inspectBackup,
  mergeBackupPayload,
  githubGist,
  getSavedGistConfig,
  saveGistConfig,
  clearGistConfig,
  webDav
} from '../store/backup.js';
import { state, notify } from '../store/state.js';
import { entries } from '../store/bookmarks.js';
import { PRESET_WALLPAPERS } from '../data/defaults.js';
import { defaultEvents } from '../data/event-dates.js';
import { confirmAction } from '../components/Dialogs.js';
import { MacSymbol } from '../components/MacSymbol.js';

export const BackupPanel = {
  components: { MacSymbol },
  props: { modal: Boolean },
  emits: ['close'],
  setup() {
    const options = reactive({ desktop: true, schedule: true, appearance: true });
    const busy = ref(false);
    const status = ref('');
    const statusTone = ref('info');
    const draggingFile = ref(false);

    // GitHub Gist state
    const gistToken = ref('');
    const gistIdInput = ref('');
    const showToken = ref(false);
    const rememberGist = ref(false);
    const hasSavedCreds = ref(false);
    const gistAccount = ref('');
    const activeGistId = ref('');
    const gistRemote = ref('');

    // WebDAV state
    const url = ref('');
    const name = ref('');
    const pass = ref('');
    const account = ref('');
    const remote = ref('');
    const writable = ref(false);

    const valid = computed(() => options.desktop || options.schedule || options.appearance);

    const stats = computed(() => {
      const allLinks = entries();
      const customLinks = allLinks.filter(({ item }) => item.userEdited || /^(bm-|fc-)/.test(item.id)).length;
      const userTodos = state.todos.filter(t => !t.contactId);
      const pendingTodos = userTodos.filter(t => !t.done).length;
      const countdownList = state.countdownEvents ?? defaultEvents;
      const wpName = state.settings.customWallpaperUrl
        ? (state.settings.customWallpaperUrl.startsWith('data:') ? '本地上传壁纸' : '自定义直链壁纸')
        : (PRESET_WALLPAPERS.find(w => w.id === state.settings.wallpaperId)?.title?.replace(/ · 默认$/, '') || '默认壁纸');
      return {
        totalLinks: allLinks.length,
        customLinks,
        totalTodos: userTodos.length,
        pendingTodos,
        countdowns: countdownList.length,
        wallpaper: wpName
      };
    });

    const gistMeta = computed(() => inspectBackup(gistRemote.value));

    let gistClient = null;
    let dav = null;
    let closed = false;

    function setStatus(msg, tone = 'info') {
      status.value = msg;
      statusTone.value = tone;
    }

    onMounted(async () => {
      const saved = await getSavedGistConfig();
      if (closed || !saved?.token) return;
      gistToken.value = saved.token;
      gistIdInput.value = saved.gistId || '';
      rememberGist.value = true;
      hasSavedCreds.value = true;
    });

    function logout() {
      dav = null;
      account.value = remote.value = pass.value = '';
      writable.value = false;
    }

    function gistLogout() {
      gistClient = null;
      gistAccount.value = activeGistId.value = gistRemote.value = '';
      if (!rememberGist.value) gistToken.value = '';
      setStatus('已断开 GitHub Gist 会话。');
    }

    async function toggleRememberGist() {
      rememberGist.value = !rememberGist.value;
      if (!rememberGist.value) {
        await clearGistConfig();
        hasSavedCreds.value = false;
        setStatus('已关闭记住令牌，并清除本机保存的 Gist 凭证。');
      } else if (gistToken.value.trim()) {
        await saveGistConfig(gistToken.value, activeGistId.value || gistIdInput.value);
        hasSavedCreds.value = true;
        setStatus('已在此浏览器保存 Token。导出或上传的配置绝不包含该令牌。');
      }
    }

    async function forgetSavedGist() {
      await clearGistConfig();
      rememberGist.value = false;
      hasSavedCreds.value = false;
      gistLogout();
      gistToken.value = '';
      gistIdInput.value = '';
      setStatus('已清除本机保存的 GitHub Token。');
    }

    onBeforeUnmount(() => {
      closed = true;
      logout();
      gistClient = null;
    });

    async function copyText(text, label) {
      try {
        await navigator.clipboard.writeText(text);
        setStatus('已复制' + label + '到剪贴板。', 'ok');
        notify('已复制' + label);
      } catch {
        window.prompt('复制' + label, text);
      }
    }

    function onDropFile(event) {
      draggingFile.value = false;
      const file = event.dataTransfer?.files?.[0];
      if (file) run('import', file);
    }

    async function persistGistIfRemembered() {
      if (rememberGist.value && gistToken.value.trim()) {
        await saveGistConfig(gistToken.value, activeGistId.value || gistIdInput.value);
        hasSavedCreds.value = true;
      }
    }

    async function run(action, file) {
      if (busy.value) return;
      busy.value = true;
      try {
        setStatus('');
        if (action === 'export') {
          const json = backupData({ ...options, pretty: true });
          const a = document.createElement('a');
          a.download = 'Li-Desktop-' + new Date().toISOString().slice(0, 10) + '.json';
          a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 30000);
          setStatus('已导出 JSON 配置文件，可在任意设备导入恢复。', 'ok');
          notify('JSON 配置已导出', a.download);
        } else if (action === 'copyJson') {
          await copyText(backupData({ ...options, pretty: true }), ' JSON 配置');
        } else if (action === 'gistConnect' || action === 'gistRefresh') {
          const client = action === 'gistConnect'
            ? githubGist(gistToken.value, gistIdInput.value, window.__LI_GIST_API_ORIGIN || 'https://api.github.com')
            : gistClient;
          const json = await client.read();
          if (closed) return;
          gistClient = client;
          gistAccount.value = client.name;
          activeGistId.value = client.gistId;
          if (client.gistId) gistIdInput.value = client.gistId;
          gistRemote.value = json;
          await persistGistIfRemembered();
          if (!rememberGist.value) showToken.value = false;
          setStatus(
            json
              ? '已连接 GitHub Gist · 云端备份于 ' + new Date(JSON.parse(json).created).toLocaleString('zh-CN')
              : '已连接 GitHub · 云端尚无备份，点击「同步到 Gist」将自动创建私密 Gist。',
            'ok'
          );
        } else if (action === 'gistQuickPush' || action === 'gistPush') {
          const client = gistClient || githubGist(gistToken.value, gistIdInput.value, window.__LI_GIST_API_ORIGIN || 'https://api.github.com');
          if (!gistClient) {
            const existing = await client.read();
            if (closed) return;
            gistClient = client;
            gistRemote.value = existing;
          }
          const creating = !client.gistId;
          if (!await confirmAction({
            title: creating ? '创建并同步到私密 Gist？' : '更新云端 Gist 配置？',
            message: creating
              ? '将在你的 GitHub 账号下创建私密 Gist（Li-Desktop.json），保存网址、待办、倒计时与壁纸外观配置。'
              : '将所选模块同步更新至 ' + client.name + ' 的 Li-Desktop.json 中。',
            confirmLabel: '同步到 Gist'
          }) || closed) return;
          const payload = mergeBackupPayload(gistRemote.value, options);
          const id = await client.write(payload);
          if (closed) return;
          gistAccount.value = client.name;
          activeGistId.value = id;
          if (id) gistIdInput.value = id;
          gistRemote.value = payload;
          await persistGistIfRemembered();
          setStatus('已同步到 GitHub 私密 Gist（ID: ' + id.slice(0, 8) + '…），换设备输入同一 Token 即可恢复。', 'ok');
          notify('已同步到 GitHub Gist', '跨设备云端备份已更新');
        } else if (action === 'gistPull') {
          if (!gistRemote.value) throw new Error('云端 Gist 尚无可用的配置备份。');
          if (!closed && await restoreBackup(gistRemote.value, options)) {
            setStatus('已恢复。', 'ok');
          }
        } else if (action === 'login' || action === 'refresh') {
          const client = action === 'login' ? webDav(url.value, name.value, pass.value) : dav;
          pass.value = '';
          const json = await client.read();
          if (closed) return;
          dav = client;
          account.value = dav.name;
          remote.value = json;
          writable.value = dav.writable;
          setStatus(json ? '云端版本 · ' + new Date(JSON.parse(json).created).toLocaleString('zh-CN') : '云端尚无备份，可以首次上传。', 'ok');
        } else if (action === 'push') {
          if (!await confirmAction({
            title: '上传所选内容？',
            message: '将书签网址及所选设置保存到 ' + dav.name + ' 的 Li-Desktop.json 中。请确认这是你的私人云盘。',
            confirmLabel: '上传备份'
          }) || closed) return;
          const data = mergeBackupPayload(remote.value, options);
          await dav.write(data);
          if (closed) return;
          remote.value = data;
          writable.value = dav.writable;
          setStatus('已上传，其他设备登录同一账号后可恢复。', 'ok');
        } else {
          if (file?.size > 20971520) throw new Error('文件超过 20 MB。');
          const text = action === 'undo' ? await getRollback() : action === 'pull' ? remote.value : await file.text();
          if (!text) throw new Error('还没有可用的恢复副本。');
          if (!closed && await restoreBackup(text, options)) setStatus('已恢复。', 'ok');
        }
      } catch (e) {
        const message = e instanceof SyntaxError
          ? '无法识别备份文件，请确认选择的是有效的 JSON 配置。'
          : e instanceof TypeError
            ? '网络请求失败，请检查网络连接、令牌或跨域访问权限。'
            : e.message;
        setStatus(message, 'warn');
      } finally {
        busy.value = false;
      }
    }

    return {
      options, busy, valid, status, statusTone, stats, draggingFile, onDropFile,
      gistToken, gistIdInput, showToken, rememberGist, hasSavedCreds,
      gistAccount, activeGistId, gistRemote, gistMeta,
      toggleRememberGist, forgetSavedGist, gistLogout, copyText,
      url, name, pass, account, remote, writable,
      run, logout
    };
  },
  template: `
  <div class="li-backup" :class="{ 'is-modal': modal }">
    <div class="li-sync-overview" aria-label="当前本地配置概览">
      <div class="li-sync-stat">
        <span class="li-sync-icon is-blue"><MacSymbol name="globe" :size="16" /></span>
        <div><strong>{{ stats.totalLinks }} 个网址</strong><small>含 {{ stats.customLinks }} 个自定义</small></div>
      </div>
      <div class="li-sync-stat">
        <span class="li-sync-icon is-green"><MacSymbol name="list" :size="16" /></span>
        <div><strong>{{ stats.totalTodos }} 项待办</strong><small>{{ stats.pendingTodos }} 项进行中</small></div>
      </div>
      <div class="li-sync-stat">
        <span class="li-sync-icon is-orange"><MacSymbol name="clock" :size="16" /></span>
        <div><strong>{{ stats.countdowns }} 个倒计时</strong><small>目标日与纪念日</small></div>
      </div>
      <div class="li-sync-stat">
        <span class="li-sync-icon is-teal"><MacSymbol name="photos" :size="16" /></span>
        <div><strong>{{ stats.wallpaper }}</strong><small>壁纸与液态玻璃</small></div>
      </div>
    </div>

    <section class="glass-panel-card li-json-card" :class="{ 'is-drop-active': draggingFile }"
      @dragover.prevent="draggingFile = true" @dragleave.self="draggingFile = false" @drop.prevent="onDropFile">
      <div class="li-card-head">
        <span class="settings-tile" style="--tile-tint:#007aff"><MacSymbol name="download" :size="15" /></span>
        <div>
          <h3>JSON 配置导出与导入</h3>
          <small>选择要打包或恢复的配置模块，也可直接将 .json 备份文件拖入此处</small>
        </div>
      </div>

      <div class="li-module-list" role="group" aria-label="选择同步模块">
        <label class="li-module-row">
          <input type="checkbox" v-model="options.desktop" />
          <span>
            <strong>桌面、自定义网址、文件夹与程序坞</strong>
            <small>包含自定义书签网址、图标、常用网站与各工作区排列</small>
          </span>
        </label>
        <label class="li-module-row">
          <input type="checkbox" v-model="options.schedule" />
          <span>
            <strong>待办事项与个人倒计时</strong>
            <small>包含待办清单、重复提醒周期以及全部目标日倒计时卡片</small>
          </span>
        </label>
        <label class="li-module-row">
          <input type="checkbox" v-model="options.appearance" />
          <span>
            <strong>壁纸设置、液态玻璃与系统外观</strong>
            <small>包含自动壁纸、自定义壁纸链接、日夜轮换及毛玻璃折射参数</small>
          </span>
        </label>
      </div>

      <div class="li-row li-backup-actions">
        <button type="button" class="apple-btn" :disabled="busy || !valid" @click="run('export')">
          <MacSymbol name="download" :size="15" />导出 JSON
        </button>
        <button type="button" class="apple-btn secondary" :disabled="busy || !valid" @click="$refs.pick.click()">
          <MacSymbol name="upload" :size="15" />导入 JSON
        </button>
        <button type="button" class="apple-btn secondary" :disabled="busy || !valid" @click="run('copyJson')">
          <MacSymbol name="copy" :size="14" />复制配置
        </button>
        <input hidden type="file" ref="pick" accept=".json,application/json"
          @change="$event.target.files[0] && run('import', $event.target.files[0]); $event.target.value = ''" />
        <button type="button" class="text-action" :disabled="busy || !valid" @click="run('undo')">恢复上次副本</button>
      </div>
      <small class="li-privacy-note">安全说明：导出文件与云端备份均不含联系人、邮件、锁定笔记及任何密码或 Token。每次恢复前均自动留存本机副本。</small>
    </section>

    <section class="glass-panel-card li-gist-card">
      <div class="li-card-head">
        <span class="settings-tile" style="--tile-tint:#24292f">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 .5a12 12 0 0 0-3.8 23.38c.6.11.82-.26.82-.58v-2.16c-3.34.73-4.04-1.42-4.04-1.42-.55-1.38-1.33-1.75-1.33-1.75-1.09-.74.08-.73.08-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.8 1.3 3.49 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.12-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6.02 0c2.28-1.55 3.29-1.23 3.29-1.23.66 1.66.25 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.62-5.48 5.92.43.37.81 1.1.81 2.22v3.29c0 .32.21.7.82.58A12 12 0 0 0 12 .5Z"/>
          </svg>
        </span>
        <div>
          <div class="li-title-line">
            <h3>GitHub Gist 云端同步</h3>
            <span class="li-pill-badge">跨设备无缝同步</span>
          </div>
          <small>支持填写拥有 gist 权限的个人 Token，自动同步到私密 Gist（Li-Desktop.json）</small>
        </div>
      </div>

      <form v-if="!gistAccount" class="system-fields" @submit.prevent="run('gistConnect')" autocomplete="off">
        <label>个人访问令牌 (GitHub Token)
          <div class="li-token-field">
            <input class="apple-input" v-model.trim="gistToken" :type="showToken ? 'text' : 'password'"
              placeholder="ghp_… 或 github_pat_…（需勾选 gist 权限）" autocomplete="off" spellcheck="false" required />
            <button type="button" class="icon-btn li-token-eye" :aria-label="showToken ? '隐藏令牌' : '显示令牌'"
              :title="showToken ? '隐藏令牌' : '显示令牌'" @click="showToken = !showToken">
              <MacSymbol :name="showToken ? 'eyeOff' : 'eye'" :size="16" />
            </button>
          </div>
        </label>
        <label>Gist ID（可选）
          <input class="apple-input" v-model.trim="gistIdInput" type="text"
            placeholder="留空自动查找已有备份或新建私密 Gist，也可填已有 ID / 链接" autocomplete="off" spellcheck="false" />
        </label>
        <div class="setting-row li-remember-row">
          <span>在此浏览器记住 Token<small>仅保存在本机浏览器中，方便下次一键同步</small></span>
          <button type="button" class="apple-switch" role="switch" aria-label="在此浏览器记住 Token"
            :aria-checked="rememberGist" :class="{ on: rememberGist }" @click="toggleRememberGist"></button>
        </div>
        <div class="li-row li-backup-actions">
          <button type="submit" class="apple-btn" :disabled="busy || !gistToken">
            <MacSymbol name="cloud" :size="15" />连接 GitHub Gist
          </button>
          <button type="button" class="apple-btn secondary" :disabled="busy || !valid || !gistToken" @click="run('gistQuickPush')">
            <MacSymbol name="send" :size="14" />一键同步到 Gist
          </button>
          <button v-if="hasSavedCreds" type="button" class="text-action" :disabled="busy" @click="forgetSavedGist">清除已存令牌</button>
        </div>
      </form>

      <template v-else>
        <div class="li-sync-connected">
          <div class="li-sync-identity">
            <span class="li-status-dot" aria-hidden="true"></span>
            <strong>{{ gistAccount }}</strong>
            <code v-if="activeGistId" class="li-gist-chip" :title="activeGistId">{{ activeGistId.slice(0, 12) }}</code>
            <button v-if="activeGistId" type="button" class="li-chip-btn" @click="copyText(activeGistId, ' Gist ID')">复制 ID</button>
          </div>
          <button type="button" class="text-action" :disabled="busy" @click="gistLogout">断开连接</button>
        </div>

        <div v-if="gistMeta" class="li-remote-summary">
          <span>云端备份：{{ gistMeta.created ? new Date(gistMeta.created).toLocaleString('zh-CN') : '可用' }}</span>
          <small>
            <template v-if="gistMeta.hasDesktop">网址 {{ gistMeta.links }} 个</template>
            <template v-if="gistMeta.todos !== null"> · 待办 {{ gistMeta.todos }} 项</template>
            <template v-if="gistMeta.countdowns !== null"> · 倒计时 {{ gistMeta.countdowns }} 个</template>
            <template v-if="gistMeta.hasAppearance"> · 含壁纸与外观</template>
          </small>
        </div>

        <div class="setting-row li-remember-row">
          <span>在此浏览器记住 Token</span>
          <button type="button" class="apple-switch" role="switch" aria-label="在此浏览器记住 Token"
            :aria-checked="rememberGist" :class="{ on: rememberGist }" @click="toggleRememberGist"></button>
        </div>

        <div class="li-row li-backup-actions">
          <button type="button" class="apple-btn" :disabled="busy || !valid" @click="run('gistPush')">
            <MacSymbol name="send" :size="14" />同步到 Gist
          </button>
          <button type="button" class="apple-btn secondary" :disabled="busy || !valid || !gistRemote" @click="run('gistPull')">
            <MacSymbol name="download" :size="15" />从 Gist 恢复
          </button>
          <button type="button" class="text-action" :disabled="busy" @click="run('gistRefresh')">刷新云端</button>
        </div>
      </template>
    </section>

    <section class="glass-panel-card">
      <div class="li-card-head">
        <span class="settings-tile" style="--tile-tint:#0879df"><MacSymbol name="cloud" :size="15" /></span>
        <div>
          <h3>WebDAV 账号与设备同步</h3>
          <small>使用已有私人云盘账号。需要支持跨域请求的 HTTPS 文件夹。登录后手动选择上传或恢复，关闭此面板即退出。</small>
        </div>
      </div>
      <form v-if="!account" class="system-fields" @submit.prevent="run('login')" autocomplete="off">
        <label>云盘文件夹<input class="apple-input" v-model.trim="url" type="url" placeholder="https://…/dav/" required /></label>
        <label>用户名<input class="apple-input" v-model.trim="name" required /></label>
        <label>应用密码<input class="apple-input" v-model="pass" type="password" autocomplete="off" required /></label>
        <button class="apple-btn" :disabled="busy">登录并查看备份</button>
      </form>
      <template v-else>
        <div class="li-row"><strong>{{ account }}</strong><button class="text-action" :disabled="busy" @click="logout">退出登录</button></div>
        <div class="li-row">
          <button class="apple-btn" :disabled="busy || !valid || !writable" @click="run('push')">上传至云盘</button>
          <button class="apple-btn secondary" :disabled="busy || !valid || !remote" @click="run('pull')">恢复到本机</button>
          <button class="text-action" :disabled="busy" @click="run('refresh')">刷新版本</button>
        </div>
        <small v-if="!writable">未读取到版本标记。请刷新版本，或让云盘允许读取 ETag 后再覆盖。</small>
      </template>
    </section>

    <p v-if="busy || status" role="status" class="li-sync-status" :class="{ 'is-warn': !busy && statusTone === 'warn', 'is-ok': !busy && statusTone === 'ok' }">
      <MacSymbol :name="busy ? 'refresh' : statusTone === 'warn' ? 'info' : 'check'" :size="15" />
      <span>{{ busy ? '正在处理…' : status }}</span>
    </p>
  </div>`
};
