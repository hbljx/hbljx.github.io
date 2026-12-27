/**
 * Built-in Apps: MusicApp (音乐) & NotesApp (备忘录 with Markdown live preview)
 */
import { ref, computed, onMounted, watch } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { MusicArtwork } from '../components/MusicArtwork.js';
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
  selectTrack,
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
  components: { MacSymbol, MusicArtwork, MusicCatalog },
  setup() {
    const activeTab = ref('all');
    const library = { all: '全部歌曲', liked: '我喜欢', local: '本地音乐', jukebox: '唱片机' };
    const pane = ref(null);
    watch(activeTab, () => { pane.value.scrollTop = 0; });
    const tr = computed(() => currentTrack());
    watch(tr, (track) => { if (track) loadLyrics(track); }, { immediate: true });

    const filteredTracks = computed(() => {
      if (activeTab.value === 'liked') {
        return state.music.tracks.filter((t) => state.music.likedIds.includes(t.id));
      }
      if (activeTab.value === 'local') {
        return state.music.tracks.filter((t) => t.isLocal);
      }
      if (activeTab.value === 'jukebox') {
        return state.music.tracks.filter((t) => !t.isLocal && !t.isOnline);
      }
      return state.music.tracks;
    });

    function onImportLocalAudio(e, song) {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      for (const f of files) {
        const url = URL.createObjectURL(f);
        const cleanName = f.name.replace(/\.[^.]+$/, '');
        state.music.tracks.unshift({
          id: 'tr-local-' + Date.now() + Math.random().toString(36).slice(2, 5),
          title: song?.name || cleanName,
          artist: song?.singer || '本地音频导入',
          album: song?.album || '本地音乐库',
          catalogId: song?.catalogId,
          duration: 0,
          isLocal: true,
          audioUrl: url,
          coverColor1: '#0f766e',
          coverColor2: '#14b8a6',
          lyrics: [{ time: 0, text: `正在播放本地音频：${cleanName}` }]
        });
      }
      activeTab.value = 'local';
      selectTrack(0);
      notify('导入成功', `已添加 ${files.length} 首本地音乐并开始播放`);
      e.target.value = '';
    }

    function toggleLikeId(id) {
      const idx = state.music.likedIds.indexOf(id);
      if (idx === -1) state.music.likedIds.push(id);
      else state.music.likedIds.splice(idx, 1);
    }

    return {
      state,
      activeTab,
      library,
      pane,
      tr,
      filteredTracks,
      fmtTime,
      currentLyricLine,
      togglePlayMusic,
      selectTrack,
      nextTrack,
      prevTrack,
      onImportLocalAudio,
      toggleLikeId,
      seekMusic
    };
  },
  template: `
    <div class="music-app"><div class="app-split-layout">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">资料库</div>
        <button class="sidebar-nav-btn" :class="{ active: activeTab === 'all' }" :aria-current="activeTab === 'all'" @click="activeTab = 'all'">
          <MacSymbol name="music" /> 全部歌曲
        </button>
        <button class="sidebar-nav-btn" :class="{ active: activeTab === 'catalog' }" :aria-current="activeTab === 'catalog'" @click="activeTab = 'catalog'">
          <MacSymbol name="search" /> 在线找歌
        </button>
        <button class="sidebar-nav-btn" :class="{ active: activeTab === 'liked' }" :aria-current="activeTab === 'liked'" @click="activeTab = 'liked'">
          <MacSymbol name="heart" /> 我喜欢
        </button>
        <button class="sidebar-nav-btn" :class="{ active: activeTab === 'local' }" :aria-current="activeTab === 'local'" @click="activeTab = 'local'">
          <MacSymbol name="folder" /> 本地音乐
        </button>
        <div class="sidebar-group-title">歌单</div>
        <button class="sidebar-nav-btn" :class="{ active: activeTab === 'jukebox' }" :aria-current="activeTab === 'jukebox'" @click="activeTab = 'jukebox'">
          <MacSymbol name="disc" /> 唱片机
        </button>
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
              <button class="apple-btn" :class="{ secondary: !state.music.showDesktopLyrics }"
                :aria-pressed="state.music.showDesktopLyrics"
                @click="state.music.showDesktopLyrics = !state.music.showDesktopLyrics">
                <MacSymbol name="lyrics" /> 桌面歌词
              </button>
            </div>
          </div>
        </section>

        <MusicCatalog v-show="activeTab === 'catalog'" @import-file="onImportLocalAudio" />
        <section v-if="activeTab !== 'catalog'" class="music-library">
          <div class="music-heading">
            <h2>{{ library[activeTab] }}</h2>
            <span>{{ filteredTracks.length }} 首</span>
            <button class="music-import" aria-label="导入本地歌曲" @click="$refs.trackPicker.click()">
              <MacSymbol name="plus" /> 导入
            </button>
          </div>
          <div v-if="!filteredTracks.length" class="media-empty">
            {{ activeTab === 'liked' ? '轻点歌曲旁的爱心即可收藏' : activeTab === 'jukebox' ? '暂无共享歌曲' : '点击「导入」添加本地歌曲' }}
          </div>
          <div v-for="item in filteredTracks" :key="item.id" class="setting-row music-track"
            :class="{ 'is-current': tr?.id === item.id }">
            <button class="track-select" :aria-current="tr?.id === item.id"
              @click="selectTrack(state.music.tracks.findIndex(x => x.id === item.id))">
              <MusicArtwork :track="item" />
              <span style="min-width:0;">
                <span class="media-title" :title="item.title">{{ item.title }}</span>
                <span class="music-subtitle">{{ item.artist }}{{ item.isOnline || item.isLocal ? ' · ' + item.album : '' }}</span>
              </span>
            </button>
            <span class="track-duration">{{ fmtTime(item.duration) }}</span>
            <button class="icon-btn track-like" @click="toggleLikeId(item.id)"
              :aria-label="'收藏 ' + item.title" :aria-pressed="state.music.likedIds.includes(item.id)"
              :title="state.music.likedIds.includes(item.id) ? '取消收藏' : '收藏'">
              <MacSymbol name="heart" />
            </button>
          </div>
        </section>
      </main>
    </div></div>
  `
};

