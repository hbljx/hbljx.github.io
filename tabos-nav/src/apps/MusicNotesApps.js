/**
 * Built-in Apps: MusicApp (音乐) & NotesApp (备忘录 with Markdown live preview)
 */
import { ref, computed } from '../../vendor/vue.esm-browser.prod.js';
import { marked } from '../../vendor/marked.esm.js';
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
  setup() {
    const activeTab = ref('all');
    const tr = computed(() => currentTrack());

    const filteredTracks = computed(() => {
      if (activeTab.value === 'liked') {
        return state.music.tracks.filter((t) => state.music.likedIds.includes(t.id));
      }
      if (activeTab.value === 'local') {
        return state.music.tracks.filter((t) => t.isLocal);
      }
      if (activeTab.value === 'jukebox') {
        return state.music.tracks.filter((t) => !t.isLocal);
      }
      return state.music.tracks;
    });

    function onImportLocalAudio(e) {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      for (const f of files) {
        const url = URL.createObjectURL(f);
        const cleanName = f.name.replace(/\.[^.]+$/, '');
        state.music.tracks.unshift({
          id: 'tr-local-' + Date.now() + Math.random().toString(36).slice(2, 5),
          title: cleanName,
          artist: '本地音频导入',
          album: '本地音乐库',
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

    function onBarSeek(e) {
      if (!tr.value) return;
      const r = e.currentTarget.getBoundingClientRect();
      seekMusic(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * tr.value.duration);
    }

    return {
      state,
      activeTab,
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
      onBarSeek
    };
  },
  template: `
    <div class="music-app"><div class="app-split-layout">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">资料库</div>
        <button class="sidebar-nav-btn" :class="{ active: activeTab === 'all' }" @click="activeTab = 'all'">🎵 全部歌曲</button>
        <button class="sidebar-nav-btn" :class="{ active: activeTab === 'liked' }" @click="activeTab = 'liked'">❤️ 我喜欢的音乐 ({{ state.music.likedIds.length }})</button>
        <button class="sidebar-nav-btn" :class="{ active: activeTab === 'local' }" @click="activeTab = 'local'">💿 本地音乐</button>

        <div class="sidebar-group-title" style="margin-top:10px;">共享歌单</div>
        <button class="sidebar-nav-btn" :class="{ active: activeTab === 'jukebox' }" @click="activeTab = 'jukebox'">🎶 像素唱片机</button>

        <div style="margin-top:auto;padding:8px;">
          <label class="apple-btn" style="display:block;text-align:center;cursor:pointer;">
            ＋ 导入本地歌曲
            <input type="file" accept="audio/*" multiple style="display:none;" @change="onImportLocalAudio" />
          </label>
        </div>
      </aside>

      <main class="app-main-pane" style="display:flex;flex-direction:column;gap:16px;">
        <!-- Hero Now Playing Banner -->
        <div class="glass-panel-card" style="display:flex;gap:20px;align-items:center;padding:18px 20px;">
          <div class="music-cover"
            :style="{
              width: '112px',
              height: '112px',
              borderRadius: '20px',
              background: 'linear-gradient(135deg,' + (tr?.coverColor1||'#1e293b') + ',' + (tr?.coverColor2||'#3b82f6') + ')',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '38px',
              color: '#fff',
              boxShadow: '0 12px 28px rgba(0,0,0,0.35)',
              flexShrink: 0
            }"
          >
            <img v-if="tr?.coverUrl" :src="tr.coverUrl" width="94" height="94" alt="" />
            <span v-else>♫</span>
          </div>

          <div style="flex:1;min-width:0;">
            <div style="font-size:21px;font-weight:700;">{{ tr?.title }}</div>
            <div style="font-size:13.5px;color:var(--text-secondary);margin-top:3px;">{{ tr?.artist }} · {{ tr?.album }}</div>
            <div style="margin-top:10px;padding:7px 12px;border-radius:9px;background:var(--surface-input);font-size:13px;color:#93c5fd;">
              🎤 {{ currentLyricLine() }}
            </div>

            <div style="display:flex;align-items:center;gap:10px;margin-top:12px;">
              <span style="font-size:12px;color:var(--text-muted);">{{ fmtTime(state.music.currentTime) }}</span>
              <div @click="onBarSeek" style="flex:1;height:6px;border-radius:999px;background:var(--surface-input);cursor:pointer;overflow:hidden;">
                <div :style="{ width: Math.min(100, (state.music.currentTime/(tr?.duration||200))*100) + '%', height: '100%', background: 'var(--accent-blue)' }"></div>
              </div>
              <span style="font-size:12px;color:var(--text-muted);">{{ fmtTime(tr?.duration) }}</span>
            </div>

            <div style="display:flex;align-items:center;gap:10px;margin-top:12px;flex-wrap:wrap;">
              <button class="apple-btn secondary" @click="prevTrack">⏮ 上一首</button>
              <button class="apple-btn" @click="togglePlayMusic()">{{ state.music.playing ? '⏸ 暂停' : '▶ 立即播放' }}</button>
              <button class="apple-btn secondary" @click="nextTrack">下一首 ⏭</button>
              <button
                class="apple-btn secondary"
                :style="state.music.showDesktopLyrics ? 'border-color:var(--accent-blue);color:var(--accent-blue);' : ''"
                @click="state.music.showDesktopLyrics = !state.music.showDesktopLyrics"
              >桌面歌词 {{ state.music.showDesktopLyrics ? '开' : '关' }}</button>
            </div>
          </div>
        </div>

        <!-- Track List -->
        <div class="glass-panel-card" style="flex:1;overflow-y:auto;">
          <div style="font-weight:700;margin-bottom:10px;">播放列表 ({{ filteredTracks.length }})</div>
          <div v-if="!filteredTracks.length" style="padding:28px;text-align:center;color:var(--text-muted);">
            {{ activeTab === 'liked' ? '点击歌曲旁的爱心即可收藏' : activeTab === 'jukebox' ? '暂无共享歌曲' : '可点击「导入本地歌曲」添加音频' }}
          </div>
          <div
            v-for="(item, idx) in filteredTracks"
            :key="item.id"
            class="setting-row"
            style="cursor:pointer;padding:10px 8px;border-radius:9px;"
            :style="tr?.id === item.id ? 'background:rgba(10,132,255,0.16);' : ''"
            @click="selectTrack(state.music.tracks.findIndex(x => x.id === item.id))"
          >
            <div style="display:flex;align-items:center;gap:12px;min-width:0;">
              <span style="width:22px;text-align:center;color:var(--text-muted);font-size:12.5px;">
                {{ tr?.id === item.id && state.music.playing ? '🔊' : (idx + 1) }}
              </span>
              <div style="min-width:0;">
                <div style="font-weight:600;font-size:14px;">{{ item.title }}</div>
                <div style="font-size:12px;color:var(--text-secondary);">{{ item.artist }} · {{ item.album }}</div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:12px;">
              <button @click.stop="toggleLikeId(item.id)" style="font-size:16px;" :style="state.music.likedIds.includes(item.id) ? 'color:#ff453a;' : 'opacity:0.5;'">
                {{ state.music.likedIds.includes(item.id) ? '♥' : '♡' }}
              </button>
              <span style="font-size:12px;color:var(--text-muted);">{{ fmtTime(item.duration) }}</span>
            </div>
          </div>
        </div>
      </main>
    </div></div>
  `
};

export const NotesApp = {
  setup() {
    const search = ref('');
    const selectedId = ref(state.notes[0]?.id || '');
    const viewMode = ref('split'); // 'edit' | 'split' | 'preview'

    const filteredNotes = computed(() => {
      const q = search.value.trim().toLowerCase();
      return state.notes.filter(
        (n) => !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
      );
    });

    const currentNote = computed(() =>
      state.notes.find((n) => n.id === selectedId.value) || state.notes[0] || null
    );

    const renderedHtml = computed(() => {
      if (!currentNote.value) return '';
      try {
        return marked.parse(currentNote.value.content || '');
      } catch {
        return currentNote.value.content;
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
      const id = currentNote.value.id;
      const idx = state.notes.findIndex((n) => n.id === id);
      if (idx !== -1) state.notes.splice(idx, 1);
      await removeNote(id);
      selectedId.value = state.notes[0]?.id || '';
      notify('已删除笔记');
    }

    function copyNoteText() {
      if (!currentNote.value) return;
      navigator.clipboard?.writeText(currentNote.value.content || '');
      notify('已复制', '笔记 Markdown 内容已复制到剪贴板');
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
    <div class="app-split-layout">
      <aside class="app-sidebar" style="width:240px;">
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <input v-model="search" class="apple-input" placeholder="搜索备忘录…" style="flex:1;min-width:0;" />
          <button class="apple-btn" @click="createNote" title="新建笔记">＋</button>
        </div>

        <div v-if="!filteredNotes.length" style="padding:20px 10px;text-align:center;color:var(--text-muted);font-size:12.5px;">
          暂无笔记，点击右上 ＋ 创建
        </div>

        <button
          v-for="n in filteredNotes"
          :key="n.id"
          class="sidebar-nav-btn"
          :class="{ active: currentNote?.id === n.id }"
          style="flex-direction:column;align-items:flex-start;gap:3px;padding:10px 12px;"
          @click="selectedId = n.id"
        >
          <div style="font-weight:600;width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">{{ n.title || '无标题笔记' }}</div>
          <div style="font-size:11px;opacity:0.7;">{{ n.updatedAt }}</div>
        </button>
      </aside>

      <main class="app-main-pane" style="display:flex;flex-direction:column;padding:14px 20px;">
        <template v-if="currentNote">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:10px;border-bottom:1px solid var(--border-subtle);">
            <input
              v-model="currentNote.title"
              @input="saveCurrent"
              style="flex:1;background:transparent;border:none;outline:none;font-size:19px;font-weight:700;"
              placeholder="输入笔记标题…"
            />
            <div class="pill-tabs">
              <button :class="{ active: viewMode === 'edit' }" @click="viewMode = 'edit'">编辑</button>
              <button :class="{ active: viewMode === 'split' }" @click="viewMode = 'split'">分栏</button>
              <button :class="{ active: viewMode === 'preview' }" @click="viewMode = 'preview'">预览</button>
            </div>
            <button class="apple-btn secondary" @click="copyNoteText">复制</button>
            <button class="apple-btn danger" @click="deleteCurrent">删除</button>
          </div>

          <div style="flex:1;min-height:0;display:flex;gap:14px;padding:12px 0;">
            <textarea
              v-if="viewMode !== 'preview'"
              v-model="currentNote.content"
              @input="saveCurrent"
              style="flex:1;height:100%;resize:none;padding:12px;border-radius:11px;border:1px solid var(--border-subtle);background:var(--surface-input);color:var(--text-primary);font-family:var(--font-family-mono);font-size:13.5px;line-height:1.65;outline:none;"
              placeholder="支持 Markdown 语法…"
            ></textarea>
            <div
              v-if="viewMode !== 'edit'"
              class="selectable-text"
              style="flex:1;height:100%;overflow-y:auto;padding:14px 16px;border-radius:11px;border:1px solid var(--border-subtle);background:var(--surface-card);line-height:1.7;font-size:14px;"
              v-html="renderedHtml"
            ></div>
          </div>

          <div style="font-size:12px;color:var(--text-muted);display:flex;justify-content:space-between;padding-top:6px;border-top:1px solid var(--border-subtle);">
            <span>{{ wordStats }}</span>
            <span>自动保存至本地 IndexedDB</span>
          </div>
        </template>
        <div v-else style="margin:auto;text-align:center;color:var(--text-muted);">
          <div style="font-size:36px;margin-bottom:8px;">📝</div>
          <div>点击左侧「＋」创建你的第一篇备忘录</div>
        </div>
      </main>
    </div>
  `
};
