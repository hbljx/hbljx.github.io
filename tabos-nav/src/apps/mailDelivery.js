// Credentials are scoped to an open compose window. Never put tokens in the
// shared desktop store, URLs, API error messages or saved mail.
const GMAIL_SEND = 'https://www.googleapis.com/auth/gmail.send';
const LOCAL_MAIL = 'http://127.0.0.1:8681';
const UNCERTAIN = '无法确认发送结果。请先检查发件邮箱，再决定是否重试。';

export function validateDraft({ to, subject }) {
  if (to.length > 254 || !/^[a-z0-9!#$%&'*+/=?^_`{|}~.-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(to)
    || /(^\.|\.\.|\.@|@[-.]|-(?:\.|$)|\.-)/.test(to)) {
    throw new Error('请输入一个有效的收件人邮箱地址。');
  }
  if (!subject.trim() || subject.length > 200 || /[\x00-\x1f\x7f]/.test(subject)) {
    throw new Error('请输入有效的邮件主题，最多 200 个字符。');
  }
}

export function systemMailUrl({ to, subject, body }) {
  const address = to.split('@').map(encodeURIComponent).join('@');
  return `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`;
}

// A compose link prepares a draft. Only the mailbox can confirm delivery.
export function webmailUrl(method, { to, subject, body }) {
  const base = {
    gmailWeb: 'https://mail.google.com/mail/?view=cm&fs=1&',
    outlook: 'https://outlook.live.com/mail/0/deeplink/compose?'
  }[method];
  if (!base) throw new Error('请重新选择发件方式。');
  const title = method === 'gmailWeb' ? 'su' : 'subject';
  return base + 'to=' + encodeURIComponent(to) + '&' + title + '=' + encodeURIComponent(subject)
    + '&body=' + encodeURIComponent(body.replace(/\r?\n/g, '\r\n'));
}

function base64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

function mimeMessage({ from, to, subject, body }) {
  // Split on whole code points so each RFC 2047 encoded-word stays below 75 bytes.
  const title = subject.match(/.{1,11}/gsu).map(part => `=?UTF-8?B?${base64(part)}?=`).join('\r\n ');
  return [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${title}`,
    `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    base64(body.replace(/\r?\n/g, '\r\n')).replace(/.{76}/g, '$&\r\n')
  ].join('\r\n');
}

async function request(url, token, payload, connecting = false) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), connecting ? 15000 : 45000);
  try {
    const response = await fetch(url, {
      method: payload ? 'POST' : 'GET',
      signal: controller.signal,
      headers: {
        Authorization: 'Bearer ' + token,
        ...(payload && { 'Content-Type': 'application/json' })
      },
      body: payload ? JSON.stringify(payload) : undefined,
      redirect: 'error', cache: 'no-store', credentials: 'omit'
    });
    return { status: response.status, ok: response.ok, data: await response.json() };
  } catch {
    if (!connecting) throw new Error(UNCERTAIN);
    throw new Error(url.startsWith(LOCAL_MAIL)
      ? '无法连接。请在这台电脑上启动发信助手，并允许浏览器访问本地网络。'
      : '无法获取 Gmail 地址。请检查网络和帐户权限。');
  } finally {
    clearTimeout(timer);
  }
}

let identityLibrary;
export function loadGoogleIdentity() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!identityLibrary) {
    identityLibrary = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const timeout = setTimeout(fail, 15000);
      function fail() {
        clearTimeout(timeout);
        script.remove();
        identityLibrary = null;
        reject(new Error('无法连接 Google。请检查网络，或选择其他发件方式。'));
      }
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = () => {
        if (!window.google?.accounts?.oauth2) return fail();
        clearTimeout(timeout);
        resolve();
      };
      script.onerror = fail;
      document.head.append(script);
    });
  }
  return identityLibrary;
}

// Invoke from a click, after loading the SDK, so the account chooser is not
// treated as an unsolicited popup. Signing in never triggers a send.
export async function connectGoogle(clientId) {
  if (!/^[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(clientId)) {
    throw new Error('请输入 Google 的 Web 应用客户端 ID。');
  }
  const auth = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('登录超时，请重新登录。')), 180000);
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'https://www.googleapis.com/auth/userinfo.email ' + GMAIL_SEND,
      include_granted_scopes: false,
      callback(response) {
        clearTimeout(timer);
        if (response.access_token && response.scope?.split(' ').includes(GMAIL_SEND)) resolve(response);
        else reject(new Error('未获得 Gmail 发信权限。请重新登录并授权。'));
      },
      error_callback(error) {
        clearTimeout(timer);
        reject(new Error(error.type === 'popup_closed' ? '已取消登录。' : '请允许浏览器打开 Google 登录窗口。'));
      }
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });
  const { ok, data } = await request('https://www.googleapis.com/oauth2/v2/userinfo', auth.access_token, null, true);
  if (!ok || !data.email || /[\s<>,]/.test(data.email)) throw new Error('无法确认发件地址。请允许 Google 分享邮箱地址。');
  return { token: auth.access_token, email: data.email, expires: Date.now() + Number(auth.expires_in) * 1000 };
}

export async function connectLocal(token) {
  if (!/^[\w-]{32}$/.test(token)) throw new Error('请输入发信助手显示的 32 位配对码。');
  const { ok, data } = await request(LOCAL_MAIL + '/account', token, {}, true);
  if (!ok || !data.email) throw new Error('配对失败。请使用当前发信助手显示的配对码。');
  return { token, email: data.email };
}

export async function sendMail(method, account, draft) {
  validateDraft(draft);
  const local = method === 'smtp';
  const { ok, status, data } = local
    ? await request(LOCAL_MAIL + '/send', account.token, draft)
    : await request('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', account.token, {
        raw: base64(mimeMessage({ ...draft, from: account.email }))
          .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
      });
  if (status === 401) {
    const error = new Error(local ? '配对码已失效。请重新配对。' : '登录已过期。请重新登录 Gmail。');
    error.expired = true;
    throw error;
  }
  if (ok && (local ? data?.accepted === true : Boolean(data?.id))) return;
  if (local && data?.error) throw new Error(data.error);
  if (status === 403) throw new Error('没有发信权限。请确认已启用 Gmail API 并授予发信权限。');
  if (status === 429) throw new Error('发送过于频繁。请稍后再试。');
  if (status >= 400 && status < 500) throw new Error('邮件未被接受。请检查收件人和邮件内容。');
  throw new Error(UNCERTAIN);
}
