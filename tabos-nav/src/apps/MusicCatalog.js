import { computed, nextTick, onBeforeUnmount, ref, watch } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { MusicArtwork } from '../components/MusicArtwork.js';
import { endpoint, officialPage, providers, queryCatalog } from '../data/music-catalog.js';
import { hasMusicKey, saveMusicKey, searchSongs, resolveTrack, readPlaylist } from '../../../navigation/music-chksz.js';
import { currentTrack, playOnlineTrack, state, selectTrack } from '../store/state.js';

const errors = {
  400: '请检查关键词或歌曲编号。',
  403: '当前网站没有访问曲库的权限。',
  429: '查询太频繁，请稍后再试。',
  502: '曲库查询失败（502），请稍后再试。',
  503: '站内曲库尚未启用，可以前往官网搜索。',
  504: '查询超时，请重试。'
};

// Display only our own messages, never upstream text, URLs or credentials.
const catalogErrors = new Map([
  ['configuration', '站内曲库尚未配置密钥。'],
  ['limiter', '站内曲库的限流服务不可用。'],
  ['auth', '曲库授权失败，请站长核对音乐服务密钥。'],
  ['quota', '曲库查询额度已用完，请明天再试。'],
  ['denied', '音乐服务限制了本站的访问。'],
  ['parameters', '音乐服务未接受查询参数，请检查关键词或歌曲编号。'],
  ['missing', '音乐服务找不到这项资源。'],
  ['method', '音乐服务不接受当前的查询方式。'],
  ['gateway', '曲库服务连接音乐平台失败，请稍后再试。'],
  ['offline', '曲库服务暂时停用或不可用。'],
  ['redirect', '曲库地址发生跳转，已停止请求。'],
  ['format', '曲库返回的数据格式无法识别。'],
  ['network', '站内服务无法连接音乐平台。'],
  ['provider', '音乐平台暂时无法提供查询，请稍后再试。']
]);