export const NotesApp = {
  components: { MacSymbol },
  setup() {
    const search = ref('');
    const selectedId = ref(state.notes[0]?.id || '');
    const viewMode = ref(state.notes[0]?.holidayThrough ? 'preview' : 'split');
    const preview = ref(null);

    const filteredNotes = computed(() => {
      const q = search.value.trim().toLowerCase();
      return state.notes.filter(
        (n) => !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
      );
    });

    const currentNote = computed(() =>
      state.notes.find((n) => n.id === selectedId.value) || state.notes[0] || null
    );

    function selectNote(note) {
      if (note.id === selectedId.value) return;
      if (note.holidayThrough) viewMode.value = 'preview';
      else if (currentNote.value?.holidayThrough) viewMode.value = 'split';
      selectedId.value = note.id;
    }

    const holidayYears = computed(() => {
      if (!currentNote.value?.holidayThrough || viewMode.value !== 'preview') return [];
      return [...currentNote.value.content.matchAll(/^## (\d{4} 年)$/gm)].map(match => match[1]);
    });

    function jumpToYear(year) {
      const heading = [...preview.value.querySelectorAll('h2')].find(h => h.textContent === year);
      heading?.scrollIntoView({ block: 'start' });
    }

    function openSource(event) {
      if (!currentNote.value?.holidayThrough) return;
      const link = event.target.closest('a');
      if (link?.protocol !== 'https:') return;
      event.preventDefault();
      window.open(link.href, '_blank', 'noopener,noreferrer');
    }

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
      selectNote,
      preview,
      holidayYears,
      jumpToYear,
      openSource,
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
          @click="selectNote(n)"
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
            <div v-if="viewMode !== 'edit'" :key="currentNote.id" ref="preview" class="selectable-text"
              :class="{ 'holiday-preview': currentNote.holidayThrough }" @click="openSource" v-html="renderedHtml"></div>
          </div>
          <div class="notes-footer">
            <div v-if="holidayYears.length" class="holiday-years" role="group" aria-label="跳转到年份">
              <MacSymbol name="calendar" />
              <button v-for="year in holidayYears" :key="year" @click="jumpToYear(year)">{{ year }}</button>
            </div>
            <span v-else>{{ wordStats }}</span>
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
