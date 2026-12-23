/**
 * Built-in Productivity Apps:
 * BrowserApp (Safari Startpage + Embedded/External), FilesApp (访达 + 废纸篓), OfficeApp (Word/Excel/PPT), MailApp
 */
import { ref, reactive, computed } from '../../vendor/vue.esm-browser.prod.js';
import { state, restoreFromTrash, saveTrash, notify } from '../store/state.js';
import { storePut, storeDelete } from '../store/db.js';
import { resolveIconSvg } from '../data/icons.js';

export const BrowserApp = {
  setup() {
    const favorites = reactive([
      { title: '必应搜索', url: 'https://www.bing.com', icon: '🔍' },
      { title: '维基百科', url: 'https://zh.wikipedia.org', icon: '📖' },
      { title: '哔哩哔哩', url: 'https://www.bilibili.com', icon: '📺' },
      { title: '百度一下', url: 'https://www.baidu.com', icon: '🐾' },
      { title: 'LINUX DO', url: 'https://linux.do', icon: '🐧' },
      { title: 'GitHub', url: 'https://github.com', icon: '🐙' },
      { title: 'Google', url: 'https://www.google.com', icon: '🌐' },
      { title: 'DuckDuckGo', url: 'https://duckduckgo.com', icon: '🦆' }
    ]);
    const addressInput = ref(state.browserInitialUrl || '');
    const activeUrl = ref(state.browserInitialUrl || '');

    function goUrl(target) {
      let raw = (target ?? addressInput.value).trim();
      if (!raw) { activeUrl.value = ''; return; }
      if (!/^https?:\/\//i.test(raw)) {
        if (raw.includes('.') && !raw.includes(' ')) raw = 'https://' + raw;
        else raw = 'https://www.bing.com/search?q=' + encodeURIComponent(raw);
      }
      addressInput.value = raw;
      activeUrl.value = raw;
    }

    function openExternal(url) {
      if (url) window.open(url, '_blank', 'noopener');
    }

    return { favorites, addressInput, activeUrl, goUrl, openExternal };
  },
  template: `
    <div style="width:100%;height:100%;display:flex;flex-direction:column;">
      <div style="padding:8px 14px;border-bottom:1px solid var(--border-subtle);display:flex;gap:8px;align-items:center;">
        <button class="apple-btn secondary" @click="activeUrl = ''; addressInput = ''">🏠 起始页</button>
        <form @submit.prevent="goUrl()" style="flex:1;display:flex;gap:6px;">
          <input v-model="addressInput" class="apple-input" style="flex:1;" placeholder="输入网址或搜索词…" />
          <button type="submit" class="apple-btn">前往</button>
        </form>
        <button v-if="activeUrl" class="apple-btn secondary" @click="openExternal(activeUrl)">新标签页打开 ↗</button>
      </div>

      <div v-if="!activeUrl" class="app-main-pane" style="display:flex;flex-direction:column;align-items:center;justify-content:center;">
        <div style="font-size:24px;font-weight:700;margin-bottom:6px;">个人收藏</div>
        <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:22px;">点击图标在内置框架预览或新标签页高速打开</div>
        <div style="display:grid;grid-template-columns:repeat(4,120px);gap:16px;">
          <div
            v-for="fav in favorites"
            :key="fav.url"
            class="glass-panel-card"
            style="margin:0;text-align:center;cursor:pointer;padding:16px 10px;"
            @click="goUrl(fav.url)"
          >
            <div style="font-size:28px;margin-bottom:6px;">{{ fav.icon }}</div>
            <div style="font-size:13px;font-weight:600;">{{ fav.title }}</div>
          </div>
        </div>
      </div>

      <div v-else style="flex:1;display:flex;flex-direction:column;background:#fff;position:relative;">
        <div style="padding:6px 12px;background:#fef3c7;color:#92400e;font-size:12px;display:flex;justify-content:space-between;align-items:center;">
          <span>提示：部分大型网站限制 iframe 嵌套，若白屏请点击右侧在新标签页打开</span>
          <button style="color:#1d4ed8;font-weight:700;" @click="openExternal(activeUrl)">立即外部打开 ↗</button>
        </div>
        <iframe :src="activeUrl" style="flex:1;border:none;width:100%;"></iframe>
      </div>
    </div>
  `
};

