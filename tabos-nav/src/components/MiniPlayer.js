import { nextTitle } from '../store/music-queue.js';
import { computed, onBeforeUnmount, onMounted, ref } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from './MacSymbol.js';
import { MusicArtwork } from './MusicArtwork.js';
import {
  state, currentTrack, nextTrack, prevTrack, seekMusic, togglePlayMusic, toggleLikeId, openApp
} from '../store/state.js';

export const MiniPlayer = {
  components: { MacSymbol, MusicArtwork },
  setup() {
    const track = computed(currentTrack);
    const liked = computed(() => state.music.likedIds.includes(track.value?.id));
    const bounds = ref(null);
    const panel = ref(null);
    const position = ref(null);
    let drag;

    function place(x, y) {
      const maxX = bounds.value.clientWidth - panel.value.offsetWidth;
      const maxY = bounds.value.clientHeight - panel.value.offsetHeight;
      position.value = {
        left: Math.max(0, Math.min(x, maxX)) + 'px',
        top: Math.max(0, Math.min(y, maxY)) + 'px'
      };
    }

    function startDrag(event) {
      if (!event.isPrimary || event.button !== 0) return;
      drag = {
        id: event.pointerId,
        x: event.clientX - panel.value.offsetLeft,
        y: event.clientY - panel.value.offsetTop
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    }

    function move(event) {
      if (drag?.id === event.pointerId) place(event.clientX - drag.x, event.clientY - drag.y);
    }

    // Keep the user's position inside the workspace after resizing or toggling lyrics.
    const observer = new ResizeObserver(() => {
      if (position.value) place(panel.value.offsetLeft, panel.value.offsetTop);
    });
    onMounted(() => {
      observer.observe(bounds.value);
      observer.observe(panel.value);
    });
    onBeforeUnmount(() => observer.disconnect());

    function expand() {
      state.music.mini = false;
      openApp('music');
    }

    function timeLabel(seconds) {
      const t = Math.max(0, Math.floor(seconds || 0));
      return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
    }

    return {
      state, track, liked, expand, nextTitle, nextTrack, prevTrack, seekMusic, togglePlayMusic, toggleLikeId,
      bounds, panel, position, startDrag, move, stopDrag: () => { drag = null; }, timeLabel
    };
  },
  template: `
    <div class="music-mini-bounds" ref="bounds" :class="{ 'has-lyrics': state.music.showDesktopLyrics }">
      <aside class="music-mini-player menu-dropdown-glass" ref="panel" :style="position"
        aria-label="迷你播放器" @contextmenu.prevent.stop>
        <div class="music-mini-header">
          <div class="music-mini-grip" title="拖动迷你播放器" @pointerdown="startDrag" @pointermove="move"
            @lostpointercapture="stopDrag" @dragstart.prevent @dblclick="expand">
            <MusicArtwork :track="track" />
            <div>
              <div class="media-title">{{ track?.title || '未在播放' }}</div>
              <div class="music-subtitle">{{ state.music.streamStatus || track?.artist }}</div>
            </div>
          </div>
          <button class="icon-btn" aria-label="展开音乐播放器" title="展开音乐播放器" @click="expand">
            <MacSymbol name="expand" :size="18" />
          </button>
          <button class="icon-btn" aria-label="关闭迷你播放器" title="关闭迷你播放器" @click="state.music.mini = false">
            <MacSymbol name="close" :size="18" />
          </button>
        </div>
        <div class="media-progress">
          <span>{{ timeLabel(state.music.currentTime) }}</span>
          <input type="range" v-slider aria-label="播放进度" min="0" :max="track?.duration || 1" step="0.1"
            :value="state.music.currentTime" :disabled="!track?.duration" :aria-valuetext="timeLabel(state.music.currentTime)"
            @input="seekMusic($event.target.valueAsNumber)" />
          <span>{{ timeLabel(track?.duration) }}</span>
        </div>
        <div class="music-mini-buttons">
          <button class="icon-btn track-like" :disabled="!track" :aria-pressed="liked" @click="toggleLikeId(track.id)"
            :aria-label="liked ? '取消收藏' : '收藏'" :title="liked ? '取消收藏' : '收藏'">
            <MacSymbol name="heart" :size="19" />
          </button>
          <button class="icon-btn" title="上一首" aria-label="上一首" :disabled="!track" @click="prevTrack">
            <MacSymbol name="rewind" :size="20" />
          </button>
          <button class="icon-btn music-mini-play" :title="state.music.playing ? '暂停' : '播放'"
            :aria-label="state.music.playing ? '暂停' : '播放'" @click="togglePlayMusic()" :disabled="!track">
            <MacSymbol :name="state.music.playing ? 'pause' : 'play'" :size="18" />
          </button>
          <button class="icon-btn" :title="nextTitle(state.music)" aria-label="下一首" :disabled="!track" @click="nextTrack">
            <MacSymbol name="fastForward" :size="20" />
          </button>
          <button class="icon-btn" title="桌面歌词" aria-label="桌面歌词" :aria-pressed="state.music.showDesktopLyrics"
            @click="state.music.showDesktopLyrics = !state.music.showDesktopLyrics">
            <MacSymbol name="lyrics" :size="19" />
          </button>
        </div>
      </aside>
    </div>
  `
};
