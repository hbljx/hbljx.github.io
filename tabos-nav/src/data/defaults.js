/* Mac OS desktop defaults, wallpapers and local apps. */

function toSvgDataUri(svg) {
  return (
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(svg.trim())
      .replace(/'/g, '%27')
      .replace(/\(/g, '%28')
      .replace(/\)/g, '%29')
  );
}

function lazySvgWallpaper(svg) {
  let cached = '';
  return () => cached || (cached = toSvgDataUri(svg));
}
const VINTAGE_POSTER_SVG = lazySvgWallpaper(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
  <defs>
    <radialGradient id="vp-bg" cx="50%" cy="42%" r="72%">
      <stop offset="0%" stop-color="#ded1b8"/>
      <stop offset="55%" stop-color="#cbbba0"/>
      <stop offset="100%" stop-color="#b4a285"/>
    </radialGradient>
    <linearGradient id="vp-red" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#be1919"/>
      <stop offset="100%" stop-color="#981111"/>
    </linearGradient>
    <pattern id="vp-dots" width="8" height="8" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="0.85" fill="rgba(75,58,38,0.12)"/>
      <circle cx="6" cy="6" r="0.7" fill="rgba(255,250,238,0.16)"/>
    </pattern>
  </defs>
  <rect width="1920" height="1080" fill="url(#vp-bg)"/>
  <rect width="1920" height="1080" fill="url(#vp-dots)"/>
  <!-- Subtle Ink Mountain & Architecture Silhouette -->
  <path d="M720,420 Q850,220 965,165 Q1090,220 1160,420 Z" fill="rgba(34,30,28,0.13)"/>
  <text x="960" y="635" text-anchor="middle" fill="rgba(148,27,22,0.72)" font-family="'STKaiti','KaiTi','Songti SC',serif" font-size="86" font-weight="700" letter-spacing="18">廣闊天地 · 大有作為</text>
  <text x="960" y="775" text-anchor="middle" fill="rgba(120,38,28,0.55)" font-family="Georgia,serif" font-size="28" font-weight="700" letter-spacing="3">THE WORLD IS VAST; THERE IS MUCH TO BE ACHIEVED.</text>
  <!-- Festive Architectural Pavilion & Crimson Banner Wave at Bottom -->
  <g stroke="#b91c1c" stroke-width="3" fill="none" opacity="0.86">
    <path d="M80,910 L360,825 L660,895"/>
    <path d="M120,928 L360,852 L630,915"/>
    <line x1="210" y1="885" x2="210" y2="965"/><line x1="285" y1="870" x2="285" y2="965"/>
    <line x1="360" y1="858" x2="360" y2="965"/><line x1="435" y1="870" x2="435" y2="965"/>
    <line x1="510" y1="885" x2="510" y2="965"/>
  </g>
  <path d="M0,995 Q360,885 780,975 T1520,925 Q1740,895 1920,945 L1920,1080 L0,1080 Z" fill="url(#vp-red)"/>
  <!-- Golden Five-Pointed Stars -->
  <polygon points="1350,915 1373,982 1444,982 1387,1022 1408,1080 1350,1044 1292,1080 1313,1022 1256,982 1327,982" fill="#eab308" opacity="0.92"/>
  <polygon points="1535,965 1545,992 1574,992 1551,1008 1560,1035 1535,1018 1510,1035 1519,1008 1496,992 1525,992" fill="#eab308" opacity="0.88"/>
  <polygon points="1630,905 1639,930 1666,930 1645,945 1653,970 1630,955 1607,970 1615,945 1594,930 1621,930" fill="#eab308" opacity="0.88"/>
</svg>`);

const SEQUOIA_SUNRISE_SVG = lazySvgWallpaper(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="sq-sky" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#172554"/>
      <stop offset="38%" stop-color="#1d4ed8"/>
      <stop offset="72%" stop-color="#fb923c"/>
      <stop offset="100%" stop-color="#fde047"/>
    </linearGradient>
  </defs>
  <rect width="1920" height="1080" fill="url(#sq-sky)"/>
  <circle cx="1360" cy="430" r="240" fill="#fef08a" opacity="0.32"/>
  <path d="M0,690 Q480,520 960,650 T1920,580 L1920,1080 L0,1080 Z" fill="#1e3a8a" opacity="0.72"/>
  <path d="M0,810 Q540,680 1120,790 T1920,730 L1920,1080 L0,1080 Z" fill="#0f172a" opacity="0.88"/>
</svg>`);

const SONOMA_HORIZON_SVG = lazySvgWallpaper(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="sn-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0284c7"/>
      <stop offset="48%" stop-color="#38bdf8"/>
      <stop offset="78%" stop-color="#fed7aa"/>
      <stop offset="100%" stop-color="#fb923c"/>
    </linearGradient>
  </defs>
  <rect width="1920" height="1080" fill="url(#sn-sky)"/>
  <path d="M0,620 C420,510 780,730 1240,600 C1540,515 1740,570 1920,540 L1920,1080 L0,1080 Z" fill="#0d9488" opacity="0.75"/>
  <path d="M0,730 C520,640 940,830 1440,700 C1660,645 1810,690 1920,670 L1920,1080 L0,1080 Z" fill="#115e59" opacity="0.88"/>
  <path d="M0,850 C480,780 1080,920 1920,810 L1920,1080 L0,1080 Z" fill="#042f2e"/>
</svg>`);

const IOS26_LIQUID_SVG = lazySvgWallpaper(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
  <defs>
    <radialGradient id="lq-1" cx="25%" cy="30%" r="60%">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="55%" stop-color="#6366f1"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </radialGradient>
    <radialGradient id="lq-2" cx="78%" cy="68%" r="52%">
      <stop offset="0%" stop-color="#ec4899"/>
      <stop offset="55%" stop-color="#8b5cf6"/>
      <stop offset="100%" stop-color="rgba(15,23,42,0)"/>
    </radialGradient>
  </defs>
  <rect width="1920" height="1080" fill="url(#lq-1)"/>
  <rect width="1920" height="1080" fill="url(#lq-2)"/>
  <ellipse cx="960" cy="520" rx="640" ry="290" transform="rotate(-14 960 520)" fill="rgba(255,255,255,0.1)"/>
</svg>`);

const SHANSHUI_INK_SVG = lazySvgWallpaper(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="ss-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#e7e5df"/>
      <stop offset="100%" stop-color="#cfc9bc"/>
    </linearGradient>
  </defs>
  <rect width="1920" height="1080" fill="url(#ss-bg)"/>
  <circle cx="1420" cy="250" r="88" fill="#dc2626" opacity="0.78"/>
  <path d="M0,640 L280,450 L540,590 L890,370 L1240,570 L1560,410 L1920,610 L1920,1080 L0,1080 Z" fill="rgba(51,65,85,0.25)"/>
  <path d="M0,760 L380,580 L740,730 L1140,540 L1510,720 L1920,590 L1920,1080 L0,1080 Z" fill="rgba(30,41,59,0.48)"/>
  <path d="M0,890 Q520,780 1040,870 T1920,830 L1920,1080 L0,1080 Z" fill="#1e293b"/>
</svg>`);

const TITANIUM_DARK_SVG = lazySvgWallpaper(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
  <defs>
    <radialGradient id="td-1" cx="50%" cy="20%" r="80%">
      <stop offset="0%" stop-color="#334155"/>
      <stop offset="55%" stop-color="#1e293b"/>
      <stop offset="100%" stop-color="#090d16"/>
    </radialGradient>
  </defs>
  <rect width="1920" height="1080" fill="url(#td-1)"/>
  <circle cx="420" cy="820" r="420" fill="#0ea5e9" opacity="0.14"/>
  <circle cx="1520" cy="260" r="380" fill="#8b5cf6" opacity="0.15"/>
</svg>`);

const ROSE_AURORA_SVG = lazySvgWallpaper(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
  <defs>
    <radialGradient id="ra-1" cx="28%" cy="28%" r="65%">
      <stop offset="0%" stop-color="#f472b6"/>
      <stop offset="52%" stop-color="#fb7185"/>
      <stop offset="100%" stop-color="#1e1b4b"/>
    </radialGradient>
    <radialGradient id="ra-2" cx="78%" cy="70%" r="58%">
      <stop offset="0%" stop-color="#fdba74"/>
      <stop offset="55%" stop-color="#c084fc"/>
      <stop offset="100%" stop-color="rgba(30,27,75,0)"/>
    </radialGradient>
  </defs>
  <rect width="1920" height="1080" fill="url(#ra-1)"/>
  <rect width="1920" height="1080" fill="url(#ra-2)"/>
  <circle cx="1420" cy="310" r="240" fill="rgba(255,255,255,0.14)"/>
  <path d="M0,760 C460,650 980,860 1480,720 C1680,665 1820,700 1920,680 L1920,1080 L0,1080 Z" fill="rgba(15,23,42,0.52)"/>
</svg>`);

export const PRESET_WALLPAPERS = [
  {
    id: 'auto-scenery',
    title: '风景自动壁纸 · 默认',
    category: '风景',
    type: 'auto-api',
    feedKey: 'scenery',
    get url() { return SONOMA_HORIZON_SVG(); },
    get fallbackUrl() { return SONOMA_HORIZON_SVG(); }
  },
  {
    id: 'auto-beauty',
    title: '美女自动壁纸',
    category: '美女',
    type: 'auto-api',
    feedKey: 'beauty',
    get url() { return ROSE_AURORA_SVG(); },
    get fallbackUrl() { return ROSE_AURORA_SVG(); }
  },
  {
    id: 'vintage-poster',
    title: '原版复古画报',
    category: '风景',
    type: 'static',
    url: 'https://ios.25pan.com/wallpaper/MacOSBright%20Mode%20-%20Mint%20Green.png',
    get fallbackUrl() { return VINTAGE_POSTER_SVG(); }
  },
  { id: 'macos-sequoia', title: '红杉晨曦', category: '风景', type: 'static', get url() { return SEQUOIA_SUNRISE_SVG(); } },
  { id: 'macos-sonoma', title: '索诺玛海岸', category: '风景', type: 'static', get url() { return SONOMA_HORIZON_SVG(); } },
  { id: 'ios26-liquid', title: '液态流光', category: '分区', type: 'static', get url() { return IOS26_LIQUID_SVG(); } },
  { id: 'ink-shanshui', title: '东方水墨丹青', category: '风景', type: 'static', get url() { return SHANSHUI_INK_SVG(); } },
  { id: 'titanium-dark', title: '暗夜钛金深空', category: '分区', type: 'static', get url() { return TITANIUM_DARK_SVG(); } },
  { id: 'dyn-aurora', title: '极光流体 (动态)', category: '双屏', type: 'dynamic', dynamicMode: 'aurora', get url() { return IOS26_LIQUID_SVG(); } },
  { id: 'dyn-starfield', title: '星际银河 (动态)', category: '游戏', type: 'dynamic', dynamicMode: 'stars', get url() { return TITANIUM_DARK_SVG(); } },
  { id: 'unsplash-mountain', title: '阿尔卑斯雪峰', category: '风景', type: 'static', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1920&q=80' },
  { id: 'unsplash-sakura', title: '春日樱花街景', category: '动漫', type: 'static', url: 'https://images.unsplash.com/photo-1522383225653-ed111181a951?auto=format&fit=crop&w=1920&q=80' },
  { id: 'unsplash-cat', title: '暖阳橘猫萌宠', category: '萌宠', type: 'static', url: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=1920&q=80' },
  { id: 'unsplash-cyber', title: '霓虹赛博之夜', category: '游戏', type: 'static', url: 'https://images.unsplash.com/photo-1515630278258-407f66498911?auto=format&fit=crop&w=1920&q=80' }
];

// Order also drives wheel navigation. Keep full titles and compact phone labels together.
export const DIRECTORY_WORKSPACES = {
  ai: {
    name: 'AI 工具', tab: 'AI', symbol: 'sparkles',
    sections: { chat: 'AI 对话', generation: '图像与视频生成', api: 'API 与开放平台', voice: '语音工具' }
  },
  office: {
    name: '办公协作', tab: '办公', symbol: 'briefcase',
    sections: { documents: '办公工具', slides: 'PPT 模板', mail: '电子邮箱' }
  },
  design: {
    name: '设计素材', tab: '设计', symbol: 'brush',
    sections: { canvas: '在线设计', images: '图片素材', publishing: '公众号排版', icons: '字体与图标', wallpaper: '桌面壁纸' }
  },
  dev: {
    name: '开发社区', tab: '开发', symbol: 'code',
    sections: { coding: '编程开发', forums: '技术社区' }
  },
  software: {
    name: '软件网络', tab: '软件', symbol: 'display',
    sections: { downloads: '软件下载', systems: '系统工具', news: '软件资讯', network: '网络与代理' }
  },
  media: {
    name: '阅读影音', tab: '文娱', symbol: 'play',
    sections: { library: '图书文献', courses: '在线课程', music: '音乐工具', video: '在线影视' }
  },
  personal: {
    name: '生活理财', tab: '生活', symbol: 'chart',
    sections: { funds: '基金申购', markets: '金融行情', daily: '日常服务' }
  },
  community: {
    name: '公益慈善', tab: '公益', symbol: 'heart',
    sections: { social: '社工服务', charity: '公益平台' }
  }
};

export const DEFAULT_PAGES = [
  {
    id: 'home',
    name: '首页',
    items: [
      { id: 'w-music', title: '音乐', kind: 'widget', widgetType: 'music', appId: 'music', w: 4, h: 2, iconKey: 'music' },
      { id: 'w-weather', title: '天气', kind: 'widget', widgetType: 'weather', appId: 'weather', w: 4, h: 2, iconKey: 'weather' },
      { id: 'w-clock', title: '时钟', kind: 'widget', widgetType: 'clock', appId: 'clock', w: 2, h: 2, iconKey: 'clock' },
      { id: 'w-notes', title: '备忘录', kind: 'widget', widgetType: 'notes', appId: 'notes', w: 2, h: 2, iconKey: 'notes' },
      { id: 'w-holidays', title: '下一个假期', kind: 'widget', widgetType: 'holidays', appId: 'calendar', w: 2, h: 2, iconKey: 'calendar', keywords: ['节假日', '放假'] },
      { id: 'w-events', title: '倒计时', kind: 'widget', widgetType: 'events', appId: 'events', w: 2, h: 2, iconKey: 'countdown', keywords: ['纪念日', '面审'] },
      { id: 'a-settings', title: '设置', kind: 'app', appId: 'settings', w: 1, h: 1, iconKey: 'settings' },
      { id: 'a-recorder', title: '录音机', kind: 'app', appId: 'recorder', w: 1, h: 1, iconKey: 'recorder' },
      { id: 'a-browser', title: '浏览器', kind: 'app', appId: 'browser', w: 1, h: 1, iconKey: 'browser' },

      {
        id: 'f-misc',
        title: '软件资讯',
        kind: 'folder',
        folderStyle: '2x1',
        w: 2,
        h: 1,
        children: [
          { id: 'm-linuxdo', title: 'LinuxDo', kind: 'link', url: 'https://linux.do', iconKey: 'miscLinuxDo' },
          { id: 'm-v2ex', title: 'V2EX', kind: 'link', url: 'https://www.v2ex.com/', iconKey: 'miscV2ex' },
          { id: 'm-tophub', title: '今日热榜', kind: 'link', url: 'https://tophub.today/', iconKey: 'miscTopHub' },
          { id: 'm-448', title: '448刷步数', kind: 'link', url: 'https://bs.yanwan.store/run4/', iconKey: 'misc448' }
        ]
      },
      {
        id: 'w-countdown',
        title: '时间倒计时',
        kind: 'widget',
        widgetType: 'countdown',
        appId: 'countdown',
        w: 3,
        h: 2,
        iconKey: 'countdown',
        keywords: ['本周倒计时', '本月倒计时', '今年倒计时', '倒计时']
      },
      { id: 'a-contacts', title: '联系人', kind: 'app', appId: 'contacts', w: 1, h: 1, iconKey: 'contacts' },
      { id: 'w-calendar', title: '日历', kind: 'widget', widgetType: 'calendar', appId: 'calendar', w: 4, h: 2, iconKey: 'calendar' },
      { id: 'a-wallpaper', title: '壁纸', kind: 'app', appId: 'wallpaper', w: 1, h: 1, iconKey: 'wallpaper' },
      { id: 'a-office', title: 'Office', kind: 'app', appId: 'office', w: 1, h: 1, iconKey: 'office' },
      { id: 'a-mail', title: '邮箱', kind: 'app', appId: 'mail', w: 1, h: 1, iconKey: 'mail' },
      { id: 'a-lockscreen', title: '锁屏', kind: 'app', appId: 'lockscreen', w: 1, h: 1, iconKey: 'lockscreen' },
      { id: 'a-phone', title: '电话', kind: 'app', appId: 'phone', w: 1, h: 1, iconKey: 'phone' },
      { id: 'a-maps', title: '地图', kind: 'app', appId: 'maps', w: 1, h: 1, iconKey: 'maps' },

      { id: 'a-camera', title: '相机', kind: 'app', appId: 'camera', w: 1, h: 1, iconKey: 'camera' },
      { id: 'a-store', title: '商店', kind: 'app', appId: 'store', w: 1, h: 1, iconKey: 'store' },
      { id: 'a-files', title: '文件', kind: 'app', appId: 'files', w: 1, h: 1, iconKey: 'files' },
      { id: 'w-calculator', title: '计算器', kind: 'widget', widgetType: 'calculator', appId: 'calculator', w: 2, h: 1, iconKey: 'calculator' },
      { id: 'a-messages', title: '信息', kind: 'app', appId: 'messages', w: 1, h: 1, iconKey: 'messages' },
      { id: 'a-ai', title: 'AI 助手', kind: 'app', appId: 'ai', w: 1, h: 1, iconKey: 'ai' },
      { id: 'a-photos', title: '图片', kind: 'app', appId: 'photos', w: 1, h: 1, iconKey: 'photos' },
      { id: 'a-youtube', title: 'YouTube', kind: 'link', url: 'https://www.youtube.com/', w: 1, h: 1, iconKey: 'youtube' },
      { id: 'a-pixel-nav', title: '像素导航', kind: 'app', appId: 'pixel-nav', w: 1, h: 1, iconKey: 'pixelNav' }
    ]
  },
  ...Object.entries(DIRECTORY_WORKSPACES).map(([id, { name }]) => ({ id, name, items: [] }))
];

/* Store Catalog for One-Click Add to Desktop ("获取" -> "打开") */
export const STORE_CATALOG = [
  { id: 'st-v2ex', title: 'V2EX', category: '社交论坛', desc: '创意工作者们的社区与技术讨论', url: 'https://www.v2ex.com', iconFile: 'site-98pgyg.png' },
  { id: 'st-juejin', title: '稀土掘金', category: '运维开发', desc: '面向全球中文开发者的技术内容分享社区', url: 'https://juejin.cn', iconFile: 'store-juejin.png' },
  { id: 'st-zhihu', title: '知乎', category: '社交论坛', desc: '有问题，就会有答案', url: 'https://www.zhihu.com', iconFile: 'store-zhihu.png' },
  { id: 'st-weibo', title: '微博热搜', category: '新闻资讯', desc: '随时随地发现新鲜事', url: 'https://weibo.com', iconFile: 'store-weibo.png' },
  { id: 'st-nodeseek', title: 'NodeSeek', category: '运维开发', desc: '主机、VPS、极客与开源项目交流社区', url: 'https://www.nodeseek.com', iconFile: 'store-nodeseek.png' },
  { id: 'st-linuxdo', title: 'LINUX DO', category: '社交论坛', desc: '真诚、友善、团结、专业的技术社区', url: 'https://linux.do', iconFile: 'site-5sphno.png' },
  { id: 'st-perplexity', title: 'Perplexity AI', category: 'AI', desc: '新一代 AI 实时联网深度搜索引擎', url: 'https://www.perplexity.ai', iconFile: 'store-perplexity.png' },
  { id: 'st-midjourney', title: 'Midjourney', category: 'AI', desc: '顶级 AI 图像艺术创作平台', url: 'https://www.midjourney.com', iconFile: 'store-midjourney.png' },
  { id: 'st-notion', title: 'Notion', category: '效率办公', desc: '笔记、知识库与项目协作一体化工作空间', url: 'https://www.notion.so', iconFile: 'store-notion.png' },
  { id: 'st-feishu', title: '飞书文档', category: '效率办公', desc: '先进企业协作与云文档平台', url: 'https://www.feishu.cn', iconFile: 'store-feishu.png' },
  { id: 'st-excalidraw', title: 'Excalidraw', category: '创意设计', desc: '极简手绘风格在线白板与架构图工具', url: 'https://excalidraw.com', iconFile: 'store-excalidraw.png' },
  { id: 'st-tinypng', title: 'TinyPNG', category: '工具', desc: '智能 WebP / PNG / JPEG 图片无损压缩', url: 'https://tinypng.com', iconFile: 'store-tinypng.png' },
  { id: 'st-taobao', title: '淘宝网', category: '电商购物', desc: '太好逛了吧 · 万千好物随心淘', url: 'https://www.taobao.com', iconFile: 'store-taobao.png' },
  { id: 'st-jd', title: '京东商城', category: '电商购物', desc: '多快好省，品质自营数码家电', url: 'https://www.jd.com', iconFile: 'store-jd.png' },
  { id: 'st-poki', title: 'Poki 小游戏', category: '游戏网站', desc: '免费畅玩数千款精品在线 HTML5 游戏', url: 'https://poki.com/zh', iconFile: 'store-poki.png' },
  { id: 'st-cloudflare', title: 'Cloudflare', category: '运维开发', desc: '全球 CDN、DNS、Workers 与零信任安全控制台', url: 'https://dash.cloudflare.com', iconFile: 'store-cloudflare.png' },
  { id: 'st-weread', title: '微信读书', category: '阅读', desc: '海量正版书籍在线沉浸式阅读', url: 'https://weread.qq.com', iconFile: 'store-weread.png' },
  { id: 'st-eastmoney', title: '东方财富', category: '财经', desc: '实时行情、基金股票与全球财经资讯', url: 'https://www.eastmoney.com', iconFile: 'site-khknnj.png' }
];

export const DEFAULT_WEATHER_CITIES = {
  '厦门': {
    city: '厦门',
    temp: 23,
    feelsLike: 23,
    aqi: '24 优',
    wind: '东风 3级',
    condition: '多云',
    low: 15,
    high: 23,
    lat: 24.4798,
    lng: 118.0894,
    hourly: [
      { label: '现在', icon: '⛅', temp: 23 },
      { label: '15:00', icon: '⛅', temp: 23 },
      { label: '16:00', icon: '⛅', temp: 23 },
      { label: '17:00', icon: '⛅', temp: 21 },
      { label: '18:00', icon: '☁️', temp: 20 },
      { label: '19:00', icon: '☁️', temp: 19 }
    ],
    daily: [
      { label: '今天', icon: '⛅', low: 15, high: 23 },
      { label: '明天', icon: '☀️', low: 16, high: 24 },
      { label: '周五', icon: '☀️', low: 15, high: 23 },
      { label: '周六', icon: '⛅', low: 14, high: 21 },
      { label: '周日', icon: '🌦️', low: 13, high: 19 },
      { label: '周一', icon: '☀️', low: 14, high: 22 }
    ]
  },
  '北京': {
    city: '北京',
    temp: 6,
    feelsLike: 3,
    aqi: '36 优',
    wind: '西北风 2级',
    condition: '晴',
    low: -3,
    high: 8,
    lat: 39.9042,
    lng: 116.4074,
    hourly: [
      { label: '现在', icon: '☀️', temp: 6 },
      { label: '15:00', icon: '☀️', temp: 8 },
      { label: '16:00', icon: '☀️', temp: 7 },
      { label: '17:00', icon: '⛅', temp: 4 },
      { label: '18:00', icon: '🌙', temp: 2 },
      { label: '19:00', icon: '🌙', temp: 0 }
    ],
    daily: [
      { label: '今天', icon: '☀️', low: -3, high: 8 },
      { label: '明天', icon: '☀️', low: -2, high: 9 },
      { label: '周五', icon: '⛅', low: -4, high: 6 },
      { label: '周六', icon: '⛅', low: -3, high: 7 },
      { label: '周日', icon: '☀️', low: -1, high: 10 },
      { label: '周一', icon: '☀️', low: 0, high: 11 }
    ]
  },
  '上海': {
    city: '上海',
    temp: 14,
    feelsLike: 13,
    aqi: '31 优',
    wind: '东南风 2级',
    condition: '多云',
    low: 8,
    high: 16,
    lat: 31.2304,
    lng: 121.4737,
    hourly: [
      { label: '现在', icon: '⛅', temp: 14 },
      { label: '15:00', icon: '⛅', temp: 16 },
      { label: '16:00', icon: '⛅', temp: 15 },
      { label: '17:00', icon: '☁️', temp: 13 },
      { label: '18:00', icon: '☁️', temp: 12 },
      { label: '19:00', icon: '🌙', temp: 11 }
    ],
    daily: [
      { label: '今天', icon: '⛅', low: 8, high: 16 },
      { label: '明天', icon: '🌦️', low: 9, high: 15 },
      { label: '周五', icon: '☀️', low: 7, high: 16 },
      { label: '周六', icon: '☀️', low: 8, high: 18 },
      { label: '周日', icon: '⛅', low: 10, high: 17 },
      { label: '周一', icon: '☀️', low: 9, high: 18 }
    ]
  },
  '深圳': {
    city: '深圳',
    temp: 25,
    feelsLike: 25,
    aqi: '20 优',
    wind: '南风 2级',
    condition: '晴间多云',
    low: 18,
    high: 26,
    lat: 22.5431,
    lng: 114.0579,
    hourly: [
      { label: '现在', icon: '☀️', temp: 25 },
      { label: '15:00', icon: '☀️', temp: 26 },
      { label: '16:00', icon: '⛅', temp: 25 },
      { label: '17:00', icon: '⛅', temp: 24 },
      { label: '18:00', icon: '⛅', temp: 22 },
      { label: '19:00', icon: '🌙', temp: 21 }
    ],
    daily: [
      { label: '今天', icon: '☀️', low: 18, high: 26 },
      { label: '明天', icon: '☀️', low: 19, high: 27 },
      { label: '周五', icon: '⛅', low: 18, high: 25 },
      { label: '周六', icon: '⛅', low: 17, high: 24 },
      { label: '周日', icon: '☀️', low: 18, high: 26 },
      { label: '周一', icon: '☀️', low: 19, high: 27 }
    ]
  }
};

export const DEFAULT_MESSAGES = [
  {
    id: 'msg-group',
    sender: '官方交流群',
    avatar: '群',
    color: '#0a84ff',
    time: '14:52',
    messages: [
      { from: '液璃助手', time: '14:20', text: '欢迎来到液态玻璃双端导航系统！' },
      { from: '极客玩家 A', time: '14:35', text: '电脑端是苹果液态玻璃桌面体验，手机打开自动切换为灵动岛与液态胶囊导航！' },
      { from: '设计师小林', time: '14:42', text: '在「设置 → 显示与亮度 → 液态玻璃」里调光学折射强度和高光，毛玻璃边缘折射质感绝了。' },
      { from: '液璃助手', time: '14:52', text: '小贴士：右键或长按图标可打开快捷菜单，还能新建书签、文件夹或自由切换小组件尺寸！' }
    ]
  },
  {
    id: 'msg-sys',
    sender: '系统通知',
    avatar: '系',
    color: '#30d158',
    time: '今天',
    messages: [
      { from: '系统更新', time: '10:00', text: '液态玻璃双端自适应导航系统已就绪。' },
      { from: '功能亮点', time: '10:01', text: '全部数据基于浏览器 IndexedDB 本地持久化，无需外网服务器即可离线保存笔记、待办、录音、拍照与自定义图标。' },
      { from: '快捷指令', time: '10:02', text: '按下 Ctrl/⌘ + Shift + K 可随时唤醒顶部灵动岛 AI 助手控制系统。' }
    ]
  }
];

export const DEFAULT_EMAILS = [
  {
    id: 'em-1',
    folder: 'inbox',
    starred: true,
    unread: true,
    from: 'Li+ 导航团队 <hello@macos.local>',
    subject: '欢迎使用 Li+ 液态玻璃导航',
    date: '14:30',
    body: '你好！\n\n欢迎使用 Li+ 液态玻璃导航。电脑端呈现苹果风格桌面体验，手机端呈现灵动岛与液态胶囊导航体验。左右轻扫或拖动即可切换工作区，查看你的常用网址。\n\n• 点击「商店」可一键获取新网站到主屏\n• 右键空白处或点击「＋」可自定义添加网址书签与文件夹\n• 所有个人数据均安全存储在本地浏览器 IndexedDB 中。'
  },
  {
    id: 'em-2',
    folder: 'inbox',
    starred: false,
    unread: false,
    from: 'Apple Developer Weekly <news@apple.example>',
    subject: 'Liquid Glass 设计语言与 Web 光学折射指南',
    date: '昨天',
    body: '通过多层高光边缘遮罩、动态模糊半径与饱和度采样，Web 端同样可以呈现通透温润的液态玻璃层次感。你可以在「设置 -> 显示与亮度 -> 玻璃」中自由微调每一项光学参数。'
  }
];