export const MusicCatalog = {
  components: { MacSymbol, MusicArtwork },
  emits: ['import-file'],
  setup(_, { emit }) {
    const configured = ref(hasMusicKey());
    const keyForm = ref(null);
    const keyInput = ref(null);
    const source = ref(configured.value ? 'netease' : 'audius');
    const provider = computed(() => providers[source.value]);
    const streaming = computed(() => !!provider.value.stream);
    const direct = computed(() => !streaming.value && configured.value);
    const available = computed(() => streaming.value || direct.value || (!!endpoint && source.value !== 'netease'));
    const activeId = computed(() => currentTrack()?.id);
    const isPlaying = item => activeId.value === item.id && state.music.playing;
    const mode = ref('keyword');
    const quality = ref(configured.value ? '320k' : 'flac');
    const input = ref('');
    const query = computed(() => input.value.trim());
    const looksLikeKey = computed(() => /chksz_[\w-]+/i.test(query.value));
    const byId = computed(() => !streaming.value && mode.value === 'id');
    const playlist = computed(() => direct.value && mode.value === 'playlist');
    const playlistName = ref('');
    const nextOffset = ref(null);
    const results = ref(null);
    const song = ref(null);
    const detail = ref(null);
    const pending = ref(false);
    const error = ref('');
    const catalogId = computed(() => song.value && source.value + ':' + song.value.id);
    const localIndex = computed(() => state.music.tracks.findIndex(track =>
      track.isLocal && catalogId.value && track.catalogId === catalogId.value));
    const official = computed(() => officialPage(source.value, query.value, byId.value));
    let current;
    let resolved;

    function reset() {
      current?.abort();
      current = null;
      pending.value = false;
      error.value = '';
      song.value = null;
      results.value = null;
      playlistName.value = '';
      nextOffset.value = null;
      resolved = null;
    }
    function updateKey(clear = false) {
      try {
        saveMusicKey(clear ? '' : keyInput.value.value);
        keyInput.value.value = '';
        configured.value = hasMusicKey();
        keyForm.value.open = !configured.value;
        if (clear) mode.value = 'keyword';
        quality.value = clear ? 'flac' : '320k';
        reset();
      } catch (err) { error.value = err.message; }
    }
    function syncKey() {
      if (configured.value === hasMusicKey()) return;
      configured.value = hasMusicKey();
      mode.value = 'keyword';
      reset();
    }
    window.addEventListener('storage', syncKey);
    watch([source, input, mode], reset, { flush: 'sync' });
    watch(mode, () => { input.value = ''; });
    watch(source, () => {
      if (mode.value !== 'keyword') input.value = '';
      if (streaming.value || (mode.value === 'playlist' && !provider.value.playlist)) mode.value = 'keyword';
      if (keyInput.value) keyInput.value.value = '';
      if (keyForm.value) keyForm.value.open = !configured.value;
    });
    onBeforeUnmount(() => {
      current?.abort();
      window.removeEventListener('storage', syncKey);
    });

    const trackId = item => source.value + ':' + item.id;
    const playing = item => activeId.value === trackId(item) && state.music.playing;

    function inspect(item) {
      error.value = '';
      song.value = item;
      nextTick(() => detail.value?.scrollIntoView({ block: 'nearest' }));
    }

    async function directQuery(item, more, signal) {
      if (item || byId.value) {
        const id = item?.id || query.value;
        const track = resolved?.songId === id && resolved.quality === quality.value
          ? resolved : await resolveTrack(source.value, item || { id }, quality.value, signal);
        if (signal.aborted) return;
        resolved = track;
        if (item) playOnlineTrack(track);
        else inspect({ id, name: track.title, singer: track.artist, album: track.album, duration: track.duration,
          artwork: track.artwork, format: track.format });
      } else if (playlist.value) {
        const page = await readPlaylist(source.value, query.value, more ? nextOffset.value : 0, signal);
        if (signal.aborted) return;
        const items = new Map([...(results.value || []), ...page.list].map(row => [row.id, row]));
        results.value = [...items.values()];
        nextOffset.value = page.nextOffset;
        playlistName.value = page.name;
      } else {
        const data = await searchSongs(source.value, query.value, signal);
        if (!signal.aborted) results.value = data.list;
      }
    }

    async function search(item = null, more = false) {
      if (!query.value || pending.value || looksLikeKey.value) return;
      if (item && direct.value && item.restricted) return inspect(item);
      if (item && direct.value && activeId.value === trackId(item) && currentTrack().quality === quality.value &&
          currentTrack().audioUrl && !state.music.streamStatus) return playOnlineTrack(currentTrack());
      if (byId.value && !/^[a-zA-Z0-9_-]{1,64}$/.test(query.value)) {
        error.value = '请检查' + provider.value.label + '，只需输入编号。';
        return;
      }
      if (!available.value) {
        window.open(official.value, '_blank', 'noopener,noreferrer');
        return;
      }
      if (!item && !more) reset();
      current?.abort();
      const controller = new AbortController();
      current = controller;
      pending.value = true;
      error.value = '';
      const timeout = setTimeout(() => controller.abort(), 14000);
      try {
        if (direct.value) return await directQuery(item, more, controller.signal);
        const idKey = provider.value.field;
        const params = byId.value ? { [idKey]: query.value } : { msg: query.value };
        if (item) params.n = item.n;
        if (item || byId.value) params.size = quality.value;
        else if (source.value === 'qq') params.num = 10;
        let data = await queryCatalog(source.value, params, controller.signal);
        if (current !== controller) return;
        // Results can change order between the keyword and detail requests.
        if (item && data.song && data.song.id !== item.id) {
          data = await queryCatalog(source.value, { [idKey]: item.id, size: quality.value }, controller.signal);
          if (current !== controller) return;
        }
        if (data.status && streaming.value) {
          error.value = data.status === 429 ? errors[429] : 'Audius 暂时无法提供搜索，请稍后重试。';
        } else if (data.status) {
          error.value = catalogErrors.get(data.reason) || errors[data.status] || '曲库查询失败，请稍后再试。';
        } else if (data.song) {
          song.value = data.song;
          await nextTick();
          detail.value?.scrollIntoView({ block: 'nearest' });
        } else {
          results.value = data.list;
        }
      } catch (err) {
        if (current === controller) {
          if (item && direct.value) inspect(item);
          error.value = controller.signal.aborted ? errors[504] : direct.value ? err.message : '无法连接曲库，请检查网络或前往官网。';
        }
      } finally {
        clearTimeout(timeout);
        if (current === controller) {
          current = null;
          pending.value = false;
        }
      }
    }

    function importFile(event) {
      if (song.value) emit('import-file', event, { ...song.value, catalogId: catalogId.value });
    }

    return {
      source, providers, provider, mode, quality, byId, input, query, results, song, detail, error, pending,
      available, official, officialPage, search, importFile, localIndex, selectTrack,
      direct, configured, keyForm, keyInput, updateKey, looksLikeKey, playlist, playlistName, nextOffset, inspect, playing, trackId,
      streaming, isPlaying, activeId, playOnlineTrack,
      duration: seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds) % 60).padStart(2, '0')
    };
  },
  template: `
    <section class="music-catalog" aria-label="在线找歌">
      <div class="catalog-heading">
        <h2>在线找歌</h2>
        <div class="pill-tabs" role="group" aria-label="音乐平台">
          <button v-for="(p, key) in providers" :key="key" :class="{active: source === key}"
            :aria-pressed="source === key" @click="source = key">{{ p.title }}</button>
        </div>
      </div>
      <details v-if="!streaming" ref="keyForm" class="catalog-key" :open="!configured">
        <summary>{{ configured ? '个人密钥已保存 · 更改或清除' : '设置 ChKSz 密钥' }}</summary>
        <p>密钥只保存在此浏览器，查询时直接发给 ChKSz。请勿在公共设备上保存。</p>
        <form class="catalog-form" @submit.prevent="updateKey()">
          <input ref="keyInput" type="password" class="apple-input" placeholder="chksz_…" required
            autocomplete="off" spellcheck="false" maxlength="206" aria-label="ChKSz API Key" />
          <button class="apple-btn">保存密钥</button>
          <button v-if="configured" class="apple-btn secondary" type="button" @click="updateKey(true)">清除</button>
        </form>
      </details>
      <form class="catalog-form" role="search" @submit.prevent="search()">
        <select v-if="!streaming" class="apple-input" v-model="mode" aria-label="查询方式">
          <option value="keyword">关键词</option>
          <option value="id">{{ provider.label }}</option>
          <option v-if="direct && provider.playlist" value="playlist">歌单</option>
        </select>
        <label class="catalog-field">
          <MacSymbol name="search" :size="18" />
          <input class="apple-input" type="search" v-model="input" autocomplete="off" spellcheck="false" enterkeyhint="search"
            :maxlength="byId ? 64 : playlist ? 500 : 100" :aria-label="byId ? provider.label : playlist ? '歌单 ID' : '歌曲名或歌手'"
            :placeholder="streaming ? '歌曲、歌手或风格' : byId ? '输入' + provider.label : playlist ? (source === 'qq' ? '歌单 ID 或分享链接' : '歌单 ID') : '歌曲名或歌手'" />
        </label>
        <button class="apple-btn" :disabled="!query || pending || looksLikeKey">
          {{ available ? (byId || playlist ? '查询' : '搜索') : (byId ? '官网查看' : '官网搜索') }}
        </button>
      </form>
      <div v-if="!song || direct" class="catalog-status">
        <span role="status">
          <template v-if="looksLikeKey">请在密钥设置中填写 API Key。</template>
          <template v-else-if="error">{{ error }}</template>
          <template v-else-if="pending">正在查询{{ provider.title }}…</template>
          <template v-else-if="streaming && results">
            {{ results.length ? results.length + ' 首可在线播放' : '没找到可播放的歌曲，试试其他歌名或英文关键词。' }}
          </template>
          <template v-else-if="streaming">点选歌曲即可在线播放并加入歌单。</template>
          <template v-else-if="!available">保存密钥后可站内找歌，也可以直接前往官网。</template>
          <template v-else-if="direct && song">{{ song.restricted ? '该歌曲有播放限制，可前往官网或关联本地音频。' : '' }}</template>
          <template v-else-if="playlist && results">{{ playlistName || '歌单' }} · 已加载 {{ results.length }} 首</template>
          <template v-else-if="results">{{ results.length ? '找到 ' + results.length + ' 首歌曲' : '没有找到歌曲，试试其他关键词或平台。' }}</template>
          <template v-else-if="direct">{{ playlist ? '按页读取歌单，每页消耗一次查询。' : byId ? '输入编号查看歌曲详情。' : '点选歌曲播放，受限曲目可前往官网。' }}</template>
          <template v-else>{{ byId ? '输入编号查看歌曲详情。' : '可查看歌曲详情，或关联本地音频播放。' }}</template>
          <a v-if="error && query && !looksLikeKey && !playlist && !song" :href="official" target="_blank" rel="noopener noreferrer">前往官网 ↗</a>
        </span>
        <label v-if="!streaming && available && (byId || results?.length) && !song?.restricted">
          {{ direct ? '播放音质' : '查询音质' }}
          <select class="apple-input" v-model="quality" :disabled="pending">
            <option v-if="direct" value="master">母带</option>
            <option v-if="direct" value="hires">Hi-Res</option>
            <option value="flac">FLAC 无损</option>
            <option value="320k">320K</option>
            <option value="128k">128K</option>
          </select>
        </label>
      </div>
      <div v-if="streaming && !query" class="catalog-suggestions">
        <button v-for="term in ['钢琴', '古风', 'LoFi', 'Jazz']" :key="term"
          @click="input = term; search()">{{ term }}</button>
      </div>
      <div v-if="song" ref="detail" class="catalog-detail">
        <button class="catalog-back" :disabled="pending" @click="song = null; error = ''">
          <MacSymbol name="back" :size="14" />{{ results ? '返回搜索结果' : '返回查询' }}
        </button>
        <div class="catalog-song">
          <MusicArtwork v-if="song.artwork?.length" :track="song" />
          <div v-else class="catalog-disc"><MacSymbol name="disc" :size="30" /></div>
          <div>
            <strong>{{ song.name }}</strong>
            <div>{{ [song.singer, song.album].filter(Boolean).join(' · ') || provider.title }}</div>
          </div>
        </div>
        <div class="catalog-meta">
          <span class="selectable-text">{{ provider.label }}　{{ song.id }}</span>
          <span v-if="song.duration">{{ duration(song.duration) }}</span>
          <span v-if="song.format" class="catalog-format">{{ song.format.toUpperCase() }}</span>
        </div>
        <div class="catalog-actions">
          <button v-if="direct && !song.restricted" class="apple-btn" :disabled="pending" @click="search(song)">
            <MacSymbol :name="playing(song) ? 'pause' : 'play'" :size="13" />{{ playing(song) ? '暂停' : '播放' }}
          </button>
          <a class="apple-btn" :class="{secondary:direct && !song.restricted}" :href="officialPage(source, song.id, true)" target="_blank" rel="noopener noreferrer">
            在{{ provider.title }}打开 ↗
          </a>
          <button v-if="localIndex >= 0" class="apple-btn secondary" @click="selectTrack(localIndex)">
            <MacSymbol name="play" :size="13" />播放本地音频
          </button>
          <button v-else class="apple-btn secondary" @click="$refs.audioPicker.click()">
            <MacSymbol name="folder" />关联本地音频
          </button>
          <input hidden type="file" accept="audio/*" ref="audioPicker" @change="importFile" />
        </div>
      </div>
      <div v-else-if="streaming && results?.length" class="catalog-results">
        <button v-for="item in results" :key="item.id" class="setting-row music-track track-select"
          :class="{ 'is-current': activeId === item.id }" :aria-current="activeId === item.id"
          :aria-label="(isPlaying(item) ? '暂停 ' : '播放 ') + item.title + ' · ' + item.artist"
          @click="playOnlineTrack(item)">
          <MusicArtwork :track="item" />
          <span class="catalog-track-name">
            <span class="media-title" :title="item.title">{{ item.title }}</span>
            <span class="music-subtitle">{{ item.artist }}</span>
          </span>
          <span v-if="item.duration" class="track-duration">{{ duration(item.duration) }}</span>
          <span class="catalog-play"><MacSymbol :name="isPlaying(item) ? 'pause' : 'play'" :size="13" /></span>
        </button>
      </div>
      <div v-else-if="direct && results" class="catalog-results">
        <div v-for="item in results" :key="item.id" class="setting-row music-track catalog-row"
          :class="{ 'is-current': activeId === trackId(item) }">
          <button class="track-select" :disabled="pending" :aria-current="activeId === trackId(item)"
            :aria-label="(item.restricted ? '查看 ' : playing(item) ? '暂停 ' : '播放 ') + item.name + ' · ' + item.singer"
            @click="search(item)">
            <MusicArtwork v-if="item.artwork.length" :track="item" />
            <span v-else class="catalog-play"><MacSymbol :name="item.restricted ? 'disc' : playing(item) ? 'pause' : 'play'" :size="13" /></span>
            <span class="catalog-track-name">
              <span class="media-title" :title="item.name">{{ item.name }}</span>
              <span class="music-subtitle">{{ [item.singer, item.album].filter(Boolean).join(' · ') || provider.title }}</span>
            </span>
            <span v-if="item.restricted" class="track-duration">受限</span>
            <span v-else-if="item.duration" class="track-duration">{{ duration(item.duration) }}</span>
          </button>
          <button class="icon-btn" :disabled="pending" :aria-label="'查看 ' + item.name + ' 的详情'" @click="inspect(item)">
            <MacSymbol name="forward" :size="15" />
          </button>
        </div>
        <button v-if="nextOffset != null" class="apple-btn secondary catalog-more" :disabled="pending"
          @click="search(null, true)">加载下一页</button>
      </div>
      <div v-else-if="results?.length" class="catalog-results">
        <button v-for="item in results" :key="item.n" class="setting-row music-track track-select"
          @click="search(item)" :aria-label="'查看第 ' + item.n + ' 首 ' + item.name + ' 的详情'">
          <span class="track-number">{{ item.n }}</span>
          <span class="catalog-track-name">
            <span class="media-title" :title="item.name">{{ item.name }}</span>
            <span class="music-subtitle">{{ [item.singer, item.album].filter(Boolean).join(' · ') || provider.title }}</span>
          </span>
          <span v-if="item.duration" class="track-duration">{{ duration(item.duration) }}</span>
          <MacSymbol name="forward" :size="15" />
        </button>
      </div>
    </section>
  `
};
