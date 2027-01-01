import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from '../../vendor/vue.esm-browser.prod.js';
import { indexAt, parseLrc, prepareLyrics } from '../../../navigation/music-lyrics.js';
import { parseTimedLyrics } from '../../../navigation/music-timed-lyrics.js';
import { readLyrics } from '../../../navigation/music-chksz.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { currentTrack, notify, seekMusic, state } from '../store/state.js';

export const MusicLyrics = {
  components: { MacSymbol },
  setup() {
    // MusicApp loads the shared track's lyrics, including while this view is closed.
    const track = computed(currentTrack);
    const lines = computed(() => track.value?.lyrics || []);
    const active = computed(() => indexAt(lines.value, state.music.currentTime));
    const following = ref(true);
    const loading = ref(false);
    let pending;
    function cancel() {
      pending?.abort();
      pending = null;
      loading.value = false;
    }
    watch(track, cancel);
    onBeforeUnmount(cancel);

    async function syncLyrics() {
      const song = track.value;
      if (!song?.songId || loading.value || song.customLyrics) return;
      const controller = pending = new AbortController();
      loading.value = true;
      try {
        const data = await readLyrics(song.source, song.songId, controller.signal);
        if (pending !== controller || track.value !== song || song.customLyrics) return;
        const entries = parseTimedLyrics(data, song.duration);
        const parsed = prepareLyrics(entries, song.title, song.duration).lines;
        if (!parsed.length) return notify('暂无同步歌词', '可导入自己的歌词文件。');
        song.lyrics = parsed;
        song.syncedLyrics = true;
      } catch (error) {
        if (pending === controller) notify('歌词获取失败', error.message, 'warn');
      } finally {
        if (pending === controller) cancel();
      }
    }
    const list = ref(null);

    function centerLine() {
      const el = list.value;
      const line = el?.children[active.value];
      if (!line || !following.value) return;
      // Keep the player and the outer music window in place.
      el.scrollTop = line.offsetTop + (line.offsetHeight - el.clientHeight) / 2;
    }

    function follow() {
      following.value = true;
      nextTick(centerLine);
    }

    function jump(time) {
      seekMusic(time);
      follow();
    }

    function browse(index) {
      const line = list.value.children[index];
      if (!line) return;
      following.value = false;
      line.focus();
    }

    const observer = new ResizeObserver(centerLine);
    onMounted(() => observer.observe(list.value));
    onBeforeUnmount(() => observer.disconnect());
    watch(lines, follow);
    watch(active, centerLine, { flush: 'post' });

    async function importLyrics(event) {
      const file = event.target.files[0];
      const song = track.value;
      event.target.value = '';
      if (!file || !song) return;
      try {
        const raw = await file.text();
        const entries = parseLrc(raw, song.duration);
        const parsed = prepareLyrics(entries, song.title, song.duration).lines;
        if (!parsed.length) {
          notify('未找到歌词', '请选择有歌词正文的 LRC 或 TXT 文件。', 'warn');
          return;
        }
        song.customLyrics = true;
        song.lyrics = parsed;
        const estimated = !/\[\d{1,3}:\d{2}/.test(raw);
        notify('歌词已导入', song.title + (estimated ? ' · 已按时长估算每行时间' : ''));
      } catch {
        notify('无法导入歌词', '请检查文件内容和编码后重试。', 'warn');
      }
    }

    function timeLabel(time) {
      return Math.floor(time / 60) + ':' + String(Math.floor(time % 60)).padStart(2, '0');
    }

    return { track, lines, active, list, following, follow, jump, browse, importLyrics, timeLabel, syncLyrics, loading };
  },
  template: `
    <section class="music-full-lyrics" aria-label="完整歌词">
      <header class="music-heading">
        <h2>歌词</h2>
        <button v-if="track?.songId && track.source !== 'kugou' && !track.customLyrics && !track.syncedLyrics"
          class="music-import" :disabled="loading" @click="syncLyrics">{{ loading ? '获取中…' : '获取同步歌词' }}</button>
        <button v-if="!following && lines.length" class="music-import" @click="follow">回到当前</button>
        <button class="music-import" aria-label="导入歌词" title="导入 LRC 或 TXT 歌词"
          :disabled="!track" @click="$refs.picker.click()">
          <MacSymbol name="plus" /> 导入歌词
        </button>
        <input ref="picker" type="file" hidden accept=".lrc,.txt" @change="importLyrics" />
      </header>
      <div ref="list" class="music-lyric-list" v-show="lines.length"
        @wheel.passive="following = false" @touchmove.passive="following = false" @pointerdown.self="following = false">
        <button v-for="(line, i) in lines" :key="i" class="music-lyric-line"
          :aria-current="i === active ? 'true' : null" :tabindex="i === active ? 0 : -1"
          :title="'跳到 ' + timeLabel(line.time)" @click="jump(line.time)"
          @keydown.up.stop.prevent="browse(i - 1)" @keydown.down.stop.prevent="browse(i + 1)">
          <span>{{ line.text }}</span><small>{{ timeLabel(line.time) }}</small>
        </button>
      </div>
      <div v-if="!lines.length" class="media-empty">
        <MacSymbol name="lyrics" :size="32" />
        <span>{{ track ? '暂无歌词，可导入 LRC 或 TXT 文件' : '选择歌曲后查看歌词' }}</span>
      </div>
    </section>
  `
};