export const FilesApp = {
  setup() {
    const section = ref(state.filesInitialSection || 'disk');
    const selectedFile = ref(null);
    const newFileName = ref('');

    const visibleFiles = computed(() => {
      if (section.value === 'favorites') return state.files.filter((f) => f.folder === 'favorites');
      return state.files;
    });

    async function createTextFile() {
      const name = newFileName.value.trim() || `新建文档_${state.files.length + 1}.md`;
      const f = {
        id: 'fl-' + Date.now(),
        name,
        size: '1.0 KB',
        type: '文档',
        folder: section.value === 'favorites' ? 'favorites' : 'disk',
        updatedAt: new Date().toLocaleString('zh-CN'),
        content: `# ${name}\n\n创建于 Mac OS 本地访达磁盘。`
      };
      state.files.unshift(f);
      await storePut('files', f);
      newFileName.value = '';
      selectedFile.value = f;
      notify('文件已创建', name);
    }

    async function deleteFile(f) {
      const idx = state.files.findIndex((x) => x.id === f.id);
      if (idx !== -1) state.files.splice(idx, 1);
      await storeDelete('files', f.id);
      if (selectedFile.value?.id === f.id) selectedFile.value = null;
    }

    async function emptyTrash() {
      state.trash = [];
      await saveTrash();
      notify('废纸篓已清空');
    }

    return {
      state,
      section,
      selectedFile,
      newFileName,
      visibleFiles,
      resolveIconSvg,
      createTextFile,
      deleteFile,
      notify,
      restoreFromTrash,
      emptyTrash
    };
  },
  template: `
    <div class="app-split-layout">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">个人空间</div>
        <button class="sidebar-nav-btn" :class="{ active: section === 'disk' }" @click="section = 'disk'">💽 本地磁盘 ({{ state.files.length }})</button>
        <button class="sidebar-nav-btn" :class="{ active: section === 'favorites' }" @click="section = 'favorites'">⭐ 个人收藏</button>
        <button class="sidebar-nav-btn" :class="{ active: section === 'webdav' }" @click="section = 'webdav'">☁️ WebDAV / 跨盘同步</button>
        <div class="sidebar-group-title" style="margin-top:10px;">位置</div>
        <button class="sidebar-nav-btn" :class="{ active: section === 'trash' }" @click="section = 'trash'">🗑️ 废纸篓 ({{ state.trash.length }})</button>
      </aside>

      <main class="app-main-pane">
        <!-- Trash View -->
        <template v-if="section === 'trash'">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <div style="font-size:18px;font-weight:700;">废纸篓 ({{ state.trash.length }})</div>
            <button v-if="state.trash.length" class="apple-btn danger" @click="emptyTrash">清空废纸篓</button>
          </div>
          <div v-if="!state.trash.length" class="glass-panel-card" style="text-align:center;padding:40px;color:var(--text-muted);">
            废纸篓为空 · 从桌面移除的图标会暂存在这里，随时可一键放回原处
          </div>
          <div v-for="item in state.trash" :key="item.id" class="glass-panel-card" style="display:flex;align-items:center;justify-content:space-between;">
            <div style="display:flex;align-items:center;gap:12px;">
              <div style="width:40px;height:40px;" v-html="resolveIconSvg(item)"></div>
              <div>
                <div style="font-weight:600;">{{ item.title }}</div>
                <div style="font-size:12px;color:var(--text-secondary);">删除时间：{{ item.deletedAt }}</div>
              </div>
            </div>
            <button class="apple-btn" @click="restoreFromTrash(item)">放回原处</button>
          </div>
        </template>

        <!-- WebDAV Info -->
        <template v-else-if="section === 'webdav'">
          <div class="glass-panel-card">
            <div style="font-size:16px;font-weight:700;margin-bottom:6px;">WebDAV 私有云盘挂载</div>
            <div style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;">支持挂载 Alist / OpenList / 群晖 NAS WebDAV 目录。</div>
            <div style="display:flex;flex-direction:column;gap:8px;max-width:420px;">
              <input class="apple-input" placeholder="https://nas.example.com:5244/dav" />
              <input class="apple-input" placeholder="用户名" />
              <input type="password" class="apple-input" placeholder="应用密码" />
              <button class="apple-btn" @click="notify('WebDAV 本地演示', '未连接外部服务器')">测试连接 (本地演示)</button>
            </div>
          </div>
        </template>

        <!-- Local Files Disk -->
        <template v-else>
          <form @submit.prevent="createTextFile" style="display:flex;gap:8px;margin-bottom:14px;">
            <input v-model="newFileName" class="apple-input" style="flex:1;" placeholder="输入文件名 (如 笔记.md) 回车新建本地文件…" />
            <button type="submit" class="apple-btn">＋ 新建文件</button>
          </form>

          <div v-for="f in visibleFiles" :key="f.id" class="glass-panel-card" style="display:flex;justify-content:space-between;align-items:center;cursor:pointer;" @click="selectedFile = f">
            <div>
              <div style="font-weight:600;">📄 {{ f.name }}</div>
              <div style="font-size:12px;color:var(--text-secondary);">{{ f.type }} · {{ f.size }} · {{ f.updatedAt }}</div>
            </div>
            <button class="apple-btn secondary" @click.stop="deleteFile(f)">删除</button>
          </div>

          <div v-if="selectedFile" class="glass-panel-card" style="margin-top:14px;">
            <div style="font-weight:700;margin-bottom:8px;">文件内容预览 / 编辑：{{ selectedFile.name }}</div>
            <textarea
              v-model="selectedFile.content"
              style="width:100%;height:140px;padding:10px;border-radius:9px;background:var(--surface-input);color:var(--text-primary);border:1px solid var(--border-subtle);"
            ></textarea>
          </div>
        </template>
      </main>
    </div>
  `
};

