# 在线找歌与播放

## GitHub Pages 个人密钥模式

默认配置 `music.endpoint` 为空。网页从浏览器直接向 [ChKSz](https://api.chksz.com/) 发起 HTTPS 请求，无需部署后端或给 GitHub Actions 设置音乐密钥。

1. 在[液璃桌面](https://hbljx.github.io/?style=liquid)打开「音乐 → 在线找歌」，或在[像素导航](https://hbljx.github.io/?style=craft)的唱片机中打开「找歌」。
2. 选择「网易云音乐」「QQ 音乐」或「酷狗音乐」，在「设置 ChKSz 密钥」中输入自己的 API Key 并保存。两套界面在同一网站和同一浏览器配置下共用这份设置。其他访客使用自己的 Key。
3. 输入歌名或歌手搜索。只播放有权使用的音频。标为受限的曲目请前往平台，液璃桌面还可以在详情中关联本地音频。
4. 要更换或删除密钥，展开「个人密钥已保存」，重新填写或点击「清除」。

密钥保存在本站的 `localStorage` 中。本站同源脚本和能访问该浏览器配置的人都可能读取它。ChKSz 要求在查询参数中传递密钥，浏览器开发者工具也能看到请求。请勿在公共设备上保存，不要分享请求地址、网络日志或密钥。若密钥泄漏，请在服务商处撤销并更换。清除网站数据、更换设备或更换域名后需要重新设置。

### 液璃桌面的其他功能

- 切换查询方式可按歌曲 ID 或 QQ 音乐 MID 查找。网易云和 QQ 音乐支持按歌单 ID 分页，QQ 还接受 y.qq.com 歌单链接。每页按服务端的下一页位置加载，某页没有可用歌曲时仍可继续。
- 播放音质默认 320K。可按需切换音质，实际格式和可播放性取决于平台、曲目和浏览器。已选曲目的歌曲信息可在刷新后恢复，签名音频地址和服务端返回的歌词不写入资料库。
- 优先使用歌曲返回的同步歌词。网易云和 QQ 音乐的「完整歌词 → 获取同步歌词」会单独查询歌词，按 YRC、QRC、LRC 顺序识别时间戳。自己导入的歌词优先保留。
- 搜索、歌曲解析、读取一页歌单、单独获取歌词都会调用服务。授权失败、限流或服务异常时不会自动重试，具体额度和恢复时间以服务商为准。

### 本地验证

在项目根目录运行以下命令。接口和播放测试使用模拟数据、静音音频和本地资源。

```sh
node tools/check-music-chksz.mjs
node tools/check-music-timed-lyrics.mjs
node tools/check-music-chksz-ui.mjs
node tools/check-music-catalog.mjs
node tools/check-music-catalog-ui.mjs
npm run build
npm run check:dist
```

## 免费在线曲库

液璃桌面的「在线找歌」默认选中 QQ 音乐。切换到 Audius 后，可通过 [Audius 公开 API](https://docs.audius.co/api/) 搜索和播放，无需密钥或额外部署 Worker。

- 在液璃桌面打开「音乐 → 在线找歌 → Audius」，输入歌名、音乐人或风格，也可以点击「钢琴」「Jazz」等建议词。点选搜索结果即可播放，再点一次可暂停或继续。已选歌曲会加入「全部歌曲」。
- 在像素导航中点开音乐图标，展开歌单，点击「找歌」。点选歌曲即可加入当前歌单并播放。
- 搜索仅获取歌曲信息和封面。播放器只列出 Audius 允许公开串流的曲目，使用官方播放地址，曲目随平台、区域和网络状况而变化。歌曲上的艺人信息由上传者提供。像素导航中的在线歌单仅在当前页面内保留。
- 两套界面共用 [music-audius.js](../../navigation/music-audius.js)。若接口限流，请稍后再试。曲库中未必有中文热门歌曲的原版，试试更多关键词或其他平台。

## 可选的旧版曲库代理

只有需要保留旧版 QQ 音乐和酷狗音乐元数据查询时，才需要以下 Cloudflare Worker。它不会收到浏览器中保存的个人密钥。未配置代理也未保存个人密钥时，液璃桌面会提供官网搜索。

1. **更换密钥。** 在 ChKSz 控制台撤销聊天中发过的旧密钥并生成新密钥。不要将新密钥粘贴到聊天、代码、命令行参数或公开日志中。
2. **发布 Worker。** 将本次代码更新推送到自己的 GitHub 仓库。打开 [Cloudflare 控制台](https://dash.cloudflare.com/)，在「Workers & Pages」创建 Worker，选择从 Git 仓库导入，授权该仓库。项目名用 `li-music-catalog`，根目录选 `backend/music`，构建命令留空，部署命令用 `npx wrangler deploy`。确认使用本目录的 `wrangler.jsonc`，它会同时配置来源和限流。首次部署完成后记下公开的 `https://…workers.dev` 地址。
3. **只在 Cloudflare 保存新密钥。** 打开该 Worker 的「Settings → Variables and Secrets → Add」，类型选 **Secret**，名称填 `MUSIC_API_KEY`，值填新密钥，保存并部署。不要放在构建变量或明文变量里。
4. **填入公开地址。** 在仓库根目录的 [home.config.js](../../home.config.js) 中填写 `music.endpoint`，如下面一行。替换示例域名，只填写自己的 Worker 地址，不带接口路径、查询参数或密钥。

   ```js
   music: {endpoint:'https://li-music-catalog.example.workers.dev'},
   ```

5. **更新 Pages。** 将配置提交并推送到 `main`，等待 GitHub Actions 中的「Deploy GitHub Pages」成功。打开 [液态玻璃导航](https://hbljx.github.io/?style=liquid)，在「在线找歌」分别搜索两个平台。浏览器网络面板应只显示发往 Worker 的曲库查询，参数中没有 `apikey`。把 `music.endpoint` 改回空字符串并重新发布就能恢复官网跳转模式。

若不想连接 Git 仓库，可以在已安装 Node.js 和 npm 的电脑上用以下命令替代第 2、3 步。在最后一条命令的隐藏输入提示中粘贴新密钥。以后改了 Worker 源码需重新运行部署命令。

```powershell
Set-Location D:\hbljx.github.io\backend\music
npx wrangler@4 login
npx wrangler@4 deploy
npx wrangler@4 secret put MUSIC_API_KEY
```

### 查询详情与关联本地音频

- 选择平台后输入歌名或歌手。点击结果按序号查看详情，若排序发生变化，页面会按原歌曲编号重新查询。也可切换到「歌曲 MID」或「歌曲 ID」直接查询。
- 详情显示歌名、歌手、专辑、时长和平台返回的格式。「查询音质」默认选 FLAC 无损，也可以选择 320K 或 128K。这只影响曲库信息查询。点击「在 QQ 音乐打开」或「在酷狗音乐打开」前往官方页面。
- 「关联本地音频」可选择自己的音频文件，沿用曲库中的歌名、歌手和专辑，加入本地播放列表并开始播放。可在本地歌曲菜单中选择保存到浏览器。曲库接口不向浏览器返回音频直链、歌词或原始响应。

### 代理维护与验证

- 默认只允许 `https://hbljx.github.io`。使用自定义域名时，在 [wrangler.jsonc](./wrangler.jsonc) 的 `SITE` 中填写完整来源，多个来源用英文逗号分隔，不带路径和末尾斜杠。修改后重新发布 Worker。直接在地址栏打开接口会因缺少来源而返回 403。
- 来源检查不能替代用户身份验证。默认每个 Cloudflare 边缘节点对每个 IP 每分钟限约 30 次。若账户已使用相同的限流命名空间编号，请更换 `namespace_id`。如遇 429，请稍后再试。503 通常表示密钥或限流绑定缺失。502 时检查密钥是否过期及平台服务状态。不要记录包含上游参数的请求地址。
- 在项目根目录运行 `node tools/check-music-catalog.mjs` 和 `node tools/check-music-catalog-ui.mjs` 可用模拟数据验证 Worker 和搜索界面。运行 `npm run build` 与 `npm run check:dist` 验证 Pages 发布目录。
- 构建后运行 `npm run serve`，将本地预览地址加上 `dist/`，例如 `node tools/check-music-online.mjs http://127.0.0.1:8365/dist/`。测试会在手机和桌面尺寸下用模拟搜索结果和静音 WAV 检查两套播放器的播放、切歌和去重行为。
- 接口说明见 [QQ 音乐](https://api.chksz.com/docs/qq_music.html) 和 [酷狗音乐](https://api.chksz.com/docs/kugou_music.html)。
