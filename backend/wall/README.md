# 第五屏留言墙

静态站点默认只在访客的当前浏览器保存留言。启用公开墙后，本机历史不会自动上传。访客在「公开留言」状态下新发的文字和表情会立即公开，最多保留最近 50 条。记录包含随机编号、内容和时间。请勿在公开墙填写私人信息。

## 启用公开留言

1. 在 `backend/wall/wrangler.jsonc` 的 `SITE` 中填写允许访问的站点来源，默认是 `https://hbljx.github.io`。多个来源以逗号分隔，保留协议和端口，省略路径及结尾斜线。
2. 在此目录使用站长的 Cloudflare 账号执行 `npx wrangler deploy`。配置文件包含 SQLite Durable Object 的首次迁移和发布频率限制。需要管理留言时，运行 `npx wrangler secret put ADMIN_TOKEN` 设置专用管理令牌。令牌只保存在服务端。
3. 在仓库根目录的 `home.config.js` 中，把 `wallEndpoint` 改为部署地址加 `/messages`，例如 `https://li-message-wall.example.workers.dev/messages`。用原有方式重新构建并发布站点。
4. 打开第五屏确认显示「公开留言」。可以用另一个浏览器刷新留言墙，验证可见性。将 `wallEndpoint` 恢复为空并重新构建后，前端恢复仅本机模式。已发布的数据仍保留在原服务。

## 删除不适宜的留言

以下 PowerShell 命令使用站长本地设置的环境变量。先查看编号，再指定要删除的单条留言。不要把管理令牌写入仓库或网页。

```powershell
# WALL_URL 为完整的 /messages 地址，ADMIN_TOKEN 为上面设置的管理令牌
(Invoke-RestMethod -Uri $env:WALL_URL -Headers @{ Origin = 'https://hbljx.github.io' }).messages
$id = Read-Host '要删除的留言编号'
Invoke-RestMethod -Method Delete -Uri "$($env:WALL_URL)?id=$id" -Headers @{ Authorization = "Bearer $env:ADMIN_TOKEN" }
```

## 本地检查

在仓库根目录使用 Node.js 24 运行 `npm run check:contact`。测试通过 Playwright 和内存 SQLite 执行本站页面与 Worker 代码，模拟两位访客、表情和失败重试，检查二维码、名片下载与三种风格入口。不会向线上留言墙或邮箱发送内容。
