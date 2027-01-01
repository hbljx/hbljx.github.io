"""Personal SMTP companion. Only the local terminal ever takes an app password."""
from contextlib import closing
from email.message import EmailMessage
from email.utils import formatdate, getaddresses, make_msgid
from getpass import getpass
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import base64
import json
import re
import secrets
import smtplib
import ssl

HOST, PORT = '127.0.0.1', 8681
PROVIDERS = {'qq.com': 'smtp.qq.com', '163.com': 'smtp.163.com'}
ADDRESS = re.compile(r"[a-zA-Z0-9!#$%&'*+/=?^_`{|}~.-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")
ORIGIN = re.compile(r'https://hbljx\.github\.io|http://(?:localhost|127\.0\.0\.1)(?::\d{1,5})?')


def valid_address(address):
    return (len(address) <= 254 and ADDRESS.fullmatch(address)
            and not re.search(r'(^\.|\.\.|\.@|@[-.]|-(?:\.|$)|\.-)', address))


def make_message(sender, draft):
    if not isinstance(draft, dict) or not all(isinstance(draft.get(k), str) for k in ('to', 'subject', 'body')):
        raise ValueError()
    subject = draft['subject']
    groups = {}
    for field in ('To', 'Cc', 'Bcc'):
        text = draft.get(field.lower(), '')
        if not isinstance(text, str) or re.search(r'[\x00-\x1f\x7f]', text):
            raise ValueError()
        group = [a.strip() for a in re.split('[,，;；]', text) if a.strip()]
        if not all(valid_address(a) for a in group):
            raise ValueError()
        if group:
            groups[field] = group
    if not groups.get('To') or sum(map(len, groups.values())) > 100:
        raise ValueError()
    if not subject.strip() or len(subject) > 200 or re.search(r'[\x00-\x1f\x7f]', subject):
        raise ValueError()
    mail = EmailMessage()
    mail['From'] = sender
    for field, values in groups.items():
        mail[field] = ', '.join(values)
    mail['Subject'] = subject
    mail['Date'] = formatdate(localtime=True)
    mail['Message-ID'] = make_msgid(domain=sender.split('@')[1])
    mail.set_content(draft['body'], charset='utf-8', cte='base64')
    html = draft.get('html', '')
    files = draft.get('files', [])
    if not isinstance(html, str) or not isinstance(files, list):
        raise ValueError()
    if html:
        mail.add_alternative(html, subtype='html', charset='utf-8', cte='base64')
        rich = mail.get_payload()[-1]
    for part in files:
        if not isinstance(part, dict) or not all(isinstance(part.get(k), str) for k in ('name', 'type', 'data')):
            raise ValueError()
        name, kind, cid = part['name'], part['type'], part.get('cid', '')
        if (not name or re.search(r'[\x00-\x1f\x7f]', name)
                or not re.fullmatch(r'[a-zA-Z0-9.+_-]+/[a-zA-Z0-9.+_-]+', kind)
                or not isinstance(cid, str) or (cid and not re.fullmatch('[a-zA-Z0-9.-]+', cid))):
            raise ValueError()
        data = base64.b64decode(part['data'], validate=True)
        major, sub = kind.split('/')
        if cid and html:
            rich.add_related(data, maintype=major, subtype=sub, cid=f'<{cid}>',
                             filename=name, disposition='inline')
        else:
            mail.add_attachment(data, maintype=major, subtype=sub, filename=name)
    return mail


