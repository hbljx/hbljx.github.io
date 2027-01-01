import { computed, ref, watch } from '../../vendor/vue.esm-browser.prod.js';

export const MusicArtwork = {
  props: { track: Object },
  setup(props) {
    const index = ref(0);
    const src = computed(() => props.track?.artwork?.[index.value]);
    watch([() => props.track, () => props.track?.artwork], () => { index.value = 0; });
    return { index, src };
  },
  template: `
    <span class="music-artwork" aria-hidden="true"
      :style="{ '--art-start': track?.coverColor1, '--art-end': track?.coverColor2 }">
      <img v-if="src" :key="src" :src="src" alt="" loading="lazy" referrerpolicy="no-referrer"
        @error="index++" />
      <slot v-else>
        <svg viewBox="0 0 100 100" fill="currentColor">
          <path opacity=".15" d="M0 28Q40 74 100 25V0H0Z"/>
          <path opacity=".10" d="M0 68Q38 100 100 44V69Q46 107 0 80Z"/>
          <path d="M37 32q0-4 4-5l31-6q4-.8 4 3v40c0 11-19 14-19 4 0-5 5-7 11-8q4-.7 4-4V36l-31 6v29c0 11-19 14-19 4 0-5 5-7 11-8q4-.7 4-4Z"/>
        </svg>
      </slot>
    </span>
  `
};
