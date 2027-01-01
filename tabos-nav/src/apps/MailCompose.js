import { computed, ref, watch, nextTick, onMounted, onBeforeUnmount } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { loadGoogleIdentity, connectGoogle, connectLocal, sendMail, systemMailUrl, webmailUrl, validateDraft } from './mailDelivery.js';
import homeConfig from '../../../home.config.js';

import { MailBody } from './MailBody.js';
import { mailPrefs } from './MailPortals.js';
import { state, notify } from '../store/state.js';
import { kvGet } from '../store/db.js';
import { emails } from '../data/people.js';
import { confirmAction } from '../components/Dialogs.js';

const providers = { system: '系统邮件', gmailWeb: 'Gmail 网页版', outlook: 'Outlook 网页版' };
const nextStep = { system: '打开系统邮件', gmailWeb: '去 Gmail 继续', outlook: '去 Outlook 继续' };
const savedAt = time => '草稿已保存 ' + new Date(time).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
const preference = 'tabos.mail.composeVia';
const recoveryKey = 'tabos.mail.pending';
const clientKey = 'tabos.mail.googleClientId';

export const MailCompose = {
  components: { MacSymbol, MailBody },
  emits: ['cancel', 'sent'],
  setup(_, { emit, expose }) {
    const recipient = ref(null);
    const editor = ref(null);
    const fields = { to: '收件人', cc: '抄送', bcc: '密送' };
    const draft = ref({});
    const more = ref(false);
    const templates = ref(false);
    const contactField = ref('');
    const saving = ref('');
    const reading = ref(false);
    const version = ref(0);
    let timer, active = false, closed = false;
    // A navigation may cancel an IndexedDB transaction. Restore the last pending draft in this tab.
    try {
      const pending = JSON.parse(sessionStorage.getItem(recoveryKey));
      if (pending?.folder === 'drafts' && pending.id?.startsWith('draft-')) {
        const index = state.emails.findIndex(m => m.id === pending.id);
        if (index !== -1) state.emails.splice(index, 1);
        state.emails.unshift(pending);
      }
      sessionStorage.removeItem(recoveryKey);
    } catch {}
    function clearRecovery(id, revision) {
      try {
        const pending = JSON.parse(sessionStorage.getItem(recoveryKey));
        if (pending?.id === id && (!revision || pending.revision === revision)) sessionStorage.removeItem(recoveryKey);
      } catch {}
    }
    const suggestions = computed(() => {
      if (!contactField.value) return [];
      const q = draft.value[contactField.value]?.split(/[，,;；]/).at(-1)?.trim().toLowerCase();
      if (!q) return [];
      return state.contacts.flatMap(c => emails(c).map(email => ({ name: c.name, email })))
        .filter(c => (c.name + ' ' + c.email).toLowerCase().includes(q)).slice(0, 5);
    });

    function chooseContact(email) {
      const f = contactField.value;
      const items = draft.value[f].split(/[，,;；]/);
      items.pop();
      draft.value[f] = [...items.map(v => v.trim()).filter(Boolean), email].join(', ');
      contactField.value = '';
    }

    async function flush() {
      clearTimeout(timer);
      if (!active || saving.value !== '正在保存…') return;
      const d = draft.value;
      const record = { ...d, revision: Date.now(), files: [...d.files], folder: 'drafts', unread: false, from: '本机草稿', date: new Date().toLocaleString('zh-CN') };
      const index = state.emails.findIndex(m => m.id === d.id);
      if (index !== -1) state.emails.splice(index, 1);
      if (d.to || d.cc || d.bcc || d.subject || d.body.trim() || d.files.length) {
        state.emails.unshift(record);
        try { sessionStorage.setItem(recoveryKey, JSON.stringify(record)); } catch {}
        saving.value = '保存中…';
        await nextTick();
        const saved = await kvGet('mailbox_v1');
        const ok = saved?.messages?.some(m => m.id === record.id && m.revision === record.revision);
        if (ok) clearRecovery(record.id, record.revision);
        if (draft.value === d && saving.value === '保存中…') saving.value = ok ? savedAt(record.revision) : '未能保存草稿';
      } else {
        clearRecovery(d.id);
        saving.value = '';
      }
    }

    function start(previous = {}) {
      if (busy.value || reading.value) return;
      flush();
      active = false;
      const signature = mailPrefs.signature.trim();
      draft.value = {
        id: previous.id || 'draft-' + Date.now() + '-' + Math.random().toString(36).slice(2), to: previous.to || '', cc: previous.cc || '', bcc: previous.bcc || '',
        subject: previous.subject || '', body: previous.body ?? (signature ? '\n\n' + signature : ''),
        html: previous.html || '', files: [...(previous.files || [])], starred: !!previous.starred
      };
      version.value++;
      saving.value = previous.id ? (previous.revision ? savedAt(previous.revision) : '草稿已保存') : '';
      more.value = !!(previous.cc || previous.bcc);
      contactField.value = copied.value = error.value = '';
      templates.value = handoff.value = false;
      active = true;
      if (!previous.id && (previous.to || previous.subject)) dirty();
      if (previous.gmail) method.value = 'gmail';
      nextTick(() => recipient.value?.focus());
    }

    function dirty() {
      if (!active) return;
      saving.value = '正在保存…';
      clearTimeout(timer);
      timer = setTimeout(flush, 1000);
    }
    watch(draft, dirty, { deep: true, flush: 'sync' });

    function saveTemplate() {
      const { subject, body } = draft.value;
      if (!subject.trim() || !body.trim()) {
        error.value = '填写主题和正文后可以存为模板。';
        return;
      }
      mailPrefs.templates.push({ subject, body });
      templates.value = false;
      notify('已保存文字模板', subject);
    }
    function useTemplate(item) {
      if (!draft.value.subject) draft.value.subject = item.subject;
      editor.value.insertText(item.body);
      templates.value = false;
    }

    const samples = [
      { subject: '会议邀请', body: '你好！\n\n想邀请你参加下次会议。\n时间：\n地点：\n议题：\n\n盼复。' },
      { subject: '进展同步', body: '你好！\n\n本周进展\n\n待确认事项\n\n下一步\n' }
    ];
    function leave() {
      flush();
      active = false;
    }
    onMounted(() => window.addEventListener('pagehide', flush));
    onBeforeUnmount(() => {
      closed = true;
      leave();
      window.removeEventListener('pagehide', flush);
    });
    expose({ start, leave, focus: () => recipient.value?.focus() });
    const method = ref('system');
    const sender = ref('');
    const siteClientId = homeConfig.gmailClientId || '';
    const clientId = ref(siteClientId);
    const pairingCode = ref('');
    const busy = ref('');
    const error = ref('');
    const handoff = ref(false);
    const googleReady = ref(false);
    const googleLoading = ref(false);
    const origin = location.origin;
    let account;
    const copied = ref('');
    try {
      clientId.value ||= localStorage.getItem(clientKey) || '';
      const saved = localStorage.getItem(preference);
      if (Object.hasOwn(providers, saved)) method.value = saved;
    } catch {}

    const external = computed(() => Object.hasOwn(providers, method.value));
    const ready = computed(() => !busy.value && !reading.value && draft.value.to?.trim() && draft.value.subject?.trim() &&
      (external.value || sender.value));
    async function copyField(label, text) {
      try {
        await navigator.clipboard.writeText(text);
        copied.value = label;
      } catch { error.value = '无法复制。请选中内容后手动复制。'; }
    }

    function disconnect() {
      account = null;
      sender.value = '';
      pairingCode.value = '';
      error.value = '';
    }

    async function prepareGoogle() {
      if (googleLoading.value) return;
      googleLoading.value = true;
      error.value = '';
      try {
        await loadGoogleIdentity();
        googleReady.value = true;
      } catch (e) {
        if (method.value === 'gmail') error.value = e.message;
      } finally {
        googleLoading.value = false;
      }
    }

    watch(method, value => {
      disconnect();
      handoff.value = false;
      if (value === 'gmail' && !googleReady.value) prepareGoogle();
    });

    async function connect() {
      if (busy.value) return;
      if (method.value === 'gmail' && !googleReady.value) return prepareGoogle();
      busy.value = method.value === 'gmail' ? '正在登录…' : '正在配对…';
      error.value = '';
      try {
        if (method.value === 'gmail') {
          account = await connectGoogle(clientId.value);
          try { localStorage.setItem(clientKey, clientId.value); } catch {}
        } else {
          account = await connectLocal(pairingCode.value);
          pairingCode.value = '';
        }
        sender.value = account.email;
      } catch (e) {
        error.value = e.message;
      } finally {
        busy.value = '';
      }
    }

    async function submit() {
      if (!ready.value || closed) return;
      error.value = '';
      flush();
      const d = draft.value;
      const payload = { to: d.to.trim(), subject: d.subject.trim(), body: d.body };
      for (const key of ['cc', 'bcc', 'html']) if (d[key]) payload[key] = d[key].trim();
      if (d.files.length) payload.files = [...d.files];
      try {
        validateDraft(payload);
        const system = method.value === 'system';
        const url = external.value ? (system ? systemMailUrl(payload) : webmailUrl(method.value, payload)) : '';
        if (url.length > 7500) {
          handoff.value = true;
          error.value = '邮件较长。请复制到邮箱中发送，或改用站内发送。';
          return;
        }
        const warning = !d.files.length && /附件|随附|attach(?:ment|ed)?/i.test(d.body + ' ' + d.subject)
          ? external.value ? '正文提到附件，请到邮箱中添加后再发送。' : '正文提到附件，但尚未添加。' : '';
        const detail = external.value
          ? '需要在邮箱中再次确认发送。' + (!system ? '邮件内容会出现在网址和浏览历史中。' : '') +
            (d.html || d.files.length ? '仅带入纯文本，请在邮箱中重新添加图片和附件。' : '')
          : '由 ' + sender.value + ' 发送。' + (d.files.length ? '共 ' + d.files.length + ' 个附件或图片。' : '');
        const dest = [d.to, d.cc && '抄送 ' + d.cc, d.bcc && '密送 ' + d.bcc].filter(Boolean).join('，');
        const ok = await confirmAction({
          title: external.value ? '打开' + providers[method.value] + '？' : '确认发送邮件？',
          message: warning + '收件人 ' + dest + '。' + detail,
          confirmLabel: external.value ? '继续打开' : '确认发送'
        });
        if (!ok || closed || !active || d !== draft.value) return;
        if (external.value) {
          try { localStorage.setItem(preference, method.value); } catch {}
          handoff.value = true;
          if (system) window.location.href = url;
          else window.open(url, '_blank', 'noopener,noreferrer');
          return;
        }
        if (account.expires && account.expires <= Date.now()) {
          disconnect();
          error.value = '登录已过期。请重新登录 Gmail。';
          return;
        }
        busy.value = '正在发送…';
        await sendMail(method.value, account, payload);
        active = false;
        clearTimeout(timer);
        const idx = state.emails.findIndex(m => m.id === d.id);
        if (idx !== -1) state.emails.splice(idx, 1);
        clearRecovery(d.id);
        const sent = { ...payload, from: account.email };
        if (!closed) emit('sent', sent);
        else state.emails.unshift({ ...sent, id: 'em-' + Date.now(), date: new Date().toLocaleString('zh-CN'), folder: 'sent' });
      } catch (e) {
        if (e.expired) disconnect();
        error.value = e.message;
      } finally {
        busy.value = '';
      }
    }

    return { providers, nextStep, external, copyField, copied, siteClientId, origin, recipient, draft, method, clientId, pairingCode,
      fields, more, suggestions, contactField, chooseContact, saving, editor, reading, templates, version, start,
      mailPrefs, samples, saveTemplate, useTemplate, sender, googleReady, googleLoading, busy, error, handoff, ready,
      disconnect, connect, submit };
  },
  template: `
    <form v-if="version" @keydown.ctrl.enter.prevent="submit" @keydown.meta.shift.d.prevent="submit" class="mail-compose glass-panel-card" @submit.prevent="submit"
      @keydown.esc.stop="!busy && $emit('cancel')" @input="handoff = false; copied = ''; error = ''">
      <header class="mail-compose-header">
        <button type="button" class="mail-text-btn" @click="$emit('cancel')" :disabled="!!busy || reading">{{ saving ? '存稿并关闭' : '关闭' }}</button>
        <h3>新邮件</h3>
        <button type="submit" class="apple-btn" :disabled="!ready">
          <MacSymbol v-if="external" name="mail" :size="16"/>
          <svg v-else width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M10 17V3m-6 6 6-6 6 6"/>
          </svg>
          {{ nextStep[method] || '发送' }}
        </button>
      </header>
      <label>发件方式
        <select v-model="method" class="apple-input" :disabled="!!busy">
          <optgroup label="在邮箱中确认发送">
            <option v-for="(label, key) in providers" :key="key" :value="key">{{ label }}</option>
          </optgroup>
          <optgroup label="站内发送">
            <option value="gmail">登录 Gmail{{ siteClientId ? '' : '（需设置）' }}</option>
            <option value="smtp">QQ / 163（需本机助手）</option>
          </optgroup>
        </select>
      </label>
      <template v-if="external">
        <p v-if="method === 'system'" role="status">{{ handoff ? '若邮件 App 没有打开，请在上方选择网页版。' : '还需在系统邮件 App 中确认发送。' }}</p>
        <p v-else role="status">还需在 {{ method === 'gmailWeb' ? 'Gmail' : 'Outlook' }} 确认发送。{{ handoff ? '本机草稿已保留，若内容未带入可手动复制。' : '邮件内容会出现在网页地址中。' }}</p>
        <section v-if="handoff" class="mail-copy" aria-label="复制邮件内容">
          <button type="button" v-for="(value, label) in { 收件人: draft.to, 主题: draft.subject, 正文: draft.body }" :key="label"
            :disabled="!value" class="mail-text-btn" @click="copyField(label, value)">
            {{ copied === label ? '已复制' : '复制' }}{{ label }}
          </button>
        </section>
      </template>
      <section v-else-if="sender" class="mail-account">
        <span><MacSymbol name="lock" :size="14"/> {{ sender }}</span>
        <button type="button" class="mail-text-btn" @click="disconnect" :disabled="!!busy">断开连接</button>
      </section>
      <section v-else class="mail-login">
        <input v-if="method === 'gmail' && !siteClientId" class="apple-input" v-model.trim="clientId" aria-label="Google 客户端 ID"
          placeholder="Google 客户端 ID" spellcheck="false" autocomplete="off" :disabled="!!busy"
          @keydown.enter.prevent="connect" />
        <input v-else-if="method === 'smtp'" class="apple-input" type="password" v-model.trim="pairingCode" aria-label="发信助手配对码"
          placeholder="发信助手配对码" autocomplete="off" :disabled="!!busy" @keydown.enter.prevent="connect" />
        <button type="button" class="apple-btn secondary" @click="connect" :disabled="!!busy || (method === 'gmail' && googleLoading)">
          {{ method === 'smtp' ? '配对' : googleLoading ? '正在连接…' : googleReady ? '登录 Gmail' : '重试' }}
        </button>
        <details v-if="method === 'gmail' && !siteClientId">
          <summary>如何设置 Gmail？</summary>
          <p>在 <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener noreferrer">Google Cloud</a>
            启用 Gmail API，创建 Web 应用客户端。将 <b class="selectable-text">{{ origin }}</b> 添加至已获授权的 JavaScript 来源。
            只需填入客户端 ID，登录后允许查看邮箱地址和发送邮件。</p>
        </details>
        <details v-else-if="method === 'smtp'">
          <summary>如何连接 QQ 或网易邮箱？</summary>
          <p>在邮箱设置中开启 SMTP 并生成授权码。在本机项目目录运行
            <code class="selectable-text">python backend/mail/send.py</code>，在终端输入邮箱地址和授权码。
            在这里粘贴终端显示的配对码。请勿在网页中输入邮箱密码或授权码。</p>
        </details>
      </section>
      <p v-if="busy" role="status">{{ busy }}</p>
      <p v-if="error" role="alert">{{ error }}</p>
      <div class="mail-recipient-fields">
        <template v-for="(label, field) in fields" :key="field">
          <label v-if="more || field === 'to'">{{ label }}
            <input :ref="el => { if (field === 'to') recipient = el }" v-model="draft[field]" class="apple-input"
              :aria-label="label" :placeholder="field === 'to' ? '姓名或地址，用逗号分隔' : ''"
              autocomplete="off" autocapitalize="off" spellcheck="false" :disabled="!!busy"
              @focus="contactField = field" @input="contactField = field" @blur="contactField = ''" />
          </label>
          <div v-if="contactField === field && suggestions.length" class="mail-suggestions">
            <button v-for="item in suggestions" type="button" :key="item.email" class="mail-text-btn"
              @mousedown.prevent @click="chooseContact(item.email)">{{ item.name }} · {{ item.email }}</button>
          </div>
        </template>
        <button class="mail-text-btn mail-cc" type="button" :aria-expanded="more" @click="more = !more">
          {{ more ? '收起' : '抄送 / 密送' }}
        </button>
      </div>
      <label>主题
        <input v-model="draft.subject" class="apple-input" maxlength="200" required :disabled="!!busy"/>
      </label>
      <MailBody ref="editor" :key="version" :draft="draft" :disabled="!!busy"
        @error="error = $event" @reading="reading = $event">
        <button type="button" :aria-expanded="templates" @click="templates = !templates">模板</button>
      </MailBody>
      <div v-if="templates" class="mail-actions">
        <button type="button" v-for="(item, i) in [...samples, ...mailPrefs.templates]" :key="i"
          @click="useTemplate(item)">{{ item.subject }}</button>
        <button type="button" @click="saveTemplate">存为文字模板</button>
      </div>
      <div class="mail-compose-footer">
        <span role="status">{{ reading ? '正在读取附件…' : saving || '草稿仅保存在本机' }}</span>
        <button type="button" class="mail-text-btn" :disabled="!!busy || reading" @click="start()">新建邮件</button>
      </div>
      <p v-if="sender">发件服务器受理后保存本机副本。关闭邮箱窗口即可断开连接。</p>
      <p v-else>清除本浏览器的网站数据也会删除本机草稿。</p>
    </form>
  `
};
