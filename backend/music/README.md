# 液态玻璃导航的在线曲库

在液态玻璃导航里打开「完整桌面 → 音乐 → 在线找歌」。只发布 GitHub Pages 时，输入关键词或歌曲编号后会打开 QQ 音乐或酷狗音乐的官网。完成下方的一次性配置后，搜索结果和歌曲详情会直接出现在播放器内。

## 启用站内搜索

GitHub Pages 只提供静态文件。浏览器请求你自己的 Cloudflare Worker，Worker 在服务端向 [ChKSz](https://api.chksz.com/) 查询曲库。网页和 GitHub Actions 都不需要音乐密钥。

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

## 查歌与播放

- 选择平台后输入歌名或歌手。点击结果按序号查看详情，若排序发生变化，页面会按原歌曲编号重新查询。也可切换到「歌曲 MID」或「歌曲 ID」直接查询。
- 详情显示歌名、歌手、专辑、时长和平台返回的格式。「查询音质」默认选 FLAC 无损，也可以选择 320K 或 128K。这只影响曲库信息查询。点击「在 QQ 音乐打开」或「在酷狗音乐打开」前往官方页面。
- 「关联本地音频」可选择自己的音频文件，沿用曲库中的歌名、歌手和专辑，加入本地播放列表并开始播放。文件只在本页使用，刷新后需要重新选择。曲库接口不向浏览器返回音频直链、歌词或原始响应。

## 维护与验证

- 默认只允许 `https://hbljx.github.io`。使用自定义域名时，在 [wrangler.jsonc](./wrangler.jsonc) 的 `SITE` 中填写完整来源，多个来源用英文逗号分隔，不带路径和末尾斜杠。修改后重新发布 Worker。直接在地址栏打开接口会因缺少来源而返回 403。
- 来源检查不能替代用户身份验证。默认每个 Cloudflare 边缘节点对每个 IP 每分钟限约 30 次。若账户已使用相同的限流命名空间编号，请更换 `namespace_id`。如遇 429，请稍后再试。503 通常表示密钥或限流绑定缺失。502 时检查密钥是否过期及平台服务状态。不要记录包含上游参数的请求地址。
- 在项目根目录运行 `node tools/check-music-catalog.mjs` 和 `node tools/check-music-catalog-ui.mjs` 可用模拟数据验证 Worker 和播放器。运行 `npm run build` 与 `npm run check:dist` 验证 Pages 发布目录。
- 接口说明见 [QQ 音乐](https://api.chksz.com/docs/qq_music.html) 和 [酷狗音乐](https://api.chksz.com/docs/kugou_music.html)。
