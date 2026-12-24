# 液璃导航壁纸与 GitHub Pages 发布

## 本地使用

在项目目录中双击 `tabos-nav/启动导航站.bat`。桌面默认使用风景壁纸。点击「壁纸」可切换至「美女自动壁纸」，也可设置仅打开时更换，或每 5、10、30 分钟更换。默认间隔为 10 分钟。右击桌面空白处，选择「换一张随机壁纸」即可立即更换。使用静态或自定义壁纸时，这个操作会切回自动风景壁纸。

项目在 `assets/wallpapers/` 中附带 6 张风景和 4 张人物壁纸。浏览器只从本站请求相应分类的图片，按随机顺序轮换。单次打开页面时，每类图库先轮完一遍再重新洗牌。新图加载失败时保留当前图片。

## 启用线上图库更新

GitHub Pages 提供静态文件。GitHub Actions 在发布时从两个私有地址取图，浏览器负责在发布后的图库中换图。无需单独部署 Worker。未设置密钥时可以使用随站图库。

1. 打开仓库的 **Settings → Secrets and variables → Actions**，在 **Secrets** 下点击 **New repository secret**，分别创建下表中的两个仓库密钥。可在本机 `backend/wallpaper/.dev.vars` 中找到对应值，复制等号后面的完整网址，不带变量名、引号和反斜杠。

   | 密钥名 | 填入的值 |
   | --- | --- |
   | `SCENERY_API_URL` | 风景横版壁纸的完整接口地址 |
   | `BEAUTY_API_URL` | 人物横版壁纸的完整接口地址，保留 `isNsfw=false` |

2. 在 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。确认仓库已允许工作流运行。
3. 通过平常使用的 Git 工具将本次修改推送到 `main`，包括 `.github/workflows/pages.yml`、图库、后端脚本及其依赖清单。不要提交 `.dev.vars`、`*.local.ps1`、`node_modules/` 或 `dist/`。不要把源地址写入网页、`home.config.js`、工作流文本、提交说明或公开日志。
4. 在 **Actions → Deploy GitHub Pages** 查看构建和部署结果。首次推送后若才设置密钥，可选择 **Run workflow** 并指定 `main` 重新发布。工作流也会在每天北京时间约 05:17 运行，GitHub 可能延迟执行。
5. 在站点首页网址后加上 `?style=liquid`，验证右键换图和两种分类。在开发者工具的网络面板中筛选 `wallpapers/`，应看到本站 WebP 图片请求。访客能保存这些公开图片，无法从这些请求中直接看到源接口。

## 维护与排查

- 查看 **Refresh the public gallery from private sources** 的输出。它仅报告分类和刷新数量，不打印源地址。新图只写入发布产物 `dist/assets/wallpapers/`，不会自动向仓库提交图片。
- 工作流会检查尺寸、去重、转为 WebP 并移除原图元数据。人物图还会在构建机运行 NSFWJS 检查，只采用模型以较高置信度判为普通内容的图片。自动筛选仍可能误判。只想用人工检查过的人物图时，可只设置风景密钥。
- 没有密钥、接口不可用、分类器加载失败或合格新图不足时，未更新的位置沿用随站图片。更新频率和图库容量可在 `home.config.js` 调整。调整容量时请补齐对应编号的默认图片。
- GitHub 可能暂停长期没有活动的公开仓库的定时任务。可在 Actions 中重新启用工作流并手动运行。

## 在本地验证发布包

在项目根目录用 Node.js 24 和 npm 执行以下命令。本地密钥文件只传给刷新脚本。若只验证随站图库，可略过第二行和第四行。

```powershell
npm ci
npm ci --prefix backend/wallpaper --ignore-scripts
npm run build
node --env-file=backend/wallpaper/.dev.vars backend/wallpaper/refresh.mjs
npm run check:dist
```

如需查看生成的图库，可在本机执行 `python -m http.server 8681 --bind 127.0.0.1 --directory dist`，打开 <http://127.0.0.1:8681/?style=liquid>。普通源码预览读取随站图片。再次执行 `npm run build` 会重建整个发布目录。

项目原有的 Cloudflare Worker 仍可选用。若需要每次直接从源站取图，请在 Worker 中设置同名密钥，部署后仅将公开的 Worker 基地址填入 `wallpaper.endpoint`。此方式不经过 GitHub Actions 的图片筛选。使用默认的 GitHub Pages 图库方案时请将该字段留空。
