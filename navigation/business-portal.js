import { providers } from './search-providers.js';
import { getCountdownPeriods } from './about-countdown.js';
import { getBizTheme, getSiteStyle, setBizTheme, showStyleToast, switchSiteStyle } from './style-switcher.js';

const STARRED_KEY = 'li-biz-starred-v2';
const LEGACY_STARRED_KEY = 'li-biz-starred-v1';
const RECENT_KEY = 'li-biz-recent-v1';
const DENSITY_KEY = 'li-biz-density';

const DEFAULT_STARS = [
  'site-1tj7a38', // DeepSeek
  'site-1rg9kkr', // ChatGPT
  'site-1dx2srv', // Gemini
  'site-38puz2',  // GitHub
  'site-9ruonp',  // 微信公众平台
  'site-1jzpuzc', // QDII 型基金申购限额监控
  'site-k2h6x8',  // 纳指开门日报
  'site-u5x50i',  // 知网
];

const SECTORS = [
  {
    id: 'core',
    num: '01',
    name: '常用与日常办公',
    short: '常用',
    en: 'DAILY ESSENTIALS',
    desc: '高频生产力入口、主力通讯协作与随手书签归档。',
    groups: ['common-sites', 'bookmarks-f1', 'quickLinks'],
  },
  {
    id: 'ai',
    num: '02',
    name: 'AI 与智能研发',
    short: '智能',
    en: 'INTELLIGENCE & API',
    desc: '前沿大模型对话、视觉生成工作流、API 网关与算力中枢。',
    groups: ['bookmarks-f5', 'bookmarks-f6', 'ai'],
  },
  {
    id: 'finance',
    num: '03',
    name: '投研与宏观行情',
    short: '投研',
    en: 'MARKETS & MACRO WATCH',
    desc: '跨境 QDII 申购限额、美股宽基日报、长端国债收益率与大宗指数纪律。',
    groups: ['bookmarks-f2'],
  },
  {
    id: 'creative',
    num: '04',
    name: '创意设计与文献',
    short: '设计',
    en: 'DESIGN, MEDIA & ARCHIVE',
    desc: '商业排版素材、演示文稿规范、数字馆藏文献与高分影像壁纸。',
    groups: ['office', 'design', 'books', 'bookmarks-f4'],
  },
  {
    id: 'engineering',
    num: '05',
    name: '软件与系统工程',
    short: '工程',
    en: 'SYSTEMS & TOOLCHAIN',
    desc: '极客软件评测、跨境网络基础设施、专业镜像库与系统维护工具。',
    groups: ['software-news', 'network', 'software', 'activation'],
  },
  {
    id: 'audio',
    num: '06',
    name: '影音与灵感声学',
    short: '声学',
    en: 'ACOUSTICS & STREAMING',
    desc: '母带级无损音源解析、多平台音频服务接口与专注背景伴奏。',
    groups: ['bookmarks-f3'],
  },
  {
    id: 'community',
    num: '07',
    name: '技术社区与公共公益',
    short: '社区',
    en: 'COMMUNITIES & PUBLIC GOOD',
    desc: '开发者深度讨论区、社会组织政务平台与企业公益技术引擎。',
    groups: ['bookmarks-f7', 'charity', 'bookmarks-f8'],
  },
];

// Curated presentation overrides for scraped bookmark quirks & personal trading memos
const CURATED_SITES = {
  'site-38puz2': {
    svg: 'github',
    ignoreLocalIcon: true,
    desc: '全球开源代码托管、工程协作与自动化部署平台',
  },
  'site-1iulbtu': {
    svg: 'mail',
    ignoreLocalIcon: true,
    desc: 'Google 跨国商务通讯与安全电子邮件服务',
  },
  'site-1dx2srv': {
    svg: 'spark',
    ignoreLocalIcon: true,
    desc: 'Google 原生多模态大模型与深度研究工作台',
  },
  'site-1jzpuzc': {
    displayTitle: 'QDII 基金限额监控',
    badge: '跨境监控',
    desc: '实时追踪全市场 QDII 基金申购额度与溢价状态',
  },
  'site-k2h6x8': {
    svg: 'chart',
    badge: '美股宽基',
    desc: '纳斯达克 100 场外基金开门状态与限额日报',
  },
  'site-1ix5jj2': {
    svg: 'chart',
    badge: '美股宽基',
    desc: '标普 500 指数基金每日申购状态与渠道限额汇总',
  },
  'site-1fplqij': {
    svg: 'chart',
    badge: '额度速览',
    desc: '跨境 ETF 与场外 QDII 每日申购额度变动清单',
  },
  'site-1orzkx3': {
    badge: '被动指数',
    desc: '纳指被动型基金今日各渠道可申购额度查询',
  },
  'site-1o80sad': {
    displayTitle: '国际原油期货',
    badge: '纪律 ≤ 50',
    desc: '新浪财经原油期货实时报价 · 策略备忘：50 以下关注',
  },
  'site-19ct3vq': {
    displayTitle: '30 年期国债收益率',
    svg: 'macro',
    badge: '2.3% 止盈',
    desc: '中国债券信息网基准收益率曲线 · 策略备忘：2.3 清仓',
  },
  'site-1ira1u5': {
    displayTitle: '中证白酒指数',
    badge: '右侧信号',
    desc: '中证指数 399997 官方行情 · 策略备忘：收复前低才入场',
  },
  'site-khknnj': {
    displayTitle: 'CPI 与 PPI 宏观数据',
    desc: '东方财富宏观经济月度通胀与工业品价格指数追踪',
  },
};

const BRAND_SVGS = {
  github: '<svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M10 2a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38l-.01-1.49c-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.5 7.5 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48l-.01 2.2c0 .21.15.46.55.38A8.01 8.01 0 0 0 10 2Z"/></svg>',
  mail: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.4" y="4.2" width="15.2" height="11.6" rx="2"/><path d="m3.2 5.2 6.8 5.2 6.8-5.2"/></svg>',
  spark: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.2c.7 4.1 3.7 7.1 7.8 7.8-4.1.7-7.1 3.7-7.8 7.8-.7-4.1-3.7-7.1-7.8-7.8 4.1-.7 7.1-3.7 7.8-7.8Z"/></svg>',
  chart: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 16.2h14"/><path d="m4.2 12.4 3.6-3.6 2.8 2.4 5.2-5.4"/><path d="M12.4 5.8h3.4v3.4"/></svg>',
  macro: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 16.5h14M4.5 14V9.5M8.2 14V6.8M11.8 14V8.4M15.5 14V4.8"/><path d="M3.5 5.2h13"/></svg>',
  design: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12.8 3.5 3.7 3.7-9.3 9.3H3.5v-3.7l9.3-9.3Z"/><path d="m10.8 5.5 3.7 3.7"/></svg>',
  slides: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.6" y="3.4" width="14.8" height="10.2" rx="1.6"/><path d="M10 13.6v3.2M6.8 16.8h6.4M6.4 8.8l2.4-2.2 2.2 1.8 2.6-2.4"/></svg>',
  doc: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.2 2.6h6.6l3.6 3.6v11.2H5.2V2.6Z"/><path d="M11.6 2.6v3.8h3.8M7.6 10.2h4.8M7.6 13.2h3.4"/></svg>',
  terminal: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.4" y="3.4" width="15.2" height="13.2" rx="2"/><path d="m6.2 8 2.4 2-2.4 2M10.4 12h3.4"/></svg>',
  audio: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.2 10v3.2M7.1 7.2v8.6M10 4.5v11M12.9 6.8v7.4M15.8 9.2v4.6"/></svg>',
  globe: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7.2"/><path d="M3 10h14M10 2.8c2 2 3.1 4.5 3.1 7.2 0 2.7-1.1 5.2-3.1 7.2-2-2-3.1-4.5-3.1-7.2 0-2.7 1.1-5.2 3.1-7.2Z"/></svg>',
  library: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 4.4c2.2-.6 4.5-.3 6.8.9 2.3-1.2 4.6-1.5 6.8-.9v11.2c-2.2-.6-4.5-.3-6.8.9-2.3-1.2-4.6-1.5-6.8-.9V4.4Z"/><path d="M10 5.3v11.2"/></svg>',
  shield: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.5 16.2 5v4.7c0 4-2.6 6.8-6.2 8-3.6-1.2-6.2-4-6.2-8V5L10 2.5Z"/><path d="m7.6 10 1.7 1.7 3.3-3.4"/></svg>',
  pulse: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.6 10.2h3.4l2.1-4.8 3.6 9.2 2.2-4.4h3.5"/></svg>',
};

