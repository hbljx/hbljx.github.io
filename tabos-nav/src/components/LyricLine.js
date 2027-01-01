import { computed, ref, onMounted, onBeforeUnmount, watch } from '../../vendor/vue.esm-browser.prod.js';
import { indexAt } from '../../../navigation/music-lyrics.js';
import { state, currentTrack, desktopLyric, desktopLyricsPosition } from '../store/state.js';

// Measure the rendered characters so English lines and mixed Chinese text travel
// only as far as needed. A shorter line stays centered in the same pill.
export const LyricLine = {
  setup() {
    const strip = ref(null);
    const overflow = ref(null);
    function measure() {
      const el = strip.value;
      const line = el?.firstElementChild;
      if (!line) return;
      const x = Math.min(0, el.clientWidth - line.offsetWidth);
      const y = Math.min(0, el.clientHeight - line.offsetHeight);
      overflow.value = x < -1 || y < -1 ? { x, y } : null;
    }
    // Use the audio clock, including seeks and playback speed. Leave a short
    // hold at both ends of the cue for the first and last few characters.
    const motion = computed(() => {
      if (!overflow.value) return;
      const { x, y } = overflow.value;
      const lines = currentTrack()?.lyrics;
      if (!lines?.length) return { '--title-end': x + 'px ' + y + 'px' };
      const time = state.music.currentTime;
      const index = indexAt(lines, time);
      const start = lines[index].time;
      const end = lines[index + 1]?.time ?? start + 5;
      const duration = Math.max(.1, Math.min(end - start, 8));
      const progress = Math.min(1, Math.max(0, ((time - start) / duration - .08) / .76));
      return { '--lyric-position': (x * progress) + 'px ' + (y * progress) + 'px' };
    });
    const observer = new ResizeObserver(measure);
    onMounted(() => { observer.observe(strip.value); measure(); });
    onBeforeUnmount(() => observer.disconnect());
    watch([desktopLyric, desktopLyricsPosition], measure, { flush: 'post' });
    return { desktopLyric, strip, motion };
  },
  template: `
    <span class="lyric-strip" ref="strip" :title="desktopLyric">
      <span :key="desktopLyric" :style="motion" :class="{ 'is-long-title': motion?.['--title-end'] }">{{ desktopLyric }}</span>
    </span>
  `
};
