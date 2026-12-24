/**
 * Built-in Productivity Apps:
 * BrowserApp (Safari Startpage + Embedded/External), FilesApp (访达 + 废纸篓), OfficeApp (Word/Excel/PPT), MailApp
 */
import { ref, reactive, computed, h, watch, nextTick, toRef } from '../../vendor/vue.esm-browser.prod.js';
import { state, APP_META, restoreFromTrash, saveTrash, notify } from '../store/state.js';
import { storePut, storeDelete } from '../store/db.js';
import { resolveIconSvg } from '../data/icons.js';
import { confirmAction } from '../components/Dialogs.js';
import { MacSymbol } from '../components/MacSymbol.js';

const symbols = {
  home: 'M2 10 10 3l8 7m-14 0v7h4v-5h4v5h4v-7',
  external: 'M10 4H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-5M9 11l8-8m-5 0h5v5',
  arrow: 'M3 10h14m-6-6 6 6-6 6',
  disk: 'M2 12h16v4H2zM2 12l2.5-8h11l2.5 8m-4 2h1',
  star: 'M10 2l2.5 5.2L18 8l-4 4 .95 5.5L10 15l-4.95 2.5L6 12 2 8l5.5-.8Z',
  doc: 'M4 2h8l4 4v12H4ZM11 2v5h5M7.5 10h5M7.5 13h5',
  table: 'M2 3h16v14H2Zm0 5h16M2 12.5h16M8 8v9',
  slides: 'M2 3h16v10H2ZM10 13v4M6 17h8',
  inbox: 'M2 12l2.5-8h11l2.5 8v4H2ZM2 11h5l1.5 2h3l1.5-2h5',
  sent: 'M2 9 18 2l-6 16-3-7ZM9 11l9-9'
};
function ToolIcon({ name }) {
  if (!symbols[name]) return h(MacSymbol, { name, size: 17, class: 'productivity-symbol' });
  return h('svg', {
    class: 'productivity-symbol', viewBox: '0 0 20 20', width: 17, height: 17,
    fill: 'none', stroke: 'currentColor', 'stroke-width': 1.55,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': true
  }, [h('path', { d: symbols[name] })]);
}