export const OfficeApp = {
  setup() {
    const tab = ref('word');
    const wordHtml = ref('<h2>Word 在线文档演示.docx</h2><p>欢迎使用 Mac OS 内置 <b>Office 轻量办公套件</b>！你可以直接在此编辑排版正文内容。</p><ul><li>支持本地实时编辑</li><li>支持 Excel 数值自动求和</li><li>支持 PPT 幻灯片切换演示</li></ul>');
    const grid = reactive([
      ['项目名称', '一季度', '二季度', '三季度'],
      ['云桌面流量', '1200', '1850', '2400'],
      ['新增书签数', '340', '520', '790'],
      ['活跃时长(h)', '85', '110', '156']
    ]);
    const slideIdx = ref(0);
    const slides = [
      { title: 'Mac OS 1.0.6 产品架构汇报', sub: 'Apple Liquid Glass × Vue 3 云桌面导航系统' },
      { title: '核心体验亮点', sub: '响应式小组件布局 · 三态灵动岛 · IndexedDB 离线优先' },
      { title: '高度可定制光学材质', sub: '折射强度 · 玻璃饱和度 · 窗口毛玻璃模糊半径实时可调' }
    ];

    function colSum(c) {
      let s = 0;
      for (let r = 1; r < grid.length; r++) s += parseFloat(grid[r][c]) || 0;
      return s;
    }

    return { tab, wordHtml, grid, colSum, slideIdx, slides };
  },
  template: `
    <div class="app-split-layout">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">Office 套件</div>
        <button class="sidebar-nav-btn" :class="{ active: tab === 'word' }" @click="tab = 'word'">📘 Word 文档</button>
        <button class="sidebar-nav-btn" :class="{ active: tab === 'excel' }" @click="tab = 'excel'">📗 Excel 表格</button>
        <button class="sidebar-nav-btn" :class="{ active: tab === 'ppt' }" @click="tab = 'ppt'">📙 PowerPoint 演示</button>
      </aside>

      <main class="app-main-pane">
        <div v-if="tab === 'word'" class="glass-panel-card">
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;">可直接点击下方画布输入与编辑排版：</div>
          <div
            contenteditable="true"
            class="selectable-text"
            style="min-height:380px;padding:24px;border-radius:12px;background:rgba(255,255,255,0.94);color:#1e293b;line-height:1.75;outline:none;"
            v-html="wordHtml"
          ></div>
        </div>

        <div v-else-if="tab === 'excel'" class="glass-panel-card">
          <div style="font-weight:700;margin-bottom:10px;">Excel Demo.xlsx (修改单元格自动计算底部合计)</div>
          <table style="width:100%;border-collapse:collapse;">
            <tr v-for="(row, r) in grid" :key="r">
              <td v-for="(cell, c) in row" :key="c" style="border:1px solid var(--border-subtle);padding:4px;">
                <input v-model="grid[r][c]" class="apple-input" style="width:100%;border:none;background:transparent;" :style="r===0 ? 'font-weight:700;' : ''" />
              </td>
            </tr>
            <tr style="background:rgba(10,132,255,0.14);font-weight:700;">
              <td style="padding:8px 14px;border:1px solid var(--border-subtle);">自动合计 (SUM)</td>
              <td v-for="c in [1,2,3]" :key="c" style="padding:8px 14px;border:1px solid var(--border-subtle);">{{ colSum(c) }}</td>
            </tr>
          </table>
        </div>

        <div v-else class="glass-panel-card" style="text-align:center;">
          <div style="height:340px;border-radius:16px;background:linear-gradient(135deg,#1e3a8a,#7c3aed);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px;margin-bottom:14px;">
            <div style="font-size:28px;font-weight:800;margin-bottom:12px;">{{ slides[slideIdx].title }}</div>
            <div style="font-size:16px;opacity:0.88;">{{ slides[slideIdx].sub }}</div>
          </div>
          <div style="display:flex;justify-content:center;gap:10px;">
            <button class="apple-btn secondary" @click="slideIdx = (slideIdx - 1 + slides.length) % slides.length">◀ 上一页</button>
            <span style="line-height:34px;font-size:13px;">第 {{ slideIdx + 1 }} / {{ slides.length }} 页</span>
            <button class="apple-btn" @click="slideIdx = (slideIdx + 1) % slides.length">下一页 ▶</button>
          </div>
        </div>
      </main>
    </div>
  `
};

