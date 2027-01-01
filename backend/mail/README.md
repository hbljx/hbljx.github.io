# 邮箱发信设置

打开“邮箱”后，“本机记录”展示此浏览器中保存的草稿与已发送邮件。两封欢迎邮件在“使用示例”中单独展示，不计入未读。“邮箱入口与签名”可选择 QQ、网易 163、Gmail、Outlook 或自己的 HTTPS 入口，并设置默认入口和签名。只有发件服务器受理后，“已发送”才会保存副本。发件服务器仍有可能退信，请在自己的邮箱查看结果。

## 本机草稿与附件

在“写邮件”中输入联系人姓名可选择地址，也可以直接输入多个地址，用逗号或分号分隔。收件人、抄送和密送合计最多 100 位。工具栏提供粗体、斜体、文字颜色、插入图片、附件与文字模板。附件和图片合计最多 15 MB，邮箱服务商可能另有大小限制。

停止输入约一秒后，页面将草稿和附件写入此浏览器的 IndexedDB。关闭窗口或刷新后，选择“写邮件”会继续最近的草稿。选择“新建邮件”可保留旧稿并另起一封。“草稿箱”中可以打开其他草稿。为了在刷新时恢复尚未写完的草稿，当前标签页也会暂存一份待保存内容，完成写入后清除。大附件请等到显示“草稿已存”再刷新。签名和模板保存在浏览器本地。共用电脑时请留意本机数据并移除敏感内容。

## 直接使用 GitHub Pages

填写收件人、主题和正文，点按右上角的“打开系统邮件”或“去 Gmail 继续”等按钮，在默认邮件 App 中核对并发送。已经在浏览器登录 Gmail 或 Outlook 的用户可在“发件方式”中选择相应网页版，网页会在新标签页中打开写信窗口。浏览器会记住上一次使用的快捷方式。

以上三种方式无需安装助手、设置服务器或填写密钥。浏览器无法读取外部邮箱的发送结果，所以不会在这里添加副本。网页版会在网址中传递正文，可能留下浏览历史。敏感内容请在邮箱内填写。部分客户端可能截断长文或在登录时丢失内容，这些跳转只能带入地址、主题和纯文本，请在邮箱中重新添加图片和附件。原稿会保留在本机草稿箱，可点按“复制正文”等按钮。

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

## 可选的 Gmail 同步

在“Gmail 同步”中点按“授权并同步 Gmail”才会请求授权。该功能单独使用 [gmail.modify 权限](https://developers.google.com/workspace/gmail/api/auth/scopes)，用于读取邮件、附件以及更改星标、未读和已删除状态。请先在 Google Cloud 配置相应权限，面向公众使用前按 Google 的要求完成验证。只需要发信时仍可在写信窗口单独授权 gmail.send。

同步视图使用 [Gmail API 列出邮件](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/list)，每页 15 封，按需载入更多。打开邮箱窗口期间，在可见页面的 Gmail 收件箱首页每两分钟检查新邮件，也可选择“立即同步”。同步内容在内存中展示，关闭邮箱窗口或断开连接即清除。回复或转发会生成本机草稿，请检查所引用的正文、下载并重新添加需要转发的云端附件，核对发件帐户后再发送。

## 发送失败时

请保留写信窗口，修正收件人、重新配对或重新授权后再试。若提示“无法确认发送结果”，邮件可能已经发出，请先核实。系统不会自动重发。

本地离线测试可运行 `python -B backend/mail/test_delivery.py` 和 `node --test backend/mail/test-client.mjs`，不需要真实帐户，也不会连接发件服务器。
