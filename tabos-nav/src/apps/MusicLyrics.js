import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from '../../vendor/vue.esm-browser.prod.js';
import { indexAt, parseLrc, prepareLyrics } from '../../../navigation/music-lyrics.js';
import { readLyrics } from '../../../navigation/music-chksz.js';
import { buildSyncedLyrics } from '../data/music.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { currentTrack, notify, seekMusic, state } from '../store/state.js';

export const MusicLyrics = {
  components: { MacSymbol },
  setup() {
    // MusicApp loads the shared track's lyrics, including while this view is closed.
    const track = computed(currentTrack);
    const lines = computed(() => track.value?.lyrics || []);
    const hasWordLyrics = computed(() => lines.value.some(line => line.words?.length));
    const playhead = ref(state.music.currentTime);
    const active = computed(() => indexAt(lines.value, hasWordLyrics.value ? playhead.value : state.music.currentTime));
    const following = ref(true);
    const loading = ref(false);
    let pending;
    let rafId = 0;
    let anchorTime = state.music.currentTime;
    let anchorStamp = performance.now();

    function stopClock() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    }
    function tickClock() {
      rafId = 0;
      if (!state.music.playing || !hasWordLyrics.value) return;
      const elapsed = Math.max(0, (performance.now() - anchorStamp) / 1000) * (state.music.rate || 1);
      playhead.value = Math.min(track.value?.duration || Infinity, anchorTime + elapsed);
      rafId = requestAnimationFrame(tickClock);
    }
    function syncClock() {
      anchorTime = state.music.currentTime;
      anchorStamp = performance.now();
      playhead.value = anchorTime;
      if (state.music.playing && hasWordLyrics.value && !rafId) {
        rafId = requestAnimationFrame(tickClock);
      } else if (!state.music.playing || !hasWordLyrics.value) {
        stopClock();
      }
    }
    watch([() => state.music.currentTime, () => state.music.playing, () => state.music.rate, hasWordLyrics], syncClock, { immediate: true });

    function cancel() {
      pending?.abort();
      pending = null;
      loading.value = false;
    }
    watch(track, () => { cancel(); syncClock(); });
    onBeforeUnmount(() => { cancel(); stopClock(); });

    async function syncLyrics() {
      const song = track.value;
      if (!song?.songId || loading.value || song.customLyrics) return;
      const controller = pending = new AbortController();
      loading.value = true;
      try {
        const data = await readLyrics(song.source, song.songId, controller.signal);
        if (pending !== controller || track.value !== song || song.customLyrics) return;
        const parsed = buildSyncedLyrics(data, song);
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

    function wordTokens(line, lineIndex) {
      const chars = [...line.text];
      const lineEnd = line.endTime || lines.value[lineIndex + 1]?.time || (line.time + Math.max(2, chars.length * 0.45));
      return chars.map((ch, idx) => {
        const cue = line.words?.[idx];
        const t0 = cue?.spanStart ?? line.times?.[idx] ?? line.time;
        const fallbackEnd = line.times?.[idx + 1] > t0 ? line.times[idx + 1] : Math.min(lineEnd, t0 + 0.36);
        const t1 = cue?.spanEnd > t0 ? cue.spanEnd : Math.max(t0 + 0.08, fallbackEnd);
        const progress = playhead.value <= t0 ? 0 : playhead.value >= t1 ? 100 : Math.round(((playhead.value - t0) / (t1 - t0)) * 100);
        return { ch, fill: progress + '%', active: progress > 0 && progress < 100, sung: progress >= 100 };
      });
    }

    function timeLabel(time) {
      return Math.floor(time / 60) + ':' + String(Math.floor(time % 60)).padStart(2, '0');
    }

    return { track, lines, hasWordLyrics, active, list, following, follow, jump, browse, importLyrics, timeLabel, syncLyrics, loading, wordTokens };
  },
  template: `
    <section class="music-full-lyrics" aria-label="完整歌词">
      <header class="music-heading">
        <h2>歌词</h2>
        <span v-if="hasWordLyrics" class="lyric-word-badge">逐字歌词</span>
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
          :class="{ 'is-word-synced': i === active && line.words?.length }"
          :aria-current="i === active ? 'true' : null" :tabindex="i === active ? 0 : -1"
          :title="'跳到 ' + timeLabel(line.time)" @click="jump(line.time)"
          @keydown.up.stop.prevent="browse(i - 1)" @keydown.down.stop.prevent="browse(i + 1)">
          <span class="music-lyric-body">
            <span v-if="i === active && line.words?.length" class="music-lyric-words"><span
              v-for="(tok, k) in wordTokens(line, i)" :key="k" class="lyric-word"
              :class="{ 'is-sung': tok.sung, 'is-singing': tok.active }"
              :style="{ '--word-fill': tok.fill }">{{ tok.ch }}</span></span>
            <span v-else>{{ line.text }}</span>
            <span v-if="line.translation" class="music-lyric-trans">{{ line.translation }}</span>
          </span>
          <small>{{ timeLabel(line.time) }}</small>
        </button>
      </div>
      <div v-if="!lines.length" class="media-empty">
        <MacSymbol name="lyrics" :size="32" />
        <span>{{ track ? '暂无歌词，可导入 LRC 或 TXT 文件' : '选择歌曲后查看歌词' }}</span>
      </div>
    </section>
  `
};
