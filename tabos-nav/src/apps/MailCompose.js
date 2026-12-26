import { computed, ref, watch } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { loadGoogleIdentity, connectGoogle, connectLocal, sendMail, systemMailUrl, webmailUrl, validateDraft } from './mailDelivery.js';
import homeConfig from '../../../home.config.js';

const providers = { system: '系统邮件', gmailWeb: 'Gmail 网页版', outlook: 'Outlook 网页版' };
const preference = 'tabos.mail.composeVia';
const clientKey = 'tabos.mail.googleClientId';

export const MailCompose = {
  components: { MacSymbol },
  emits: ['cancel', 'sent'],
  setup(_, { emit, expose }) {
    const recipient = ref(null);
    expose({ focus: () => recipient.value?.focus() });
    const to = ref('');
    const subject = ref('');
    const body = ref('');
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
    const ready = computed(() => !busy.value && to.value.trim() && subject.value.trim() &&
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
      if (!ready.value) return;
      error.value = '';
      const draft = { to: to.value.trim(), subject: subject.value.trim(), body: body.value };
      try {
        if (external.value) {
          validateDraft(draft);
          const system = method.value === 'system';
          const url = system ? systemMailUrl(draft) : webmailUrl(method.value, draft);
          try { localStorage.setItem(preference, method.value); } catch {}
          handoff.value = true;
          if (url.length > 7500) {
            error.value = '邮件较长。请复制到邮箱中发送，或改用站内发送。';
            return;
          }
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
        await sendMail(method.value, account, draft);
        to.value = subject.value = body.value = '';
        emit('sent', { ...draft, from: account.email });
      } catch (e) {
        if (e.expired) disconnect();
        error.value = e.message;
      } finally {
        busy.value = '';
      }
    }

    return { providers, external, copyField, copied, siteClientId, origin, recipient, to, subject, body, method, clientId, pairingCode,
      sender, googleReady, googleLoading, busy, error, handoff, ready, disconnect, connect, submit };
  },
  template: `
    <form class="mail-compose glass-panel-card" @submit.prevent="submit"
      @keydown.esc.stop="!busy && $emit('cancel')" @input="handoff = false; copied = ''; error = ''">
      <header class="mail-compose-header">
        <button type="button" class="mail-text-btn" @click="$emit('cancel')" :disabled="!!busy">取消</button>
        <h3>新邮件</h3>
        <button type="submit" class="apple-btn" :disabled="!ready">
          <MacSymbol v-if="external" name="mail" :size="16"/>
          <svg v-else width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M10 17V3m-6 6 6-6 6 6"/>
          </svg>
          {{ external ? '打开邮箱' : '发送' }}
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
        <p v-if="method === 'system'" role="status">{{ handoff ? '若邮件 App 没有打开，请在上方选择网页版。' : '打开默认邮件 App，确认后发送。' }}</p>
        <p v-else role="status">{{ handoff ? '请在邮箱中核对并发送。登录后若草稿为空，可返回这里重新打开。' : '将在新标签页中填写草稿，确认后发送。邮件内容会出现在网页地址中。' }}</p>
        <section v-if="handoff" class="mail-copy" aria-label="复制邮件内容">
          <button type="button" v-for="(value, label) in { 收件人: to, 主题: subject, 正文: body }" :key="label"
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
      <label>收件人
        <input ref="recipient" v-model="to" type="email" class="apple-input" placeholder="name@example.com" required
          autocomplete="email" autocapitalize="off" spellcheck="false" maxlength="254" :disabled="!!busy" />
      </label>
      <label>主题
        <input v-model="subject" class="apple-input" maxlength="200" required :disabled="!!busy"/>
      </label>
      <textarea v-model="body" rows="7" class="apple-input" aria-label="邮件正文" placeholder="输入邮件正文…"
        :disabled="!!busy" @keydown.ctrl.enter.prevent="submit" @keydown.meta.shift.d.prevent="submit"></textarea>
      <p v-if="sender">发送后，副本将保存在此浏览器中。关闭邮箱窗口即可断开连接。</p>
    </form>
  `
};
