/**
 * Built-in Apps: MusicApp (音乐) & NotesApp (备忘录 with Markdown live preview)
 */
import { ref, computed, onMounted, onBeforeUnmount, watch } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { MusicArtwork } from '../components/MusicArtwork.js';
import { MusicVolumeButton } from '../components/MusicVolumeButton.js';
import { MusicMode } from '../components/MusicMode.js';
import { MusicLibrary } from './MusicLibrary.js';
import { MusicQueue } from './MusicQueue.js';
import { MusicLyrics } from './MusicLyrics.js';
import { MusicOptions } from './MusicOptions.js';
import { MusicCatalog } from './MusicCatalog.js';
import { confirmAction } from '../components/Dialogs.js';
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
    MacSymbol, MusicArtwork, MusicVolumeButton, MusicMode, MusicCatalog,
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
      state, music, tabs, activeTab, pane, panel, tr, repeatText, fmtTime,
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
        <section class="music-player" aria-label="播放控制">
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
            <a v-if="tr.pageUrl" :href="tr.pageUrl" target="_blank" rel="noopener noreferrer">在 Audius 打开 ↗</a>
            <span v-else>Audius</span>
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
              <button class="icon-btn" title="下一首" aria-label="下一首" @click="nextTrack" :disabled="!tr">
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
            <button title="桌面歌词" aria-label="桌面歌词" :aria-pressed="music.showDesktopLyrics"
              @click="music.showDesktopLyrics = !music.showDesktopLyrics">
              <MacSymbol name="display" /><span>桌面歌词</span>
            </button>
            <button title="迷你播放器" aria-label="迷你播放器" @click="showMini">
              <MacSymbol name="mini" /><span>迷你播放</span>
            </button>
            <button title="播放选项" aria-label="播放选项" :aria-pressed="activeTab === 'options'" @click="panel('options')">
              <MacSymbol :name="music.sleepUntil ? 'night' : 'options'" /><span>播放选项</span>
            </button>
          </div>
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
  components: { MacSymbol },
  setup() {
    const search = ref('');
    const selectedId = ref(state.notes[0]?.id || '');
    const viewMode = ref('split');

    const filteredNotes = computed(() => {
      const q = search.value.trim().toLowerCase();
      return state.notes.filter(
        (n) => !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
      );
    });

    const currentNote = computed(() =>
      state.notes.find((n) => n.id === selectedId.value) || state.notes[0] || null
    );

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
        return markedParser.parse(raw);
      } catch {
        return raw;
      }
    });

    const wordStats = computed(() => {
      const txt = currentNote.value?.content || '';
      const chars = txt.length;
      const words = txt.trim() ? txt.trim().split(/\s+/).length + (txt.match(/[\u4e00-\u9fa5]/g) || []).length : 0;
      const mins = Math.max(1, Math.ceil(chars / 350));
      return `${words} 个词 · ${chars} 个字符 · 阅读大约需 ${mins} 分钟`;
    });

    async function createNote() {
      const n = {
        id: 'note-' + Date.now(),
        title: '新建备忘录',
        content: '# 新建备忘录\n\n在此输入 Markdown 笔记内容…',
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
      currentNote.value.updatedAt = new Date().toLocaleString('zh-CN');
      await persistNote(currentNote.value);
    }

    async function deleteCurrent() {
      if (!currentNote.value) return;
      const { id, title } = currentNote.value;
      if (!await confirmAction({
        title: '删除备忘录？',
        message: `“${title || '无标题笔记'}”将从本机永久删除。此操作无法撤销。`,
        confirmLabel: '删除',
        destructive: true
      })) return;
      await removeNote(id);
      const idx = state.notes.findIndex((n) => n.id === id);
      if (idx !== -1) state.notes.splice(idx, 1);
      selectedId.value = state.notes[0]?.id || '';
      notify('已删除笔记');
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
      search,
      selectedId,
      viewMode,
      filteredNotes,
      currentNote,
      renderedHtml,
      wordStats,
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
          <div style="font-weight:600;width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">{{ n.title || '无标题笔记' }}</div>
          <div style="font-size:11px;opacity:0.7;">{{ n.updatedAt }}</div>
        </button>
      </aside>

      <main class="app-main-pane notes-pane">
        <template v-if="currentNote">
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
          <div class="notes-body">
            <textarea v-if="viewMode !== 'preview'" v-model="currentNote.content" @input="saveCurrent"
              aria-label="笔记内容" placeholder="支持 Markdown 语法…"></textarea>
            <div v-if="viewMode !== 'edit'" :key="currentNote.id" class="selectable-text" v-html="renderedHtml"></div>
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
    </div>
  `
};
