import { computed, onBeforeUnmount, ref } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from './MacSymbol.js';
import { state, toggleShuffleMusic } from '../store/state.js';

const modes = {
  off: ['顺序播放', 'queue'], all: ['列表循环', 'repeat'], one: ['单曲循环', 'repeatOne'],
  shuffle: ['随机播放', 'shuffle', true], mix: ['随机循环', 'shuffle'], auto: ['自动连播', 'infinity', true]
};

const placements = {
  island: ['顶部灵动岛', 'island'], left: ['左侧竖排', 'panelLeft'],
  right: ['右侧竖排', 'panelRight'], bottom: ['底部横排', 'panelBottom'],
  off: ['关闭桌面歌词', 'eyeOff', true]
};

const MusicMenu = {
  inheritAttrs: false,
  components: { MacSymbol },
  props: { label: String, heading: String, choices: Object, modelValue: String },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const trigger = ref(null);
    const panel = ref(null);
    const expanded = ref(false);

    // Use the top layer so neither the rounded widget nor a scrolled player clips the menu.
    function show() {
      const menu = panel.value;
      if (menu.open) return;
      const box = trigger.value.getBoundingClientRect();
      menu.showModal();
      expanded.value = true;
      const gap = 8, width = menu.offsetWidth, height = menu.offsetHeight;
      const above = box.top - gap - height;
      const below = box.bottom + gap;
      const top = below + height + gap <= window.innerHeight || above < gap ? below : above;
      menu.style.left = Math.max(gap, Math.min(box.left + (box.width - width) / 2, window.innerWidth - width - gap)) + 'px';
      menu.style.top = Math.max(gap, Math.min(top, window.innerHeight - height - gap)) + 'px';
      menu.querySelector('[aria-checked="true"]')?.focus();
      window.addEventListener('resize', dismiss);
    }
    function dismiss() {
      panel.value?.close();
      expanded.value = false;
      window.removeEventListener('resize', dismiss);
    }
    function choose(key) {
      emit('update:modelValue', key);
      dismiss();
    }
    function menuKeys(e) {
      if (!['ArrowUp', 'ArrowDown', 'Home', 'End', 'Tab'].includes(e.key)) return;
      e.preventDefault();
      if (e.key === 'Tab') return dismiss();
      const buttons = [...panel.value.querySelectorAll('button')];
      const index = buttons.indexOf(document.activeElement);
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 :
        (index + (e.key === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length;
      buttons[next].focus();
    }
    onBeforeUnmount(dismiss);
    return { trigger, panel, expanded, show, dismiss, choose, menuKeys };
  },
  template: `
    <button type="button" ref="trigger" v-bind="$attrs" :aria-label="label" aria-haspopup="menu"
      :aria-expanded="expanded" :aria-description="choices[modelValue]?.[0]"
      @click.stop="show" @keydown.down.up.prevent.stop="show">
      <slot />
    </button>
    <Teleport to="body">
      <dialog ref="panel" class="music-mode-panel menu-dropdown-glass" :aria-label="label"
        @click.self="dismiss" @cancel.prevent="dismiss" @keydown.stop="menuKeys" @contextmenu.prevent>
        <div role="menu" :aria-label="heading">
          <button v-for="(item, key) in choices" :key="key" type="button" role="menuitemradio"
            :class="{ 'starts-group': item[2] }" :aria-checked="modelValue === key"
            :tabindex="modelValue === key ? 0 : -1" @click="choose(key)">
            <MacSymbol :name="item[1]" :size="18" />
            {{ item[0] }}
            <MacSymbol v-if="modelValue === key" class="mode-check" name="check" :size="16" />
          </button>
        </div>
      </dialog>
    </Teleport>
  `
};

export const MusicMode = {
  components: { MacSymbol, MusicMenu },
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
    <MusicMenu v-model="mode" :choices="modes" label="播放模式" heading="播放顺序"
      class="music-mode" :class="{ 'is-on': mode !== 'off' }" :title="'播放模式 · ' + modes[mode][0]">
      <MacSymbol :name="modes[mode][1]" :size="18" />
      <span>{{ modes[mode][0] }}</span>
    </MusicMenu>
  `
};

export const LyricsPosition = {
  components: { MusicMenu, MacSymbol },
  props: { expandedLabel: Boolean },
  setup() { return { state, placements }; },
  template: `
    <MusicMenu v-model="state.settings.desktopLyricsPosition" :choices="placements" label="桌面歌词"
      heading="桌面歌词位置" title="桌面歌词" :aria-pressed="state.settings.desktopLyricsPosition !== 'off'">
      <MacSymbol :name="expandedLabel ? 'display' : 'lyrics'" :size="expandedLabel ? 16 : 20" />
      <span v-if="expandedLabel">桌面歌词</span>
    </MusicMenu>
  `
};