export const MailApp = {
  setup() {
    const folder = ref('inbox');
    const selected = ref(state.emails[0] || null);
    const composing = ref(false);
    const to = ref('');
    const subject = ref('');
    const body = ref('');

    const list = computed(() => {
      if (folder.value === 'starred') return state.emails.filter((e) => e.starred);
      if (folder.value === 'sent') return state.emails.filter((e) => e.folder === 'sent');
      return state.emails.filter((e) => e.folder === 'inbox');
    });

    function sendMail() {
      if (!to.value.trim() || !subject.value.trim()) return;
      const m = {
        id: 'em-' + Date.now(),
        folder: 'sent',
        starred: false,
        unread: false,
        from: `我 -> ${to.value}`,
        subject: subject.value,
        date: '刚刚',
        body: body.value
      };
      state.emails.unshift(m);
      composing.value = false;
      folder.value = 'sent';
      selected.value = m;
      to.value = ''; subject.value = ''; body.value = '';
      notify('邮件已发送', m.subject);
    }

    return { folder, selected, composing, to, subject, body, list, sendMail };
  },
  template: `
    <div class="app-split-layout">
      <aside class="app-sidebar">
        <button class="apple-btn" style="margin-bottom:10px;" @click="composing = true">✉️ 写邮件</button>
        <div class="sidebar-group-title">我的邮箱</div>
        <button class="sidebar-nav-btn" :class="{ active: folder === 'inbox' }" @click="folder = 'inbox'; composing = false">📥 收件箱</button>
        <button class="sidebar-nav-btn" :class="{ active: folder === 'starred' }" @click="folder = 'starred'; composing = false">⭐ 星标邮件</button>
        <button class="sidebar-nav-btn" :class="{ active: folder === 'sent' }" @click="folder = 'sent'; composing = false">📤 已发送</button>
      </aside>

      <main class="app-main-pane">
        <div v-if="composing" class="glass-panel-card">
          <div style="font-size:17px;font-weight:700;margin-bottom:12px;">撰写新邮件</div>
          <form @submit.prevent="sendMail" style="display:flex;flex-direction:column;gap:10px;">
            <input v-model="to" class="apple-input" placeholder="收件人邮箱 (如 friend@example.com)" required />
            <input v-model="subject" class="apple-input" placeholder="邮件主题" required />
            <textarea v-model="body" rows="7" class="apple-input" style="height:auto;padding:10px;" placeholder="输入邮件正文…"></textarea>
            <div style="display:flex;gap:8px;">
              <button type="submit" class="apple-btn">发送邮件</button>
              <button type="button" class="apple-btn secondary" @click="composing = false">取消</button>
            </div>
          </form>
        </div>

        <div v-else style="display:grid;grid-template-columns:250px 1fr;gap:14px;height:100%;">
          <div class="glass-panel-card" style="overflow-y:auto;margin:0;">
            <div
              v-for="m in list"
              :key="m.id"
              style="padding:10px;border-radius:9px;cursor:pointer;margin-bottom:6px;"
              :style="selected?.id === m.id ? 'background:rgba(10,132,255,0.2);' : ''"
              @click="selected = m; m.unread = false"
            >
              <div style="font-weight:700;font-size:13px;">{{ m.subject }}</div>
              <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">{{ m.from }} · {{ m.date }}</div>
            </div>
          </div>

          <div class="glass-panel-card selectable-text" style="margin:0;" v-if="selected">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <div style="font-size:18px;font-weight:700;">{{ selected.subject }}</div>
              <button @click="selected.starred = !selected.starred" style="font-size:18px;">{{ selected.starred ? '⭐' : '☆' }}</button>
            </div>
            <div style="font-size:12.5px;color:var(--text-secondary);margin:6px 0 16px;">{{ selected.from }} · {{ selected.date }}</div>
            <pre style="white-space:pre-wrap;font-family:inherit;line-height:1.7;font-size:14px;">{{ selected.body }}</pre>
          </div>
        </div>
      </main>
    </div>
  `
};
