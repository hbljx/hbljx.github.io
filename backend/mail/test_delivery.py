"""Offline checks. No SMTP server or mailbox is contacted."""
import http.client
import json
import smtplib
import ssl
import threading
import unittest
from unittest.mock import patch

import send


class MailTest(unittest.TestCase):
    def setUp(self):
        self.server = send.ThreadingHTTPServer((send.HOST, 0), send.Handler)
        self.server.sender = 'test@qq.com'
        self.server.password = 'fake'
        self.server.pairing_code = 'mock-key'
        self.thread = threading.Thread(target=self.server.serve_forever, args=(0.01,))
        self.thread.start()
        smtp_patch = patch.object(smtplib, 'SMTP_SSL')
        self.addCleanup(smtp_patch.stop)
        self.smtp = smtp_patch.start()
        self.draft = {'to': 'a+test@example.com', 'body': '早上好', 'subject': '行程 🏞️'}

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join()

    def post(self, path='/send', **headers):
        client = http.client.HTTPConnection(*self.server.server_address, timeout=2)
        options = {'Origin': 'https://hbljx.github.io', 'Content-Type': 'application/json',
                   'Host': '127.0.0.1:8681', 'Authorization': 'Bearer mock-key', **headers}
        client.request('POST', path, json.dumps(self.draft), options)
        res = client.getresponse()
        data = json.loads(res.read())
        client.close()
        return res.status, data

    def test_pairing(self):
        self.assertEqual(self.post('/account'), (200, {'email': 'test@qq.com'}))
        self.assertEqual(self.post(Authorization='Bearer invalid')[0], 401)
        self.assertEqual(self.post(Origin='https://untrusted.example')[0], 403)
        self.assertEqual(self.post(Host='untrusted.example')[0], 403)
        self.smtp.assert_not_called()

    def test_envelope(self):
        self.draft.update({'from': 'spoof@example.com', 'host': 'other.example.com'})
        self.assertEqual(self.post(), (200, {'accepted': True}))
        self.assertEqual(self.smtp.call_args.args, ('smtp.qq.com', 465))
        self.assertEqual(self.smtp.call_args.kwargs['context'].verify_mode, ssl.CERT_REQUIRED)
        self.smtp.return_value.login.assert_called_once_with('test@qq.com', 'fake')
        call = self.smtp.return_value.send_message.call_args
        self.assertEqual(call.kwargs, {'from_addr': 'test@qq.com', 'to_addrs': ['a+test@example.com']})
        message = call.args[0]
        self.assertEqual(message['From'], 'test@qq.com')
        self.assertIsNone(message['Cc'])
        self.assertEqual(message.get_content().strip(), self.draft['body'])
        self.assertEqual(message['Subject'], self.draft['subject'])

    def test_recipients_and_attachments(self):
        self.draft.update({'cc': 'other@demo.org', 'bcc': 'private@demo.org',
                           'html': '<b>Hi</b><img src="cid:pic">',
                           'files': [{'name': 'sample.txt', 'type': 'text/plain', 'data': 'YWJj'},
                                     {'name': 'pic.png', 'type': 'image/png', 'data': 'AA==', 'cid': 'pic'}]})
        self.assertEqual(self.post(), (200, {'accepted': True}))
        call = self.smtp.return_value.send_message.call_args
        self.assertEqual(call.kwargs['to_addrs'], ['a+test@example.com', 'other@demo.org', 'private@demo.org'])
        self.assertEqual(call.args[0]['Cc'], 'other@demo.org')
        self.assertIsNone(call.args[0]['Bcc'])
        self.assertEqual(call.args[0].get_content_type(), 'multipart/mixed')
        self.assertIn('Content-ID: <pic>', call.args[0].as_string())
        self.draft['cc'] = 'bad@example.com\r\nBcc: more@example.com'
        self.assertEqual(self.post()[0], 400)
        self.smtp.return_value.send_message.assert_called_once()

    def test_errors(self):
        transport = self.smtp.return_value
        transport.send_message.side_effect = smtplib.SMTPRecipientsRefused({})
        self.assertEqual(self.post()[0], 422)
        transport.login.side_effect = smtplib.SMTPAuthenticationError(535, b'private')
        status, data = self.post()
        self.assertEqual(status, 502)
        self.assertNotIn('private', str(data))
        self.draft.update({'to': 'a@example.org\r\nBcc: bad@example.org'})
        self.assertEqual(self.post()[0], 400)
        self.draft.update({'to': 'a@example.org', 'subject': 'hello\nBcc: bad@example.org'})
        self.assertEqual(self.post()[0], 400)
        transport.send_message.assert_called_once()


if __name__ == '__main__':
    unittest.main()
