/**
 * Built-in Productivity Apps:
 * BrowserApp (Safari Startpage + Embedded/External), FilesApp (访达 + 废纸篓), OfficeApp (Word/Excel/PPT), MailApp
 */
import { ref, reactive, computed, h, watch, nextTick, toRef } from '../../vendor/vue.esm-browser.prod.js';
import { state, notify } from '../store/state.js';

import { resolveIconSvg } from '../data/icons.js';
import { confirmAction, MacDialog } from '../components/Dialogs.js';
import { FolderSize } from '../components/FolderSize.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { MailCompose } from './MailCompose.js';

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
      { title: '必应搜索', url: 'https://www.bing.com' },
      { title: '维基百科', url: 'https://zh.wikipedia.org' },
      { title: '哔哩哔哩', url: 'https://www.bilibili.com' },
      { title: '百度一下', url: 'https://www.baidu.com' },
      { title: 'LINUX DO', url: 'https://linux.do' },
      { title: 'GitHub', url: 'https://github.com' },
      { title: 'Google', url: 'https://www.google.com' },
      { title: 'DuckDuckGo', url: 'https://duckduckgo.com' }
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

    return { favorites, resolveIconSvg, addressInput, activeUrl, goUrl, openExternal };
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
              <span class="safari-tile" aria-hidden="true" v-html="resolveIconSvg(fav)"></span>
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

export { FilesApp } from './Finder.js';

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
      { title: '液态玻璃双端导航架构', sub: 'Apple Liquid Glass × Vue 3 双端自适应导航系统' },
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

import { onIntent } from '../store/intent.js';
import { emails } from '../data/people.js';
import { MailPortals, mailPrefs, defaultPortal, portals } from './MailPortals.js';
import { GmailInbox } from './GmailInbox.js';
import { previewMarkup } from './MailBody.js';

