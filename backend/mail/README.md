# 邮箱发信设置

打开“邮箱”，选择“写邮件”。每次可以给一位收件人发送一封纯文本邮件。只有发件服务器受理后，此浏览器才会在“已发送”中保存副本。收件箱与文件夹保存在本地，不会从邮箱服务商同步。发件服务器受理后仍可能退信，请在自己的邮箱查看结果。

## 直接使用 GitHub Pages

填写收件人、主题和正文，点按“打开邮箱”，在默认邮件 App 中核对并发送。已经在浏览器登录 Gmail 或 Outlook 的用户可在“发件方式”中选择相应网页版，网页会在新标签页中打开写信窗口。浏览器会记住上一次使用的快捷方式。

以上三种方式无需安装助手、设置服务器或填写密钥。浏览器无法读取外部邮箱的发送结果，所以不会在这里添加副本。网页版会在网址中传递正文，可能留下浏览历史。敏感内容请在邮箱内填写。部分客户端可能截断长文或在登录时丢失内容，原稿仍留在打开的写信窗口内，可点按“复制正文”等按钮。

以下两种方式可选，适用于需要在此窗口直接发送的用户。

## QQ 邮箱和网易 163 邮箱

1. 在 [QQ 邮箱](https://mail.qq.com/) 或 [163 邮箱](https://mail.163.com/) 的设置中开启 SMTP 服务，生成客户端授权码。
2. 在打开网页的同一台电脑上，从项目根目录运行 `python backend/mail/send.py`。需要 Python 3，无需安装额外依赖。
3. 在终端输入完整的 `@qq.com` 或 `@163.com` 邮箱地址和客户端授权码。发信助手会通过 TLS 连接对应的发件服务器并尝试登录。登录成功后，终端会显示 32 位配对码。
4. 在“写邮件”中选择“QQ / 163”，输入配对码并点按“配对”。核对发件地址和内容，点按“发送”。若浏览器询问是否允许访问本地网络，请确认正在使用自己信任的站点。
5. 用完后在终端按 Ctrl+C 关闭助手，配对码随即失效。网页上的“断开连接”仅移除当前窗口持有的配对码。

助手只监听 `127.0.0.1:8681`，使用固定的 `smtp.qq.com:465` 或 `smtp.163.com:465`。授权码只在本机助手进程中使用。请勿在网页中输入邮箱密码或授权码，也不要把配对码分享给他人。

默认接受来自 `https://hbljx.github.io`、本机 `http://localhost` 或 `http://127.0.0.1` 的请求。浏览器若限制网页访问回环地址，请在同一台电脑上启动并打开本项目的本地预览。请勿将助手发布到公网。

## Gmail

1. 在 [Google Cloud](https://console.cloud.google.com/apis/library/gmail.googleapis.com) 选择项目并启用 Gmail API。
2. [配置 OAuth 应用](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid?hl=zh-cn)，设置应用名称、受众和数据访问权限。若应用处于测试阶段，将登录邮箱加入测试用户。面向公众发布时请按 Google 的要求完成验证。
3. 在[客户端设置](https://console.cloud.google.com/auth/clients)中创建“Web 应用”。将写信窗口“如何设置 Gmail？”中显示的来源加入“已获授权的 JavaScript 来源”，包括协议、域名和端口，不含路径。
4. 站点维护者可将公开的 Web 客户端 ID 填入 `home.config.js` 的 `gmailClientId` 并重新构建。访客在“发件方式”中选“登录 Gmail”即可授权。留空时也可在页面填写自己的客户端 ID。请勿输入客户端密钥或 Google 密码。在 Google 的登录窗口中选择帐户，允许查看邮箱地址和发送邮件。
5. 核对发件地址后点按“发送”。本机仅保留公开的客户端 ID，访问令牌只在邮箱窗口中使用。令牌过期请重新登录。关闭窗口会清除本站的登录状态，若要撤销对应用的授权，可前往 [Google 帐户](https://myaccount.google.com/connections)。

网页按需加载 [Google Identity Services](https://developers.google.com/identity/oauth2/web/guides/use-token-model?hl=zh-cn)，使用 `userinfo.email` 和 `gmail.send`，通过 [Gmail API](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/send?hl=zh-cn) 发送。需要能访问 Google 服务，并允许登录弹窗。

## 发送失败时

请保留写信窗口，修正收件人、重新配对或重新授权后再试。若提示“无法确认发送结果”，邮件可能已经发出，请先核实。系统不会自动重发。

本地离线测试可运行 `python -B backend/mail/test_delivery.py` 和 `node --test backend/mail/test-client.mjs`，不需要真实帐户，也不会连接发件服务器。