def deliver(sender, password, message=None):
    # Restrict destination, port, envelope sender and recipient count. The
    # browser cannot select an SMTP host, override From or send extra headers.
    host = PROVIDERS[sender.split('@')[1]]
    with closing(smtplib.SMTP_SSL(host, 465, timeout=12, context=ssl.create_default_context())) as smtp:
        smtp.login(sender, password)
        if message:
            headers = [str(message[k]) for k in ('To', 'Cc', 'Bcc') if k in message]
            targets = [addr for _, addr in getaddresses(headers)]
            if 'Bcc' in message:
                del message['Bcc']
            refused = smtp.send_message(message, from_addr=sender, to_addrs=targets)
            if isinstance(refused, dict) and refused:
                return len(refused)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def allowed(self):
        return (self.headers.get('Host') == f'{HOST}:{PORT}' and
                ORIGIN.fullmatch(self.headers.get('Origin', '')) and
                self.path in ('/account', '/send'))

    def reply(self, status, **payload):
        data = json.dumps(payload).encode('utf-8')
        self.send_response(status)
        if self.allowed():
            self.send_header('Access-Control-Allow-Origin', self.headers['Origin'])
            self.send_header('Access-Control-Allow-Headers', 'Authorization, Content-Type')
            self.send_header('Access-Control-Allow-Methods', 'POST')
            self.send_header('Access-Control-Allow-Private-Network', 'true')
            self.send_header('Vary', 'Origin')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        self.reply(200 if self.allowed() else 403)

    def do_POST(self):
        if not self.allowed():
            return self.reply(403)
        auth = self.headers.get('Authorization', '')
        if not auth.isascii() or not secrets.compare_digest(auth, 'Bearer ' + self.server.pairing_code):
            return self.reply(401)
        if self.path == '/account':
            return self.reply(200, email=self.server.sender)
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if self.headers.get_content_type() != 'application/json' or not 0 < size <= 24 * 1024 * 1024:
                return self.reply(413, error='请将邮件缩短至 24 MB 以内。')
            message = make_message(self.server.sender, json.loads(self.rfile.read(size)))
        except (ValueError, RecursionError):
            return self.reply(400, error='请检查收件人、主题和正文。')
        try:
            refused = deliver(self.server.sender, self.server.password, message)
            if refused:
                return self.reply(422, error=f'部分邮件已发出，有 {refused} 个地址被拒绝，请先核对再决定是否重发。')
        except smtplib.SMTPAuthenticationError:
            return self.reply(502, error='邮箱授权失败。请更新授权码并重新启动发信助手。')
        except smtplib.SMTPRecipientsRefused:
            return self.reply(422, error='发件服务器拒绝了收件人地址。')
        except smtplib.SMTPResponseException:
            return self.reply(502, error='发件服务器拒绝了邮件。请检查帐户和邮件内容。')
        except OSError:
            return self.reply(502, error='无法确认发送结果。请先检查发件邮箱，再决定是否重试。')
        self.reply(200, accepted=True)


def main():
    try:
        server = ThreadingHTTPServer((HOST, PORT), Handler)
    except OSError:
        raise SystemExit(f'本机端口 {PORT} 已占用。请先关闭其他发信助手。')
    with server:
        sender = input('发件邮箱（@qq.com 或 @163.com）  ').strip().lower()
        if not valid_address(sender) or sender.split('@')[1] not in PROVIDERS:
            raise SystemExit('请输入有效的 QQ 或 163 邮箱地址。')
        password = getpass('SMTP 授权码（输入时不显示）  ').strip()
        if not password or not password.isascii():
            raise SystemExit('请在邮箱设置中生成 SMTP 授权码。')
        try:
            deliver(sender, password)
        except smtplib.SMTPAuthenticationError:
            raise SystemExit('登录失败。请检查邮箱地址、SMTP 设置和授权码。')
        except OSError:
            raise SystemExit('无法登录发件服务器。请检查网络和邮箱设置。')
        server.sender, server.password = sender, password
        server.pairing_code = secrets.token_urlsafe(24)
        print('在“邮箱 → 写邮件 → QQ / 163”中粘贴此配对码。请勿分享。')
        print(server.pairing_code, flush=True)
        print('发信助手已启动。按 Ctrl+C 退出并使配对码失效。')
        server.serve_forever()


if __name__ == '__main__':
    try:
        main()
    except KeyboardInterrupt:
        pass
