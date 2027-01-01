import { ref, computed, onMounted, onBeforeUnmount } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { confirmAction } from '../components/Dialogs.js';
import { notify } from '../store/state.js';
import { loadGoogleIdentity, connectGoogle } from './mailDelivery.js';
import homeConfig from '../../../home.config.js';

const API = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';
const clientKey = 'tabos.mail.googleClientId';
const boxes = { INBOX: '收件箱', STARRED: '星标', SENT: '已发送', TRASH: '已删除' };

function decode(data) {
  return Uint8Array.from(atob(data.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
}

function unpack(data) {
  const header = name => data.payload?.headers?.find(h => h.name.toLowerCase() === name)?.value || '';
  const files = [];
  let plain = '', html = '';
  function visit(part) {
    if (!part) return;
    if (part.filename) {
      files.push({ name: part.filename, key: part.body.attachmentId, data: part.body.data });
      return;
    }
    if (part.body?.data && /^text\/(plain|html)$/.test(part.mimeType)) {
      const text = new TextDecoder().decode(decode(part.body.data));
      if (part.mimeType === 'text/plain') plain += text;
      else html += text;
    }
    part.parts?.forEach(visit);
  }
  visit(data.payload);
  if (!plain && html) {
    // Never insert markup from a message into the live page or load a tracking pixel.
    const inert = document.createElement('template');
    inert.innerHTML = html;
    inert.content.querySelectorAll('style,script').forEach(node => node.remove());
    inert.content.querySelectorAll('br,p,div').forEach(node => node.append('\n'));
    plain = inert.content.textContent.trim();
  }
  const labels = data.labelIds || [];
  return {
    id: data.id, subject: header('subject') || '无主题', from: header('from'), to: header('to'),
    replyTo: header('reply-to') || header('from'), date: new Date(Number(data.internalDate)).toLocaleString('zh-CN'),
    body: plain || data.snippet, files, unread: labels.includes('UNREAD'), starred: labels.includes('STARRED')
  };
}

export const GmailInbox = {
  components: { MacSymbol },
  emits: ['compose'],
  setup(_, { emit }) {
    const configured = homeConfig.gmailClientId;
    const client = ref(configured || '');
    try { client.value ||= localStorage.getItem(clientKey) || ''; } catch {}
    const email = ref('');
    const ready = ref(false);
    const busy = ref(false);
    const error = ref('');
    const folder = ref('INBOX');
    const messages = ref([]);
    const nextPage = ref('');
    const selectedId = ref('');
    const selected = computed(() => messages.value.find(m => m.id === selectedId.value));
    let session, timer, closed = false;
    let known = new Set();

    function disconnect() {
      clearInterval(timer);
      session = null;
      known.clear();
      messages.value = [];
      nextPage.value = selectedId.value = email.value = '';
      folder.value = 'INBOX';
    }

    async function prepare() {
      try { await loadGoogleIdentity(); ready.value = true; error.value = ''; }
      catch (e) { error.value = e.message; }
    }

    async function api(endpoint, method = 'GET', data) {
      if (!session || session.expires <= Date.now()) {
        disconnect();
        throw new Error('Gmail 授权已过期，请重新登录。');
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);
      try {
        const res = await fetch(API + endpoint, {
          method, signal: controller.signal, cache: 'no-store', credentials: 'omit', redirect: 'error',
          headers: { Authorization: 'Bearer ' + session.token, ...(data && { 'Content-Type': 'application/json' }) },
          body: data && JSON.stringify(data)
        });
        if (res.status === 401) {
          disconnect();
          throw new Error('授权已失效，请重新登录。');
        }
        if (!res.ok) throw new Error('无法同步 Gmail，请检查授权和 Gmail API 设置。');
        return await res.json();
      } finally { clearTimeout(timeout); }
    }

    async function run(task) {
      if (busy.value) return;
      busy.value = true;
      error.value = '';
      try { await task(); }
      catch (e) { error.value = e instanceof TypeError || e.name === 'AbortError' ? '连接失败，请检查网络后重试。' : e.message; }
      finally { busy.value = false; }
    }

    async function refresh(box = folder.value, append = false, automatic = false) {
      const params = new URLSearchParams({ maxResults: '15', labelIds: box });
      if (box === 'TRASH') params.set('includeSpamTrash', 'true');
      if (append) params.set('pageToken', nextPage.value);
      const page = await api('?' + params);
      const rows = [];
      for (let i = 0; i < (page.messages?.length || 0); i += 4) {
        if (closed) return;
        rows.push(...await Promise.all(page.messages.slice(i, i + 4).map(async m => {
          const id = encodeURIComponent(m.id);
          const cached = messages.value.find(entry => entry.id === m.id);
          if (automatic && cached) {
            const info = await api('/' + id + '?format=minimal');
            return { ...cached, unread: info.labelIds.includes('UNREAD'), starred: info.labelIds.includes('STARRED') };
          }
          return unpack(await api('/' + id + '?format=full'));
        })));
      }
      if (closed || !session) return;
      if (box === 'INBOX') {
        const count = rows.filter(m => m.unread && !known.has(m.id)).length;
        if (count && !append) notify('Gmail', '收到 ' + count + ' 封未读邮件');
        rows.forEach(m => known.add(m.id));
      }
      folder.value = box;
      messages.value = append ? messages.value.concat(rows.filter(m => !messages.value.some(old => old.id === m.id))) : rows;
      if (!selected.value) selectedId.value = messages.value[0]?.id || '';
      nextPage.value = page.nextPageToken || '';
    }

    function login() {
      run(async () => {
        const account = await connectGoogle(client.value, true);
        if (closed) return;
        session = account;
        email.value = session.email;
        try { localStorage.setItem(clientKey, client.value); } catch {}
        timer = setInterval(() => {
          if (!document.hidden && !busy.value && folder.value === 'INBOX' && messages.value.length <= 15) {
            run(() => refresh('INBOX', false, true));
          }
        }, 120000);
        await refresh();
      });
    }

    function update(message, key, label) {
      run(async () => {
        const field = message[key] ? 'removeLabelIds' : 'addLabelIds';
        await api('/' + encodeURIComponent(message.id) + '/modify', 'POST', { [field]: [label] });
        message[key] = !message[key];
        if (folder.value === 'STARRED' && !message.starred) removeRow(message);
      });
    }

    function removeRow(message) {
      messages.value = messages.value.filter(m => m.id !== message.id);
      selectedId.value = messages.value[0]?.id || '';
    }

    async function trash(message) {
      const restore = folder.value === 'TRASH';
      if (!restore && !await confirmAction({ title: '移到 Gmail 已删除邮件？', message: '这会同步更改真实邮箱中的“' + message.subject + '”。', confirmLabel: '移到已删除', destructive: true })) return;
      run(async () => {
        await api('/' + encodeURIComponent(message.id) + (restore ? '/untrash' : '/trash'), 'POST');
        removeRow(message);
      });
    }

    function download(message, file) {
      run(async () => {
        const data = file.data || (await api('/' + encodeURIComponent(message.id) + '/attachments/' + encodeURIComponent(file.key))).data;
        const url = URL.createObjectURL(new Blob([decode(data)], { type: 'application/octet-stream' }));
        const link = document.createElement('a');
        link.download = file.name;
        link.href = url;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      });
    }

    function compose(forward) {
      emit('compose', { message: selected.value, forward, gmail: true });
    }
    onMounted(prepare);
    onBeforeUnmount(() => { closed = true; disconnect(); });
    return {
      configured, client, ready, email, busy, error, boxes, folder, messages, selected, selectedId, nextPage,
      prepare, login, disconnect, load: (box, append) => run(() => refresh(box, append)), update, trash, download, compose
    };
  },
  template: `
    <section class="gmail-sync">
      <div class="mail-folder-bar">
        <h3>Gmail 同步</h3>
        <button class="mail-text-btn" v-if="email" @click="disconnect" :disabled="busy">断开连接</button>
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
      <div v-if="!email" class="mail-settings glass-panel-card">
        <MacSymbol name="mail" :size="36" />
        <h3>在这里查看 Gmail</h3>
        <p>授权后可查看邮件、标星、更改已读状态和移动到已删除。操作会同步至真实邮箱。关闭窗口后清除连接和收件内容。</p>
        <p>回复或转发会创建本机草稿。发信前需单独确认发件帐户。</p>
        <input v-if="!configured" v-model.trim="client" class="apple-input" aria-label="同步用 Google 客户端 ID" placeholder="Google Web 客户端 ID" />
        <button class="apple-btn" v-if="ready" :disabled="busy || !client" @click="login">{{ busy ? '正在授权…' : '授权并同步 Gmail' }}</button>
        <button class="apple-btn secondary" v-else @click="prepare">{{ error ? '重试' : '连接 Google…' }}</button>
      </div>
      <template v-else>
        <div class="mail-account">
          <span>{{ email }}</span>
          <button class="mail-text-btn" :disabled="busy" @click="load()">{{ busy ? '同步中…' : '立即同步' }}</button>
        </div>
        <div class="pill-tabs">
          <button v-for="(label, key) in boxes" :key="key" :class="{active: folder === key}" :disabled="busy" @click="load(key)">{{ label }}</button>
        </div>
        <div v-if="messages.length" class="mail-columns">
          <div class="mail-list">
            <button v-for="m in messages" :key="m.id" :class="{unread: m.unread}" :aria-pressed="selected === m" @click="selectedId = m.id">
              <strong>{{ m.subject }}</strong><small>{{ m.from }} · {{ m.date }}</small>
            </button>
            <button v-if="nextPage" class="mail-text-btn" :disabled="busy" @click="load(folder, true)">载入更多</button>
          </div>
          <article v-if="selected" class="mail-reader selectable-text">
            <h3>{{ selected.subject }}</h3>
            <small>{{ selected.from }} · {{ selected.date }}</small>
            <div class="mail-actions">
              <button @click="compose(false)">回复</button><button @click="compose(true)">转发</button>
              <button :disabled="busy" @click="update(selected, 'unread', 'UNREAD')">{{ selected.unread ? '标为已读' : '标为未读' }}</button>
              <button :disabled="busy" @click="update(selected, 'starred', 'STARRED')">{{ selected.starred ? '取消星标' : '标星' }}</button>
              <button :disabled="busy" @click="trash(selected)">{{ folder === 'TRASH' ? '恢复' : '移到已删除' }}</button>
            </div>
            <button v-for="file in selected.files" class="mail-text-btn" @click="download(selected, file)">下载 {{ file.name }}</button>
            <p>{{ selected.body }}</p>
          </article>
        </div>
        <div v-else-if="!busy" class="mail-empty">没有邮件</div>
      </template>
    </section>
  `
};
