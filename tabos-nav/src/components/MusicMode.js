import { computed } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from './MacSymbol.js';
import { state, toggleShuffleMusic } from '../store/state.js';

const modes = {
  off: ['顺序播放', 'queue'], all: ['列表循环', 'repeat'], one: ['单曲循环', 'repeatOne'],
  shuffle: ['随机播放', 'shuffle'], mix: ['随机循环', 'shuffle'], auto: ['自动连播', 'infinity']
};

export const MusicMode = {
  components: { MacSymbol },
  setup() {
    const music = state.music;
    const mode = computed({
      get() {
        if (music.repeat === 'one') return 'one';
        if (music.shuffle) return music.repeat === 'all' ? 'mix' : 'shuffle';
        return music.autoplay && music.repeat === 'off' ? 'auto' : music.repeat;
      },
      set(value) {
        if (music.shuffle !== (value === 'shuffle' || value === 'mix')) toggleShuffleMusic();
        music.repeat = value === 'mix' || value === 'all' ? 'all' : value === 'one' ? 'one' : 'off';
        music.autoplay = value === 'auto';
      }
    });
    return { mode, modes };
  },
  template: `
    <label class="music-mode" :class="{ 'is-on': mode !== 'off' }" :title="'播放模式 · ' + modes[mode][0]" @click.stop>
      <MacSymbol :name="modes[mode][1]" :size="18" />
      <span>{{ modes[mode][0] }}</span>
      <select aria-label="播放模式" v-model="mode">
        <option v-for="(item, key) in modes" :value="key" :key="key">{{ item[0] }}</option>
      </select>
    </label>
  `
};
