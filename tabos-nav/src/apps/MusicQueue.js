import { computed, ref } from '../../vendor/vue.esm-browser.prod.js';
import { MusicArtwork } from '../components/MusicArtwork.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { state, playQueueIndex } from '../store/state.js';
import { editQueue } from '../store/music-queue.js';

export const MusicQueue = {
  components: { MusicArtwork, MacSymbol },
  emits: ['history'],
  setup() {
    const music = state.music;
    const upcoming = computed(() => {
      const byId = new Map(music.tracks.map(t => [t.id, t]));
      return music.order.slice(music.cursor + 1).map(id => byId.get(id));
    });
    const summary = computed(() => {
      if (music.repeat === 'one') return '单曲循环中，手动切歌可跳到下一首';
      if (music.repeat === 'all') return '播完后循环当前列表';
      if (music.autoplay) return '播完后从本机和唱片机继续选歌，优先同一艺人';
      return '播完后停止';
    });
    const dragged = ref(null);
    function move(from, to) {
      if (from != null && from !== to) editQueue(music, from, to);
      dragged.value = null;
    }
    function toggleAuto() {
      music.autoplay = music.repeat !== 'off' || !music.autoplay;
      if (music.autoplay) music.repeat = 'off';
    }
    return {
      music, upcoming, summary, dragged, move, toggleAuto,
      jump: index => playQueueIndex(music.cursor + 1 + index),
      clear: () => editQueue(music)
    };
  },
  template: `
    <section class="music-queue" aria-label="待播清单">
      <div class="music-heading">
        <h2>待播清单</h2><span>{{ upcoming.length }} 首</span>
        <button class="music-import" @click="$emit('history')"><MacSymbol name="history" />最近播放</button>
        <button class="music-import" aria-label="清空待播清单" :disabled="!upcoming.length" @click="clear">清空</button>
      </div>
      <div class="queue-mode">
        <button class="apple-btn" :class="{secondary: !music.autoplay || music.repeat !== 'off'}"
          :aria-pressed="music.autoplay && music.repeat === 'off'" @click="toggleAuto">
          <MacSymbol name="infinity" :size="18" /> 自动连播
        </button>
        <span>{{ summary }}</span>
      </div>
      <div v-if="!upcoming.length" class="media-empty">在歌曲的「更多操作」里选择「下一首播放」或「添加到待播清单」</div>
      <div v-for="(track,index) in upcoming" :key="index + '-' + track.id" class="queue-row"
        draggable="true" @dragstart="dragged = index; $event.dataTransfer.setData('text/plain', track.title)"
        @dragend="dragged = null" @dragover.prevent @drop.prevent="move(dragged, index)">
        <button class="track-select" @click="jump(index)">
          <MusicArtwork :track="track" />
          <span class="library-name"><span class="media-title">{{ track.title }}</span>
            <span class="music-subtitle">{{ track.artist }}</span></span>
        </button>
        <button class="icon-btn" :disabled="index === 0" aria-label="上移" title="上移" @click="move(index, index - 1)">
          <MacSymbol name="up" />
        </button>
        <button class="icon-btn" :disabled="index === upcoming.length - 1" aria-label="下移" title="下移" @click="move(index, index + 1)">
          <MacSymbol name="up" class="library-down" />
        </button>
        <button class="icon-btn" aria-label="移出待播清单" title="移出待播清单" @click="move(index)">
          <MacSymbol name="minus" />
        </button>
      </div>
    </section>
  `
};
