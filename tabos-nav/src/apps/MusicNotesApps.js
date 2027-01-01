/**
 * Built-in Apps: MusicApp (音乐) & NotesApp (备忘录 with Markdown live preview)
 */
import { ref, computed, onMounted, onBeforeUnmount, watch } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { MusicArtwork } from '../components/MusicArtwork.js';
import { MusicVolumeButton } from '../components/MusicVolumeButton.js';
import { MusicMode, LyricsPosition } from '../components/MusicMode.js';
import { MusicLibrary } from './MusicLibrary.js';
import { MusicQueue } from './MusicQueue.js';
import { MusicLyrics } from './MusicLyrics.js';
import { MusicOptions } from './MusicOptions.js';
import { MusicCatalog } from './MusicCatalog.js';
import { daily } from '../store/daily.js';
import { onIntent } from '../store/intent.js';
import { nextTitle } from '../store/music-queue.js';
import { PrivateNote, renderNote, noteImage, exportMarkdown } from './NoteTools.js';
import { storePut } from '../store/db.js';
import { MacDialog, confirmAction } from '../components/Dialogs.js';
import { loadLyrics } from '../data/music.js';

let markedParser = null;
let markedPromise = null;
function ensureMarked(onReady) {
  if (markedParser) return markedParser;
  if (!markedPromise) {
    markedPromise = import('../../vendor/marked.esm.js').then(mod => {
      markedParser = mod.marked;
      return markedParser;
    }).catch(() => null);
  }
  markedPromise.then(p => { if (p && onReady) onReady(p); });
  return null;
}
import {
  state,
  currentTrack,
  currentLyricLine,
  togglePlayMusic,
  activeWindow, minimizeWindow, importMusic, toggleLikeId, toggleShuffleMusic, cycleRepeat, toggleMute,
  nextTrack,
  prevTrack,
  seekMusic,
  persistNote,
  removeNote,
  notify
} from '../store/state.js';

