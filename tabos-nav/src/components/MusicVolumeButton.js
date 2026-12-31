import { computed } from '../../vendor/vue.esm-browser.prod.js';
import { state } from '../store/state.js';
import { MacSymbol } from './MacSymbol.js';

const VOLUME_STEP = 5;

export const MusicVolumeButton = {
  components: { MacSymbol },
  props: { increase: Boolean },
  setup(props) {
    const label = computed(() => props.increase ? '增加音量' : '降低音量');
    const volume = computed(() => state.settings.soundVolume);
    function adjust() {
      const next = volume.value + (props.increase ? VOLUME_STEP : -VOLUME_STEP);
      state.settings.soundVolume = Math.max(0, Math.min(100, next));
    }
    return { label, volume, adjust };
  },
  template: `
    <button type="button" class="music-volume-button" :aria-label="label" :title="label + '（当前 ' + volume + '%）'"
      :disabled="increase ? volume >= 100 : volume <= 0" @click="adjust">
      <MacSymbol :name="increase ? 'volumeUp' : 'volumeDown'" :size="20" />
    </button>
  `
};
