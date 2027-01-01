import { computed, ref, onBeforeUnmount, watch } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { confirmAction, MacDialog } from '../components/Dialogs.js';
import { PublicPhones } from '../components/PublicPhones.js';
import { state, notify, playDtmfTone } from '../store/state.js';
import { launch, onIntent } from '../store/intent.js';
import { kvGet, kvSet } from '../store/db.js';
import { cleanPhone, phones, emails, findContacts, phoneLink } from '../data/people.js';
import { dialMatrix } from '../data/dial-qr.js';
import { Avatar, toggleFavorite } from './Contacts.js';

const tabs = [
  ['favorites', '常用收藏', 'heart'], ['recent', '最近拨号', 'history'], ['contacts', '通讯录', 'book'],
  ['dial', '拨号键盘', 'grid'], ['public', '公益热线', 'phone']
];
const letters = ['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ', '', '+', ''];
const recentKey = 'phone_recent_v1';

export const PhoneApp = {
  components: { MacSymbol, PublicPhones, MacDialog, Avatar },
  setup() {
    const favorites = computed(() => state.contacts.filter(c => c.favorite));
    const tab = ref(favorites.value.length ? 'favorites' : 'dial');
    const number = ref(''), qr = ref(false), filter = ref('');
    const search = ref('');
    const matches = computed(() => {
      if (search.value) return findContacts(state.contacts, search.value).slice(0, 4);
      return number.value ? state.contacts.filter(c => phones(c).some(p => cleanPhone(p).includes(number.value))).slice(0, 4) : [];
    });
    const people = computed(() => findContacts(tab.value === 'favorites' ? favorites.value : state.contacts, filter.value));
    const href = computed(() => phoneLink(number.value));
    const qrPath = computed(() => dialMatrix(href.value)?.map((row, y) =>
      row.map((dark, x) => dark ? 'M' + x + ' ' + y + 'h1v1h-1z' : '').join('')).join(''));
    const recent = ref([]), remember = ref(false), ready = ref(false);
    kvGet(recentKey).then(saved => {
      recent.value = saved?.entries || [];
      remember.value = saved?.remember ?? true;
      ready.value = true;
    });
    function persist() {
      kvSet(recentKey, { remember: remember.value, entries: recent.value }).then(ok => {
        if (!ok) notify('最近拨号无法保存', '请检查浏览器存储权限。', 'warn');
      });
    }
    function record(value) {
      if (!remember.value || !value || !ready.value) return;
      recent.value = [{ number: value, at: Date.now() }, ...recent.value].slice(0, 100);
      persist();
    }
    async function clear() {
      if (await confirmAction({ title: '清除最近拨号？', message: '只会清除此网页保存在本机的记录。',
        confirmLabel: '清除', destructive: true })) {
        recent.value = [];
        persist();
      }
    }
    function dial(n) {
      tab.value = 'dial';
      search.value = '';
      number.value = cleanPhone(n);
    }
    function contact(c) {
      launch('contacts', c ? { action: 'show', id: c.id } : { action: 'new', number: number.value });
    }
    function display(n) {
      return state.contacts.find(c => phones(c).some(p => cleanPhone(p) === n))?.name;
    }
    async function paste() {
      try {
        const n = cleanPhone(await navigator.clipboard.readText());
        if (n) dial(n);
        else notify('剪贴板中没有号码');
      } catch { notify('未能读取剪贴板', '请在号码输入框内粘贴。'); }
    }
    async function copy() {
      try { await navigator.clipboard.writeText(number.value); notify('已复制号码'); }
      catch { notify('请在输入框中手动复制号码'); }
    }
    function updateInput(event) {
      if (event.isComposing) return;
      const value = event.target.value.normalize('NFKC');
      const lookup = /\p{L}/u.test(value.replace(/^\s*tel:/i, '').replace(/%2b/ig, ''));
      search.value = lookup ? value : '';
      number.value = lookup ? '' : cleanPhone(value);
      event.target.value = search.value || number.value;
    }
    let hold, consumed = false;
    function cancelHold() { clearTimeout(hold); }
    function beginHold(event, key) {
      cancelHold();
      consumed = false;
      if (event.button !== 0 || !['0', 'delete'].includes(key)) return;
      hold = setTimeout(() => {
        consumed = true;
        search.value = '';
        number.value = key === 'delete' ? '' : '+' + number.value.replace(/^\+/, '');
      }, 550);
    }
    function press(event, key, index) {
      cancelHold();
      if (consumed && event.detail) { consumed = false; return; }
      consumed = false;
      if (key === 'delete') {
        if (search.value) search.value = search.value.slice(0, -1);
        else number.value = number.value.slice(0, -1);
      } else {
        search.value = '';
        number.value += key;
        playDtmfTone([697, 770, 852, 941][Math.floor(index / 3)]);
      }
    }
    watch(tab, () => { filter.value = ''; cancelHold(); });
    onBeforeUnmount(cancelHold);
    onIntent('phone', data => {
      if (data.action === 'dial') dial(data.number);
      else if (tabs.some(([id]) => id === data.action)) tab.value = data.action;
    });
    return { state, tabs, tab, letters, number, search, qr, qrPath, href, filter, matches, people, ready, remember, recent, record, clear,
      persist, dial, contact, display, copy, paste, updateInput, beginHold, cancelHold, press, toggleFavorite, phones, emails,
      dateText: at => new Date(at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) };
  },
  template: `
    <div class="phone-app phone-home">
      <PublicPhones v-if="tab === 'public'" @dial="record" />
      <main class="app-main-pane people-pane" v-else-if="tab === 'recent'">
        <div class="people-bar">
          <h2>最近拨号</h2><button :disabled="!recent.length" @click="clear">清除</button>
        </div>
        <div class="people-filter">
          <label><input type="checkbox" v-model="remember" :disabled="!ready" @change="persist">记录拨号</label>
          <small>只记录本站发起的拨号</small>
        </div>
        <div v-if="recent.length" class="people-card">
          <button class="person-row" v-for="(item,index) in recent" :key="index" @click="dial(item.number)">
            <MacSymbol name="phone"/><span><strong>{{ display(item.number) || item.number }}</strong>
            <small v-if="display(item.number)">{{ item.number }}</small></span>
            <time>{{ dateText(item.at) }}</time><MacSymbol name="forward"/>
          </button>
        </div>
        <p class="system-empty" v-else>暂无拨号记录</p>
      </main>
      <main class="app-main-pane people-pane" v-else-if="tab === 'favorites' || tab === 'contacts'">
        <div class="people-bar">
          <h2>{{ tab === 'favorites'?'常用收藏':'通讯录' }}</h2>
          <button @click="tab==='favorites' ? tab='contacts' : contact()">{{ tab==='favorites'?'添加收藏':'新建联系人' }}</button>
        </div>
        <label class="phone-search"><MacSymbol name="search"/><input v-model="filter" type="search" aria-label="搜索联系人" placeholder="搜索姓名或号码"></label>
        <div class="people-card" v-if="people.length">
          <div class="person-row" v-for="c in people" :key="c.id">
            <button class="person-summary" @click="contact(c)">
              <Avatar :person="c"/><span><strong>{{ c.name }}</strong><small>{{ phones(c)[0] || emails(c)[0] || c.company }}</small></span>
            </button>
            <button class="icon-btn" :aria-pressed="!!c.favorite" :aria-label="'收藏 '+c.name" @click="toggleFavorite(c)"><MacSymbol name="heart" :size="19"/></button>
            <button class="icon-btn" :disabled="!phones(c).length" :aria-label="'拨号 '+c.name" @click="dial(phones(c)[0])"><MacSymbol name="phone" :size="19"/></button>
          </div>
        </div>
        <div v-else-if="tab==='contacts' && !state.contacts.length" class="people-start">
          <MacSymbol name="book" :size="42"/><h3>暂无联系人</h3>
          <button class="apple-btn" @click="contact()"><MacSymbol name="plus"/>添加第一位联系人</button>
        </div>
        <p class="system-empty" v-else>{{ tab==='favorites'?'在通讯录中轻点爱心添加收藏':'暂无匹配的联系人' }}</p>
      </main>
      <div v-else class="dialer">
        <div class="dialer-display">
          <input aria-label="电话号码" type="text" :value="search || number" @input="updateInput" @compositionend="updateInput"
            placeholder="搜联系人或粘贴号码" enterkeyhint="search" autocomplete="off" spellcheck="false">
          <div class="dial-matches" v-if="matches.length">
            <button v-for="c in matches" :key="c.id" @click="contact(c)">{{ c.name }}</button>
          </div>
          <small v-else-if="search">未找到匹配的联系人</small>
          <button v-else-if="href" @click="contact()">添加到通讯录</button>
          <small v-else>使用系统电话拨打</small>
        </div>
        <div class="dial-helpers">
          <button @click="paste">粘贴</button>
          <button @click="copy" :disabled="!number">复制号码</button>
          <button @click="qr=true" :disabled="!qrPath" title="用手机扫码拨号">扫码拨号</button>
        </div>
        <div class="dialer-grid">
          <button v-for="(k, index) in '123456789*0#'" :key="k" :title="k==='0'?'长按输入 +':null"
            @pointerdown="beginHold($event,k)" @pointerup="cancelHold" @pointercancel="cancelHold"
            @pointerleave="cancelHold" @contextmenu.prevent @click="press($event,k,index)">
            {{ k }}<small aria-hidden="true">{{ letters[index] }}</small>
          </button>
        </div>
        <div class="dialer-actions">
          <button class="icon-btn" @click="tab='contacts'" aria-label="查看通讯录"><MacSymbol name="book" :size="21"/></button>
          <a class="dialer-call" :href="href" :aria-disabled="!href" aria-label="拨打电话" @click="href && record(number)">
            <MacSymbol name="phone" :size="24"/>
          </a>
          <button class="icon-btn" aria-label="删除上一位" title="长按清空" :disabled="!number && !search"
            @pointerdown="beginHold($event,'delete')" @pointerup="cancelHold" @pointercancel="cancelHold"
            @pointerleave="cancelHold" @contextmenu.prevent @click="press($event,'delete')"><MacSymbol name="backspace" :size="22"/></button>
        </div>
      </div>
      <nav class="people-tabs" aria-label="电话视图">
        <button v-for="[key,title,icon] in tabs" :key="key" :aria-pressed="tab===key" @click="tab=key">
          <MacSymbol :name="icon" :size="20"/>{{ title }}
        </button>
      </nav>
      <MacDialog v-if="qr" class="dial-qr" title="扫码拨号" @dismiss="qr=false">
        <svg viewBox="-4 -4 41 41" role="img" :aria-label="'电话号码二维码 '+number" shape-rendering="crispEdges">
          <rect x="-4" y="-4" width="41" height="41" fill="white"/><path :d="qrPath" fill="black"/>
        </svg>
        <p class="selectable-text">{{ number }}</p>
        <p>二维码在本机生成，请在手机上确认号码后拨打。</p>
        <div class="dialog-actions"><button class="apple-btn" @click="qr=false">完成</button></div>
      </MacDialog>
    </div>
  `
};
