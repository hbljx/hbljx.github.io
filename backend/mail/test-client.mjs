import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sendMail, systemMailUrl, webmailUrl, validateDraft } from '../../tabos-nav/src/apps/mailDelivery.js';

const account = { token: 'mock', email: 'sender@example.org' };
const draft = {
  to: 'a+test@example.org',
  subject: '这是一个可以正确折行的中文主题 📬',
  body: '第一行 & 100%\n下一行 🌏'
};

test('system handoff encodes every field, including query delimiters', () => {
  const url = new URL(systemMailUrl(draft));
  assert.equal(url.protocol, 'mailto:');
  assert.equal(decodeURIComponent(url.pathname), draft.to);
  assert.equal(url.searchParams.get('subject'), draft.subject);
  assert.equal(url.searchParams.get('body'), draft.body.replace('\n', '\r\n'));
  assert.doesNotThrow(() => validateDraft({ ...draft, to: 'a@example.com,b@example.com' }));
  assert.throws(() => validateDraft({ ...draft, cc: 'a@example.com,not-an-address' }));
  assert.throws(() => validateDraft({ ...draft, bcc: 'a@example.com\r\nCc: other@example.org' }));
  assert.throws(() => validateDraft({ ...draft, subject: 'hello\r\nBcc: other@example.com' }));
});

test('webmail handoff preserves the recipient and UTF-8 text', () => {
  for (const method of ['gmailWeb', 'outlook']) {
    const url = new URL(webmailUrl(method, draft));
    assert.equal(url.origin, method === 'outlook' ? 'https://outlook.live.com' : 'https://mail.google.com');
    assert.equal(url.searchParams.get('to'), draft.to);
    assert.equal(url.searchParams.get(method === 'outlook' ? 'subject' : 'su'), draft.subject);
    assert.equal(url.searchParams.get('body'), draft.body.replace('\n', '\r\n'));
  }
});

test('Gmail sends UTF-8 MIME directly to the authenticated mailbox', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: '123' }));
  await sendMail('gmail', account, draft);
  assert.equal(mock.mock.callCount(), 1);
  const [url, options] = mock.mock.calls[0].arguments;
  assert.equal(url, 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send');
  assert.equal(options.headers.Authorization, 'Bearer mock');
  assert.equal(options.redirect, 'error');
  const [headers, body] = Buffer.from(JSON.parse(options.body).raw, 'base64url').toString().split('\r\n\r\n');
  assert.ok(headers.includes('To: ' + draft.to));
  assert.ok(headers.includes('From: ' + account.email));
  const words = [...headers.matchAll(/=\?UTF-8\?B\?(.+?)\?=/g)];
  assert.ok(words.every(([word]) => word.length <= 75));
  assert.equal(words.map(([, word]) => Buffer.from(word, 'base64').toString()).join(''), draft.subject);
  assert.equal(Buffer.from(body, 'base64').toString(), draft.body.replace('\n', '\r\n'));
});

test('missing acknowledgement, expired login and network failure do not count as sent', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  await assert.rejects(sendMail('smtp', account, draft), /无法确认/);
  await assert.rejects(sendMail('gmail', account, draft), /无法确认/);
  mock.mock.mockImplementation(async () => Response.json({}, { status: 401 }));
  await assert.rejects(sendMail('gmail', account, draft), { expired: true });
  mock.mock.mockImplementation(async () => { throw new Error('offline'); });
  await assert.rejects(sendMail('smtp', account, draft), /无法确认/);
  assert.equal(mock.mock.callCount(), 4);
});

test('multi-recipient handoff and rich MIME with inline and normal attachments', async t => {
  const data = { ...draft, to: 'a@example.com;b@example.com', cc: 'cc@example.com', bcc: 'hidden@example.com',
    html: '<b>正文</b><img src="cid:test-1">',
    files: [{ name: '图片.png', cid: 'test-1', type: 'image/png', data: 'AA==' }, { name: 'note.txt', type: 'text/plain', data: 'Qm9keQ==' }] };
  const url = new URL(systemMailUrl(data));
  assert.equal(url.pathname, 'a@example.com,b@example.com');
  assert.equal(url.searchParams.get('cc'), data.cc);
  assert.equal(url.searchParams.get('bcc'), data.bcc);
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: '123' }));
  await sendMail('gmail', account, data);
  const mime = Buffer.from(JSON.parse(mock.mock.calls[0].arguments[1].body).raw, 'base64url').toString();
  for (const expected of ['Cc: cc@example.com', 'Bcc: hidden@example.com', 'multipart/mixed', 'multipart/related',
    'multipart/alternative', 'Content-ID: <test-1>', "filename*=UTF-8''note.txt", 'Qm9keQ==']) {
    assert(mime.includes(expected), expected);
  }
});