export const BrowserApp = {
  components: { ToolIcon },
  setup() {
    const favorites = [
      { title: '必应搜索', url: 'https://www.bing.com', icon: 'assets/ui/business/bing.svg' },
      { title: '维基百科', url: 'https://zh.wikipedia.org', glyph: 'W' },
      { title: '哔哩哔哩', url: 'https://www.bilibili.com', glyph: 'bili', tint: '#df4d7c' },
      { title: '百度一下', url: 'https://www.baidu.com', icon: 'assets/ui/business/baidu.svg' },
      { title: 'LINUX DO', url: 'https://linux.do', icon: 'navigation/icons/linux.webp' },
      { title: 'GitHub', url: 'https://github.com', icon: 'assets/ui/business/github.svg' },
      { title: 'Google', url: 'https://www.google.com', icon: 'assets/ui/business/google.svg' },
      { title: 'DuckDuckGo', url: 'https://duckduckgo.com', glyph: 'D', tint: '#dd522e' }
    ];
    const addressInput = ref(state.browserInitialUrl || '');
    const activeUrl = ref(state.browserInitialUrl || '');

    function goUrl(target) {
      let raw = (target ?? addressInput.value).trim();
      if (!raw) { addressInput.value = ''; activeUrl.value = ''; return; }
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
    <div class="safari-app">
      <div class="safari-toolbar">
        <button class="icon-btn" title="起始页" aria-label="起始页" @click="goUrl('')">
          <ToolIcon name="home" />
        </button>
        <form @submit.prevent="goUrl()">
          <input v-model="addressInput" class="apple-input" aria-label="搜索或输入网址"
            placeholder="搜索或输入网址" autocomplete="off" autocapitalize="off" spellcheck="false" />
          <button type="submit" class="icon-btn" title="前往" aria-label="前往" :disabled="!addressInput.trim()">
            <ToolIcon name="arrow" />
          </button>
        </form>
        <button class="icon-btn" title="在新标签页打开" aria-label="在新标签页打开"
          :disabled="!activeUrl" @click="openExternal(activeUrl)">
          <ToolIcon name="external" />
        </button>
      </div>

      <div v-if="!activeUrl" class="app-main-pane safari-start">
        <section>
          <h2>个人收藏</h2>
          <div class="safari-favorites">
            <button v-for="fav in favorites" :key="fav.url" @click="goUrl(fav.url)" :title="fav.url">
              <span class="safari-tile" :class="{ tinted: fav.tint }" :style="{backgroundColor: fav.tint}" aria-hidden="true">
                <img v-if="fav.icon" :src="'../' + fav.icon" alt="" />
                <span v-else>{{ fav.glyph }}</span>
              </span>
              {{ fav.title }}
            </button>
          </div>
        </section>
      </div>

      <template v-else>
        <div class="safari-notice">
          <span>部分网站不支持内嵌预览。</span>
          <button class="apple-btn secondary" @click="openExternal(activeUrl)">在新标签页打开</button>
        </div>
        <iframe :src="activeUrl" title="网页预览"></iframe>
      </template>
    </div>
  `
};

export const FilesApp = {
  components: { ToolIcon },
  setup() {
    const section = toRef(state, 'filesInitialSection');
    const selectedFile = ref(null);
    const newFileName = ref('');

    watch(section, (current) => {
      selectedFile.value = null;
      const finder = state.windows.find(win => win.appId === 'files');
      if (finder) finder.title = current === 'trash' ? '废纸篓' : APP_META.files.title;
    });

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
      if (!await confirmAction({
        title: `永久删除“${f.name}”？`,
        message: '此文件将从本地磁盘删除，无法从废纸篓恢复。',
        confirmLabel: '删除',
        destructive: true
      })) return;
      const idx = state.files.findIndex((x) => x.id === f.id);
      if (idx !== -1) state.files.splice(idx, 1);
      await storeDelete('files', f.id);
      if (selectedFile.value?.id === f.id) selectedFile.value = null;
    }

    async function emptyTrash() {
      if (!await confirmAction({
        title: '确定要清空废纸篓吗？',
        message: `将永久移除废纸篓中的 ${state.trash.length} 个项目。此操作无法撤销。`,
        confirmLabel: '清空废纸篓',
        destructive: true
      })) return;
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
    <div class="app-split-layout finder-app">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">个人空间</div>
        <button class="sidebar-nav-btn" :class="{ active: section === 'disk' }" :aria-pressed="section === 'disk'" @click="section = 'disk'">
          <ToolIcon name="disk" /> 本地磁盘 <small>{{ state.files.length }}</small>
        </button>
        <button class="sidebar-nav-btn" :class="{ active: section === 'favorites' }" :aria-pressed="section === 'favorites'" @click="section = 'favorites'">
          <ToolIcon name="star" /> 个人收藏
        </button>
        <button class="sidebar-nav-btn" :class="{ active: section === 'webdav' }" :aria-pressed="section === 'webdav'" @click="section = 'webdav'">
          <ToolIcon name="cloud" /> WebDAV
        </button>
        <div class="sidebar-group-title">位置</div>
        <button class="sidebar-nav-btn" :class="{ active: section === 'trash' }" :aria-pressed="section === 'trash'" @click="section = 'trash'">
          <ToolIcon name="trash" /> 废纸篓 <small>{{ state.trash.length }}</small>
        </button>
      </aside>

      <main class="app-main-pane">
        <template v-if="section === 'trash'">
          <div class="finder-toolbar">
            <h3>废纸篓</h3>
            <button v-if="state.trash.length" class="apple-btn danger" @click="emptyTrash">清空废纸篓</button>
          </div>
          <div v-if="!state.trash.length" class="finder-empty">
            <ToolIcon name="trash" />
            <h3>废纸篓为空</h3>
            可在这里恢复从桌面移除的图标。
          </div>
          <div v-for="item in state.trash" :key="item.id" class="finder-row">
            <span class="finder-item-icon" aria-hidden="true" v-html="resolveIconSvg(item)"></span>
            <div class="finder-details">
              <strong>{{ item.title }}</strong>
              <small>删除时间 {{ item.deletedAt }}</small>
            </div>
            <button class="apple-btn secondary" @click="restoreFromTrash(item)">放回原处</button>
          </div>
        </template>

        <template v-else-if="section === 'webdav'">
          <form class="glass-panel-card finder-cloud" autocomplete="off"
            @submit.prevent="notify('WebDAV 本地演示', '未连接外部服务器')">
            <h3>WebDAV 私有云盘</h3>
            <p>本地演示，不会连接到外部服务器。请勿输入真实密码。</p>
            <label>服务器地址<input class="apple-input" placeholder="https://nas.example.com:5244/dav" /></label>
            <label>用户名<input class="apple-input" /></label>
            <label>应用密码<input type="password" class="apple-input" autocomplete="new-password" /></label>
            <button type="submit" class="apple-btn">测试连接</button>
          </form>
        </template>

        <template v-else>
          <form @submit.prevent="createTextFile" class="finder-toolbar">
            <input v-model="newFileName" class="apple-input" aria-label="文件名" placeholder="文件名，如 笔记.md" />
            <button type="submit" class="apple-btn"><ToolIcon name="plus" /> 新建文件</button>
          </form>
          <div v-if="!visibleFiles.length" class="finder-empty">没有文件</div>
          <div v-for="f in visibleFiles" :key="f.id" class="finder-row" :class="{ selected: selectedFile?.id === f.id }">
            <button class="finder-file" :aria-pressed="selectedFile?.id === f.id" @click="selectedFile = f">
              <ToolIcon name="doc" />
              <span class="finder-details">
                <strong>{{ f.name }}</strong>
                <small>{{ f.type }} · {{ f.size }} · {{ f.updatedAt }}</small>
              </span>
            </button>
            <button class="icon-btn finder-delete" title="删除" :aria-label="'删除 ' + f.name" @click="deleteFile(f)">
              <ToolIcon name="trash" />
            </button>
          </div>

          <label v-if="selectedFile" class="finder-preview">
            {{ selectedFile.name }}
            <textarea class="apple-input" v-model="selectedFile.content" aria-label="编辑文件内容"></textarea>
          </label>
        </template>
      </main>
    </div>
  `
};

export const OfficeApp = {
  components: { ToolIcon },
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
      { title: 'macOS 27.3 · iOS 27.2 液态玻璃架构', sub: 'Apple Liquid Glass × Vue 3 双端自适应导航系统' },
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
        <button class="sidebar-nav-btn" :class="{ active: tab === 'word' }" :aria-pressed="tab === 'word'" @click="tab = 'word'"><ToolIcon name="doc" /> Word 文档</button>
        <button class="sidebar-nav-btn" :class="{ active: tab === 'excel' }" :aria-pressed="tab === 'excel'" @click="tab = 'excel'"><ToolIcon name="table" /> Excel 表格</button>
        <button class="sidebar-nav-btn" :class="{ active: tab === 'ppt' }" :aria-pressed="tab === 'ppt'" @click="tab = 'ppt'"><ToolIcon name="slides" /> PowerPoint 演示</button>
      </aside>

      <main class="app-main-pane office-app">
        <div v-show="tab === 'word'">
          <div class="office-caption">点击文稿即可编辑</div>
          <div contenteditable="true" role="textbox" aria-multiline="true" aria-label="Word 文档"
            class="office-paper selectable-text" v-html="wordHtml"></div>
        </div>

        <div v-if="tab === 'excel'">
          <div class="office-caption">Excel Demo.xlsx · 修改数值后自动计算合计</div>
          <div class="office-grid">
            <table>
              <tbody>
                <tr v-for="(row, r) in grid" :key="r">
                  <td v-for="(cell, c) in row" :key="c">
                    <input v-model="grid[r][c]" class="apple-input" :aria-label="'第 ' + (r+1) + ' 行，第 ' + (c+1) + ' 列'" />
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td>自动合计</td>
                  <td v-for="c in [1,2,3]" :key="c">{{ colSum(c) }}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div v-else-if="tab === 'ppt'">
          <div class="office-slide">
            <h2>{{ slides[slideIdx].title }}</h2>
            <p>{{ slides[slideIdx].sub }}</p>
          </div>
          <div class="office-pager">
            <button class="apple-btn secondary" @click="slideIdx = (slideIdx - 1 + slides.length) % slides.length">
              <ToolIcon name="back" /> 上一页
            </button>
            <span aria-live="polite">{{ slideIdx + 1 }} / {{ slides.length }}</span>
            <button class="apple-btn secondary" @click="slideIdx = (slideIdx + 1) % slides.length">
              下一页 <ToolIcon name="forward" />
            </button>
          </div>
        </div>
      </main>
    </div>
  `
};

export const MailApp = {
  components: { ToolIcon },
  setup() {
    const folder = ref('inbox');
    const selectedId = ref(null);
    const recipientInput = ref(null);
    const composeButton = ref(null);
    const composing = ref(false);
    const to = ref('');
    const subject = ref('');
    const body = ref('');

    const list = computed(() => {
      if (folder.value === 'starred') return state.emails.filter((e) => e.starred);
      if (folder.value === 'sent') return state.emails.filter((e) => e.folder === 'sent');
      return state.emails.filter((e) => e.folder === 'inbox');
    });

    const selected = computed(() => list.value.find(m => m.id === selectedId.value) || list.value[0]);

    function selectFolder(name) {
      folder.value = name;
      selectedId.value = null;
      composing.value = false;
    }

    async function setComposing(value) {
      composing.value = value;
      await nextTick();
      (value ? recipientInput : composeButton).value?.focus();
    }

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
      selectedId.value = m.id;
      to.value = ''; subject.value = ''; body.value = '';
      notify('已添加到“已发送”', '本地演示，邮件未实际投递。');
    }

    return {
      folder, selected, selectedId, composing, to, subject, body, list,
      recipientInput, composeButton, sendMail, selectFolder, setComposing
    };
  },
  template: `
    <div class="app-split-layout mail-app">
      <aside class="app-sidebar">
        <button ref="composeButton" class="apple-btn" @click="setComposing(true)">
          <ToolIcon name="compose" /> 写邮件
        </button>
        <div class="sidebar-group-title">我的邮箱</div>
        <button class="sidebar-nav-btn" :class="{ active: !composing && folder === 'inbox' }" :aria-pressed="!composing && folder === 'inbox'" @click="selectFolder('inbox')">
          <ToolIcon name="inbox" /> 收件箱
        </button>
        <button class="sidebar-nav-btn" :class="{ active: !composing && folder === 'starred' }" :aria-pressed="!composing && folder === 'starred'" @click="selectFolder('starred')">
          <ToolIcon name="star" /> 星标邮件
        </button>
        <button class="sidebar-nav-btn" :class="{ active: !composing && folder === 'sent' }" :aria-pressed="!composing && folder === 'sent'" @click="selectFolder('sent')">
          <ToolIcon name="sent" /> 已发送
        </button>
      </aside>

      <main class="app-main-pane">
        <form v-if="composing" class="mail-compose glass-panel-card" @submit.prevent="sendMail" @keydown.esc.stop="setComposing(false)">
          <h3>新邮件</h3>
          <p>本地演示，邮件不会实际投递。</p>
          <label>收件人
            <input ref="recipientInput" v-model="to" class="apple-input" placeholder="friend@example.com" inputmode="email" required />
          </label>
          <label>主题
            <input v-model="subject" class="apple-input" required />
          </label>
          <textarea v-model="body" rows="7" class="apple-input" aria-label="邮件正文" placeholder="输入邮件正文…"></textarea>
          <div>
            <button type="button" class="apple-btn secondary" @click="setComposing(false)">取消</button>
            <button type="submit" class="apple-btn" :disabled="!to.trim() || !subject.trim()">
              <ToolIcon name="sent" /> 发送邮件
            </button>
          </div>
        </form>

        <div v-else-if="list.length" class="mail-columns">
          <div class="mail-list">
            <button v-for="m in list" :key="m.id" :aria-pressed="selected?.id === m.id"
              :class="{ unread: m.unread }" @click="selectedId = m.id; m.unread = false">
              <strong>{{ m.subject }}</strong>
              <small>{{ m.from }} · {{ m.date }}</small>
            </button>
          </div>

          <article v-if="selected" class="mail-reader selectable-text">
            <header>
              <h3>{{ selected.subject }}</h3>
              <button class="icon-btn" :aria-pressed="selected.starred" aria-label="星标邮件"
                :title="selected.starred ? '取消星标' : '添加星标'" @click="selected.starred = !selected.starred">
                <ToolIcon name="star" />
              </button>
            </header>
            <small>{{ selected.from }} · {{ selected.date }}</small>
            <p>{{ selected.body }}</p>
          </article>
        </div>
        <div v-else class="mail-empty">没有邮件</div>
      </main>
    </div>
  `
};
