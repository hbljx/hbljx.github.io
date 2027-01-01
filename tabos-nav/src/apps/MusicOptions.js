import { computed, ref, watch } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { currentTrack, setSleepTimer, state } from '../store/state.js';
import { canEqualize } from '../store/music-sound.js';

const bands = { low: '低音', warmth: '中低音', mid: '中音', presence: '中高音', high: '高音' };
const presets = {
  '平直': { low: 0, warmth: 0, mid: 0, presence: 0, high: 0 },
  '低音增强': { low: 6, warmth: 3, mid: 0, presence: 0, high: 0 },
  '人声突出': { low: -2, warmth: 1, mid: 4, presence: 3, high: 1 },
  '高音增强': { low: 0, warmth: 0, mid: 0, presence: 2, high: 5 },
  '摇滚': { low: 5, warmth: 2, mid: -2, presence: 2, high: 4 }
};

export const MusicOptions = {
  components: { MacSymbol },
  setup() {
    const music = state.music;
    const minutes = ref(30);
    const remaining = ref('');
    watch(() => music.sleepUntil, (until, _, cleanup) => {
      if (until <= 0) return;
      function refresh() {
        const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000));
        remaining.value = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
      }
      refresh();
      const timer = setInterval(refresh, 1000);
      cleanup(() => clearInterval(timer));
    }, { immediate: true });

    const preset = computed({
      get: () => Object.keys(presets).find(name =>
        Object.keys(bands).every(key => presets[name][key] === music.eq[key])) || '',
      set: name => Object.assign(music.eq, presets[name])
    });
    const supported = !!(window.AudioContext || window.webkitAudioContext);
    const track = computed(currentTrack);
    const bypassed = computed(() => track.value && !canEqualize(track.value.audioUrl));
    const db = value => (value > 0 ? '+' : '') + value + ' dB';
    return { music, minutes, remaining, setSleepTimer, track, supported, bypassed, bands, presets, preset, db };
  },
  template: `
    <section class="music-options" aria-label="播放选项">
      <h2>播放选项</h2>
      <div class="music-options-panel">
        <div class="mo-row">
          <h3><MacSymbol name="night" :size="18" />睡眠定时</h3>
          <div v-if="music.sleepUntil" class="mo-timer">
            <span role="timer">{{ music.sleepUntil === -1 ? '本曲结束后暂停' : '剩余 ' + remaining }}</span>
            <button class="apple-btn secondary" @click="setSleepTimer(0)">取消定时</button>
          </div>
          <form v-else class="mo-timer" @submit.prevent="setSleepTimer(minutes)">
            <label>
              <input class="apple-input" type="number" min="1" max="1440" required inputmode="numeric"
                aria-label="睡眠定时分钟数" v-model.number="minutes" />
              分钟
            </label>
            <button class="apple-btn" type="submit">开始定时</button>
            <button class="apple-btn secondary" type="button" :disabled="!track" @click="setSleepTimer(-1)">本曲结束</button>
          </form>
        </div>
        <label class="mo-row">
          <span class="mo-label"><MacSymbol name="fastForward" :size="18" />播放速度</span>
          <select class="apple-input" v-model.number="music.rate" aria-label="播放速度">
            <option v-for="speed in [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]" :key="speed" :value="speed">
              {{ speed === 1 ? '1× 正常' : speed + '×' }}
            </option>
          </select>
        </label>
        <div class="mo-row" v-for="(label,key) in {resume:'记住每首歌的进度',colors:'跟随封面颜色',skipFailed:'播放失败时跳过'}" :key="key">
          <span class="mo-label">{{label}}</span>
          <button class="apple-switch" role="switch" :aria-label="label" :aria-checked="music[key]" :class="{on:music[key]}" @click="music[key]=!music[key]"></button>
        </div>
        <label class="mo-row mo-fade">
          <span class="mo-label"><MacSymbol name="sound" :size="18" />曲首淡入与曲尾淡出</span>
          <span class="mo-range">
            <input type="range" v-slider min="0" max="12" v-model.number="music.edgeSeconds"
              aria-label="曲首淡入与曲尾淡出" :aria-valuetext="music.edgeSeconds ? music.edgeSeconds + ' 秒' : '关闭'" />
            <span>{{ music.edgeSeconds ? music.edgeSeconds + ' 秒' : '关闭' }}</span>
          </span>
        </label>
        <label class="mo-row mo-fade">
          <span class="mo-label"><MacSymbol name="music" :size="18" />交叉渐入渐出</span>
          <span class="mo-range">
            <input type="range" v-slider min="0" max="12" v-model.number="music.fadeSeconds"
              aria-label="交叉渐入渐出" :aria-valuetext="music.fadeSeconds ? music.fadeSeconds + ' 秒' : '关闭'" />
            <span>{{ music.fadeSeconds ? music.fadeSeconds + ' 秒' : '关闭' }}</span>
          </span>
        </label>
        <div class="mo-row">
          <h3><MacSymbol name="options" :size="18" />均衡器</h3>
          <div class="mo-eq">
            <select v-if="music.eq.enabled" class="apple-input" aria-label="均衡器预设" v-model="preset">
              <option v-if="!preset" value="" disabled>自定</option>
              <option v-for="(_, name) in presets" :key="name" :value="name">{{ name }}</option>
            </select>
            <button type="button" class="apple-switch" role="switch" aria-label="均衡器"
              :aria-checked="music.eq.enabled" :disabled="!supported" :class="{ on: music.eq.enabled }"
              @click="music.eq.enabled = !music.eq.enabled"></button>
          </div>
          <p v-if="!supported">此浏览器不支持均衡器。</p>
          <p v-else-if="bypassed">在线歌曲使用原声，均衡器仅对本站和本地歌曲生效。</p>
          <div v-if="supported && music.eq.enabled" class="mo-bands">
            <label v-for="(label, key) in bands" :key="key" class="mo-range">
              {{ label }}
              <input type="range" v-slider min="-12" max="12" v-model.number="music.eq[key]"
                :aria-label="label" :aria-valuetext="db(music.eq[key])" />
              <span>{{ db(music.eq[key]) }}</span>
            </label>
          </div>
        </div>
      </div>
    </section>
  `
};