function inferDomainSvg(host, groupId) {
  const h = String(host || '').toLowerCase();
  if (h.includes('github.com') || h.includes('greasyfork.org')) return 'github';
  if (h.includes('mail.') || h.includes('webmail.')) return 'mail';
  if (h.includes('openai.com') || h.includes('chatgpt.com') || h.includes('ccswitch.io')) return 'spark';
  if (h.includes('jaelchen.cn') || h.includes('anxinletech.com') || h.includes('pmtools.com.cn')) return 'chart';
  if (h.includes('chinabond.com.cn') || h.includes('csindex.com.cn') || h.includes('eastmoney.com')) return 'macro';
  if (h.includes('ppt') || h.includes('landppt')) return 'slides';
  if (h.includes('ilovepdf') || h.includes('yuque.com') || h.includes('kdocs.cn')) return 'doc';
  if (h.includes('51yuansu') || h.includes('51miz') || h.includes('ibaotu') || h.includes('chuangkit') || h.includes('iconfont') || h.includes('fontke') || h.includes('processon') || h.includes('adobe.com') || h.includes('haowallpaper') || h.includes('luvbree')) return 'design';
  if (h.includes('xmlib.net') || h.includes('superlib.net') || h.includes('wikipedia.org')) return 'library';
  if (h.includes('music') || h.includes('gequ') || h.includes('tts.')) return 'audio';
  if (h.includes('itellyou.cn') || h.includes('massgrave.dev') || h.includes('webact.')) return 'shield';
  if (h.includes('tophub.today') || h.includes('ping0.cc') || h.includes('caiyunai.com')) return 'pulse';
  if (h.includes('linux.do') || groupId === 'software' || groupId === 'activation') return 'terminal';
  if (groupId === 'network') return 'globe';
  return '';
}

const ENGINE_MODES = [
  { id: 'baidu', label: '百度', sub: '中文综合' },
  { id: 'bing', label: '必应', sub: '国际学术' },
  { id: 'google', label: 'Google', sub: '全球技术' },
  { id: 'yuanbao', label: '元宝', sub: 'AI 问答' },
  { id: 'local', label: '站内', fullLabel: '站内直达', sub: '目录检索' },
];

const ENGINE_ICONS = {
  baidu: '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><circle cx="6" cy="6.2" r="1.6" fill="currentColor"/><circle cx="9.6" cy="4.4" r="1.6" fill="currentColor"/><circle cx="13.5" cy="5.6" r="1.6" fill="currentColor"/><circle cx="15.3" cy="9.2" r="1.5" fill="currentColor"/><path fill="currentColor" d="M10.1 8.4c-2.5 0-4.6 1.9-4.6 4.3 0 1.9 1.3 3.1 3 3.1 1 0 1.7-.3 2.5-.3.7 0 1.3.3 2.2.3 1.7 0 2.8-1.1 2.8-2.7 0-2.3-2.8-4.7-5.9-4.7Z"/></svg>',
  bing: '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M5.3 2.5 8.3 3.6v9.2l4.4-2.5-2-1-.6-2.3 5.8 2.4v2.8l-8.2 4.8-2.4-1.4V2.5Z"/></svg>',
  google: '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M10.2 8.6v3h4.3c-.4 1.8-2 3.1-4.3 3.1-2.6 0-4.8-2.1-4.8-4.7s2.2-4.7 4.8-4.7c1.3 0 2.3.5 3.1 1.2l2.2-2.1C14.2 3 12.3 2.1 10.2 2.1 5.8 2.1 2.2 5.6 2.2 10s3.6 7.9 8 7.9c4.6 0 7.6-3.2 7.6-7.8 0-.6-.1-1.1-.2-1.5h-7.4Z"/></svg>',
  yuanbao: '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" d="M10 2.4c.7 4 3.6 6.9 7.6 7.6-4 .7-6.9 3.6-7.6 7.6-.7-4-3.6-6.9-7.6-7.6 4-.7 6.9-3.6 7.6-7.6Z"/></svg>',
  local: '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.3"/><path d="m12.8 12.8 4.2 4.2" stroke-linecap="round"/></svg>',
};

const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}[ch]));

function cleanDomain(rawUrl) {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '');
  } catch {
    return rawUrl;
  }
}

function resolveLocalIcon(iconPath) {
  const value = String(iconPath || '').trim();
  if (/^(?:assets|uploads|style)\/[A-Za-z0-9_./-]+$/.test(value) && !value.includes('..')) {
    return `navigation/icons/${value.split('/').at(-1)}`;
  }
  return '';
}

function monogramText(name) {
  const trimmed = String(name || '').trim();
  if (!trimmed) return 'L';
  const ascii = trimmed.match(/^[A-Za-z0-9]{1,2}/);
  return ascii ? ascii[0].toUpperCase() : [...trimmed][0];
}

function readJsonList(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback ? [...fallback] : null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(x => typeof x === 'string') : (fallback ? [...fallback] : null);
  } catch {
    return fallback ? [...fallback] : null;
  }
}

function loadInitialStars() {
  const v2 = readJsonList(STARRED_KEY, null);
  if (v2 && v2.length) return v2;
  const legacy = readJsonList(LEGACY_STARRED_KEY, null);
  if (legacy && legacy.length) {
    const merged = [...new Set([...DEFAULT_STARS, ...legacy])];
    saveJsonList(STARRED_KEY, merged);
    return merged;
  }
  return [...DEFAULT_STARS];
}

function saveJsonList(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {}
}

function isoWeekNumber(date) {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  return Math.ceil((((utc - yearStart) / 86400000) + 1) / 7);
}

function deskNoteForHour(hour) {
  if (hour < 6) return '夜阑静思 · 案头灯火与检索';
  if (hour < 12) return '晨间书案 · 开启笃定一日';
  if (hour < 14) return '午间小憩 · 从容审视全局';
  if (hour < 18) return '午后专注 · 秩序驱动产出';
  return '晚间书案 · 复盘与深度阅读';
}