export const MailApp = {
  components: { ToolIcon, MailCompose, FolderSize, MacDialog, GmailInbox, MailPortals },
  setup() {
    const folder = ref('inbox');
    const selectedId = ref(null);
    const composer = ref(null);
    const composeButton = ref(null);
    const composing = ref(false);
    const draft = ref(null);
    const folders = computed(() => state.mailFolders);
    const active = computed(() => folders.value.find(item => item.id === folder.value));
    const counts = computed(() => {
      const totals = new Map();
      for (const m of state.emails) totals.set(m.folder, (totals.get(m.folder) || 0) + 1);
      return totals;
    });
    const duplicate = computed(() => draft.value && folders.value.some(item =>
      item.id !== draft.value.id && item.title === draft.value.title.trim()));

    function editFolder(item) {
      draft.value = { ...item };
    }
    function saveFolder() {
      const { id, title, size } = draft.value;
      const item = folders.value.find(folder => folder.id === id);
      if (!title.trim() || duplicate.value) return;
      const [w, h] = size.split('x').map(Number);
      if (item) Object.assign(item, { title: title.trim(), size, w, h });
      else folders.value.push({ id: 'folder-' + Date.now(), title: title.trim(), size, w, h });
      draft.value = null;
      selectFolder('folders');
    }
    async function deleteFolder(item) {
      if (!await confirmAction({
        title: '删除“' + item.title + '”？', message: '其中的邮件会移回原来的邮箱。',
        confirmLabel: '删除', destructive: true
      })) return;
      for (const m of state.emails) if (m.folder === item.id) m.folder = m.original || 'inbox';
      state.mailFolders = folders.value.filter(f => f.id !== item.id);
      selectFolder('folders');
    }
    function moveMessage(event) {
      const m = selected.value;
      const id = event.target.value;
      if (!m || !id) return;
      m.original ||= m.folder;
      m.folder = id;
      event.target.value = '';
      notify('邮件已移动', folders.value.find(f => f.id === id)?.title || labels[id] || '收件箱');
    }

    const query = ref('');
    const synced = ref(false);
    const labels = { inbox: '收件箱', drafts: '草稿箱', sent: '已发送', starred: '星标邮件', trash: '已删除', examples: '使用示例' };
    const isExample = m => ['em-1', 'em-2'].includes(m.id);
    // Preserve user-created folders, deleted messages and any real local mail.
    for (const m of state.emails.filter(isExample)) {
      if (m.folder === 'inbox') m.folder = 'examples';
      if (m.original === 'inbox') m.original = 'examples';
      if (m.beforeTrash === 'inbox') m.beforeTrash = 'examples';
      m.unread = m.starred = false;
    }
    const latest = computed(() => state.emails.find(m => m.folder === 'drafts'));
    const continuation = computed(() => {
      const address = latest.value?.to?.split(/[，,;；]/)[0].trim();
      if (!address) return '继续编辑草稿';
      const person = state.contacts.find(c => emails(c).some(e => e.toLowerCase() === address.toLowerCase()));
      return '继续给' + (person?.name || address) + '写信';
    });
    const unread = computed(() => state.emails.filter(m => m.folder === 'inbox' && m.unread && !isExample(m)).length);
    const list = computed(() => {
      const match = query.value.trim().toLowerCase();
      return state.emails.filter(m => {
        const keep = folder.value === 'starred' ? m.starred && !m.deletedAt : m.folder === folder.value;
        return keep && (!match || [m.from, m.to, m.subject, m.body].join(' ').toLowerCase().includes(match));
      });
    });
    const selected = computed(() => list.value.find(m => m.id === selectedId.value) || list.value[0]);

    function selectFolder(name) {
      if (composing.value) composer.value.leave();
      composing.value = false;
      query.value = '';
      folder.value = name;
      if (name === 'gmail') synced.value = true;
      selectedId.value = null;
    }
    function write(seed = {}) {
      composing.value = true;
      composer.value.start(seed);
    }
    function resume() {
      if (composing.value) composer.value.focus();
      else write(latest.value);
    }
    function cancel() {
      selectFolder(folder.value);
      nextTick(() => composeButton.value?.focus());
    }
    function composeFrom({ message, forward, gmail }) {
      const sender = message.replyTo || message.from || '';
      const address = sender.match(/<([^>]+)>/)?.[1] || sender;
      const to = forward ? '' : (message.folder === 'sent' ? message.to : address);
      const subject = /^Re:/i.test(message.subject) && !forward ? message.subject : (forward ? 'Fwd: ' : 'Re: ') + message.subject;
      const signature = mailPrefs.signature.trim();
      const body = (signature ? '\n\n' + signature : '') + '\n\n' + message.date + '，' + message.from + ' 写道：\n' +
        (message.body || '').split(/\r?\n/).map(line => '> ' + line).join('\n');
      const files = forward && !gmail ? (message.files || []).map(({ cid, ...file }) => file) : [];
      if (forward && gmail && message.files.length) notify('请重新添加附件', '请先在 Gmail 中下载所需附件。');
      write({ gmail, to, subject, body, files });
    }
    function recordSent(sent) {
      const m = {
        ...sent, id: 'em-' + Date.now(), folder: 'sent', starred: false, unread: false,
        date: new Date().toLocaleString('zh-CN')
      };
      state.emails.unshift(m);
      if (composing.value) {
        selectFolder('sent');
        selectedId.value = m.id;
      }
      notify('发件服务器已受理', m.to);
    }

    async function remove(m) {
      if (m.folder === 'trash') {
        if (!await confirmAction({ title: '永久删除本机副本？', message: '删除后无法恢复。', confirmLabel: '永久删除', destructive: true })) return;
        state.emails = state.emails.filter(item => item.id !== m.id);
        return;
      }
      m.deletedAt = Date.now();
      m.beforeTrash = m.folder;
      m.folder = 'trash';
      notify('已移到本机已删除', '可以在“已删除”中恢复。');
    }
    function restore(m) {
      delete m.deletedAt;
      m.folder = labels[m.beforeTrash] || folders.value.some(f => f.id === m.beforeTrash) ? m.beforeTrash : m.original || 'inbox';
      delete m.beforeTrash;
      selectFolder(m.folder);
      selectedId.value = m.id;
    }
    onIntent('mail', action => {
      if (action.action === 'compose') write({ to: action.to || '' });
      if (action.action === 'show') {
        const mail = state.emails.find(m => m.id === action.id);
        if (!mail) return;
        selectFolder(mail.folder);
        selectedId.value = mail.id;
        mail.unread = false;
        if (mail.folder === 'drafts') write(mail);
      }
    });

    return {
      folder, selected, selectedId, composing, list, query, unread, labels, isExample, synced, defaultPortal, portals, mailPrefs, latest, continuation, previewMarkup,
      folders, active, counts, draft, duplicate, editFolder, saveFolder, deleteFolder, moveMessage,
      composer, composeButton, recordSent, selectFolder, write, resume, cancel, composeFrom, remove, restore
    };
  },
  template: `
    <div class="app-split-layout mail-app">
      <aside class="app-sidebar">
        <button ref="composeButton" class="apple-btn" @click="resume">
          <ToolIcon name="compose" /> 写邮件
        </button>
        <a v-if="defaultPortal" class="sidebar-nav-btn mail-open-default" :href="defaultPortal.url" target="_blank" rel="noopener noreferrer"
          :title="'打开' + defaultPortal.name + '（默认邮箱）'">
          <ToolIcon name="external" /><span class="mail-folder-name">打开{{ defaultPortal.name }}</span>
        </a>
        <button v-else class="sidebar-nav-btn mail-open-default" @click="selectFolder('portals')">
          <ToolIcon name="external" /> 打开常用邮箱
        </button>
        <div class="sidebar-group-title">本机记录</div>
        <button v-for="(title, key) in labels" :key="key" class="sidebar-nav-btn" :aria-label="title"
          :class="{ active: !composing && folder === key }" :aria-pressed="!composing && folder === key" @click="selectFolder(key)">
          <ToolIcon :name="({inbox:'inbox', starred:'star', drafts:'doc', sent:'sent', trash:'trash', examples:'book'})[key]" /> {{ title }}
          <small v-if="key === 'inbox' && unread" class="mail-count">{{ unread }}</small>
          <small v-else-if="key === 'drafts' && counts.get('drafts')" class="mail-count">{{ counts.get('drafts') }}</small>
        </button>
        <button class="sidebar-nav-btn" :class="{ active: !composing && folder === 'folders' }" @click="selectFolder('folders')">
          <ToolIcon name="grid" /> 所有文件夹
        </button>
        <div class="sidebar-group-title">邮箱帐户</div>
        <button class="sidebar-nav-btn" :class="{ active: !composing && folder === 'gmail' }" @click="selectFolder('gmail')">
          <ToolIcon name="refresh" /> Gmail 同步
        </button>
        <button class="sidebar-nav-btn" :class="{ active: !composing && folder === 'portals' }" @click="selectFolder('portals')">
          <ToolIcon name="options" /> 邮箱入口与签名
        </button>
        <button v-for="item in folders" :key="item.id" class="sidebar-nav-btn" :title="item.title"
          :class="{ active: !composing && folder === item.id }" @click="selectFolder(item.id)">
          <ToolIcon name="folder" /><span class="mail-folder-name">{{ item.title }}</span>
        </button>
      </aside>

      <main class="app-main-pane">
        <MailCompose v-show="composing" ref="composer" @sent="recordSent" @cancel="cancel" />
        <GmailInbox v-if="synced" v-show="!composing && folder === 'gmail'" @compose="composeFrom" />
        <MailPortals v-if="!composing && folder === 'portals'" />
        <template v-if="!composing && !['portals','gmail'].includes(folder)">
          <section v-if="folder === 'inbox'" class="mail-home">
            <div class="mail-home-primary">
              <a v-if="defaultPortal" class="apple-btn" :href="defaultPortal.url" target="_blank" rel="noopener noreferrer">
                <ToolIcon name="external" /><span class="mail-folder-name">打开 {{ defaultPortal.name }}</span>
              </a>
              <button v-else class="apple-btn" @click="selectFolder('portals')"><ToolIcon name="external" /> 打开常用邮箱</button>
              <button class="apple-btn secondary" @click="write()"><ToolIcon name="compose" /> 写新邮件</button>
            </div>
            <div v-if="!defaultPortal" class="mail-home-choices">
              <p>选择常用邮箱，下次可直接打开网页版。</p>
              <a v-for="entry in portals" :key="entry.id" :href="entry.url" target="_blank" rel="noopener noreferrer"
                @click="mailPrefs.preferred = entry.id">{{ entry.name }}</a>
            </div>
            <button v-if="latest" class="mail-draft-resume" @click="write(latest)">
              <ToolIcon name="doc" /><span>{{ continuation }}<small>{{ latest.subject || '无主题' }}</small></span><ToolIcon name="forward" />
            </button>
            <div class="mail-records">
              <h3>本机记录</h3>
              <p>这里只显示本浏览器保存的内容。清除网站数据也会删除本机草稿。</p>
              <nav aria-label="本机邮件">
                <button v-for="key in ['drafts','sent','examples']" :key="key" @click="selectFolder(key)">
                  <ToolIcon :name="({drafts:'doc',sent:'sent',examples:'book'})[key]" />
                  {{ labels[key] }}<small>{{ counts.get(key) || 0 }}</small>
                </button>
              </nav>
            </div>
          </section>
          <header v-if="labels[folder] && (folder !== 'inbox' || counts.get('inbox'))" class="mail-heading">
            <div>
              <h3>{{ labels[folder] }}</h3>
              <small>本机 · {{ list.length }} 封{{ folder === 'inbox' && unread ? ' · ' + unread + ' 未读' : '' }}</small>
            </div>
            <input v-model="query" type="search" class="apple-input" placeholder="搜索邮件" aria-label="搜索邮件" />
            <button v-if="folder === 'drafts'" class="icon-btn" aria-label="新建邮件" title="新建邮件" @click="write()"><ToolIcon name="compose" /></button>
          </header>

        <div v-if="!composing && (active || folder === 'folders')" class="mail-folder-bar">
          <button v-if="active" class="icon-btn" aria-label="所有文件夹" @click="selectFolder('folders')"><ToolIcon name="back" /></button>
          <h3 class="mail-folder-name">{{ active?.title || '所有文件夹' }}</h3>
          <button v-if="!active" class="mail-text-btn" @click="editFolder({title:'',size:'1x1'})">添加文件夹</button>
          <button v-if="active" class="icon-btn" aria-label="编辑文件夹" @click="editFolder(active)">
            <ToolIcon name="options" />
          </button>
          <button v-if="active" class="icon-btn" aria-label="删除文件夹" @click="deleteFolder(active)"><ToolIcon name="trash" /></button>
        </div>
        <div v-if="!composing && folder === 'folders' && folders.length" class="mail-folder-grid">
          <button v-for="item in folders" :key="item.id" :aria-label="item.title" :title="item.title + ' · ' + item.size"
            :style="{ gridColumn: 'span ' + item.w, gridRow: 'span ' + item.h }"
            @click="selectFolder(item.id)" @contextmenu.prevent="editFolder(item)">
            <ToolIcon name="folder" />
            <strong class="mail-folder-name">{{ item.title }}</strong>
            <small>{{ counts.get(item.id) || 0 }} 封</small>
          </button>
        </div>
        <div v-else-if="!composing && list.length" class="mail-columns">
          <div class="mail-list">
            <button v-for="m in list" :key="m.id" :aria-pressed="selected?.id === m.id"
              :class="{ unread: m.unread && !isExample(m) }" @click="selectedId = m.id; m.unread = false">
              <strong>{{ m.subject || '无主题' }}</strong>
              <small v-if="isExample(m)" class="mail-origin">示例</small>
              <small>{{ m.from }} · {{ m.date }}</small>
            </button>
          </div>

          <article v-if="selected" class="mail-reader selectable-text">
            <header>
              <h3>{{ selected.subject || '无主题' }}</h3>
              <label v-if="folders.length && !['trash','drafts'].includes(selected.folder)" class="icon-btn mail-move" title="移动邮件">
                <ToolIcon name="folder" />
                <select aria-label="移动邮件" @change="moveMessage">
                  <option value="" disabled selected>移动到…</option>
                  <option v-if="selected.original && selected.folder !== selected.original" :value="selected.original">
                    {{ labels[selected.original] || '收件箱' }}
                  </option>
                  <option v-for="item in folders" :key="item.id" :value="item.id" :disabled="item.id === selected.folder">{{ item.title }}</option>
                </select>
              </label>
              <button v-if="!isExample(selected)" class="icon-btn" :aria-pressed="selected.starred" aria-label="星标邮件"
                :title="selected.starred ? '取消星标' : '添加星标'" @click="selected.starred = !selected.starred">
                <ToolIcon name="star" />
              </button>
            </header>
            <small class="mail-origin">{{ isExample(selected) ? '示例邮件 · 仅供预览' : '本机副本' }}</small>
            <small>{{ selected.from }} · {{ selected.date }}</small>
            <small v-if="selected.to">收件人 {{ selected.to }}</small>
            <small v-if="selected.cc">抄送 {{ selected.cc }}</small>
            <small v-if="selected.bcc">密送 {{ selected.bcc }}</small>
            <div class="mail-actions">
              <button v-if="folder === 'trash'" @click="restore(selected)">恢复</button>
              <button v-else-if="selected.folder === 'drafts'" @click="write(selected)">继续编辑</button>
              <template v-else>
                <button @click="composeFrom({message: selected})">回复</button>
                <button @click="composeFrom({message: selected, forward: true})">转发</button>
                <button v-if="!isExample(selected)" @click="selected.unread = !selected.unread">{{ selected.unread ? '标为已读' : '标为未读' }}</button>
              </template>
              <button class="mail-danger" @click="remove(selected)">{{ folder === 'trash' ? '永久删除' : '删除' }}</button>
            </div>
            <div v-if="selected.html" class="mail-rendered" v-html="previewMarkup(selected)"></div>
            <p v-else>{{ selected.body }}</p>
            <a v-for="file in selected.files" class="mail-download" :download="file.name"
              :href="'data:application/octet-stream;base64,' + file.data">{{ file.name }}</a>
          </article>
        </div>
        <div v-else-if="!composing && (folder !== 'inbox' || query)" class="mail-empty">
          {{ folder === 'folders' ? '还没有文件夹' : active ? '暂无邮件。可从邮件上方的文件夹菜单移入。' : '没有邮件' }}
        </div>
        </template>
      </main>
      <MacDialog v-if="draft" :title="draft.id ? '编辑文件夹' : '添加文件夹'" @dismiss="draft = null">
        <template #icon><span class="dialog-emblem"><ToolIcon name="folder" /></span></template>
        <form class="bookmark-form" @submit.prevent="saveFolder">
          <label>名称<input autofocus v-model="draft.title" maxlength="48" class="apple-input" placeholder="文件夹名称" required /></label>
          <small v-if="duplicate" role="alert">此名称已被使用。</small>
          <FolderSize v-model="draft.size" />
          <small class="dialog-message">文件夹和邮件副本仅保存在此浏览器中。</small>
          <div class="dialog-actions">
            <button type="button" class="apple-btn secondary" @click="draft = null">取消</button>
            <button class="apple-btn" :disabled="!draft.title.trim() || duplicate">完成</button>
          </div>
        </form>
      </MacDialog>
    </div>
  `
};
