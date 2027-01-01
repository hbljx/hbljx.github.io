import { computed, onBeforeUnmount, ref, toRef, watch } from '../../vendor/vue.esm-browser.prod.js';
import { state, APP_META, restoreFromTrash, notify } from '../store/state.js';
import { openTabOSDB, storePut, kvSet } from '../store/db.js';
import { resolveIconSvg } from '../data/icons.js';
import { confirmAction } from '../components/Dialogs.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { BackupPanel } from './BackupPanel.js';

const tabs = [
  ['disk', '本地磁盘', 'drive'], ['recent', '最近使用', 'clock'], ['favorites', '个人收藏', 'heart'],
  ['webdav', 'WebDAV', 'cloud'], ['trash', '废纸篓', 'trash']
];
const makeId = () => 'fl-' + (crypto.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2));
const formatSize = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
const favorite = item => item.folder === 'favorites';
const title = item => item.title || item.name;
const date = () => new Date().toLocaleString('zh-CN');

// Move the file and update trash together. A quota error must not lose either copy.
async function commit({ write = [], remove = [], trash }) {
  try {
    const db = await openTabOSDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(trash ? ['files', 'kv'] : 'files', 'readwrite');
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
      const files = tx.objectStore('files');
      for (const file of write) files.put(JSON.parse(JSON.stringify(file)));
      for (const id of remove) files.delete(id);
      if (trash) tx.objectStore('kv').put(JSON.parse(JSON.stringify(trash)), 'trash');
    });
  } catch {
    notify('文件操作失败', '请检查浏览器的本地存储空间和权限。', 'warn');
    return false;
  }
  const changed = new Set([...remove, ...write.map(f => f.id)]);
  state.files = [...write, ...state.files.filter(f => !changed.has(f.id))];
  if (trash) state.trash = trash;
  return true;
}

function uniqueName(name, names) {
  const split = name.lastIndexOf('.');
  const base = split > 0 ? name.slice(0, split) : name;
  const ext = split > 0 ? name.slice(split) : '';
  let result = name;
  for (let n = 2; names.has(result); n++) result = base + ' ' + n + ext;
  names.add(result);
  return result;
}

function dataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function download(file) {
  const link = document.createElement('a');
  link.download = file.name;
  if (file.data) link.href = file.data;
  else {
    const url = URL.createObjectURL(new Blob([file.content || ''], { type: 'text/plain;charset=utf-8' }));
    link.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  link.click();
}

export const FilesApp = {
  components: { MacSymbol, BackupPanel },
  setup() {
    const section = toRef(state, 'filesInitialSection');
    const isTrash = computed(() => section.value === 'trash');
    const newName = ref(''), query = ref(''), preview = ref(null), picker = ref(null);
    const editing = ref(''), status = ref(''), selecting = ref(false), selected = ref([]);
    const visible = computed(() => {
      const q = query.value.trim().toLowerCase();
      const rows = (isTrash.value ? state.trash : state.files).filter(item => title(item).toLowerCase().includes(q));
      if (section.value === 'favorites') return rows.filter(favorite);
      if (section.value === 'recent') return rows.filter(f => f.openedAt).sort((a, b) => b.openedAt - a.openedAt);
      return rows;
    });
    const chosen = computed(() => visible.value.filter(row => selected.value.includes(row.id)));
    const allMarked = computed(() => chosen.value.length > 0 && chosen.value.every(favorite));
    function toggleSelection() {
      selected.value = [];
      selecting.value = !selecting.value;
    }
    function selectAll() {
      selected.value = chosen.value.length === visible.value.length ? [] : visible.value.map(f => f.id);
    }
    function toggleRow(id) {
      const index = selected.value.indexOf(id);
      if (index === -1) selected.value.push(id);
      else selected.value.splice(index, 1);
    }

    let timer, dirty, revision = 0;
    async function flush() {
      clearTimeout(timer);
      if (!dirty) return;
      const file = dirty, version = revision;
      dirty = null;
      const ok = await storePut('files', file);
      if (version !== revision) return;
      if (!ok) {
        dirty = file;
        notify('未能保存文件', '可使用“导出”另存副本。', 'warn');
      }
      status.value = ok ? '已保存' : '未保存';
    }
    function update(file) {
      file.updatedAt = date();
      status.value = '正在保存…';
      dirty = file;
      revision++;
      clearTimeout(timer);
      timer = setTimeout(flush, 260);
    }
    function changeText(e) {
      const file = preview.value;
      file.content = e.target.value;
      file.size = formatSize(new Blob([file.content]).size);
      update(file);
    }
    function rename() {
      const name = editing.value.trim();
      if (!name) return;
      const file = preview.value;
      if (file.name === name) return;
      if (state.files.some(f => f.id !== file.id && f.name === name)) return notify('文件名已被使用');
      file.name = name;
      update(file);
    }
    function closePreview() {
      if (preview.value) {
        rename();
        flush();
      }
      preview.value = null;
    }
    window.addEventListener('pagehide', flush);
    onBeforeUnmount(() => {
      window.removeEventListener('pagehide', flush);
      closePreview();
    });
    watch(section, () => {
      closePreview();
      query.value = '';
      selecting.value = false;
      selected.value = [];
      const win = state.windows.find(w => w.appId === 'files');
      if (win) win.title = isTrash.value ? '废纸篓' : APP_META.files.title;
    });
    function open(file) {
      file.openedAt = Date.now();
      preview.value = file;
      editing.value = file.name;
      status.value = '';
      storePut('files', file);
    }
    function makeFile(name) {
      return { id: makeId(), name, type: '文档', size: '0 B', content: '', updatedAt: date(),
        folder: section.value === 'favorites' ? 'favorites' : 'disk' };
    }
    async function create() {
      const names = new Set(state.files.map(f => f.name));
      const file = makeFile(uniqueName(newName.value.trim() || '未命名.md', names));
      if (await commit({ write: [file] })) {
        newName.value = query.value = '';
        open(state.files.find(f => f.id === file.id));
      }
    }
    async function importFiles(event) {
      const files = Array.from(event.target.files);
      event.target.value = '';
      if (!files.length) return;
      const names = new Set(state.files.map(f => f.name)), rows = [];
      try {
        for (const file of files) {
          const row = makeFile(uniqueName(file.name, names));
          row.size = formatSize(file.size);
          row.openedAt = Date.now();
          if (file.type.startsWith('text/') || /\.(txt|md|json|csv|log|xml|yaml|yml)$/i.test(file.name)) {
            row.content = await file.text();
          } else {
            row.type = /^(image|audio|video)\//.test(file.type)
              ? { image: '图片', audio: '音频', video: '视频' }[file.type.split('/')[0]] : '文件';
            row.data = await dataUrl(file);
          }
          rows.push(row);
        }
      } catch { return notify('文件读取失败', '请重新选择文件。', 'warn'); }
      if (await commit({ write: rows })) {
        query.value = '';
        notify('已导入 ' + rows.length + ' 个文件');
      }
    }
    async function mark(rows, on) {
      const write = rows.map(row => ({ ...row, folder: on ? 'favorites' : 'disk' }));
      if (await commit({ write })) selected.value = [];
    }
    async function move(rows) {
      if (!rows.length || !await confirmAction({ title: '移入废纸篓？',
        message: rows.length === 1 ? rows[0].name : '所选 ' + rows.length + ' 个文件可从废纸篓还原。',
        confirmLabel: '移入废纸篓', destructive: true })) return;
      const trash = rows.map(file => ({ kind: 'file', id: file.id, title: file.name, file, trashedAt: Date.now(), deletedAt: date() }));
      if (await commit({ remove: rows.map(f => f.id), trash: [...trash, ...state.trash] })) {
        selected.value = [];
        notify('已移入废纸篓', rows.length + ' 个文件');
      }
    }
    async function restore(rows) {
      const files = rows.filter(r => r.kind === 'file' && r.file);
      if (files.length) {
        const ids = new Set(files.map(r => r.id));
        const names = new Set(state.files.map(f => f.name));
        const write = files.map(({ file }) => ({
          ...file, name: uniqueName(file.name, names),
          id: state.files.some(f => f.id === file.id) ? makeId() : file.id
        }));
        if (!await commit({ write, trash: state.trash.filter(item => !ids.has(item.id)) })) return;
        notify('已放回原处', files.length + ' 个文件');
      }
      const items = rows.filter(r => r.kind !== 'file').sort((a,b) =>
        Number(!!a.originFolderId) - Number(!!b.originFolderId) || a.originIndex - b.originIndex);
      for (const row of items) await restoreFromTrash(row);
      selected.value = [];
    }
    async function purge(rows, all = false) {
      if (!rows.length || !await confirmAction({
        title: all ? '确定要清空废纸篓吗？' : '永久删除所选项目？',
        message: '将永久移除 ' + rows.length + ' 个项目。此操作无法撤销。',
        confirmLabel: all ? '清空废纸篓' : '永久删除', destructive: true
      })) return;
      const ids = new Set(rows.map(r => r.id));
      if (await commit({ trash: state.trash.filter(row => !ids.has(row.id)) })) selected.value = [];
    }
    async function retention(event) {
      const days = Number(event.target.value);
      event.target.value = state.settings.trashDays || 0;
      if (days && !await confirmAction({ title: '自动清理废纸篓？',
        message: '移入废纸篓超过 ' + days + ' 天的项目会被永久删除，包括现有项目。此操作无法撤销。',
        confirmLabel: '开启自动清理', destructive: true })) return;
      // Commit the choice before enabling cleanup, which may run immediately.
      if (await kvSet('settings_v2', { ...state.settings, trashDays: days })) state.settings.trashDays = days;
      else notify('清理设置未保存', '请检查本地存储权限。', 'warn');
    }
    return { state, tabs, section, isTrash, newName, query, preview, picker, editing, status, selecting, selected,
      visible, chosen, allMarked, toggleSelection, selectAll, toggleRow, favorite, title, resolveIconSvg, open, create, closePreview,
      changeText, flush, rename, importFiles, download, mark, move, restore, purge, retention };
  },
  template: `
    <div class="app-split-layout finder-app">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">个人空间</div>
        <button v-for="[id,label,icon] in tabs" :key="id" class="sidebar-nav-btn"
          :class="{ active: section === id }" :aria-pressed="section === id" @click="section=id">
          <MacSymbol :name="icon" :size="18"/>{{ label }}
          <small v-if="id==='disk' || id==='trash'">{{ id==='disk' ? state.files.length : state.trash.length }}</small>
        </button>
      </aside>
      <main class="app-main-pane">
        <BackupPanel v-if="section==='webdav'"/>
        <section class="finder-open" v-else-if="preview">
          <div class="finder-toolbar">
            <button class="apple-btn secondary" @click="closePreview"><MacSymbol name="back"/>返回</button>
            <small role="status">{{ status }}</small>
            <button class="apple-btn" @click="download(preview)"><MacSymbol name="download"/>导出</button>
          </div>
          <form class="finder-toolbar" @submit.prevent="rename">
            <input class="apple-input" v-model="editing" aria-label="文件名" @change="rename">
            <button class="apple-btn secondary" :disabled="!editing.trim() || editing.trim()===preview.name">重命名</button>
          </form>
          <p>{{ preview.type }} · {{ preview.size }} · {{ preview.updatedAt }}</p>
          <div v-if="preview.data" class="finder-media">
            <img v-if="preview.type==='图片'" :src="preview.data" :alt="preview.name">
            <audio v-else-if="preview.type==='音频'" :src="preview.data" controls preload="metadata"/>
            <video v-else-if="preview.type==='视频'" :src="preview.data" controls preload="metadata"/>
            <p v-else>此文件可导出后用本机应用打开。</p>
          </div>
          <label v-else class="finder-preview">
            {{ preview.name }}
            <textarea class="apple-input" :value="preview.content" aria-label="编辑文件内容" placeholder="在这里输入内容，修改将自动保存在本机。"
              @input="changeText" @blur="flush"></textarea>
          </label>
        </section>
        <template v-else>
          <div class="finder-toolbar">
            <h3>{{ tabs.find(t=>t[0]===section)?.[1] }}</h3>
            <button v-if="isTrash && state.trash.length" class="apple-btn danger" @click="purge(state.trash,true)">清空废纸篓</button>
            <button v-if="visible.length || selecting" class="apple-btn secondary" @click="toggleSelection">{{ selecting?'完成':'选择' }}</button>
          </div>
          <label v-if="isTrash" class="finder-retention">
            自动清理
            <select class="apple-input" aria-label="自动清理废纸篓" :value="state.settings.trashDays || 0" @change="retention">
              <option value="0">永不清理</option>
              <option v-for="day in [30,60,90]" :value="day" :key="day">{{ day }} 天后</option>
            </select>
          </label>
          <form v-else-if="!selecting" @submit.prevent="create" class="finder-toolbar">
            <input v-model="newName" class="apple-input" aria-label="文件名" placeholder="新文件名">
            <button type="submit" class="apple-btn"><MacSymbol name="plus"/>新建文件</button>
            <button type="button" class="apple-btn secondary" @click="picker.click()">导入</button>
            <input hidden multiple type="file" ref="picker" @change="importFiles">
          </form>
          <div v-if="selecting" class="finder-batch">
            <button @click="selectAll">{{ chosen.length===visible.length ? '取消全选':'全选' }}</button>
            <span>{{ chosen.length }} 项</span>
            <button v-if="isTrash" :disabled="!chosen.length" @click="restore(chosen)">放回原处</button>
            <button v-else :disabled="!chosen.length" @click="mark(chosen,!allMarked)">{{ allMarked?'取消收藏':'收藏' }}</button>
            <button class="finder-remove" :disabled="!chosen.length" @click="isTrash ? purge(chosen) : move(chosen)">
              {{ isTrash ? '永久删除':'移入废纸篓' }}
            </button>
          </div>
          <label v-else-if="query || visible.length" class="finder-filter">
            <MacSymbol name="search"/><input type="search" v-model="query" aria-label="搜索文件" :placeholder="isTrash?'搜索废纸篓':'搜索文件'">
          </label>
          <div v-if="!visible.length" class="finder-empty">
            <MacSymbol :name="isTrash?'trash':'folder'" :size="36"/>
            <h3>{{ query ? '没有匹配的项目' : isTrash ? '废纸篓为空' : section==='recent' ? '暂无最近使用的文件' : '没有文件' }}</h3>
            <p v-if="isTrash && !query">可在这里恢复从桌面移除的图标和删除的文件。</p>
          </div>
          <div v-for="row in visible" :key="row.id" class="finder-row" :class="{selected:selected.includes(row.id)}">
            <input v-if="selecting" type="checkbox" v-model="selected" :value="row.id" :aria-label="'选择 '+title(row)">
            <template v-if="isTrash">
              <MacSymbol v-if="row.kind==='file'" name="notes" class="finder-item-icon"/>
              <span v-else class="finder-item-icon" aria-hidden="true" v-html="resolveIconSvg(row)"></span>
              <div class="finder-details"><strong>{{ title(row) }}</strong><small>删除时间 {{ row.deletedAt }}</small></div>
              <button v-if="!selecting" class="apple-btn secondary" @click="restore([row])">放回原处</button>
            </template>
            <template v-else>
              <button class="finder-file" @click="selecting ? toggleRow(row.id) : open(row)">
                <MacSymbol :name="row.type==='图片'?'photos':row.type==='音频'?'music':'notes'" class="productivity-symbol"/>
                <span class="finder-details">
                  <strong>{{ row.name }}</strong><small>{{ row.type }} · {{ row.size }} · {{ row.updatedAt }}</small>
                </span>
              </button>
              <template v-if="!selecting">
                <button class="icon-btn finder-favorite" :aria-pressed="favorite(row)" :aria-label="'收藏 '+row.name"
                  :title="favorite(row)?'取消收藏':'个人收藏'" @click="mark([row],!favorite(row))"><MacSymbol name="heart" :size="18"/></button>
                <button class="icon-btn finder-delete" title="删除" :aria-label="'删除 '+row.name" @click="move([row])"><MacSymbol name="trash" :size="18"/></button>
              </template>
            </template>
          </div>
        </template>
      </main>
    </div>
  `
};