function fmtTime(s) {
  const sec = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

export const MusicApp = {
  components: {
    MacSymbol, MusicArtwork, MusicVolumeButton, MusicMode, LyricsPosition, MusicCatalog,
    MusicLibrary, MusicQueue, MusicLyrics, MusicOptions
  },
  setup() {
    const tabs = {
      all: ['全部歌曲', 'music', '歌曲'], catalog: ['在线找歌', 'search', '找歌'],
      liked: ['我喜欢', 'heart', '喜欢'], local: ['本地音乐', 'folder', '本地'],
      jukebox: ['唱片机', 'disc', '唱片'], lists: ['我的歌单', 'list', '歌单'],
      history: ['最近播放', 'history', '最近']
    };
    const activeTab = ref('all');
    const previousTab = ref('all');
    const pane = ref(null);
    watch(activeTab, tab => {
      if (tabs[tab]) previousTab.value = tab;
      pane.value.scrollTop = 0;
    });
    function panel(tab) {
      activeTab.value = activeTab.value === tab ? previousTab.value : tab;
    }
    const music = state.music;
    const tr = computed(currentTrack);
    watch(tr, track => { if (track) loadLyrics(track); }, { immediate: true });
    const repeatText = computed(() => ({ off: '关闭循环', all: '列表循环', one: '单曲循环' })[music.repeat]);

    function onImportLocalAudio(e, song) {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      importMusic(files, song);
      activeTab.value = 'local';
      e.target.value = '';
    }
    function showMini() {
      const win = state.windows.find(w => w.appId === 'music');
      if (win) minimizeWindow(win.id);
      music.mini = true;
    }
    function shortcuts(e) {
      if (activeWindow.value?.appId !== 'music' || e.defaultPrevented || e.isComposing ||
          e.metaKey || e.ctrlKey || e.altKey || state.isScreenLocked || state.showControlCenter ||
          document.querySelector('dialog[open]') || e.target.closest('input, select, textarea, [contenteditable]')) return;
      if (e.key === ' ' && !e.target.closest('button, a')) togglePlayMusic();
      else if (e.key === 'ArrowLeft') e.shiftKey ? prevTrack() : seekMusic(music.currentTime - 10);
      else if (e.key === 'ArrowRight') e.shiftKey ? nextTrack() : seekMusic(music.currentTime + 10);
      else if (e.key.toLowerCase() === 'm') toggleMute();
      else return;
      e.preventDefault();
    }
    onMounted(() => window.addEventListener('keydown', shortcuts));
    onBeforeUnmount(() => window.removeEventListener('keydown', shortcuts));
    return {
      state, music, nextTitle, tabs, activeTab, pane, panel, tr, repeatText, fmtTime,
      currentLyricLine, togglePlayMusic, nextTrack, prevTrack, onImportLocalAudio, toggleLikeId,
      seekMusic, toggleShuffleMusic, cycleRepeat, toggleMute, showMini
    };
  },
  template: `
    <div class="music-app"><div class="app-split-layout">
      <aside class="app-sidebar">
        <template v-for="(tab, key) in tabs" :key="key">
          <div v-if="key === 'all' || key === 'jukebox'" class="sidebar-group-title">
            {{ key === 'all' ? '资料库' : '歌单与记录' }}
          </div>
          <button class="sidebar-nav-btn" :class="{ active: activeTab === key }" :aria-label="tab[0]"
            :aria-current="activeTab === key" @click="activeTab = key">
            <MacSymbol :name="tab[1]" /><span>{{ tab[0] }}</span><small>{{ tab[2] }}</small>
          </button>
        </template>
        <input hidden ref="trackPicker" type="file" accept="audio/*" multiple @change="onImportLocalAudio" />
      </aside>

      <main ref="pane" class="app-main-pane">
        <section class="music-player" aria-label="播放控制" :style="{'--cover-tint': music.colors===false ? 'transparent' : tr?.coverColor1 || '#cb365b'}">
          <MusicArtwork class="music-cover" :track="tr" />
          <div class="music-now">
            <div class="media-title" :title="tr?.title">{{ tr?.title || '未在播放' }}</div>
            <div v-if="tr" class="music-subtitle" :title="tr.artist">{{ tr.artist }}</div>
          </div>
          <button v-if="tr" class="icon-btn track-like" @click="toggleLikeId(tr.id)"
            :aria-label="'收藏 ' + tr.title" :aria-pressed="state.music.likedIds.includes(tr.id)"
            :title="state.music.likedIds.includes(tr.id) ? '取消收藏' : '收藏'">
            <MacSymbol name="heart" :size="21" />
          </button>
          <div v-if="tr?.isOnline" class="music-lyric" role="status">
            <span v-if="state.music.streamStatus">{{ state.music.streamStatus }}</span>
            <span v-else-if="tr.lyrics?.length">{{ currentLyricLine() }}</span>
            <span v-if="tr.format" class="player-quality-badge">{{ tr.format.toUpperCase() }}</span>
            <a v-if="tr.pageUrl" :href="tr.pageUrl" target="_blank" rel="noopener noreferrer">在 {{ tr.platform || 'Audius' }} 打开 ↗</a>
            <span v-else>{{ tr.platform || 'Audius' }}</span>
          </div>
          <div v-else class="music-lyric">{{ currentLyricLine() }}</div>
          <div class="music-controls">
            <div class="media-progress">
              <span>{{ fmtTime(state.music.currentTime) }}</span>
              <input type="range" v-slider aria-label="播放进度" min="0" :max="tr?.duration || 1" step="0.1"
                :value="state.music.currentTime" :disabled="!tr?.duration"
                :aria-valuetext="fmtTime(state.music.currentTime)" @input="seekMusic($event.target.valueAsNumber)" />
              <span>{{ fmtTime(tr?.duration) }}</span>
            </div>
            <div class="music-transport">
              <button class="icon-btn music-order" title="随机播放" aria-label="随机播放"
                :aria-pressed="music.shuffle" @click="toggleShuffleMusic">
                <MacSymbol name="shuffle" :size="21" />
              </button>
              <button class="icon-btn" title="上一首" aria-label="上一首" @click="prevTrack" :disabled="!tr">
                <MacSymbol name="rewind" :size="22" />
              </button>
              <button class="icon-btn music-play" :title="state.music.playing ? '暂停' : '播放'"
                :aria-label="state.music.playing ? '暂停' : '播放'" @click="togglePlayMusic()" :disabled="!tr">
                <MacSymbol :name="state.music.playing ? 'pause' : 'play'" :size="21" />
              </button>
              <button class="icon-btn" :title="nextTitle(music)" aria-label="下一首" @click="nextTrack" :disabled="!tr">
                <MacSymbol name="fastForward" :size="22" />
              </button>
              <button class="icon-btn music-order" :title="'重复播放 · ' + repeatText"
                :aria-label="'重复播放 · ' + repeatText" :aria-pressed="music.repeat !== 'off'" @click="cycleRepeat">
                <MacSymbol :name="music.repeat === 'one' ? 'repeatOne' : 'repeat'" :size="21" />
              </button>
              <div class="music-volume" role="group" aria-label="音量控制">
                <MusicVolumeButton class="icon-btn" />
                <input type="range" v-slider aria-label="音乐音量" min="0" max="100"
                  v-model.number="state.settings.soundVolume" :aria-valuetext="state.settings.soundVolume + '%'" />
                <button class="music-mute" :title="state.settings.soundVolume ? '静音 (M)' : '取消静音 (M)'"
                  :aria-label="state.settings.soundVolume ? '静音' : '取消静音'" @click="toggleMute">
                  <span v-if="state.settings.soundVolume">{{ state.settings.soundVolume }}%</span>
                  <MacSymbol v-else name="mute" :size="17" />
                </button>
                <MusicVolumeButton class="icon-btn" increase />
              </div>
            </div>
          </div>
          <div class="music-actions">
            <MusicMode />
            <button title="完整歌词" aria-label="完整歌词" @click="panel('lyrics')" :aria-pressed="activeTab === 'lyrics'">
              <MacSymbol name="lyrics" /><span>歌词</span>
            </button>
            <button title="待播清单" aria-label="待播清单" @click="panel('queue')" :aria-pressed="activeTab === 'queue'">
              <MacSymbol name="queue" /><span>待播清单</span>
            </button>
            <LyricsPosition expanded-label />
            <button title="迷你播放器" aria-label="迷你播放器" @click="showMini">
              <MacSymbol name="mini" /><span>迷你播放</span>
            </button>
            <button title="播放选项" aria-label="播放选项" :aria-pressed="activeTab === 'options'" @click="panel('options')">
              <MacSymbol :name="music.sleepUntil ? 'night' : 'options'" /><span>播放选项</span>
            </button>
          </div>
          <button v-if="tr" class="li-next-title" @click="panel('queue')" aria-label="查看下一首和待播清单">
            <MacSymbol name="queue" /><span>{{ nextTitle(music) }}</span>
          </button>
        </section>

        <MusicCatalog v-show="activeTab === 'catalog'" @import-file="onImportLocalAudio" />
        <MusicQueue v-if="activeTab === 'queue'" @history="activeTab = 'history'" />
        <MusicLyrics v-else-if="activeTab === 'lyrics'" />
        <MusicOptions v-else-if="activeTab === 'options'" />
        <MusicLibrary v-else-if="activeTab !== 'catalog'" :tab="activeTab"
          @import-files="$refs.trackPicker.click()" @queue="activeTab = 'queue'" />
      </main>
    </div></div>
  `
};

export const NotesApp = {
  components: { MacSymbol, MacDialog, PrivateNote },
  setup() {
    const search = ref('');
    const selectedId = ref('');
    const viewMode = ref('split');
    const folder = ref('');
    const dialog = ref('');
    const input = ref('');
    const caption = ref('');
    const target = ref(null);
    const imageBusy = ref(false);
    const exportMenuOpen = ref(false);
    const exportMenuRef = ref(null);
    function closeExportMenu(e) {
      if (exportMenuOpen.value && !exportMenuRef.value?.contains(e.target)) exportMenuOpen.value = false;
    }
    onMounted(() => document.addEventListener('pointerdown', closeExportMenu, true));
    onBeforeUnmount(() => document.removeEventListener('pointerdown', closeExportMenu, true));
    async function insertImage(event) {
      const file = event.target.files?.[0];
      event.target.value = '';
      const note = currentNote.value;
      if (!file || !note || imageBusy.value) return;
      imageBusy.value = true;
      try {
        const data = await noteImage(file);
        if (note.locked || note.deletedAt || note !== currentNote.value) return;
        const id = 'img-' + Date.now().toString(36);
        const label = file.name.replace(/\.[^.]+$/, '').replace(/[\[\]\\\r\n]/g, '') || '图片';
        const ref = '\n\n![' + label + '](note-image:' + id + ')\n';
        // Retain attachments during editing so undoing a Markdown deletion also
        // restores its image. The entire map is removed with the note.
        note.attachments ||= {};
        note.attachments[id] = data;
        note.content += ref;
        if (!await saveCurrent()) {
          delete note.attachments[id];
          note.content = note.content.replace(ref, '');
          return;
        }
        viewMode.value = 'split';
      } catch {
        notify('无法插入图片', '请选择可读取的 PNG、JPEG、WebP、GIF 或 AVIF 图片。', 'warn');
      } finally {
        imageBusy.value = false;
      }
    }
    function insertTable() {
      append('\n| 项目 | 数量 | 备注 |\n| --- | --- | --- |\n| 项目一 | 1 |  |\n| 项目二 | 2 |  |\n');
      viewMode.value = 'split';
    }
    const folders = computed(() => [...new Set(state.notes.filter(n=>!n.deletedAt && n.folder).map(n=>n.folder))]);
    const filteredNotes = computed(() => {
      const q = search.value.trim().toLowerCase();
      return state.notes.filter(n =>
        (folder.value === '_trash' ? n.deletedAt : !n.deletedAt && (!folder.value || folder.value === n.folder)) &&
        (!q || !n.locked && [n.title,n.content].join(' ').toLowerCase().includes(q)))
        .sort((a,b) => Number(!!b.pinned)-Number(!!a.pinned) || (b.modified || Date.parse(b.updatedAt) || 0) - (a.modified || Date.parse(a.updatedAt) || 0));
    });
    const currentNote = computed(() => filteredNotes.value.find(n=>n.id===selectedId.value) || filteredNotes.value[0]);
    watch(folder, () => { search.value = ''; });
    function openTool(type) {
      target.value = currentNote.value;
      input.value = type === 'folder' ? target.value.folder || '' : type === 'chart' ? '一月, 12\n二月, 20\n三月, 16' : '';
      caption.value = '';
      dialog.value = type;
    }
    function append(text) {
      const n = currentNote.value;
      n.content += (n.content && !n.content.endsWith('\n') ? '\n' : '') + text;
      if (viewMode.value === 'preview') viewMode.value = 'split';
      saveCurrent();
    }
    function applyTool() {
      const value = input.value.trim();
      const note = target.value;
      if (dialog.value === 'folder') {
        if (value === '_trash') return;
        note.folder = value;
        saveCurrent();
        folder.value = value;
        selectedId.value = note.id;
      } else if (dialog.value === 'link') {
        if (!/^https?:\/\//i.test(value)) return;
        append('[' + (caption.value.trim() || value).replace(/[\[\]]/g,'') + '](' + value.replace(/\)/g,'%29') + ')\n');
      } else if (dialog.value === 'chart') {
        if (!value.split('\n').every(row=>/^.+?[：:,，]\s*\d+(?:\.\d+)?\s*$/.test(row))) {
          return notify('请每行填写名称和数值', '例如：一月, 12');
        }
        append('```chart\n'+value+'\n```\n');
      }
      dialog.value = '';
    }
    function toggleTask(e) {
      if (!e.target.matches('input[type=checkbox]')) return;
      const index = [...e.currentTarget.querySelectorAll('input[type=checkbox]')].indexOf(e.target);
      let row = 0;
      currentNote.value.content = currentNote.value.content.replace(/^(\s*[-*+] )\[[ xX]\]/gm, (match,prefix) =>
        row++ === index ? prefix + (e.target.checked ? '[x]' : '[ ]') : match);
      saveCurrent();
    }
    function exportNote(ext) {
      const note = currentNote.value;
      const text = ext === 'md' ? exportMarkdown(note) : plainText();
      const url = URL.createObjectURL(new Blob([text],{type:ext === 'md' ? 'text/markdown;charset=utf-8':'text/plain;charset=utf-8'}));
      const a = document.createElement('a');
      a.href = url;
      a.download = (note.title || '笔记').replace(/[<>:"/\\|?*]/g,'-')+'.'+ext;
      a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    function plainText() {
      const template = document.createElement('template');
      template.innerHTML = renderedHtml.value;
      for (const el of template.content.querySelectorAll('a')) el.append(' ' + el.href);
      for (const el of template.content.querySelectorAll('input')) el.replaceWith(el.checked?'☑ ':'☐ ');
      for (const el of template.content.querySelectorAll('img')) el.replaceWith('[' + (el.alt || '图片') + ']');
      return template.content.textContent;
    }
    function showNote(id) {
      search.value = folder.value = '';
      selectedId.value = id || '';
    }
    onIntent('notes', p => {
      if (p.action === 'new') createNote(p);
      if (p.action === 'show') showNote(p.id);
    });

    const markedReady = ref(!!markedParser);
    onMounted(() => { ensureMarked(() => { markedReady.value = true; }); });

    const renderedHtml = computed(() => {
      if (!currentNote.value) return '';
      const raw = currentNote.value.content || '';
      if (!markedReady.value || !markedParser) {
        ensureMarked(() => { markedReady.value = true; });
        return raw.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
      }
      try {
        return renderNote(markedParser, raw, currentNote.value.attachments);
      } catch {
        return raw.replaceAll('<','&lt;');
      }
    });

    const wordStats = computed(() => {
      const txt = currentNote.value?.content || '';
      const chars = txt.length;
      const words = txt.trim() ? txt.trim().split(/\s+/).length + (txt.match(/[\u4e00-\u9fa5]/g) || []).length : 0;
      const mins = Math.max(1, Math.ceil(chars / 350));
      return `${words} 个词 · ${chars} 个字符 · 阅读大约需 ${mins} 分钟`;
    });

    async function createNote(payload = {}) {
      if (folder.value === '_trash') folder.value = '';
      const n = {
        id: 'note-' + Date.now(),
        title: payload.title || payload.body?.slice(0,30) || '新建备忘录',
        content: [payload.body, payload.url].filter(Boolean).join('\n'),
        folder: folder.value, modified: Date.now(),
        pinned: false,
        updatedAt: new Date().toLocaleString('zh-CN')
      };
      state.notes.unshift(n);
      search.value = '';
      if (viewMode.value === 'preview') viewMode.value = 'edit';
      selectedId.value = n.id;
      await persistNote(n);
    }

    async function saveCurrent() {
      if (!currentNote.value) return;
      currentNote.value.modified = Date.now();
      currentNote.value.updatedAt = new Date().toLocaleString('zh-CN');
      const success = await storePut('notes', currentNote.value);
      if (!success) notify('笔记未保存', '请检查浏览器存储空间，或先导出 Markdown 备份。', 'warn');
      return success;
    }

    async function deleteCurrent() {
      if (!currentNote.value) return;
      const note = currentNote.value;
      if (!note.deletedAt) {
        note.deletedAt = Date.now();
        await persistNote(note);
        notify('已移至最近删除', '', 'info', { label:'撤销', run:()=>restore(note) });
        return;
      }
      if (!await confirmAction({title:'永久删除备忘录？',message:'此操作无法撤销。',confirmLabel:'永久删除',destructive:true})) return;
      await removeNote(note.id);
      state.notes = state.notes.filter(n=>n!==note);
      if (daily.pinnedNote === note.id) daily.pinnedNote='';
    }
    function restore(note) {
      if (!state.notes.includes(note)) return;
      delete note.deletedAt;
      persistNote(note);
      showNote(note.id);
    }

    async function copyNoteText() {
      if (!currentNote.value) return;
      try {
        await navigator.clipboard.writeText(currentNote.value.content || '');
        notify('已复制', '笔记 Markdown 内容已复制到剪贴板');
      } catch {
        notify('无法复制', '请检查浏览器的剪贴板权限。', 'warn');
      }
    }

    return {
      state,
      search, daily, folder, folders, target, dialog, input, caption, openTool, applyTool, append, toggleTask, exportNote, restore,
      exportMenuOpen, exportMenuRef,
      selectedId,
      viewMode,
      filteredNotes,
      currentNote,
      renderedHtml,
      wordStats, imageBusy, insertImage, insertTable,
      createNote,
      saveCurrent,
      deleteCurrent,
      copyNoteText
    };
  },
  template: `
    <div class="app-split-layout notes-app">
      <aside class="app-sidebar">
        <div class="notes-search">
          <input v-model="search" type="search" class="apple-input" aria-label="搜索备忘录" placeholder="搜索备忘录…" />
          <button class="icon-btn" @click="createNote" aria-label="新建笔记" title="新建笔记"><MacSymbol name="compose" :size="19" /></button>
        </div>

        <select class="apple-input note-folder-filter" v-model="folder" aria-label="笔记文件夹">
          <option value="">全部笔记</option>
          <option v-for="name in folders" :key="name">{{ name }}</option>
          <option value="_trash">最近删除</option>
        </select>
        <div v-if="!filteredNotes.length" style="padding:20px 10px;text-align:center;color:var(--text-muted);font-size:12.5px;">
          暂无匹配的备忘录
        </div>

        <button
          v-for="n in filteredNotes"
          :key="n.id"
          class="sidebar-nav-btn"
          :class="{ active: currentNote?.id === n.id }"
          :aria-current="currentNote?.id === n.id"
          @click="selectedId = n.id"
        >
          <div style="font-weight:600;width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"><MacSymbol v-if="n.pinned" name="bookmark" :size="13" /> {{ n.title || '无标题笔记' }}</div>
          <div style="font-size:11px;opacity:0.7;">{{ n.updatedAt }}</div>
        </button>
      </aside>

      <main class="app-main-pane notes-pane">
        <div v-if="currentNote?.deletedAt" class="media-empty">
          <MacSymbol name="trash" :size="36" />
          <strong>{{currentNote.title || '无标题'}}</strong>
          <button class="apple-btn" @click="restore(currentNote)">恢复笔记</button>
          <button class="apple-btn secondary" @click="deleteCurrent">永久删除</button>
        </div>
        <div v-else-if="currentNote?.locked" class="media-empty">
          <MacSymbol name="lock" :size="42" />
          <strong>私人笔记</strong>
          <button class="apple-btn" @click="openTool('lock')">解锁笔记</button>
          <button class="apple-btn secondary" @click="deleteCurrent">移至最近删除</button>
        </div>
        <template v-else-if="currentNote">
          <div class="notes-toolbar">
            <input class="notes-title" v-model="currentNote.title" @input="saveCurrent"
              aria-label="笔记标题" placeholder="输入笔记标题…" />
            <div class="pill-tabs" role="group" aria-label="显示方式">
              <button :class="{ active: viewMode === 'edit' }" :aria-pressed="viewMode === 'edit'" @click="viewMode = 'edit'">编辑</button>
              <button :class="{ active: viewMode === 'split' }" :aria-pressed="viewMode === 'split'" @click="viewMode = 'split'">分栏</button>
              <button :class="{ active: viewMode === 'preview' }" :aria-pressed="viewMode === 'preview'" @click="viewMode = 'preview'">预览</button>
            </div>
            <button class="icon-btn" title="复制" aria-label="复制" @click="copyNoteText"><MacSymbol name="copy" /></button>
            <button class="icon-btn media-delete" title="删除" aria-label="删除" @click="deleteCurrent"><MacSymbol name="trash" /></button>
          </div>
          <div class="note-actions">
            <button :aria-pressed="!!currentNote.pinned" @click="currentNote.pinned=!currentNote.pinned; saveCurrent()"><MacSymbol name="bookmark" />{{ currentNote.pinned ? '取消置顶' : '置顶' }}</button>
            <button title="移到文件夹" aria-label="移到文件夹" @click="openTool('folder')"><MacSymbol name="folder" />{{currentNote.folder || '文件夹'}}</button>
            <button @click="append('- [ ] 待办事项')"><MacSymbol name="list" />待办</button>
            <input ref="notePicker" type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif,image/avif" @change="insertImage" />
            <button aria-label="插入本机图片" title="插入本机图片" :disabled="imageBusy" @click="$refs.notePicker.click()"><MacSymbol name="photos" />图片</button>
            <button aria-label="插入表格" title="插入可编辑的 Markdown 表格" @click="insertTable"><MacSymbol name="grid" />表格</button>
            <button @click="openTool('chart')"><MacSymbol name="chart" />图表</button>
            <button @click="openTool('link')"><MacSymbol name="connection" />链接</button>
            <button :disabled="imageBusy" @click="openTool('lock')"><MacSymbol name="lock" />锁定</button>
            <button :aria-pressed="daily.pinnedNote===currentNote.id" @click="daily.pinnedNote = daily.pinnedNote===currentNote.id ? '' : currentNote.id"><MacSymbol name="display" />桌面显示</button>
            <button :aria-pressed="daily.noteTitleOnly" @click="daily.noteTitleOnly = !daily.noteTitleOnly" title="仅在桌面小组件中隐藏正文"><MacSymbol :name="daily.noteTitleOnly ? 'eyeOff' : 'eye'" />桌面只显示标题</button>
            <div ref="exportMenuRef" class="note-export-menu" @keydown.esc.stop="exportMenuOpen = false">
              <button type="button" :aria-expanded="exportMenuOpen" aria-haspopup="menu" aria-label="导出笔记"
                @click="exportMenuOpen = !exportMenuOpen"><MacSymbol name="download" />导出</button>
              <div v-if="exportMenuOpen" class="note-export-dropdown menu-dropdown-glass" role="menu" aria-label="导出格式">
                <button type="button" class="menu-item" role="menuitem" @click="exportNote('md'); exportMenuOpen = false">导出 Markdown</button>
                <button type="button" class="menu-item" role="menuitem" @click="exportNote('txt'); exportMenuOpen = false">导出 TXT</button>
              </div>
            </div>
          </div>
          <div class="notes-body">
            <textarea v-if="viewMode !== 'preview'" v-model="currentNote.content" @input="saveCurrent"
              aria-label="笔记内容" placeholder="支持 Markdown 语法…"></textarea>
            <div v-if="viewMode !== 'edit'" :key="currentNote.id" class="selectable-text" @change="toggleTask" v-html="renderedHtml"></div>
          </div>
          <div class="notes-footer">
            <span>{{ wordStats }}</span>
            <span>自动保存至本机</span>
          </div>
        </template>
        <div v-else class="media-empty">
          <MacSymbol name="compose" :size="40" />
          <div>还没有备忘录</div>
          <button class="apple-btn" @click="createNote">新建备忘录</button>
        </div>
      </main>
      <PrivateNote v-if="dialog==='lock'" :note="target" @close="dialog=''" />
      <MacDialog v-else-if="dialog" :title="{chart:'插入图表',folder:'移到文件夹',link:'保存网页链接'}[dialog]" class="note-private" @dismiss="dialog=''">
        <form @submit.prevent="applyTool">
          <template v-if="dialog==='link'">
            <input class="apple-input" v-model="caption" aria-label="链接标题" placeholder="链接标题"/>
            <input class="apple-input" v-model="input" aria-label="网页地址" type="url" required pattern="https?://.+" placeholder="https://"/>
          </template>
          <template v-else-if="dialog==='folder'">
            <input class="apple-input" list="note-folders" v-model.trim="input" aria-label="文件夹名称" placeholder="已有或新建文件夹，留空移出"/>
            <datalist id="note-folders"><option v-for="name in folders" :key="name">{{name}}</option></datalist>
          </template>
          <template v-else>
            <p class="dialog-message">每行填写名称和数值，用逗号分隔。</p>
            <textarea class="apple-input" v-model="input" required aria-label="图表数据"></textarea>
          </template>
          <div class="dialog-actions"><button type="button" class="apple-btn secondary" @click="dialog=''">取消</button>
            <button class="apple-btn">保存</button></div>
        </form>
      </MacDialog>
    </div>
  `
};
