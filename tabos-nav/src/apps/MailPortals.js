import { reactive, ref, computed, watch } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { confirmAction } from '../components/Dialogs.js';
import { notify } from '../store/state.js';

const builtins = [
  { id: 'qq', name: 'QQ 邮箱', url: 'https://mail.qq.com/' },
  { id: 'netease', name: '网易 163', url: 'https://mail.163.com/' },
  { id: 'gmailWeb', name: 'Gmail', url: 'https://mail.google.com/' },
  { id: 'outlook', name: 'Outlook', url: 'https://outlook.live.com/mail/' }
];

function normalizeUrl(input) {
  try {
    const url = new URL(input);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {}
  return '';
}

const storageKey = 'tabos.mail.preferences';
let saved;
try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
export const mailPrefs = reactive({
  signature: saved?.signature || '',
  templates: Array.isArray(saved?.templates) ? saved.templates : [],
  portals: Array.isArray(saved?.portals) ? saved.portals.filter(p => p?.id && p.name && normalizeUrl(p.url)) : [],
  preferred: saved?.preferred || ''
});
watch(mailPrefs, value => {
  try { localStorage.setItem(storageKey, JSON.stringify(value)); }
  catch { notify('邮箱设置未保存', '请检查浏览器存储空间。', 'warn'); }
});
export const portals = computed(() => builtins.concat(mailPrefs.portals));
export const defaultPortal = computed(() => portals.value.find(p => p.id === mailPrefs.preferred));

export const MailPortals = {
  components: { MacSymbol },
  setup() {
    const name = ref('');
    const url = ref('');
    const error = ref('');
    function add() {
      error.value = '';
      const href = normalizeUrl(url.value);
      if (!href || !name.value.trim()) {
        error.value = '请输入名称和不含帐户或密码的 HTTPS 网址。';
        return;
      }
      if (portals.value.some(p => p.url === href || p.name === name.value.trim())) {
        error.value = '名称或网址已存在。';
        return;
      }
      mailPrefs.portals.push({ id: 'custom-' + Date.now(), name: name.value.trim(), url: href });
      name.value = url.value = '';
    }
    async function remove(item) {
      if (!await confirmAction({ title: '移除“' + item.name + '”？', message: '只移除本机入口，保留邮箱帐户和邮件。', confirmLabel: '移除', destructive: true })) return;
      if (mailPrefs.preferred === item.id) mailPrefs.preferred = '';
      mailPrefs.portals = mailPrefs.portals.filter(p => p.id !== item.id);
    }
    return { portals, mailPrefs, add, remove, name, url, error };
  },
  template: `
    <section class="mail-settings">
      <h3>邮箱入口</h3>
      <p>点按名称打开网页版。首次选择后会记住常用邮箱，你也可以随时切换默认入口。</p>
      <div class="glass-panel-card">
        <div v-for="entry in portals" :key="entry.id" class="mail-portal-row">
          <a :href="entry.url" @click="!mailPrefs.preferred && (mailPrefs.preferred = entry.id)" target="_blank" rel="noopener noreferrer">
            <MacSymbol name="mail" :size="19" />
            <span>{{ entry.name }}<small>{{ entry.url }}</small></span>
          </a>
          <button class="mail-text-btn" :aria-pressed="mailPrefs.preferred === entry.id"
            :aria-label="'设为默认邮箱 ' + entry.name" @click="mailPrefs.preferred = entry.id">
            {{ mailPrefs.preferred === entry.id ? '默认' : '设为默认' }}
          </button>
          <button v-if="entry.id.startsWith('custom-')" class="icon-btn" :aria-label="'移除 ' + entry.name"
            @click="remove(entry)"><MacSymbol name="trash" /></button>
        </div>
        <form class="mail-portal-form" @submit.prevent="add">
          <input class="apple-input" placeholder="邮箱名称" aria-label="邮箱名称" maxlength="40" required v-model="name" />
          <input class="apple-input" type="url" placeholder="https://" aria-label="邮箱网址" required v-model.trim="url" />
          <button class="apple-btn secondary">添加入口</button>
        </form>
        <p v-if="error" role="alert">{{ error }}</p>
      </div>
      <h3>邮件签名</h3>
      <p>自动附在新邮件末尾。签名和自定义模板仅保存在本机。</p>
      <textarea class="apple-input" rows="3" placeholder="输入签名…" aria-label="邮件签名" v-model="mailPrefs.signature"></textarea>
      <h3 v-if="mailPrefs.templates.length">我的模板</h3>
      <div v-for="(item, index) in mailPrefs.templates" :key="index" class="mail-portal-row">
        <span>{{ item.subject }}</span>
        <button class="mail-text-btn" @click="mailPrefs.templates.splice(index, 1)">移除模板</button>
      </div>
    </section>
  `
};