export function mountBusinessPortal() {
  let shell = document.querySelector('#business-shell');
  if (!shell) {
    shell = document.createElement('div');
    shell.id = 'business-shell';
    const anchor = document.querySelector('#flat-home');
    if (anchor) anchor.after(shell);
    else document.body.append(shell);
  }
  if (shell.dataset.mounted) return;
  shell.dataset.mounted = 'true';

  let starredIds = new Set(loadInitialStars());
  let recentIds = readJsonList(RECENT_KEY, []) || [];
  let density = (() => {
    try {
      const saved = localStorage.getItem(DENSITY_KEY);
      return saved === 'compact' || saved === 'ledger' ? saved : 'standard';
    } catch {
      return 'standard';
    }
  })();

  let shelfMode = 'starred'; // 'starred' | 'recent'
  let viewMode = 'all'; // 'all' | 'starred' | 'recent'
  let activeSectorFilter = 'all';
  let filterKeyword = '';
  let activeEngine = (() => {
    try {
      const saved = localStorage.getItem('li-search-engine');
      return Object.hasOwn(providers, saved) ? saved : 'baidu';
    } catch {
      return 'baidu';
    }
  })();

  let directoryGroups = [];
  let flatItems = [];
  let itemById = new Map();
  let suggestMatches = [];
  let suggestIndex = -1;
  let cmdkMatches = [];
  let cmdkIndex = 0;

  shell.dataset.density = density;
  shell.innerHTML = `
    <div class="biz-grain" aria-hidden="true"></div>

    <header class="biz-header" id="biz-header">
      <div class="biz-header-inner">
        <a class="biz-brand" href="#biz-top" aria-label="Li+ 商务书案首页">
          <span class="biz-seal" aria-hidden="true">
            <span class="biz-seal-letters">Li</span><i class="biz-seal-plus">+</i>
          </span>
          <span class="biz-brand-copy">
            <strong>Li+ 商务书案</strong>
            <small>ATELIER &amp; EXECUTIVE INDEX</small>
          </span>
        </a>

        <nav class="biz-top-nav" aria-label="商务章节导航">
          ${SECTORS.map(sector => `
            <a href="#biz-sector-${sector.id}" data-biz-jump="${sector.id}">
              <em>${sector.num}</em><span>${esc(sector.short)}</span>
            </a>
          `).join('')}
        </nav>

        <div class="biz-header-actions">
          <button type="button" class="biz-cmdk-trigger" data-open-cmdk aria-label="打开全局检索命令面板 (Ctrl+K)">
            <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.3"/><path d="m12.8 12.8 4.2 4.2" stroke-linecap="round"/></svg>
            <span class="biz-cmdk-label">全局检索</span>
            <kbd>Ctrl K</kbd>
          </button>

          <button type="button" class="biz-theme-btn" data-toggle-biz-theme title="切换洞石宣纸 / 黑曜流金主题" aria-label="切换日间洞石宣纸与夜间黑曜流金主题">
            <svg class="biz-icon-sun" viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="3.4"/><path stroke-linecap="round" d="M10 2.3v2M10 15.7v2M2.3 10h2M15.7 10h2M4.6 4.6l1.4 1.4M14 14l1.4 1.4M15.4 4.6 14 6M6 14l-1.4 1.4"/></svg>
            <svg class="biz-icon-moon" viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M15.4 12.7A6.3 6.3 0 0 1 7.3 4.6a6.4 6.4 0 1 0 8.1 8.1Z"/></svg>
            <span class="biz-theme-label" data-theme-label>黑金</span>
          </button>

          <a class="biz-util-link" href="directory.html?zone=blog&home=1" title="管理与备份本地网址目录">
            <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M3.2 5.3A1.6 1.6 0 0 1 4.8 3.7h3.4l1.5 1.7h5.5a1.6 1.6 0 0 1 1.6 1.6v7.6a1.6 1.6 0 0 1-1.6 1.6H4.8a1.6 1.6 0 0 1-1.6-1.6V5.3Z"/></svg>
            <span>目录</span>
          </a>

          <a class="biz-util-link biz-hide-md" href="?view=3d" title="进入 3D 像素海岛世界">
            <span>3D 家园</span>
            <span aria-hidden="true">↗</span>
          </a>

          <button type="button" class="biz-style-switch" data-switch-style="craft" title="切换为我的世界像素风格" aria-label="切换为我的世界像素风格">
            <svg class="biz-cube-svg" viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
              <path fill="#6ee7b7" d="M10 2.2 17.2 6.2 10 10.2 2.8 6.2 10 2.2Z"/>
              <path fill="#10b981" d="M2.8 6.2 10 10.2v7.6l-7.2-4V6.2Z"/>
              <path fill="#047857" d="M17.2 6.2 10 10.2v7.6l7.2-4V6.2Z"/>
            </svg>
            <span>像素风格</span>
          </button>
        </div>
      </div>
    </header>

    <div class="biz-page" id="biz-top">
      <section class="biz-hero-pavilion" aria-labelledby="biz-hero-title">
        <div class="biz-hero-media" aria-hidden="true">
          <img class="biz-hero-photo biz-photo-day" src="assets/scenes/biz-hero-day.webp" width="1440" height="810" loading="lazy" decoding="async" alt="">
          <img class="biz-hero-photo biz-photo-night" src="assets/scenes/biz-hero-night.webp" width="1440" height="810" loading="lazy" decoding="async" alt="">
          <div class="biz-hero-wash"></div>
        </div>

        <div class="biz-hero-frame">
          <div class="biz-dateline-bar">
            <div class="biz-dateline-left">
              <span class="biz-pulse-dot" aria-hidden="true"></span>
              <time class="biz-clock" data-biz-clock>--:--</time>
              <span class="biz-sep" aria-hidden="true">/</span>
              <span class="biz-date" data-biz-date>同步历法中</span>
              <span class="biz-sep biz-hide-sm" aria-hidden="true">—</span>
              <span class="biz-desk-note biz-hide-sm" data-biz-greeting>晨间书案</span>
            </div>

            <div class="biz-horizons" aria-label="时间周期余量">
              <div class="biz-horizon-item" data-biz-kpi="week">
                <span>本周余 <strong data-kpi-days>—</strong> 日</span>
                <i aria-hidden="true"><b data-kpi-bar></b></i>
              </div>
              <div class="biz-horizon-item" data-biz-kpi="month">
                <span>本月余 <strong data-kpi-days>—</strong> 日</span>
                <i aria-hidden="true"><b data-kpi-bar></b></i>
              </div>
              <div class="biz-horizon-item biz-hide-sm" data-biz-kpi="year">
                <span>本年余 <strong data-kpi-days>—</strong> 日</span>
                <i aria-hidden="true"><b data-kpi-bar></b></i>
              </div>
            </div>
          </div>

          <div class="biz-hero-body">
            <div class="biz-editorial-head">
              <p class="biz-kicker"><span></span> VOL. 26 — CURATED DIGITAL DESK &amp; RESEARCH DIRECTORY</p>
              <h1 id="biz-hero-title">秩序井然的<span>数字书案</span></h1>
              <p class="biz-subtitle">汇集全域检索、AI 研发网关、宏观投研监控与 <span data-total-inline>134</span> 席精选生产力工具。</p>
            </div>

            <form class="biz-search-console" action="https://www.baidu.com/s" method="get" target="_blank" rel="noopener noreferrer" role="search" aria-label="全域与站内一体化检索">
              <div class="biz-engine-bar" role="radiogroup" aria-label="选择检索模式">
                <span class="biz-engine-glider" aria-hidden="true"></span>
                ${ENGINE_MODES.map(mode => `
                  <label class="biz-engine-option" data-engine-tab="${mode.id}">
                    <input type="radio" name="biz-engine" value="${mode.id}" ${mode.id === activeEngine ? 'checked' : ''}>
                    ${ENGINE_ICONS[mode.id] || ''}
                    <span class="biz-engine-name">${ mode.fullLabel ? `<span class="biz-only-sm">${esc(mode.label)}</span><span class="biz-hide-sm">${esc(mode.fullLabel)}</span>` : esc(mode.label) }</span>
                    <small class="biz-engine-sub">${esc(mode.sub)}</small>
                  </label>
                `).join('')}
              </div>

              <div class="biz-omnibox">
                <span class="biz-omnibox-icon" data-omnibox-badge aria-hidden="true">${ENGINE_ICONS[activeEngine] || ''}</span>
                <label class="visually-hidden" for="biz-query">输入检索关键词</label>
                <input id="biz-query" type="search" name="wd" placeholder="百度一下，你就知道" autocomplete="off" maxlength="2000">
                <button type="button" class="biz-query-clear" data-clear-query hidden aria-label="清空关键词">×</button>
                <kbd class="biz-key-hint" aria-hidden="true">/</kbd>
                <button type="submit" class="biz-search-submit" data-search-submit aria-label="执行搜索">
                  <span data-submit-label>检索</span>
                  <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M5.2 14.8 14.8 5.2M7.6 5.2h7.2v7.2"/></svg>
                </button>
              </div>

              <div class="biz-suggest" data-biz-suggest hidden role="listbox" aria-label="站内馆藏即时匹配"></div>
            </form>
          </div>
        </div>
      </section>

      <section class="biz-pinned-shelf" aria-label="案头置顶席位">
        <div class="biz-shelf-head">
          <div class="biz-shelf-tabs" role="tablist" aria-label="案头快捷切换">
            <button type="button" class="biz-shelf-tab" role="tab" aria-selected="true" data-shelf-mode="starred">
              <span class="biz-shelf-star" aria-hidden="true">★</span>
              <span>案头星标</span>
              <b data-shelf-count-starred>0</b>
            </button>
            <button type="button" class="biz-shelf-tab" role="tab" aria-selected="false" data-shelf-mode="recent">
              <span>最近足迹</span>
              <b data-shelf-count-recent>0</b>
            </button>
          </div>
          <div class="biz-shelf-meta">
            <span class="biz-hide-sm">快捷键 <kbd>Alt</kbd> + <kbd>1~8</kbd> 直达席位</span>
            <button type="button" class="biz-shelf-more" data-open-full-shelf>展开全部 →</button>
          </div>
        </div>
        <div class="biz-shelf-grid" data-biz-quick></div>
      </section>

      <div class="biz-workspace" id="biz-workspace">
        <aside class="biz-index-rail" aria-label="目录章节索引">
          <div class="biz-rail-group">
            <div class="biz-rail-caption">COLLECTION VIEW</div>
            <div class="biz-view-nav" role="tablist" aria-label="馆藏范围">
              <button type="button" role="tab" aria-selected="true" data-biz-view="all">
                <span>全部馆藏目录</span>
                <b data-count-all>0</b>
              </button>
              <button type="button" role="tab" aria-selected="false" data-biz-view="starred">
                <span>星标书案席位</span>
                <b data-count-starred>0</b>
              </button>
              <button type="button" role="tab" aria-selected="false" data-biz-view="recent">
                <span>近期访问记录</span>
                <b data-count-recent>0</b>
              </button>
            </div>
          </div>

          <div class="biz-rail-divider" aria-hidden="true"></div>

          <div class="biz-rail-group">
            <div class="biz-rail-caption">CHAPTER INDEX</div>
            <nav class="biz-sector-nav" aria-label="七大业务章节">
              <button type="button" class="biz-sector-btn" data-sector-filter="all" aria-current="true">
                <em class="biz-sector-num">ALL</em>
                <span class="biz-sector-label">显示全部章节</span>
                <b data-sector-count="all">0</b>
              </button>
              ${SECTORS.map(sector => `
                <button type="button" class="biz-sector-btn" data-sector-filter="${sector.id}">
                  <em class="biz-sector-num">${sector.num}</em>
                  <span class="biz-sector-label">${esc(sector.name)}</span>
                  <b data-sector-count="${sector.id}">0</b>
                </button>
              `).join('')}
            </nav>
          </div>
        </aside>

        <main class="biz-main" id="biz-main" aria-label="商务导航主目录">
          <div class="biz-ledger-bar">
            <div class="biz-ledger-scope">
              <span class="biz-scope-tag">DIRECTORY</span>
              <strong data-biz-stat role="status">正在载入馆藏...</strong>
            </div>

            <div class="biz-ledger-controls">
              <div class="biz-inline-filter">
                <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.3"/><path d="m12.8 12.8 4.2 4.2" stroke-linecap="round"/></svg>
                <label class="visually-hidden" for="biz-filter">筛选目录内站点</label>
                <input id="biz-filter" type="search" placeholder="筛选名称、域名或策略标签..." autocomplete="off">
                <button type="button" class="biz-filter-clear" data-clear-filter hidden aria-label="清除筛选">×</button>
              </div>

              <div class="biz-density-switch" role="group" aria-label="目录排版视图">
                <button type="button" data-density="standard" aria-pressed="${density === 'standard'}" title="杂志画册卡片视图">
                  <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2.6" y="3.2" width="6.2" height="5.8" rx="1"/><rect x="11.2" y="3.2" width="6.2" height="5.8" rx="1"/><rect x="2.6" y="11" width="6.2" height="5.8" rx="1"/><rect x="11.2" y="11" width="6.2" height="5.8" rx="1"/></svg>
                  <span>画册</span>
                </button>
                <button type="button" data-density="compact" aria-pressed="${density === 'compact'}" title="高密度矩阵视图">
                  <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2.5" y="3.2" width="4" height="4" rx=".8"/><rect x="8" y="3.2" width="4" height="4" rx=".8"/><rect x="13.5" y="3.2" width="4" height="4" rx=".8"/><rect x="2.5" y="8.6" width="4" height="4" rx=".8"/><rect x="8" y="8.6" width="4" height="4" rx=".8"/><rect x="13.5" y="8.6" width="4" height="4" rx=".8"/><rect x="2.5" y="14" width="4" height="4" rx=".8"/><rect x="8" y="14" width="4" height="4" rx=".8"/><rect x="13.5" y="14" width="4" height="4" rx=".8"/></svg>
                  <span>矩阵</span>
                </button>
                <button type="button" data-density="ledger" aria-pressed="${density === 'ledger'}" title="投研清单列表视图">
                  <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path stroke-linecap="round" d="M3 5.2h14M3 10h14M3 14.8h14"/></svg>
                  <span>清单</span>
                </button>
              </div>
            </div>
          </div>

          <div class="biz-sectors" data-biz-sectors></div>
        </main>
      </div>

      <section class="biz-atelier-spread" aria-labelledby="biz-about-title">
        <figure class="biz-atelier-plate">
          <div class="biz-atelier-img-wrap">
            <img src="assets/scenes/biz-atelier-studio.webp" width="960" height="720" loading="lazy" decoding="async" alt="Li+ 工作室书案器物：铝合金工作站、光学镜头、黄铜钢笔与棉浆手账">
          </div>
          <figcaption>
            <span>FIG. 01 — INSTRUMENTS &amp; CRAFT</span>
            <span>器物、光影与数字化秩序</span>
          </figcaption>
        </figure>

        <div class="biz-atelier-editorial">
          <div class="biz-atelier-head">
            <p class="biz-kicker"><span></span> LI+ STUDIO — COLOPHON &amp; DISCIPLINE</p>
            <h2 id="biz-about-title">以器物之秩序，成日常之笃定。</h2>
            <p class="biz-atelier-lead">不是堆砌链接的收藏夹，而是一张经过反复打磨的数字工作台。围绕效率软件工程、AI 创作落地、摄制硬件矩阵与「践行」内容专栏，将真正高频可靠的工具留于案头。</p>
          </div>

          <div class="biz-pillars">
            <article class="biz-pillar">
              <span class="biz-pillar-num">I / DIGITAL WORKFLOW</span>
              <div>
                <h3>软件工程与 AI 生产力</h3>
                <p>贯通 Photoshop、Premiere、InDesign、WordPress 与前沿大模型 API 工具链，把创意制作沉淀为高复用工作流。</p>
              </div>
            </article>
            <article class="biz-pillar">
              <span class="biz-pillar-num">II / STUDIO HARDWARE</span>
              <div>
                <h3>主力工作站与摄制系统</h3>
                <p>专注电脑软硬件维护、外设人体工学搭配以及多机位商业拍摄与活动直播方案，追求稳定顺手的器物体验。</p>
              </div>
            </article>
            <article class="biz-pillar">
              <span class="biz-pillar-num">III / ARCHIVE &amp; WRITING</span>
              <div>
                <h3>知识沉淀与「践行」记录</h3>
                <p>持续运营公众号「践行」，以结构化图文教程与实录影像，让每一次折腾与验证都能被检索、被复用。</p>
              </div>
            </article>
          </div>

          <div class="biz-atelier-portals">
            <a class="biz-portal-cta" href="?view=3d">
              <span>步入 3D 沉浸海岛家园</span>
              <small>THREE.JS VOXEL WORLD ↗</small>
            </a>
            <button type="button" class="biz-portal-cta is-secondary" data-switch-style="craft">
              <span>切换 2D 像素画卷首页</span>
              <small>CRAFT ILLUSTRATION EDITION →</small>
            </button>
          </div>
        </div>
      </section>

      <footer class="biz-footer">
        <div class="biz-footer-brand">
          <span class="biz-seal biz-seal-sm" aria-hidden="true"><span class="biz-seal-letters">Li</span><i class="biz-seal-plus">+</i></span>
          <div>
            <strong>Li+ 商务书案 · Atelier &amp; Executive Index</strong>
            <span>Curated Workspace for Research, Design &amp; Engineering</span>
          </div>
        </div>
        <div class="biz-footer-icp">鲁ICP备18009664号</div>
        <div class="biz-footer-links">
          <a href="directory.html?zone=blog&home=1">目录与备份管理</a>
          <a href="?view=3d">3D 像素家园</a>
          <button type="button" data-switch-style="craft">像素风格</button>
          <button type="button" data-biz-top>返回顶部 ↑</button>
        </div>
      </footer>
    </div>

    <dialog class="biz-cmdk" id="biz-cmdk" aria-label="商务书案全局命令面板">
      <div class="biz-cmdk-box">
        <div class="biz-cmdk-head">
          <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.3"/><path d="m12.8 12.8 4.2 4.2" stroke-linecap="round"/></svg>
          <input type="search" id="biz-cmdk-input" placeholder="输入网站名称、域名、投研标签或工作台指令..." autocomplete="off">
          <button type="button" class="biz-cmdk-esc" data-close-cmdk>ESC</button>
        </div>
        <div class="biz-cmdk-list" data-cmdk-list role="listbox"></div>
        <div class="biz-cmdk-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> 移动</span>
          <span><kbd>Enter</kbd> 直达 / 执行</span>
          <span><kbd>Esc</kbd> 关闭</span>
        </div>
      </div>
    </dialog>
  `;

  const header = shell.querySelector('#biz-header');
  const themeLabel = shell.querySelector('[data-theme-label]');
  const form = shell.querySelector('.biz-search-console');
  const queryInput = shell.querySelector('#biz-query');
  const clearQueryBtn = shell.querySelector('[data-clear-query]');
  const omniboxBadge = shell.querySelector('[data-omnibox-badge]');
  const submitBtn = shell.querySelector('[data-search-submit]');
  const submitLabel = shell.querySelector('[data-submit-label]');
  const glider = shell.querySelector('.biz-engine-glider');
  const suggestBox = shell.querySelector('[data-biz-suggest]');
  const quickList = shell.querySelector('[data-biz-quick]');
  const filterInput = shell.querySelector('#biz-filter');
  const clearFilterBtn = shell.querySelector('[data-clear-filter]');
  const sectorsContainer = shell.querySelector('[data-biz-sectors]');
  const statLabel = shell.querySelector('[data-biz-stat]');
  const totalInline = shell.querySelector('[data-total-inline]');
  const cmdkDialog = shell.querySelector('#biz-cmdk');
  const cmdkInput = shell.querySelector('#biz-cmdk-input');
  const cmdkList = shell.querySelector('[data-cmdk-list]');

  function syncThemeButtonLabel() {
    if (themeLabel) {
      themeLabel.textContent = getBizTheme() === 'dark' ? '洞石' : '黑金';
    }
  }
  syncThemeButtonLabel();
  window.addEventListener('li-biz-theme-change', syncThemeButtonLabel);

  // --- 1. Search Console (4 Web Engines + Local Instant Directory Mode) ---
  function updateEngineGlider() {
    const activeLabel = form.querySelector(`.biz-engine-option[data-engine-tab="${activeEngine}"]`);
    if (!activeLabel || !glider) return;
    glider.style.width = `${activeLabel.offsetWidth}px`;
    glider.style.transform = `translateX(${activeLabel.offsetLeft}px)`;
  }

  function applyEngine(id, broadcast = false) {
    const valid = id === 'local' || Object.hasOwn(providers, id) ? id : 'baidu';
    activeEngine = valid;
    form.dataset.engine = valid;
    omniboxBadge.innerHTML = ENGINE_ICONS[valid] || '';

    if (valid === 'local') {
      queryInput.placeholder = '输入关键词，即时过滤案头全部馆藏网址、域名与投研备注...';
      submitLabel.textContent = '定位';
      submitBtn.setAttribute('aria-label', '定位站内匹配目录');
      closeSuggestions();
      if (queryInput.value.trim()) {
        filterKeyword = queryInput.value;
        filterInput.value = queryInput.value;
        renderWorkspace();
      }
    } else {
      const provider = providers[valid];
      form.action = provider.action;
      queryInput.name = provider.query;
      queryInput.placeholder = provider.placeholder;
      submitLabel.textContent = '检索';
      submitBtn.setAttribute('aria-label', `使用${provider.label}搜索`);
      if (broadcast) {
        try { localStorage.setItem('li-search-engine', valid); } catch {}
        window.dispatchEvent(new CustomEvent('li-engine-change', { detail: { engine: valid, source: form } }));
      }
      if (queryInput.value.trim()) renderSuggestions();
    }

    for (const radio of form.querySelectorAll('input[name="biz-engine"]')) {
      radio.checked = radio.value === valid;
    }
    requestAnimationFrame(updateEngineGlider);
  }

  applyEngine(activeEngine, false);
  window.addEventListener('resize', () => requestAnimationFrame(updateEngineGlider), { passive: true });
  window.addEventListener('li-style-change', () => {
    if (getSiteStyle() === 'business') {
      requestAnimationFrame(updateEngineGlider);
      updateClockAndTelemetry();
      syncThemeButtonLabel();
    }
  });
  window.addEventListener('li-engine-change', event => {
    if (event.detail?.source === form) return;
    if (Object.hasOwn(providers, event.detail?.engine)) applyEngine(event.detail.engine, false);
  });

  form.addEventListener('change', event => {
    if (event.target.name === 'biz-engine') {
      applyEngine(event.target.value, event.target.value !== 'local');
      queryInput.focus();
    }
  });

  form.addEventListener('formdata', event => {
    event.formData.delete('biz-engine');
    if (activeEngine !== 'local') {
      setTimeout(() => {
        queryInput.value = '';
        clearQueryBtn.hidden = true;
        closeSuggestions();
      }, 0);
    }
  });

  form.addEventListener('submit', event => {
    if (activeEngine === 'local') {
      event.preventDefault();
      filterKeyword = queryInput.value.trim();
      filterInput.value = filterKeyword;
      renderWorkspace();
      shell.querySelector('#biz-workspace')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (!suggestBox.hidden && suggestIndex >= 0 && suggestMatches[suggestIndex]) {
      event.preventDefault();
      const chosen = suggestMatches[suggestIndex];
      recordVisit(chosen.id);
      window.open(chosen.url, '_blank', 'noopener,noreferrer');
      closeSuggestions();
      return;
    }
    queryInput.value = queryInput.value.trim();
    if (!queryInput.value) {
      event.preventDefault();
      queryInput.focus();
      return;
    }
    closeSuggestions();
  });

  // --- 2. Typeahead Local Bookmark Matching ---
  function closeSuggestions() {
    suggestBox.hidden = true;
    suggestIndex = -1;
    suggestMatches = [];
  }

  function searchItems(rawKeyword, limit = 8) {
    const q = rawKeyword.trim().toLocaleLowerCase();
    if (!q) return [];
    const scored = [];
    for (const entry of flatItems) {
      const name = entry.displayTitle.toLocaleLowerCase();
      const rawName = entry.name.toLocaleLowerCase();
      const host = entry.host.toLocaleLowerCase();
      if (!entry.searchBlob.includes(q)) continue;
      let score = 1;
      if (name === q || rawName === q) score = 100;
      else if (name.startsWith(q) || rawName.startsWith(q)) score = 72;
      else if (name.includes(q) || rawName.includes(q)) score = 48;
      else if (host.includes(q)) score = 32;
      if (starredIds.has(entry.id)) score += 12;
      scored.push({ entry, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map(s => s.entry);
  }

  function renderSuggestions() {
    const raw = queryInput.value.trim();
    clearQueryBtn.hidden = !raw;
    if (activeEngine === 'local') {
      filterKeyword = raw;
      filterInput.value = raw;
      renderWorkspace();
      closeSuggestions();
      return;
    }
    if (!raw) {
      closeSuggestions();
      return;
    }
    suggestMatches = searchItems(raw, 6);
    if (!suggestMatches.length) {
      closeSuggestions();
      return;
    }
    if (suggestIndex >= suggestMatches.length) suggestIndex = -1;
    const provider = providers[activeEngine] || providers.baidu;
    suggestBox.innerHTML = `
      <div class="biz-suggest-head">
        <span>按 <kbd>Enter</kbd> 使用 <b>${esc(provider.label)}</b> 检索 “${esc(raw)}”，或直达站内馆藏：</span>
      </div>
      ${suggestMatches.map((item, idx) => `
        <a class="biz-suggest-item ${idx === suggestIndex ? 'is-active' : ''}" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" data-visit-id="${esc(item.id)}" data-suggest-idx="${idx}" role="option" aria-selected="${idx === suggestIndex}">
          ${renderMarkHtml(item, 28)}
          <span class="biz-suggest-copy">
            <strong>${esc(item.displayTitle)}</strong>
            <small>${esc(item.groupTitle)} · ${esc(item.host)}</small>
          </span>
          <span class="biz-suggest-go">直达 ↗</span>
        </a>
      `).join('')}
    `;
    bindBrokenIcons(suggestBox);
    suggestBox.hidden = false;
  }

  queryInput.addEventListener('input', () => {
    suggestIndex = -1;
    renderSuggestions();
  });

  queryInput.addEventListener('keydown', event => {
    if (suggestBox.hidden || !suggestMatches.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      suggestIndex = (suggestIndex + 1) % suggestMatches.length;
      renderSuggestions();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      suggestIndex = suggestIndex <= 0 ? -1 : suggestIndex - 1;
      renderSuggestions();
    } else if (event.key === 'Escape') {
      closeSuggestions();
    }
  });

  clearQueryBtn.addEventListener('click', () => {
    queryInput.value = '';
    clearQueryBtn.hidden = true;
    if (activeEngine === 'local') {
      filterKeyword = '';
      filterInput.value = '';
      renderWorkspace();
    }
    closeSuggestions();
    queryInput.focus();
  });

  document.addEventListener('click', event => {
    if (!form.contains(event.target)) closeSuggestions();
  });

  // --- 3. Live Precision Clock & Temporal Horizon ---
  const DAYS_ZH = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  const clockEl = shell.querySelector('[data-biz-clock]');
  const dateEl = shell.querySelector('[data-biz-date]');
  const greetingEl = shell.querySelector('[data-biz-greeting]');

  function updateClockAndTelemetry() {
    if (document.hidden) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    clockEl.textContent = `${hh}:${mm}`;
    dateEl.textContent = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')} ${DAYS_ZH[now.getDay()]} · W${isoWeekNumber(now)}`;
    greetingEl.textContent = deskNoteForHour(now.getHours());

    const periods = getCountdownPeriods(now);
    for (const key of ['week', 'month', 'year']) {
      const info = periods[key];
      if (!info) continue;
      const pill = shell.querySelector(`[data-biz-kpi="${key}"]`);
      if (pill) {
        pill.querySelector('[data-kpi-days]').textContent = String(info.days);
        pill.querySelector('[data-kpi-bar]').style.width = `${info.percent}%`;
      }
    }
  }
  updateClockAndTelemetry();
  setInterval(updateClockAndTelemetry, 30000);
  document.addEventListener('visibilitychange', updateClockAndTelemetry);

  // --- 4. Engraved Brand Marks, Pinned Desk Shelf & Directory Renderers ---
  function renderMarkHtml(item, size = 36) {
    const mono = esc(monogramText(item.displayTitle));
    if (item.svgKey && BRAND_SVGS[item.svgKey] && (!item.localIcon || item.ignoreLocalIcon)) {
      return `<span class="biz-mark is-vector">${BRAND_SVGS[item.svgKey]}</span>`;
    }
    if (item.localIcon && !item.ignoreLocalIcon) {
      return `<span class="biz-mark"><img src="${esc(item.localIcon)}" width="${size}" height="${size}" loading="lazy" decoding="async" alt="" data-biz-icon><b class="biz-mark-fallback" hidden>${mono}</b></span>`;
    }
    if (item.inferredSvg && BRAND_SVGS[item.inferredSvg]) {
      return `<span class="biz-mark is-vector">${BRAND_SVGS[item.inferredSvg]}</span>`;
    }
    return `<span class="biz-mark is-seal"><b class="biz-mark-fallback">${mono}</b></span>`;
  }

  function bindBrokenIcons(root) {
    for (const img of root.querySelectorAll('img[data-biz-icon]')) {
      if (img.dataset.boundError) continue;
      img.dataset.boundError = '1';
      img.addEventListener('error', () => {
        const mark = img.closest('.biz-mark');
        const fallback = mark?.querySelector('.biz-mark-fallback');
        img.remove();
        if (mark) mark.classList.add('is-seal');
        if (fallback) fallback.hidden = false;
      }, { once: true });
    }
  }

  function getPinnedDeskEntries() {
    const source = shelfMode === 'recent' ? recentIds : [...starredIds];
    return source.map(id => itemById.get(id)).filter(Boolean);
  }

  function recordVisit(id) {
    if (!id || !itemById.has(id)) return;
    recentIds = [id, ...recentIds.filter(x => x !== id)].slice(0, 20);
    saveJsonList(RECENT_KEY, recentIds);
    updateCounts();
    if (shelfMode === 'recent') renderPinnedShelf();
    if (viewMode === 'recent') renderWorkspace();
  }

  function toggleStar(id) {
    if (!id || !itemById.has(id)) return;
    const item = itemById.get(id);
    if (starredIds.has(id)) {
      starredIds.delete(id);
      showStyleToast(`已从案头移出：${item.displayTitle}`);
    } else {
      starredIds.add(id);
      showStyleToast(`已固定至案头：${item.displayTitle}`);
    }
    saveJsonList(STARRED_KEY, [...starredIds]);
    updateCounts();
    renderPinnedShelf();
    if (viewMode === 'starred') {
      renderWorkspace();
    } else {
      for (const btn of shell.querySelectorAll(`[data-star-id="${CSS.escape(id)}"]`)) {
        const active = starredIds.has(id);
        btn.setAttribute('aria-pressed', String(active));
        btn.title = active ? '取消案头星标' : '固定至案头星标';
      }
    }
  }

  function renderPinnedShelf() {
    if (!flatItems.length) return;
    const list = getPinnedDeskEntries().slice(0, 8);
    if (!list.length) {
      quickList.innerHTML = `
        <div class="biz-shelf-empty">
          ${shelfMode === 'starred'
            ? '点击下方任意卡片右上角 ★ 星标，即可将常用站点固定至案头席位。'
            : '您在商务书案访问过的站点会在此留下足迹，便于随时回溯。'}
        </div>
      `;
      return;
    }
    quickList.innerHTML = list.map((item, idx) => `
      <a class="biz-desk-tile" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" data-visit-id="${esc(item.id)}" title="${esc(item.displayTitle)} · ${esc(item.displayDesc)} (Alt+${idx + 1})">
        ${renderMarkHtml(item, 28)}
        <span class="biz-desk-copy">
          <strong>${esc(item.displayTitle)}</strong>
          <small>${esc(item.badge || item.host)}</small>
        </span>
        <kbd class="biz-desk-key" aria-hidden="true">${idx + 1}</kbd>
      </a>
    `).join('');
    bindBrokenIcons(quickList);
  }

  function updateCounts() {
    const validStars = [...starredIds].filter(id => itemById.has(id)).length;
    const validRecent = recentIds.filter(id => itemById.has(id)).length;
    shell.querySelector('[data-count-all]').textContent = String(flatItems.length);
    shell.querySelector('[data-count-starred]').textContent = String(validStars);
    shell.querySelector('[data-count-recent]').textContent = String(validRecent);
    shell.querySelector('[data-shelf-count-starred]').textContent = String(validStars);
    shell.querySelector('[data-shelf-count-recent]').textContent = String(validRecent);
    shell.querySelector('[data-sector-count="all"]').textContent = String(flatItems.length);
    if (totalInline && flatItems.length) totalInline.textContent = String(flatItems.length);

    const assigned = new Set();
    for (const sector of SECTORS) {
      let count = 0;
      for (const gid of sector.groups) {
        if (assigned.has(gid)) continue;
        const grp = directoryGroups.find(g => g.id === gid);
        if (grp) {
          count += grp.items.length;
          assigned.add(gid);
        }
      }
      const badge = shell.querySelector(`[data-sector-count="${sector.id}"]`);
      if (badge) badge.textContent = String(count);
    }
  }

  function renderCardHtml(item, indexInGroup = 0) {
    const starred = starredIds.has(item.id);
    const num = String(indexInGroup + 1).padStart(2, '0');
    return `
      <article class="biz-card" data-site-id="${esc(item.id)}">
        <a class="biz-card-link" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" data-visit-id="${esc(item.id)}">
          <span class="biz-ledger-idx" aria-hidden="true">${num}</span>
          ${renderMarkHtml(item, 36)}
          <span class="biz-card-body">
            <span class="biz-card-title-row">
              <strong class="biz-card-title">${esc(item.displayTitle)}</strong>
              ${item.badge ? `<em class="biz-card-badge">${esc(item.badge)}</em>` : ''}
            </span>
            <small class="biz-card-desc">${esc(item.displayDesc)}</small>
          </span>
          <span class="biz-card-domain">${esc(item.host)}</span>
          <span class="biz-card-arrow" aria-hidden="true">↗</span>
        </a>
        <button type="button" class="biz-star-btn" data-star-id="${esc(item.id)}" aria-pressed="${starred}" title="${starred ? '取消案头星标' : '固定至案头星标'}" aria-label="${starred ? '取消星标' : '添加星标'}：${esc(item.displayTitle)}">
          <svg viewBox="0 0 20 20" width="13.5" height="13.5" aria-hidden="true"><path d="m10 2.5 2.3 4.7 5.2.8-3.8 3.6.9 5.2-4.6-2.4-4.6 2.4.9-5.2-3.8-3.6 5.2-.8L10 2.5Z"/></svg>
        </button>
      </article>
    `;
  }

  function matchesFilter(item, q) {
    if (!q) return true;
    return item.searchBlob.includes(q);
  }

  function renderWorkspace() {
    if (!directoryGroups.length) return;
    const q = filterKeyword.trim().toLocaleLowerCase();
    clearFilterBtn.hidden = !q;

    if (viewMode === 'starred' || viewMode === 'recent') {
      const sourceIds = viewMode === 'starred' ? [...starredIds] : recentIds;
      const list = sourceIds
        .map(id => itemById.get(id))
        .filter(item => item && matchesFilter(item, q));

      statLabel.textContent = `${viewMode === 'starred' ? '星标书案席位' : '近期访问记录'} · ${list.length} 席`;

      if (!list.length) {
        sectorsContainer.innerHTML = `
          <div class="biz-empty">
            <h3>${viewMode === 'starred' ? '暂无匹配的案头星标站点' : '暂无近期访问足迹'}</h3>
            <p>${viewMode === 'starred' ? '点击任意站点右上角的星标印记，即可将其收录至私人书案。' : '您在商务书案打开过的站点将自动按时间归档于此，仅保存在本地浏览器。'}</p>
            <button type="button" class="biz-reset-btn" data-reset-view>返回全部馆藏目录</button>
          </div>
        `;
        return;
      }

      sectorsContainer.innerHTML = `
        <section class="biz-chapter">
          <header class="biz-chapter-head">
            <div class="biz-chapter-title">
              <span class="biz-chapter-num">${viewMode === 'starred' ? '★' : '⏱'}</span>
              <div>
                <div class="biz-chapter-line">
                  <h2>${viewMode === 'starred' ? '星标书案工作集' : '近期访问足迹'}</h2>
                  <small>${viewMode === 'starred' ? 'PINNED ATELIER DESK' : 'RECENT CHRONICLE'}</small>
                </div>
                <p>${viewMode === 'starred' ? '保存在本地浏览器的核心常用席位，支持 Alt + 1~8 瞬时唤醒。' : '按最近访问顺序排列的历史记录。'}</p>
              </div>
            </div>
            ${viewMode === 'recent' ? '<button type="button" class="biz-text-action" data-clear-recent>清空足迹</button>' : ''}
          </header>
          <div class="biz-card-grid">
            ${list.map((item, idx) => renderCardHtml(item, idx)).join('')}
          </div>
        </section>
      `;
      bindBrokenIcons(sectorsContainer);
      return;
    }

    const assignedGroups = new Set();
    const sectorBlocks = [];
    let visibleTotal = 0;

    const sectorDefinitions = [...SECTORS];
    const knownGroupIds = new Set(SECTORS.flatMap(s => s.groups));
    const extraGroups = directoryGroups.filter(g => !knownGroupIds.has(g.id)).map(g => g.id);
    if (extraGroups.length) {
      sectorDefinitions.push({
        id: 'other',
        num: '08',
        name: '扩展与自定义馆藏',
        short: '扩展',
        en: 'EXTENDED ARCHIVE',
        desc: '本地新增分类与自定义扩展网址收藏。',
        groups: extraGroups,
      });
    }

    for (const sector of sectorDefinitions) {
      if (activeSectorFilter !== 'all' && activeSectorFilter !== sector.id) {
        sector.groups.forEach(gid => assignedGroups.add(gid));
        continue;
      }
      const groupHtmlParts = [];
      let sectorItemCount = 0;

      for (const gid of sector.groups) {
        if (assignedGroups.has(gid)) continue;
        assignedGroups.add(gid);
        const group = directoryGroups.find(g => g.id === gid);
        if (!group) continue;
        const filtered = group.items
          .map(raw => itemById.get(raw.id))
          .filter(item => item && matchesFilter(item, q));
        if (!filtered.length) continue;

        sectorItemCount += filtered.length;
        visibleTotal += filtered.length;

        groupHtmlParts.push(`
          <div class="biz-group" id="biz-group-${esc(group.id)}" data-group-id="${esc(group.id)}">
            <div class="biz-group-head">
              <h3>${esc(group.title)}</h3>
              <span class="biz-group-rule" aria-hidden="true"></span>
              <b class="biz-group-count">${filtered.length}</b>
            </div>
            <div class="biz-card-grid">
              ${filtered.map((item, idx) => renderCardHtml(item, idx)).join('')}
            </div>
          </div>
        `);
      }

      if (!groupHtmlParts.length) continue;

      sectorBlocks.push(`
        <section class="biz-chapter" id="biz-sector-${esc(sector.id)}" data-sector-id="${esc(sector.id)}">
          <header class="biz-chapter-head">
            <div class="biz-chapter-title">
              <span class="biz-chapter-num">${esc(sector.num)}</span>
              <div>
                <div class="biz-chapter-line">
                  <h2>${esc(sector.name)}</h2>
                  <small>${esc(sector.en)}</small>
                </div>
                <p>${esc(sector.desc)}</p>
              </div>
            </div>
            <span class="biz-chapter-count">${sectorItemCount} 席</span>
          </header>
          <div class="biz-chapter-groups">
            ${groupHtmlParts.join('')}
          </div>
        </section>
      `);
    }

    const activeSectorObj = SECTORS.find(s => s.id === activeSectorFilter);
    const scopeName = activeSectorObj ? `${activeSectorObj.num} ${activeSectorObj.name}` : '全部馆藏';
    statLabel.textContent = q
      ? `${scopeName} · 匹配 ${visibleTotal} / ${flatItems.length} 席`
      : `${scopeName} · 共 ${visibleTotal} 席`;

    if (!sectorBlocks.length) {
      sectorsContainer.innerHTML = `
        <div class="biz-empty">
          <h3>未检索到匹配的馆藏网址</h3>
          <p>请尝试调整筛选词，或切换上方引擎直接检索全网资讯。</p>
          <button type="button" class="biz-reset-btn" data-reset-view>重置筛选条件</button>
        </div>
      `;
      return;
    }

    sectorsContainer.innerHTML = sectorBlocks.join('');
    bindBrokenIcons(sectorsContainer);
    setupScrollSpy();
  }

  // --- 5. Scroll Spy & Masthead Elevation ---
  let spyObserver = null;
  function setupScrollSpy() {
    if (spyObserver) spyObserver.disconnect();
    const sections = [...sectorsContainer.querySelectorAll('.biz-chapter[data-sector-id]')];
    if (!sections.length) return;
    spyObserver = new IntersectionObserver(entries => {
      if (getSiteStyle() !== 'business') return;
      const visible = entries.filter(e => e.isIntersecting);
      if (!visible.length) return;
      const topId = visible[0].target.getAttribute('data-sector-id');
      for (const link of shell.querySelectorAll('.biz-top-nav a')) {
        link.toggleAttribute('data-active', link.getAttribute('data-biz-jump') === topId);
      }
    }, { rootMargin: '-92px 0px -64% 0px' });
    for (const sec of sections) spyObserver.observe(sec);
  }

  window.addEventListener('scroll', () => {
    if (getSiteStyle() !== 'business') return;
    header.classList.toggle('is-scrolled', window.scrollY > 14);
  }, { passive: true });

  // --- 6. Subtle Warm Specular Glaze on Hover ---
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  let activeCard = null;
  let pointerRaf = 0;
  let lastClientX = 0;
  let lastClientY = 0;

  sectorsContainer.addEventListener('pointermove', event => {
    if (!finePointer.matches || event.pointerType === 'touch') return;
    const card = event.target instanceof Element ? event.target.closest('.biz-card') : null;
    if (!card) return;
    activeCard = card;
    lastClientX = event.clientX;
    lastClientY = event.clientY;
    if (!pointerRaf) {
      pointerRaf = requestAnimationFrame(() => {
        pointerRaf = 0;
        if (!activeCard) return;
        const rect = activeCard.getBoundingClientRect();
        activeCard.style.setProperty('--mx', `${Math.round(lastClientX - rect.left)}px`);
        activeCard.style.setProperty('--my', `${Math.round(lastClientY - rect.top)}px`);
      });
    }
  }, { passive: true });

  // --- 7. Event Delegation & Controls ---
  filterInput.addEventListener('input', () => {
    filterKeyword = filterInput.value;
    if (activeEngine === 'local') {
      queryInput.value = filterKeyword;
      clearQueryBtn.hidden = !filterKeyword;
    }
    renderWorkspace();
  });

  clearFilterBtn.addEventListener('click', () => {
    filterInput.value = '';
    filterKeyword = '';
    if (activeEngine === 'local') {
      queryInput.value = '';
      clearQueryBtn.hidden = true;
    }
    renderWorkspace();
    filterInput.focus();
  });

  shell.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const starBtn = target.closest('[data-star-id]');
    if (starBtn) {
      event.preventDefault();
      event.stopPropagation();
      toggleStar(starBtn.getAttribute('data-star-id'));
      return;
    }

    const visitLink = target.closest('[data-visit-id]');
    if (visitLink) {
      recordVisit(visitLink.getAttribute('data-visit-id'));
      return;
    }

    const themeBtn = target.closest('[data-toggle-biz-theme]');
    if (themeBtn) {
      setBizTheme(getBizTheme() === 'dark' ? 'light' : 'dark');
      return;
    }

    const shelfBtn = target.closest('[data-shelf-mode]');
    if (shelfBtn) {
      shelfMode = shelfBtn.getAttribute('data-shelf-mode') === 'recent' ? 'recent' : 'starred';
      for (const b of shell.querySelectorAll('[data-shelf-mode]')) {
        b.setAttribute('aria-selected', String(b === shelfBtn));
      }
      renderPinnedShelf();
      return;
    }

    if (target.closest('[data-open-full-shelf]')) {
      viewMode = shelfMode;
      for (const b of shell.querySelectorAll('[data-biz-view]')) {
        b.setAttribute('aria-selected', String(b.getAttribute('data-biz-view') === viewMode));
      }
      renderWorkspace();
      shell.querySelector('#biz-workspace')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    const viewBtn = target.closest('[data-biz-view]');
    if (viewBtn) {
      viewMode = viewBtn.getAttribute('data-biz-view');
      for (const b of shell.querySelectorAll('[data-biz-view]')) {
        b.setAttribute('aria-selected', String(b === viewBtn));
      }
      renderWorkspace();
      return;
    }

    const sectorBtn = target.closest('[data-sector-filter]');
    if (sectorBtn) {
      const sectorId = sectorBtn.getAttribute('data-sector-filter');
      viewMode = 'all';
      for (const b of shell.querySelectorAll('[data-biz-view]')) {
        b.setAttribute('aria-selected', String(b.getAttribute('data-biz-view') === 'all'));
      }
      activeSectorFilter = sectorId;
      for (const b of shell.querySelectorAll('[data-sector-filter]')) {
        b.setAttribute('aria-current', String(b === sectorBtn));
      }
      renderWorkspace();
      return;
    }

    const jumpLink = target.closest('[data-biz-jump]');
    if (jumpLink) {
      const sid = jumpLink.getAttribute('data-biz-jump');
      if (viewMode !== 'all' || (activeSectorFilter !== 'all' && activeSectorFilter !== sid)) {
        viewMode = 'all';
        activeSectorFilter = 'all';
        for (const b of shell.querySelectorAll('[data-biz-view]')) {
          b.setAttribute('aria-selected', String(b.getAttribute('data-biz-view') === 'all'));
        }
        for (const b of shell.querySelectorAll('[data-sector-filter]')) {
          b.setAttribute('aria-current', String(b.getAttribute('data-sector-filter') === 'all'));
        }
        renderWorkspace();
      }
      const dest = shell.querySelector(`#biz-sector-${sid}`);
      if (dest) {
        event.preventDefault();
        dest.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }

    const densityBtn = target.closest('[data-density]');
    if (densityBtn) {
      const next = densityBtn.getAttribute('data-density');
      density = next === 'compact' || next === 'ledger' ? next : 'standard';
      shell.dataset.density = density;
      try { localStorage.setItem(DENSITY_KEY, density); } catch {}
      for (const b of shell.querySelectorAll('[data-density]')) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-density') === density));
      }
      return;
    }

    if (target.closest('[data-reset-view]')) {
      viewMode = 'all';
      activeSectorFilter = 'all';
      filterKeyword = '';
      filterInput.value = '';
      if (activeEngine === 'local') {
        queryInput.value = '';
        clearQueryBtn.hidden = true;
      }
      for (const b of shell.querySelectorAll('[data-biz-view]')) {
        b.setAttribute('aria-selected', String(b.getAttribute('data-biz-view') === 'all'));
      }
      for (const b of shell.querySelectorAll('[data-sector-filter]')) {
        b.setAttribute('aria-current', String(b.getAttribute('data-sector-filter') === 'all'));
      }
      renderWorkspace();
      return;
    }

    if (target.closest('[data-clear-recent]')) {
      recentIds = [];
      saveJsonList(RECENT_KEY, recentIds);
      updateCounts();
      renderPinnedShelf();
      renderWorkspace();
      showStyleToast('已清空近期访问足迹');
      return;
    }

    if (target.closest('[data-biz-top]')) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (target.closest('[data-open-cmdk]')) {
      openCmdk();
      return;
    }

    if (target.closest('[data-close-cmdk]') || target === cmdkDialog) {
      cmdkDialog.close();
    }
  });

  // --- 8. Global Command Palette (Ctrl+K / Cmd+K) & Alt+1~8 Desk Shortcuts ---
  function buildCmdkEntries(rawQuery) {
    const q = rawQuery.trim().toLocaleLowerCase();
    const actions = [
      {
        kind: 'action',
        title: getBizTheme() === 'dark' ? '切换为 洞石宣纸 · 日间建筑主题' : '切换为 黑曜流金 · 夜间观星主题',
        sub: '外观材质 · 切换双主题建筑光影与配色',
        run: () => setBizTheme(getBizTheme() === 'dark' ? 'light' : 'dark'),
      },
      {
        kind: 'action',
        title: '切换排版：画册 / 矩阵 / 投研清单',
        sub: '目录视图 · 在三种专业信息密度间轮换',
        run: () => {
          const order = ['standard', 'compact', 'ledger'];
          const next = order[(order.indexOf(density) + 1) % order.length];
          shell.querySelector(`[data-density="${next}"]`)?.click();
        },
      },
      {
        kind: 'action',
        title: '切换为 我的世界 · 2D 像素画卷首页',
        sub: '风格切换 · 返回像素海岛插画模式',
        run: () => switchSiteStyle('craft'),
      },
      {
        kind: 'action',
        title: '进入 3D 沉浸像素家园',
        sub: 'Three.js 世界 · 自由漫游海岛、航母与书房',
        run: () => { location.href = '?view=3d'; },
      },
      {
        kind: 'action',
        title: '打开 网址目录与 JSON 备份管理',
        sub: '数据维护 · 新增网址、导入或导出本地备份',
        run: () => { location.href = 'directory.html?zone=blog&home=1'; },
      },
    ].filter(a => !q || (a.title + ' ' + a.sub).toLocaleLowerCase().includes(q));

    const siteResults = q
      ? searchItems(rawQuery, 18)
      : flatItems
        .filter(item => starredIds.has(item.id))
        .concat(flatItems)
        .filter((v, i, arr) => arr.indexOf(v) === i)
        .slice(0, 12);

    return [
      ...siteResults.map(site => ({ kind: 'site', site })),
      ...actions,
    ];
  }

  function renderCmdkList() {
    cmdkMatches = buildCmdkEntries(cmdkInput.value);
    if (cmdkIndex >= cmdkMatches.length) cmdkIndex = 0;
    const engineKey = Object.hasOwn(providers, activeEngine) ? activeEngine : 'baidu';
    if (!cmdkMatches.length) {
      cmdkList.innerHTML = `<div class="biz-cmdk-empty">未匹配到站内馆藏，按 <kbd>Enter</kbd> 使用 ${esc(providers[engineKey].label)} 检索 “${esc(cmdkInput.value.trim())}”</div>`;
      return;
    }
    cmdkList.innerHTML = cmdkMatches.map((item, idx) => {
      if (item.kind === 'site') {
        const s = item.site;
        return `
          <button type="button" class="biz-cmdk-item ${idx === cmdkIndex ? 'is-active' : ''}" data-cmdk-idx="${idx}" role="option" aria-selected="${idx === cmdkIndex}">
            ${renderMarkHtml(s, 28)}
            <span class="biz-cmdk-copy">
              <strong>${esc(s.displayTitle)}</strong>
              <small>${esc(s.groupTitle)} · ${esc(s.displayDesc)}</small>
            </span>
            <span class="biz-cmdk-tag">${esc(s.host)} ↗</span>
          </button>
        `;
      }
      return `
        <button type="button" class="biz-cmdk-item is-command ${idx === cmdkIndex ? 'is-active' : ''}" data-cmdk-idx="${idx}" role="option" aria-selected="${idx === cmdkIndex}">
          <span class="biz-mark is-seal"><b class="biz-mark-fallback">⌘</b></span>
          <span class="biz-cmdk-copy">
            <strong>${esc(item.title)}</strong>
            <small>${esc(item.sub)}</small>
          </span>
          <span class="biz-cmdk-tag">指令</span>
        </button>
      `;
    }).join('');
    bindBrokenIcons(cmdkList);
    cmdkList.querySelector('.biz-cmdk-item.is-active')?.scrollIntoView({ block: 'nearest' });
  }

  function executeCmdkItem(index) {
    const chosen = cmdkMatches[index];
    if (!chosen) {
      const q = cmdkInput.value.trim();
      if (q) {
        const engineKey = Object.hasOwn(providers, activeEngine) ? activeEngine : 'baidu';
        const p = providers[engineKey];
        const url = new URL(p.action);
        url.searchParams.set(p.query, q);
        cmdkDialog.close();
        window.open(url.href, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    cmdkDialog.close();
    if (chosen.kind === 'site') {
      recordVisit(chosen.site.id);
      window.open(chosen.site.url, '_blank', 'noopener,noreferrer');
    } else {
      chosen.run();
    }
  }

  function openCmdk() {
    cmdkInput.value = '';
    cmdkIndex = 0;
    renderCmdkList();
    cmdkDialog.showModal();
    cmdkInput.focus();
  }

  cmdkInput.addEventListener('input', () => {
    cmdkIndex = 0;
    renderCmdkList();
  });

  cmdkInput.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (cmdkMatches.length) cmdkIndex = (cmdkIndex + 1) % cmdkMatches.length;
      renderCmdkList();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (cmdkMatches.length) cmdkIndex = (cmdkIndex - 1 + cmdkMatches.length) % cmdkMatches.length;
      renderCmdkList();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      executeCmdkItem(cmdkIndex);
    }
  });

  cmdkList.addEventListener('click', event => {
    const btn = event.target instanceof Element ? event.target.closest('[data-cmdk-idx]') : null;
    if (!btn) return;
    executeCmdkItem(Number(btn.getAttribute('data-cmdk-idx')));
  });

  window.addEventListener('keydown', event => {
    if (getSiteStyle() !== 'business' || document.documentElement.classList.contains('world-mode')) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (cmdkDialog.open) cmdkDialog.close();
      else openCmdk();
      return;
    }
    if (event.altKey && !event.ctrlKey && !event.metaKey && /^[1-8]$/.test(event.key)) {
      const slot = Number(event.key) - 1;
      const list = getPinnedDeskEntries().slice(0, 8);
      const targetItem = list[slot];
      if (targetItem) {
        event.preventDefault();
        recordVisit(targetItem.id);
        window.open(targetItem.url, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    const typing = event.target instanceof Element && (event.target.closest('input,textarea,select') || event.target.isContentEditable);
    if (!typing && !cmdkDialog.open && event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      queryInput.focus();
      queryInput.select();
    }
  });

  // --- 9. Ingest Shared Navigation Data Snapshot ---
  function ingestSnapshot(snapshot) {
    if (!snapshot || !Array.isArray(snapshot.groups)) return;
    directoryGroups = snapshot.groups;
    flatItems = [];
    itemById = new Map();

    for (const group of directoryGroups) {
      for (const item of group.items) {
        if (itemById.has(item.id)) continue;
        const host = cleanDomain(item.url);
        const curated = CURATED_SITES[item.id] || {};
        const displayTitle = curated.displayTitle || item.name;
        const displayDesc = curated.desc || item.description || `${group.title} · ${host}`;
        const badge = curated.badge || item.section || '';
        const enriched = {
          ...item,
          host,
          displayTitle,
          displayDesc,
          badge,
          svgKey: curated.svg || '',
          ignoreLocalIcon: Boolean(curated.ignoreLocalIcon),
          inferredSvg: inferDomainSvg(host, group.id),
          localIcon: resolveLocalIcon(item.icon),
          groupId: group.id,
          groupTitle: group.title,
          searchBlob: [
            item.name,
            displayTitle,
            item.url,
            host,
            item.description,
            displayDesc,
            badge,
            item.section,
            group.title,
            ...(item.aliases || []),
          ].filter(Boolean).join(' ').toLocaleLowerCase(),
        };
        itemById.set(item.id, enriched);
        flatItems.push(enriched);
      }
    }

    updateCounts();
    renderPinnedShelf();
    renderWorkspace();
    requestAnimationFrame(updateEngineGlider);
  }

  document.addEventListener('li-directory-update', event => ingestSnapshot(event.detail));
  if (window.__liDirectorySnapshot) {
    ingestSnapshot(window.__liDirectorySnapshot);
  }
}
