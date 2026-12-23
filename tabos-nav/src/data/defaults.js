/**
 * TabOS Default Pages, Wallpapers, Playlists, Store Catalog & Demo Data
 * Exact 27 home-screen items & 5 workspace pages matching https://ios.25pan.com/
 */

function toSvgDataUri(svg) {
  return (
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(svg.trim())
      .replace(/'/g, '%27')
      .replace(/\(/g, '%28')
      .replace(/\)/g, '%29')
  );
}

/* Rich Offline SVG Wallpaper Data URIs + Curated HD Themes */
const VINTAGE_POSTER_SVG = toSvgDataUri(`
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

const SEQUOIA_SUNRISE_SVG = toSvgDataUri(`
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

const SONOMA_HORIZON_SVG = toSvgDataUri(`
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

const IOS26_LIQUID_SVG = toSvgDataUri(`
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

const SHANSHUI_INK_SVG = toSvgDataUri(`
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

const TITANIUM_DARK_SVG = toSvgDataUri(`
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

export const PRESET_WALLPAPERS = [
  {
    id: 'vintage-poster',
    title: '原版复古画报 · 默认',
    category: '风景',
    type: 'static',
    url: 'https://ios.25pan.com/wallpaper/MacOSBright%20Mode%20-%20Mint%20Green.png',
    fallbackUrl: VINTAGE_POSTER_SVG
  },
  { id: 'macos-sequoia', title: 'macOS Sequoia 晨曦', category: '风景', type: 'static', url: SEQUOIA_SUNRISE_SVG },
  { id: 'macos-sonoma', title: 'macOS Sonoma 海岸', category: '风景', type: 'static', url: SONOMA_HORIZON_SVG },
  { id: 'ios26-liquid', title: 'iOS 26 液态流光', category: '分区', type: 'static', url: IOS26_LIQUID_SVG },
  { id: 'ink-shanshui', title: '东方水墨丹青', category: '风景', type: 'static', url: SHANSHUI_INK_SVG },
  { id: 'titanium-dark', title: '暗夜钛金深空', category: '分区', type: 'static', url: TITANIUM_DARK_SVG },
  { id: 'dyn-aurora', title: '极光流体 (动态)', category: '双屏', type: 'dynamic', dynamicMode: 'aurora', url: IOS26_LIQUID_SVG },
  { id: 'dyn-starfield', title: '星际银河 (动态)', category: '游戏', type: 'dynamic', dynamicMode: 'stars', url: TITANIUM_DARK_SVG },
  { id: 'unsplash-mountain', title: '阿尔卑斯雪峰', category: '风景', type: 'static', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1920&q=80' },
  { id: 'unsplash-sakura', title: '春日樱花街景', category: '动漫', type: 'static', url: 'https://images.unsplash.com/photo-1522383225653-ed111181a951?auto=format&fit=crop&w=1920&q=80' },
  { id: 'unsplash-cat', title: '暖阳橘猫萌宠', category: '萌宠', type: 'static', url: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=1920&q=80' },
  { id: 'unsplash-cyber', title: '霓虹赛博之夜', category: '游戏', type: 'static', url: 'https://images.unsplash.com/photo-1515630278258-407f66498911?auto=format&fit=crop&w=1920&q=80' }
];

/* Exact 27 Default Home Screen Items in 16x4 Dense Grid Order (100% matches user's screenshot!) */
export const DEFAULT_PAGES = [
  {
    id: 'home',
    name: '主页面',
    items: [
      { id: 'w-music', title: '音乐', kind: 'widget', widgetType: 'music', appId: 'music', w: 4, h: 2, iconKey: 'music' },
      { id: 'w-weather', title: '天气', kind: 'widget', widgetType: 'weather', appId: 'weather', w: 4, h: 2, iconKey: 'weather' },
      {
        id: 'f-games',
        title: '游戏',
        kind: 'folder',
        folderStyle: '2x2',
        w: 2,
        h: 2,
        children: [
          { id: 'g-car', title: '行驶模拟', kind: 'game', gameKey: 'car', iconKey: 'gameCar' },
          { id: 'g-cats', title: '喵喵消消乐', kind: 'game', gameKey: 'match3', iconKey: 'gameCats' },
          { id: 'g-dragon', title: '召唤神龙', kind: 'game', gameKey: 'snake', iconKey: 'gameDragon' },
          { id: 'g-badminton', title: '天天羽毛球', kind: 'game', gameKey: 'pong', iconKey: 'gameBadminton' },
          { id: 'g-2048', title: '2048 合成', kind: 'game', gameKey: '2048', color1: '#f59e0b', color2: '#d97706', glyph: '2048' },
          { id: 'g-mango', title: '芒果消消乐', kind: 'game', gameKey: 'match3', color1: '#facc15', color2: '#ea580c', glyph: '芒' },
          { id: 'g-sanguo', title: '三国无限闯关', kind: 'game', gameKey: '2048', color1: '#dc2626', color2: '#7f1d1d', glyph: '三国' }
        ]
      },
      { id: 'w-clock', title: '时钟', kind: 'widget', widgetType: 'clock', appId: 'clock', w: 2, h: 2, iconKey: 'clock' },
      { id: 'w-notes', title: '备忘录', kind: 'widget', widgetType: 'notes', appId: 'notes', w: 2, h: 2, iconKey: 'notes' },
      { id: 'a-ranking', title: '排行榜', kind: 'app', appId: 'ranking', w: 1, h: 1, iconKey: 'ranking' },
      { id: 'a-settings', title: '设置', kind: 'app', appId: 'settings', w: 1, h: 1, iconKey: 'settings', badge: 1 },
      { id: 'a-recorder', title: '录音机', kind: 'app', appId: 'recorder', w: 1, h: 1, iconKey: 'recorder' },
      { id: 'a-browser', title: '浏览器', kind: 'app', appId: 'browser', w: 1, h: 1, iconKey: 'browser' },

      /* Bottom 2 rows (Rows 3-4) */
      {
        id: 'f-misc',
        title: '杂七杂八',
        kind: 'folder',
        folderStyle: '2x1',
        w: 2,
        h: 1,
        children: [
          { id: 'm-linuxdo', title: 'LinuxDo', kind: 'link', url: 'https://linux.do', iconKey: 'miscLinuxDo' },
          { id: 'm-52pojie', title: '吾爱破解', kind: 'link', url: 'https://www.52pojie.cn', iconKey: 'misc52Pojie' },
          { id: 'm-greasy', title: 'Greasyfork', kind: 'link', url: 'https://greasyfork.org/zh-CN', iconKey: 'miscGreasy' },
          { id: 'm-fuun', title: 'FUUN.FUN - 奇趣网站收藏家', kind: 'link', url: 'https://fuun.fun', color1: '#8b5cf6', color2: '#6d28d9', glyph: '趣' }
        ]
      },
      { id: 'w-wallet', title: '钱包', kind: 'widget', widgetType: 'wallet', appId: 'wallet', w: 3, h: 2, iconKey: 'wallet' },
      { id: 'a-contacts', title: '联系人', kind: 'app', appId: 'contacts', w: 1, h: 1, iconKey: 'contacts' },
      { id: 'w-calendar', title: '日历', kind: 'widget', widgetType: 'calendar', appId: 'calendar', w: 4, h: 2, iconKey: 'calendar' },
      { id: 'a-wallpaper', title: '壁纸', kind: 'app', appId: 'wallpaper', w: 1, h: 1, iconKey: 'wallpaper' },
      { id: 'a-office', title: 'Office', kind: 'app', appId: 'office', w: 1, h: 1, iconKey: 'office' },
      { id: 'a-mail', title: '邮箱', kind: 'app', appId: 'mail', w: 1, h: 1, iconKey: 'mail' },
      { id: 'a-lockscreen', title: '锁屏', kind: 'app', appId: 'lockscreen', w: 1, h: 1, iconKey: 'lockscreen' },
      { id: 'a-phone', title: '电话', kind: 'app', appId: 'phone', w: 1, h: 1, iconKey: 'phone' },
      { id: 'a-maps', title: '地图', kind: 'app', appId: 'maps', w: 1, h: 1, iconKey: 'maps' },

      /* Row 4 dense slots */
      { id: 'a-camera', title: '相机', kind: 'app', appId: 'camera', w: 1, h: 1, iconKey: 'camera' },
      { id: 'a-store', title: '商店', kind: 'app', appId: 'store', w: 1, h: 1, iconKey: 'store' },
      { id: 'a-files', title: '文件', kind: 'app', appId: 'files', w: 1, h: 1, iconKey: 'files' },
      { id: 'w-calculator', title: '计算器', kind: 'widget', widgetType: 'calculator', appId: 'calculator', w: 2, h: 1, iconKey: 'calculator' },
      { id: 'a-messages', title: '信息', kind: 'app', appId: 'messages', w: 1, h: 1, iconKey: 'messages', badge: 8 },
      { id: 'a-ai', title: 'AI 助手', kind: 'app', appId: 'ai', w: 1, h: 1, iconKey: 'ai' },
      { id: 'a-photos', title: '图片', kind: 'app', appId: 'photos', w: 1, h: 1, iconKey: 'photos' },
      { id: 'a-tv', title: '影视TV', kind: 'app', appId: 'tv', w: 1, h: 1, iconKey: 'tv' }
    ]
  },
  {
    id: 'personal',
    name: '自用',
    items: [
      { id: 'p-claude', title: 'Claude', kind: 'link', url: 'https://claude.ai', w: 1, h: 1, color1: '#d97757', color2: '#b85c3e', glyph: 'Cl' },
      { id: 'p-chatgpt', title: 'ChatGPT', kind: 'link', url: 'https://chatgpt.com', w: 1, h: 1, iconKey: 'ai' },
      { id: 'p-kimi', title: 'Kimi', kind: 'link', url: 'https://kimi.moonshot.cn', w: 1, h: 1, color1: '#1e293b', color2: '#0f172a', glyph: 'K' },
      { id: 'p-gemini', title: 'Gemini', kind: 'link', url: 'https://gemini.google.com', w: 1, h: 1, color1: '#3b82f6', color2: '#8b5cf6', glyph: '✦' },
      { id: 'p-qianwen', title: '通义千问', kind: 'link', url: 'https://tongyi.aliyun.com', w: 1, h: 1, color1: '#6366f1', color2: '#4338ca', glyph: '千' },
      { id: 'p-grok', title: 'Grok', kind: 'link', url: 'https://grok.com', w: 1, h: 1, color1: '#18181b', color2: '#27272a', glyph: 'G/' },
      { id: 'p-doubao', title: '豆包', kind: 'link', url: 'https://www.doubao.com', w: 1, h: 1, color1: '#38bdf8', color2: '#2563eb', glyph: '豆' },
      { id: 'p-deepseek', title: 'DeepSeek', kind: 'link', url: 'https://chat.deepseek.com', w: 1, h: 1, color1: '#2563eb', color2: '#1d4ed8', glyph: 'DS' },
      { id: 'p-zhipu', title: '智谱清言', kind: 'link', url: 'https://chatglm.cn', w: 1, h: 1, color1: '#0ea5e9', color2: '#0369a1', glyph: '智' }
    ]
  },
  {
    id: 'dev',
    name: '开发',
    items: [
      { id: 'd-github', title: 'GitHub', kind: 'link', url: 'https://github.com', w: 1, h: 1, color1: '#24292f', color2: '#0d1117', glyph: 'GH' },
      { id: 'd-gitee', title: 'Gitee', kind: 'link', url: 'https://gitee.com', w: 1, h: 1, color1: '#c71d23', color2: '#991b1b', glyph: 'G' },
      { id: 'd-vite', title: 'Vite', kind: 'link', url: 'https://cn.vitejs.dev', w: 1, h: 1, color1: '#a855f7', color2: '#3b82f6', glyph: '⚡' },
      { id: 'd-react', title: 'React', kind: 'link', url: 'https://zh-hans.react.dev', w: 1, h: 1, color1: '#06b6d4', color2: '#0284c7', glyph: '⚛' },
      { id: 'd-oschina', title: '开源中国', kind: 'link', url: 'https://www.oschina.net', w: 1, h: 1, color1: '#22c55e', color2: '#15803d', glyph: '源' },
      { id: 'd-huawei', title: '华为开发者联盟', kind: 'link', url: 'https://developer.huawei.com/consumer/cn/', w: 1, h: 1, color1: '#ef4444', color2: '#b91c1c', glyph: 'HW' }
    ]
  },
  {
    id: 'design',
    name: '设计',
    items: [
      { id: 's-figma', title: 'Figma', kind: 'link', url: 'https://www.figma.com', w: 1, h: 1, color1: '#f43f5e', color2: '#8b5cf6', glyph: 'Fg' },
      { id: 's-canva', title: 'Canva 可画', kind: 'link', url: 'https://www.canva.cn', w: 1, h: 1, color1: '#06b6d4', color2: '#7c3aed', glyph: 'C' },
      { id: 's-dribbble', title: 'Dribbble', kind: 'link', url: 'https://dribbble.com', w: 1, h: 1, color1: '#ec4899', color2: '#be185d', glyph: 'Dr' },
      { id: 's-behance', title: 'Behance', kind: 'link', url: 'https://www.behance.net', w: 1, h: 1, color1: '#2563eb', color2: '#1e40af', glyph: 'Bē' },
      { id: 's-iconfont', title: 'Iconfont', kind: 'link', url: 'https://www.iconfont.cn', w: 1, h: 1, color1: '#f97316', color2: '#dc2626', glyph: 'Ic' },
      { id: 's-unsplash', title: 'Unsplash', kind: 'link', url: 'https://unsplash.com', w: 1, h: 1, color1: '#1f2937', color2: '#111827', glyph: 'Un' },
      { id: 's-huaban', title: '花瓣网', kind: 'link', url: 'https://huaban.com', w: 1, h: 1, color1: '#fb7185', color2: '#e11d48', glyph: '瓣' }
    ]
  },
  {
    id: 'media',
    name: '影音',
    items: [
      { id: 'v-bili', title: '哔哩哔哩', kind: 'link', url: 'https://www.bilibili.com', w: 1, h: 1, color1: '#fb7185', color2: '#f43f5e', glyph: 'B站' },
      { id: 'v-yt', title: 'YouTube', kind: 'link', url: 'https://www.youtube.com', w: 1, h: 1, color1: '#ef4444', color2: '#b91c1c', glyph: '▶' },
      { id: 'v-netease', title: '网易云音乐', kind: 'link', url: 'https://music.163.com', w: 1, h: 1, color1: '#e11d48', color2: '#9f1239', glyph: '♫' },
      { id: 'v-qqmusic', title: 'QQ音乐', kind: 'link', url: 'https://y.qq.com', w: 1, h: 1, color1: '#22c55e', color2: '#16a34a', glyph: 'Q音' },
      { id: 'v-douyin', title: '抖音网页版', kind: 'link', url: 'https://www.douyin.com', w: 1, h: 1, color1: '#18181b', color2: '#09090b', glyph: '抖' },
      { id: 'v-xhs', title: '小红书', kind: 'link', url: 'https://www.xiaohongshu.com', w: 1, h: 1, color1: '#ff2442', color2: '#d91636', glyph: '小红' },
      { id: 'v-douban', title: '豆瓣', kind: 'link', url: 'https://www.douban.com', w: 1, h: 1, color1: '#16a34a', color2: '#15803d', glyph: '豆瓣' },
      { id: 'v-iqiyi', title: '爱奇艺', kind: 'link', url: 'https://www.iqiyi.com', w: 1, h: 1, color1: '#22c55e', color2: '#15803d', glyph: 'iQ' },
      { id: 'v-qqvideo', title: '腾讯视频', kind: 'link', url: 'https://v.qq.com', w: 1, h: 1, color1: '#f97316', color2: '#2563eb', glyph: '腾视' },
      { id: 'v-applemusic', title: 'Apple Music', kind: 'link', url: 'https://music.apple.com', w: 1, h: 1, iconKey: 'music' },
      { id: 'v-spotify', title: 'Spotify', kind: 'link', url: 'https://open.spotify.com', w: 1, h: 1, color1: '#22c55e', color2: '#14532d', glyph: 'Sp' },
      { id: 'v-netflix', title: 'Netflix', kind: 'link', url: 'https://www.netflix.com', w: 1, h: 1, color1: '#dc2626', color2: '#7f1d1d', glyph: 'N' },
      { id: 'v-pixabay', title: 'Pixabay', kind: 'link', url: 'https://pixabay.com', w: 1, h: 1, color1: '#10b981', color2: '#047857', glyph: 'Px' },
      { id: 'v-pexels', title: 'Pexels', kind: 'link', url: 'https://www.pexels.com', w: 1, h: 1, color1: '#14b8a6', color2: '#0f766e', glyph: 'Pe' },
      { id: 'v-twitch', title: 'Twitch', kind: 'link', url: 'https://www.twitch.tv', w: 1, h: 1, color1: '#9333ea', color2: '#6b21a8', glyph: 'Tw' },
      { id: 'v-tvapp', title: '内置影视厅', kind: 'app', appId: 'tv', w: 1, h: 1, iconKey: 'tv' }
    ]
  }
];

/* Built-in Music Tracks (Synthesized ambient/piano chords + optional real local MP3 upload!) */
export const DEFAULT_TRACKS = [
  {
    id: 'tr-1',
    title: '烂奇迹(不小心惹了上帝)',
    artist: '杨羊烊',
    album: '汽水热歌精选',
    duration: 207,
    coverUrl: 'https://p3-luna.douyinpic.com/img/tos-cn-v-2774c002/ogfZEtD4SeEKDA8iF3BREQg0gAFMAqCt4yDNAE~tplv-b829550vbb-image.image',
    coverColor1: '#161f30',
    coverColor2: '#3b82f6',
    melodyNotes: [261.63, 329.63, 392.0, 523.25, 493.88, 392.0, 349.23, 440.0],
    lyrics: [
      { time: 0, text: '烂奇迹 (不小心惹了上帝) - 杨羊烊' },
      { time: 8, text: '晚风吹过霓虹闪烁的街角' },
      { time: 18, text: '把没说完的心事轻轻藏好' },
      { time: 30, text: '如果流星刚好越过人海喧嚣' },
      { time: 45, text: '愿每个平凡日子都有微光照耀' },
      { time: 65, text: '不小心惹了上帝 借一场浪漫奇迹' },
      { time: 90, text: '在漫长岁月里 与温柔不期而遇' },
      { time: 130, text: '耳机里的旋律 陪你跨过山海四季' },
      { time: 170, text: '尾奏渐远 · 星河依然明亮' }
    ]
  },
  {
    id: 'tr-2',
    title: '一介书生',
    artist: '袁州八景',
    album: '东方国风馆',
    duration: 246,
    coverColor1: '#3f3f46',
    coverColor2: '#78716c',
    melodyNotes: [293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63],
    lyrics: [
      { time: 0, text: '一介书生 - 袁州八景' },
      { time: 12, text: '青衫落拓踏烟雨 墨染江南三千里' },
      { time: 28, text: '纸扇轻摇风月里 半生疏狂半生诗' },
      { time: 52, text: '远山如黛云如席 一壶清茶敬知己' },
      { time: 85, text: '挑灯看剑听夜雨 明朝策马趁春风' }
    ]
  },
  {
    id: 'tr-3',
    title: 'Sequoia Dawn (轻音乐)',
    artist: 'TabOS Sound Lab',
    album: 'Apple Liquid Glass Ambient',
    duration: 184,
    coverColor1: '#0f172a',
    coverColor2: '#6366f1',
    melodyNotes: [220.0, 277.18, 329.63, 440.0, 392.0, 329.63, 293.66, 246.94],
    lyrics: [
      { time: 0, text: 'Sequoia Dawn · 纯音乐漫游' },
      { time: 20, text: '晨光穿过红杉林与薄雾海岸' },
      { time: 60, text: '支持在音乐应用内导入你的本地 MP3 / FLAC 歌曲' },
      { time: 110, text: '液态玻璃光影随旋律静静流淌' }
    ]
  },
  {
    id: 'tr-4',
    title: '晴天漫步 (Lo-Fi Study)',
    artist: '厦门海风电台',
    album: '午后咖啡馆',
    duration: 195,
    coverColor1: '#0369a1',
    coverColor2: '#38bdf8',
    melodyNotes: [349.23, 440.0, 523.25, 659.25, 587.33, 523.25, 440.0, 392.0],
    lyrics: [
      { time: 0, text: '晴天漫步 · 环岛路午后 23°C' },
      { time: 25, text: '海浪拍打沙滩 椰林摇晃着阳光' },
      { time: 75, text: '专注当下 享受安静高效的桌面时光' }
    ]
  }
];

/* Store Catalog for One-Click Add to Desktop ("获取" -> "打开") */
export const STORE_CATALOG = [
  { id: 'st-v2ex', title: 'V2EX', category: '社交论坛', desc: '创意工作者们的社区与技术讨论', url: 'https://www.v2ex.com', color1: '#334155', color2: '#0f172a', glyph: 'V2' },
  { id: 'st-juejin', title: '稀土掘金', category: '运维开发', desc: '面向全球中文开发者的技术内容分享社区', url: 'https://juejin.cn', color1: '#2563eb', color2: '#1d4ed8', glyph: '掘' },
  { id: 'st-zhihu', title: '知乎', category: '社交论坛', desc: '有问题，就会有答案', url: 'https://www.zhihu.com', color1: '#0284c7', color2: '#0369a1', glyph: '知' },
  { id: 'st-weibo', title: '微博热搜', category: '新闻资讯', desc: '随时随地发现新鲜事', url: 'https://weibo.com', color1: '#f97316', color2: '#dc2626', glyph: '微' },
  { id: 'st-nodeseek', title: 'NodeSeek', category: '运维开发', desc: '主机、VPS、极客与开源项目交流社区', url: 'https://www.nodeseek.com', color1: '#0ea5e9', color2: '#1e3a8a', glyph: 'NS' },
  { id: 'st-linuxdo', title: 'LINUX DO', category: '社交论坛', desc: '真诚、友善、团结、专业的技术社区', url: 'https://linux.do', iconKey: 'miscLinuxDo' },
  { id: 'st-perplexity', title: 'Perplexity AI', category: 'AI', desc: '新一代 AI 实时联网深度搜索引擎', url: 'https://www.perplexity.ai', color1: '#14b8a6', color2: '#0f766e', glyph: 'Px' },
  { id: 'st-midjourney', title: 'Midjourney', category: 'AI', desc: '顶级 AI 图像艺术创作平台', url: 'https://www.midjourney.com', color1: '#1e1b4b', color2: '#312e81', glyph: 'MJ' },
  { id: 'st-notion', title: 'Notion', category: '效率办公', desc: '笔记、知识库与项目协作一体化工作空间', url: 'https://www.notion.so', color1: '#27272a', color2: '#09090b', glyph: 'N' },
  { id: 'st-feishu', title: '飞书文档', category: '效率办公', desc: '先进企业协作与云文档平台', url: 'https://www.feishu.cn', color1: '#06b6d4', color2: '#2563eb', glyph: '飞' },
  { id: 'st-excalidraw', title: 'Excalidraw', category: '创意设计', desc: '极简手绘风格在线白板与架构图工具', url: 'https://excalidraw.com', color1: '#6366f1', color2: '#4f46e5', glyph: 'Ex' },
  { id: 'st-tinypng', title: 'TinyPNG', category: '工具', desc: '智能 WebP / PNG / JPEG 图片无损压缩', url: 'https://tinypng.com', color1: '#22c55e', color2: '#15803d', glyph: '🐼' },
  { id: 'st-taobao', title: '淘宝网', category: '电商购物', desc: '太好逛了吧 · 万千好物随心淘', url: 'https://www.taobao.com', color1: '#ff5000', color2: '#ea580c', glyph: '淘' },
  { id: 'st-jd', title: '京东商城', category: '电商购物', desc: '多快好省，品质自营数码家电', url: 'https://www.jd.com', color1: '#e11d48', color2: '#be123c', glyph: 'JD' },
  { id: 'st-poki', title: 'Poki 小游戏', category: '游戏网站', desc: '免费畅玩数千款精品在线 HTML5 游戏', url: 'https://poki.com/zh', color1: '#38bdf8', color2: '#0284c7', glyph: 'Pk' },
  { id: 'st-cloudflare', title: 'Cloudflare', category: '运维开发', desc: '全球 CDN、DNS、Workers 与零信任安全控制台', url: 'https://dash.cloudflare.com', color1: '#f59e0b', color2: '#d97706', glyph: 'CF' },
  { id: 'st-weread', title: '微信读书', category: '阅读', desc: '海量正版书籍在线沉浸式阅读', url: 'https://weread.qq.com', color1: '#38bdf8', color2: '#2563eb', glyph: '读' },
  { id: 'st-eastmoney', title: '东方财富', category: '财经', desc: '实时行情、基金股票与全球财经资讯', url: 'https://www.eastmoney.com', color1: '#ef4444', color2: '#b91c1c', glyph: '财' }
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
    unread: 5,
    time: '14:52',
    messages: [
      { from: 'TabOS 助手', time: '14:20', text: '欢迎来到 TabOS 苹果液态玻璃桌面系统！' },
      { from: '极客玩家 A', time: '14:35', text: '顶部灵动岛左键能切桌面分页，右键还能展开 6 合 1 概览面板，太丝滑了！' },
      { from: '设计师小林', time: '14:42', text: '在「设置 → 显示与亮度 → 玻璃」里调光学折射强度和高光，毛玻璃质感绝了。' },
      { from: 'TabOS 助手', time: '14:52', text: '小贴士：右键桌面空白处可新建书签或文件夹，右键任意图标还可以实时切换 1x1 / 2x1 / 2x2 尺寸哦！' }
    ]
  },
  {
    id: 'msg-sys',
    sender: '系统通知',
    avatar: '系',
    color: '#30d158',
    unread: 3,
    time: '今天',
    messages: [
      { from: '系统更新', time: '10:00', text: 'TabOS 1.0.6 (Build 2026.06.06.1057) 本地增强版已就绪。' },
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
    from: 'TabOS 团队 <hello@tabos.local>',
    subject: '欢迎使用 TabOS 1.0.6 苹果风格云桌面导航',
    date: '14:30',
    body: '你好！\n\n这套导航系统完整复刻了 macOS 26 液态玻璃 (Liquid Glass) 视觉体系、iPhone 灵动岛以及 iPadOS 交互式小组件。\n\n• 点击「商店」可一键获取新网站到桌面\n• 右键桌面空白处可自定义添加任意网址书签或文件夹\n• 所有个人数据均安全存储在本地浏览器 IndexedDB 中。'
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

export const DEFAULT_LEADERBOARD = [
  { rank: 1, name: '星河漫游者', level: 'Lv.18', score: 9840, streak: 42, hours: '312h', songs: 628, badge: '👑 赛季魁首' },
  { rank: 2, name: '厦门海风', level: 'Lv.16', score: 8920, streak: 35, hours: '268h', songs: 514, badge: '💎 钻石极客' },
  { rank: 3, name: 'LiquidGlass', level: 'Lv.15', score: 8450, streak: 29, hours: '240h', songs: 472, badge: '🔥 连续打卡' },
  { rank: 4, name: '一介书生', level: 'Lv.14', score: 7610, streak: 21, hours: '195h', songs: 389, badge: '🎵 听歌达人' },
  { rank: 5, name: 'TabOS 探索家', level: 'Lv.12', score: 6890, streak: 18, hours: '164h', songs: 310, badge: '⚡ 活跃先锋' },
  { rank: 6, name: '松果体不睡', level: 'Lv.11', score: 6120, streak: 14, hours: '132h', songs: 265, badge: '🌟 资深居民' }
];
