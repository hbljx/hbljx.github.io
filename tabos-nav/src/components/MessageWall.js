import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from '../../vendor/vue.esm-browser.prod.js';
import config from '../../../home.config.js';
import { APP_ICONS } from '../data/icons.js';
import { MacSymbol } from './MacSymbol.js';

const endpoint = config.wallEndpoint;
const localKey = 'li-wall-local-v1';
const sentKey = 'li-wall-sent-v1';
const emojis = ['👋', '😊', '🥳', '❤️', '👍', '🌷', '☀️', '🍀', '✨', '🎉'];
const wish = '愿你每天都有新发现 🌱';
const clock = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

function read(key) {
  const data = JSON.parse(localStorage.getItem(key) || '[]');
  return Array.isArray(data) ? data.slice(-50) : [];
}

function validMessage(m) {
  return typeof m?.id === 'string' && typeof m.text === 'string' && m.text.length <= 200 &&
    Number.isFinite(m.time) && !Number.isNaN(new Date(m.time).valueOf());
}

async function request(text) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(endpoint, {
      method: text ? 'POST' : 'GET', cache: 'no-store', credentials: 'omit', signal: controller.signal,
      headers: text ? { 'Content-Type': 'application/json' } : {},
      body: text ? JSON.stringify({ text }) : undefined
    });
    if (response.status === 429) throw new Error('slow');
    if (!response.ok) throw new Error('unavailable');
    const { messages } = await response.json();
    if (!Array.isArray(messages) || !messages.every(validMessage) || (text && messages.at(-1)?.text !== text)) {
      throw new Error('invalid');
    }
    return messages.slice(-50);
  } finally {
    clearTimeout(timeout);
  }
}

export const MessageWall = {
  components: { MacSymbol },
  props: { active: Boolean, email: String },
  setup(props) {
    const messages = ref([]);
    const own = ref([]);
    const log = ref(null);
    const input = ref(null);
    const draft = ref('');
    const busy = ref(false);
    const error = ref('');
    const picker = ref(false);
    const ready = computed(() => !busy.value && !!draft.value.trim());
    const mailLink = computed(() => {
      if (endpoint || !messages.value.length) return '';
      return 'mailto:' + props.email + '?subject=Li%2B%20留言&body=' + encodeURIComponent(messages.value.at(-1).text);
    });
    if (endpoint) {
      try { own.value = read(sentKey); } catch {}
    }

    async function update(text = '') {
      if (busy.value) return;
      busy.value = true;
      error.value = '';
      try {
        if (endpoint) {
          messages.value = await request(text);
          if (text) {
            own.value = [...own.value, messages.value.at(-1).id].slice(-50);
            try { localStorage.setItem(sentKey, JSON.stringify(own.value)); } catch {}
          }
        } else {
          const items = read(localKey).filter(validMessage);
          if (text) {
            const time = Date.now();
            items.push({ id: String(time), text, time });
            localStorage.setItem(localKey, JSON.stringify(items.slice(-50)));
          }
          messages.value = items.slice(-50);
        }
        if (text) draft.value = '';
        await nextTick();
        if (log.value) log.value.scrollTop = log.value.scrollHeight;
      } catch (e) {
        error.value = !endpoint ? '无法访问本机存储' : e.message === 'slow' ? '请稍后再发送' :
          text ? '未确认发送，请刷新查看' : '暂时无法加载，请刷新';
      } finally {
        busy.value = false;
      }
    }

    function send() {
      if (!ready.value) return;
      picker.value = false;
      update(draft.value.trim());
    }
    function enter(event) {
      if (event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      send();
    }
    function escape(event) {
      if (!picker.value) return;
      event.preventDefault();
      picker.value = false;
    }
    function insert(value) {
      const field = input.value;
      const pos = field.selectionStart;
      if (field.value.length - field.selectionEnd + pos + value.length <= field.maxLength) {
        field.setRangeText(value, pos, field.selectionEnd, 'end');
        draft.value = field.value;
      }
      picker.value = false;
      field.focus();
    }
    function syncLocal(event) {
      if (props.active && event.key === localKey) update();
    }
    function closePicker(event) {
      if (!event.target.closest('.wall-composer')) picker.value = false;
    }
    watch(() => props.active, active => {
      picker.value = false;
      if (active) update();
    }, { immediate: true });
    onMounted(() => {
      if (!endpoint) window.addEventListener('storage', syncLocal);
      document.addEventListener('pointerdown', closePicker);
    });
    onBeforeUnmount(() => {
      window.removeEventListener('storage', syncLocal);
      document.removeEventListener('pointerdown', closePicker);
    });

    const messagesIcon = APP_ICONS.messages.replaceAll('ic-msg', 'wall-msg');
    return { endpoint, messages, own, input, log, draft, send, ready, picker, emojis, wish, insert,
      busy, error, update, clock, messagesIcon, mailLink, enter, escape };
  },
  template: `
    <section class="contact-panel liquid-glass message-wall" aria-labelledby="wall-title"
      @keydown.esc="escape">
      <header>
        <h2 id="wall-title" class="contact-heading">
          <span class="contact-icon" aria-hidden="true" v-html="messagesIcon"></span>留言墙
        </h2>
        <span class="wall-status" role="status">
          <MacSymbol v-if="!error" :name="endpoint ? 'globe' : 'lock'" :size="13" />
          {{ error || (endpoint ? '公开留言' : '仅本机可见') }}
        </span>
        <a v-if="mailLink && !error" class="wall-email" :href="mailLink"
          title="用邮件把最后一条留言发给李践行">邮件分享</a>
        <button v-if="endpoint || error" :disabled="busy" class="wall-refresh" aria-label="刷新留言" @click="update()">
          <MacSymbol name="refresh" :size="15" />
        </button>
      </header>
      <div class="wall-log" role="log" aria-label="留言记录" ref="log" :tabindex="messages.length ? 0 : -1">
        <p class="wall-bubble" aria-label="李践行的欢迎语">嗨，欢迎来我的小岛 👋</p>
        <div v-if="!messages.length && !busy && !error" class="wall-wish">
          <span>轻点填入</span>
          <button class="wall-bubble outgoing" @click="insert(wish)">{{ wish }}</button>
        </div>
        <p v-for="m in messages" :key="m.id" class="wall-bubble selectable-text"
          :class="{ outgoing: !endpoint || own.includes(m.id) }" :title="clock.format(m.time)">{{ m.text }}</p>
      </div>
      <form class="wall-composer" @submit.prevent="send">
        <button type="button" class="wall-smile" aria-label="选择表情" :aria-expanded="picker" @click="picker = !picker">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9.5"/><path d="M8 14q4 5 8 0M9 9h.1m5.9 0h.1"/>
          </svg>
        </button>
        <input ref="input" v-model="draft" :readonly="busy" placeholder="写下留言或祝福…" aria-label="留言内容"
          autocomplete="off" maxlength="200" enterkeyhint="send" @focus="picker = false"
          @keydown.enter="enter" />
        <button class="wall-send" type="submit" aria-label="发送留言" :disabled="!ready"><MacSymbol name="send" :size="19" /></button>
        <div v-if="picker" class="wall-emojis menu-dropdown-glass" role="group" aria-label="表情">
          <button v-for="emoji in emojis" :key="emoji" type="button" @click="insert(emoji)">{{ emoji }}</button>
        </div>
      </form>
    </section>
  `
};
