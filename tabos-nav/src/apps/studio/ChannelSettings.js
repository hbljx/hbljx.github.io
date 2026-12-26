import { ref, computed, onBeforeUnmount } from '../../../vendor/vue.esm-browser.prod.js';
import { MacDialog } from '../../components/Dialogs.js';
import { state } from '../../store/state.js';
import { channel, newProfile, presets, baseURL } from './channel.js';

export function profileFor(provider) {
  return { ...newProfile(provider), ...state.settings.aiChannels[provider] };
}

export const ChannelSettings = {
  components: { MacDialog },
  emits: ['close'],
  setup(_, { emit }) {
    const config = ref({});
    const key = ref('');
    const message = ref('');
    const models = ref([]);
    const busy = ref(false);
    let controller;

    function load(provider) {
      config.value = profileFor(provider);
      key.value = state.aiSessionKeys.get(config.value.base) || '';
      models.value = [];
      message.value = '';
    }
    load(state.settings.aiProvider || 'OpenAI');
    const valid = computed(() => config.value.base.trim() && !busy.value);
    async function test() {
      message.value = '';
      busy.value = true;
      controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        models.value = await channel(config.value, key.value, controller.signal).models();
        message.value = '已连接，可选用 ' + models.value.length + ' 个模型。';
      } catch (e) {
        message.value = e instanceof TypeError ? '无法连接，请检查网址和跨域设置。' :
          controller.signal.aborted ? '连接超时。' : e.message;
      } finally { clearTimeout(timer); busy.value = false; }
    }
    function save() {
      if (!valid.value) return;
      const profile = config.value;
      try { profile.base = baseURL(profile.base); }
      catch (e) { message.value = e.message; return; }
      const previous = state.settings.aiChannels[profile.provider]?.base;
      if (previous && previous !== profile.base) state.aiSessionKeys.delete(previous);
      state.settings.aiChannels[profile.provider] = profile;
      state.settings.aiProvider = profile.provider;
      state.aiSessionKeys.set(profile.base, key.value.trim());
      emit('close');
    }
    function disconnect() {
      state.aiSessionKeys.clear();
      state.settings.aiProvider = '';
      emit('close');
    }
    onBeforeUnmount(() => controller?.abort());
    return { config, key, message, models, presets, busy, valid, load, test, save, disconnect };
  },
  template: `
    <MacDialog title="模型与服务" class="studio-settings" @dismiss="$emit('close')">
      <form class="studio-form" @submit.prevent="save">
        <label>服务渠道<select class="apple-input" :value="config.provider" @change="load($event.target.value)" :disabled="busy">
          <option v-for="(_, provider) in presets" :key="provider">{{ provider }}</option>
        </select></label>
        <label>接口地址<input class="apple-input" type="url" required :disabled="busy" placeholder="https://example.com/v1"
          v-model.trim="config.base" @input="key=''; models=[]; message=''" autocapitalize="off" spellcheck="false" /></label>
        <label>API 密钥<input class="apple-input" type="password" :disabled="busy" autocomplete="off" v-model="key" placeholder="仅在本次打开网页期间使用" /></label>
        <p>只连接你信任的服务。提交时，提示词、相关对话和参考图会发送至该服务，可能产生费用。</p>
        <div class="studio-test"><button type="button" class="apple-btn secondary" :disabled="!valid" @click="test">{{ busy ? '正在获取…' : '获取模型' }}</button>
          <small role="status">{{ message || '也可以手动输入模型名称。' }}</small>
        </div>
        <datalist id="studio-models"><option v-for="model in models" :key="model" :value="model" /></datalist>
        <label v-for="(title, k) in {chat:'对话模型', image:'图片模型', edit:'编辑模型', video:'视频模型'}" :key="k">
          {{ title }}<input v-model.trim="config[k]" class="apple-input" list="studio-models" spellcheck="false"
            :placeholder="k==='edit' ? '默认使用图片模型' : '按需填写'" />
        </label>
        <label>图片接口<select class="apple-input" v-model="config.imageMode"><option value="images">Images</option><option value="chat">Chat Completions</option></select></label>
        <label>视频接口<select class="apple-input" v-model="config.videoMode"><option value="videos">Videos</option><option value="grok">Grok · videos/generations</option><option value="chat">Chat Completions</option></select></label>
        <div class="dialog-actions">
          <button type="button" class="studio-link" @click="disconnect">断开连接</button>
          <button type="button" class="apple-btn secondary" @click="$emit('close')">取消</button>
          <button class="apple-btn" :disabled="!valid">完成</button>
        </div>
      </form>
    </MacDialog>
  `
};
