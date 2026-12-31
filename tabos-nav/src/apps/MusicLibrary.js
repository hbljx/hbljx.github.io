import { computed, ref, watch } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { MusicArtwork } from '../components/MusicArtwork.js';
import { MacDialog, confirmAction } from '../components/Dialogs.js';
import {
  state, currentTrack, notify, playList, queueTrack, toggleLikeId,
  saveLocalTrack, removeLocalTrack
} from '../store/state.js';

const sections = {
  all: '全部歌曲', liked: '我喜欢', local: '本地音乐',
  jukebox: '唱片机', lists: '我的歌单', history: '最近播放'
};
const emptyText = {
  all: '暂无歌曲，可导入本地音乐', liked: '轻点歌曲旁的爱心即可收藏', local: '点击「导入」添加本地歌曲',
  jukebox: '暂无共享歌曲', lists: '新建歌单，收藏喜欢的歌曲', history: '还没有播放记录'
};
const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' });

function duration(seconds) {
  const s = Math.floor(seconds || 0);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

export const MusicLibrary = {
  components: { MacSymbol, MusicArtwork, MacDialog },
  props: { tab: { type: String, default: 'all' } },
  emits: ['import-files', 'queue'],
  setup(props, { emit }) {
    const music = state.music;
    const selectedId = ref('');
    const playlist = computed(() => props.tab === 'lists'
      ? music.playlists.find(list => list.id === selectedId.value) || music.playlists[0] : null);
    const adding = ref(false);
    const editor = ref(null);
    const search = ref('');
    const sort = ref('');
    const browse = ref('');
    const group = ref('');
    const menu = ref(null);
    const choosingList = ref(false);
    const copyText = ref('');
    const byId = computed(() => new Map(music.tracks.map(track => [track.id, track])));
    const liked = computed(() => new Set(music.likedIds));
    const tracks = computed(() => {
      const resolve = ids => ids.map(id => byId.value.get(id)).filter(Boolean);
      switch (props.tab) {
        case 'liked': return music.tracks.filter(t => liked.value.has(t.id));
        case 'local': return music.tracks.filter(t => t.isLocal);
        case 'jukebox': return music.tracks.filter(t => !t.isLocal && !t.isOnline);
        case 'history': return resolve(music.historyIds);
        case 'lists': return adding.value ? music.tracks : resolve(playlist.value?.ids || []);
        default: return music.tracks;
      }
    });
    const songs = computed(() => {
      const query = search.value.trim().toLowerCase();
      const key = sort.value;
      const result = tracks.value.filter(t =>
        (!group.value || t[browse.value] === group.value) &&
        (!query || [t.title, t.artist, t.album].some(value => value?.toLowerCase().includes(query))));
      if (key === 'duration') result.sort((a, b) => a.duration - b.duration);
      else if (key) result.sort((a, b) => collator.compare(a[key], b[key]));
      return result;
    });
    const groups = computed(() => {
      if (!browse.value || group.value) return null;
      const entries = new Map();
      for (const track of songs.value) {
        const name = track[browse.value];
        if (!entries.has(name)) entries.set(name, { name, track, count: 0 });
        entries.get(name).count++;
      }
      return [...entries.values()].sort((a, b) => collator.compare(a.name, b.name));
    });

    watch(() => props.tab, () => { adding.value = false; });
    watch([() => props.tab, playlist, adding], () => {
      search.value = sort.value = browse.value = group.value = '';
    });
    watch(browse, () => { group.value = ''; });
    watch([songs, browse, group], () => { menu.value = null; });

    function edit(list = null, track = null) {
      editor.value = { list, track, name: list?.name || '' };
    }
    const duplicate = computed(() => {
      const { list, name } = editor.value;
      return music.playlists.some(p => p !== list && p.name === name.trim());
    });
    function saveList() {
      const { list, track, name } = editor.value;
      if (!name.trim() || duplicate.value) return;
      if (list) list.name = name.trim();
      else {
        const id = crypto.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2);
        music.playlists.push({ id, name: name.trim(), ids: track ? [track.id] : [] });
        selectedId.value = id;
        if (track) notify('已添加到「' + name.trim() + '」', track.title);
        else adding.value = !!music.tracks.length;
      }
      editor.value = null;
    }
    async function deleteList() {
      const list = playlist.value;
      if (await confirmAction({
        title: '删除「' + list.name + '」？', message: '歌曲会保留在资料库中。', destructive: true, confirmLabel: '删除'
      })) {
        adding.value = false;
        music.playlists = music.playlists.filter(p => p !== list);
      }
    }
    async function clearHistory() {
      if (await confirmAction({
        title: '清除最近播放？', message: '将清除此浏览器中的播放记录。', destructive: true, confirmLabel: '清除'
      })) music.historyIds = [];
    }
    async function removeLocal(track) {
      if (await confirmAction({
        title: '移除「' + track.title + '」？',
        message: track.saved ? '将同时删除此浏览器中保存的副本，原文件不受影响。' : '原文件不受影响。',
        destructive: true, confirmLabel: '移除'
      })) removeLocalTrack(track);
    }
    function toggleMember(list, track) {
      const at = list.ids.indexOf(track.id);
      if (at < 0) list.ids.push(track.id);
      else list.ids.splice(at, 1);
      if (!adding.value) notify((at < 0 ? '已添加到' : '已移出') + '「' + list.name + '」', track.title);
    }
    function move(index, delta) {
      const ids = playlist.value.ids;
      const a = ids.indexOf(songs.value[index].id);
      const b = ids.indexOf(songs.value[index + delta].id);
      [ids[a], ids[b]] = [ids[b], ids[a]];
    }
    function enqueue(track, first) {
      queueTrack(track, first);
      notify(first ? '将在下一首播放' : '已添加到待播清单', track.title, 'info', {
        label: '查看', run: () => emit('queue')
      });
    }
    async function copy(track) {
      const text = [track.title, track.artist].filter(Boolean).join(' — ') +
        (track.pageUrl ? '\n' + track.pageUrl : '');
      try {
        await navigator.clipboard.writeText(text);
        notify('已复制歌曲信息', track.title);
      } catch {
        copyText.value = text;
      }
    }
    function toggleMenu(id) {
      choosingList.value = false;
      menu.value = menu.value === id ? null : id;
    }
    function playAll(shuffle) {
      if (music.repeat === 'one') music.repeat = 'off';
      playList(songs.value, shuffle ? Math.floor(Math.random() * songs.value.length) : 0, shuffle);
    }
    const reveal = vnode => vnode.el.scrollIntoView({ block: 'nearest' });
    return {
      music, sections, emptyText, duration, selectedId, playlist, adding, editor, duplicate, search, sort,
      browse, group, menu, choosingList, copyText, tracks, songs, groups, liked, currentTrack, toggleLikeId,
      edit, saveList, deleteList, clearHistory, toggleMember, move, playList, playAll, enqueue,
      toggleMenu, reveal, saveLocalTrack, removeLocal, copy
    };
  },
  template: `
    <section class="music-library" @click="menu = null" @keydown.esc="menu = null">
      <div class="music-heading">
        <h2>{{ sections[tab] }}</h2>
        <span>{{ songs.length }} 首</span>
        <div v-if="songs.length && !adding" class="library-play">
          <button class="icon-btn" aria-label="播放全部" title="播放全部" @click="playAll(false)">
            <MacSymbol name="play" :size="15" />
          </button>
          <button class="icon-btn" aria-label="随机播放全部" title="随机播放全部" @click="playAll(true)">
            <MacSymbol name="shuffle" :size="20" />
          </button>
        </div>
        <button v-if="tab === 'history'" class="music-import" aria-label="清除最近播放" :disabled="!music.historyIds.length" @click="clearHistory">
          <MacSymbol name="trash" /> 清除
        </button>
        <button v-else-if="tab === 'lists'" class="music-import" aria-label="新建歌单" @click="edit()">
          <MacSymbol name="plus" /> 新建
        </button>
        <button v-else class="music-import" aria-label="导入本地歌曲" @click="$emit('import-files')">
          <MacSymbol name="plus" /> 导入
        </button>
      </div>
      <div v-if="playlist" class="library-lists">
        <select class="apple-input" aria-label="选择歌单" :value="playlist.id" @change="adding = false; selectedId = $event.target.value">
          <option v-for="list in music.playlists" :key="list.id" :value="list.id">{{ list.name }}</option>
        </select>
        <button class="icon-btn" title="重命名歌单" aria-label="重命名歌单" @click="edit(playlist)"><MacSymbol name="compose" /></button>
        <button class="icon-btn" title="删除歌单" aria-label="删除歌单" @click="deleteList"><MacSymbol name="trash" /></button>
        <button class="apple-btn secondary" :aria-pressed="adding" @click="adding = !adding">{{ adding ? '完成' : '添加歌曲' }}</button>
      </div>
      <div v-if="tracks.length" class="library-tools">
        <label class="library-search">
          <MacSymbol name="search" :size="17" />
          <input class="apple-input" type="search" v-model="search" aria-label="搜索资料库" placeholder="搜索歌曲、艺人或专辑" />
        </label>
        <select class="apple-input" v-model="browse" aria-label="浏览方式">
          <option value="">歌曲</option>
          <option value="artist">艺人</option>
          <option value="album">专辑</option>
        </select>
        <select v-if="!groups" class="apple-input" v-model="sort" aria-label="歌曲排序">
          <option value="">默认顺序</option>
          <option value="title">按歌名</option>
          <option value="artist">按艺人</option>
          <option value="album">按专辑</option>
          <option value="duration">按时长</option>
        </select>
      </div>
      <button v-if="group" class="library-back" @click="group = ''">
        <MacSymbol name="back" /><span class="media-title">{{ group }}</span>
      </button>
      <div v-if="!songs.length" class="media-empty">
        {{ search || group ? '没有匹配的歌曲' : playlist ? '点击「添加歌曲」从资料库选择歌曲' : emptyText[tab] }}
      </div>
      <div v-else-if="groups" class="library-groups">
        <button v-for="entry in groups" :key="entry.name" class="track-select" @click="group = entry.name">
          <MusicArtwork :track="entry.track" />
          <span class="library-name">
            <span class="media-title" :title="entry.name">{{ entry.name }}</span>
            <span class="music-subtitle">{{ entry.count }} 首</span>
          </span>
          <MacSymbol name="forward" />
        </button>
      </div>
      <template v-else v-for="(item, index) in songs" :key="item.id">
        <div class="setting-row music-track" :class="{ 'is-current': currentTrack()?.id === item.id }">
          <button class="track-select" :aria-current="currentTrack()?.id === item.id"
            :aria-pressed="adding ? playlist.ids.includes(item.id) : undefined"
            @click="adding ? toggleMember(playlist, item) : playList(songs, index)">
            <MusicArtwork :track="item" />
            <span class="library-name">
              <span class="media-title" :title="item.title">{{ item.title }}</span>
              <span class="music-subtitle">{{ item.artist }}{{ (item.isOnline || item.isLocal) && item.album ? ' · ' + item.album : '' }}</span>
            </span>
            <MacSymbol v-if="adding" :name="playlist.ids.includes(item.id) ? 'check' : 'plus'" :size="21" />
          </button>
          <span class="track-duration">{{ duration(item.duration) }}</span>
          <template v-if="!adding">
            <button class="icon-btn track-like" :aria-label="'收藏 ' + item.title" :aria-pressed="liked.has(item.id)"
              :title="liked.has(item.id) ? '取消收藏' : '收藏'" @click="toggleLikeId(item.id)">
              <MacSymbol name="heart" />
            </button>
            <button class="icon-btn track-more" title="更多操作" :aria-label="'更多操作 ' + item.title"
              :aria-expanded="menu === item.id" @click.stop="toggleMenu(item.id)">
              <MacSymbol name="ellipsis" :size="20" />
            </button>
          </template>
        </div>
        <div v-if="menu === item.id" :key="choosingList" class="library-actions" role="group"
          :aria-label="item.title + '的操作'" @vue:mounted="reveal">
          <template v-if="choosingList">
            <button @click.stop="choosingList = false"><MacSymbol name="back" />返回</button>
            <button @click="edit(null, item)"><MacSymbol name="plus" />新建歌单</button>
            <button v-for="list in music.playlists" :key="list.id" :disabled="list.ids.includes(item.id)"
              @click="toggleMember(list, item)">
              <MacSymbol :name="list.ids.includes(item.id) ? 'check' : 'music'" />{{ list.name }}
            </button>
          </template>
          <template v-else>
            <button @click="enqueue(item, true)"><MacSymbol name="next" />下一首播放</button>
            <button @click="enqueue(item, false)"><MacSymbol name="queue" />添加到待播清单</button>
            <button @click.stop="choosingList = true"><MacSymbol name="plus" />添加到歌单</button>
            <button @click="copy(item)"><MacSymbol name="copy" />{{ item.pageUrl ? '复制歌曲信息和链接' : '复制歌曲信息' }}</button>
            <button v-if="item.isLocal && !item.saved" @click="saveLocalTrack(item)">
              <MacSymbol name="download" />保存到此浏览器
            </button>
            <button v-if="item.isLocal" class="library-remove" @click="removeLocal(item)">
              <MacSymbol name="trash" />从资料库移除
            </button>
            <template v-if="playlist">
              <template v-if="!sort && !group && !search">
                <button :disabled="!index" @click="move(index, -1)"><MacSymbol name="up" />上移</button>
                <button :disabled="index === songs.length - 1" @click="move(index, 1)">
                  <MacSymbol name="up" class="library-down" />下移
                </button>
              </template>
              <button class="library-remove" @click="toggleMember(playlist, item)"><MacSymbol name="minus" />从歌单移除</button>
            </template>
          </template>
        </div>
      </template>

      <MacDialog v-if="editor" :title="editor.list ? '重命名歌单' : '新建歌单'" @dismiss="editor = null">
        <form @submit.prevent="saveList">
          <input autofocus class="apple-input" placeholder="歌单名称" aria-label="歌单名称" maxlength="50" v-model="editor.name" />
          <p v-if="duplicate" class="dialog-message">已有同名歌单，请换一个名称。</p>
          <div class="dialog-actions">
            <button type="button" class="apple-btn secondary" @click="editor = null">取消</button>
            <button type="submit" class="apple-btn" :disabled="!editor.name.trim() || duplicate">{{ editor.list ? '保存' : '创建' }}</button>
          </div>
        </form>
      </MacDialog>
      <MacDialog v-if="copyText" title="复制歌曲信息" @dismiss="copyText = ''">
        <textarea autofocus readonly class="apple-input" aria-label="歌曲信息" :value="copyText" @focus="$event.target.select()"></textarea>
        <div class="dialog-actions"><button class="apple-btn" @click="copyText = ''">完成</button></div>
      </MacDialog>
    </section>
  `
};
