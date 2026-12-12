# GitHub Pages 部署

站点通过 [Pages 工作流](../.github/workflows/pages.yml) 发布。仓库的 **Settings → Pages → Build and deployment → Source** 应选择 **GitHub Actions**。参见 [GitHub 发布源说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。

推送到 `main` 或从 Actions 在 `main` 上手动运行工作流时，先安装锁文件中的依赖，检查站点和插件副本，构建并检查 `dist/`，最后只上传该目录。无需提交 `dist/`。

## 本地验证

使用 Node.js 24 和 npm。在仓库根目录执行以下命令。

```sh
npm ci
npm run check:site
npm run build
npm run check:dist
```

`check:dist` 使用 Chrome、Edge 或 Playwright 的 Chromium。没有这些浏览器时，可以先运行 `npx playwright install chromium`。测试覆盖首页、项目子路径下的网址目录和 3D 启动，按浏览器请求的文件估算 gzip 体积。实际传输量取决于浏览器缓存和托管服务的压缩方式。

## 维护说明

- 修改首页源文件后，运行 `npm run build:home` 可刷新本地静态预览用的 CSS、JS 和入口引用。`npm run build` 会自动执行这一步。开发时继续使用 `npm run serve`。
- 生产构建按内容给 JS 分块命名，并为样式、导航数据、封面和图标生成版本参数。首页加载封面，3D 加载屏使用小尺寸预览。原图保留在仓库中。
- `work/` 和 `legacy/` 仅留在本地。忽略规则和停止跟踪不会清除旧提交。发布前请检查目录中没有需要保密的文件。
- 独立插件需要随包提供协议文件。修改共享实现后，在仓库根目录运行 `node tools/sync-protocol.mjs` 同步副本，构建时会自动检查一致性。
- GitHub Pages 管理响应头。使用 Netlify 或 Cloudflare Pages 时，可以把 [响应头模板](hosting/_headers) 复制到 `dist/_headers`。自托管时，`bash tools/build.sh` 可额外生成预压缩文件，`--deploy` 选项使用 `DEPLOY_TARGET` 和 rsync。
