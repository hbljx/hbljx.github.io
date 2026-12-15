import { providers } from './search-providers.js';
import { getCountdownPeriods } from './about-countdown.js';
import { getBizTheme, getSiteStyle, setBizTheme, showStyleToast, switchSiteStyle } from './style-switcher.js';

const STARRED_KEY = 'li-biz-starred-v1';
const RECENT_KEY = 'li-biz-recent-v1';
const DENSITY_KEY = 'li-biz-density';

const DEFAULT_STARS = [
  'site-1jzpuzc', // QDII 型基金申购限额监控
  'site-k2h6x8',  // 纳指开门日报
  'site-1ksrjxd', // 文章知网
  'site-7v5wl4',  // 无限画布
];

const SECTORS = [
  {
    id: 'core',
    name: '常用与快捷',
    short: '常用直达',
    en: 'CORE & FREQUENT',
    desc: '高频办公入口、日常必备站点与随手星标收藏。',
    groups: ['quickLinks', 'common-sites', 'bookmarks-f1'],
    accent: '#2563eb',
    icon: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="2.5" width="6.2" height="6.2" rx="1.5"/><rect x="11.3" y="2.5" width="6.2" height="6.2" rx="1.5"/><rect x="2.5" y="11.3" width="6.2" height="6.2" rx="1.5"/><path d="M14.4 11.3v6.2M11.3 14.4h6.2"/></svg>',
  },
  {
    id: 'ai',
    name: 'AI 与智能研发',
    short: 'AI 研发',
    en: 'AI & DEVELOPER HUB',
    desc: '大模型对话、视觉生成、API 网关中转与算力服务。',
    groups: ['ai', 'bookmarks-f5', 'bookmarks-f6', 'bookmarks-f8'],
    accent: '#4f46e5',
    icon: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2.2 11.9 7l4.9 1.9-4.9 1.9L10 15.6 8.1 10.8 3.2 8.9 8.1 7 10 2.2Z"/><path d="M15.8 14.2l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8.8-1.9Z"/></svg>',
  },
  {
    id: 'finance',
    name: '金融与行情数据',
    short: '金融行情',
    en: 'MARKETS & MACRO INDICES',
    desc: '全球指数日报、跨境 QDII 额度监控、国债收益率与宏观数据。',
    groups: ['bookmarks-f2'],
    accent: '#0284c7',
    icon: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 16.8h15"/><path d="m3.5 12.6 4.1-4.1 3.1 2.7 5.3-5.7"/><path d="M12.6 5.5H16v3.4"/></svg>',
  },
  {
    id: 'creative',
    name: '办公与创意设计',
    short: '办公创意',
    en: 'OFFICE, DESIGN & KNOWLEDGE',
    desc: '文档生产力套件、视觉图像设计素材、电子文献与高清壁纸。',
    groups: ['office', 'design', 'books', 'bookmarks-f4'],
    accent: '#7c3aed',
    icon: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2.5 2.5 6.3 10 10l7.5-3.7L10 2.5Z"/><path d="m2.5 10 7.5 3.8L17.5 10"/><path d="m2.5 13.7 7.5 3.8 7.5-3.8"/></svg>',
  },
  {
    id: 'engineering',
    name: '软件与系统工具',
    short: '软件系统',
    en: 'SOFTWARE & INFRASTRUCTURE',
    desc: '前沿软件评测资讯、全球网络连通、专业软件库与系统维护。',
    groups: ['software-news', 'network', 'software', 'activation'],
    accent: '#0d9488',
    icon: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2.3" y="3.2" width="15.4" height="13.6" rx="2.2"/><path d="m6.2 8.2 2.4 2-2.4 2M10.5 12.2h3.3"/></svg>',
  },
  {
    id: 'audio',
    name: '影音与灵感媒体',
    short: '影音媒体',
    en: 'AUDIO & STREAMING SERVICES',
    desc: '无损音源解析、多平台音乐接口与办公专注伴奏资源。',
    groups: ['bookmarks-f3'],
    accent: '#db2777',
    icon: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5v3a1.5 1.5 0 0 0 1.5 1.5H7v-6H5.5A1.5 1.5 0 0 0 4 10.5Zm12 0v3a1.5 1.5 0 0 1-1.5 1.5H13v-6h1.5a1.5 1.5 0 0 1 1.5 1.5Z"/><path d="M4 11V9.5a6 6 0 0 1 12 0V11"/></svg>',
  },
  {
    id: 'community',
    name: '社区与公共资源',
    short: '社区资源',
    en: 'COMMUNITIES & PUBLIC GOOD',
    desc: '技术开发者社区精选专题、行业交流与社会公益平台。',
    groups: ['bookmarks-f7', 'charity'],
    accent: '#d97706',
    icon: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7.4"/><path d="M2.8 10h14.4M10 2.6c2.1 2 3.2 4.6 3.2 7.4 0 2.8-1.1 5.4-3.2 7.4-2.1-2-3.2-4.6-3.2-7.4 0-2.8 1.1-5.4 3.2-7.4Z"/></svg>',
  },
];

const ENGINE_ICONS = {
  baidu: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><circle cx="6" cy="6.2" r="1.7" fill="currentColor"/><circle cx="9.6" cy="4.4" r="1.7" fill="currentColor"/><circle cx="13.5" cy="5.6" r="1.7" fill="currentColor"/><circle cx="15.3" cy="9.2" r="1.6" fill="currentColor"/><path fill="currentColor" d="M10.1 8.4c-2.5 0-4.7 1.9-4.7 4.4 0 1.9 1.3 3.1 3.1 3.1 1 0 1.7-.3 2.5-.3.7 0 1.3.3 2.2.3 1.7 0 2.8-1.1 2.8-2.7 0-2.4-2.8-4.8-5.9-4.8Z"/></svg>',
  bing: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M5.2 2.4 8.3 3.5v9.4l4.5-2.6-2.1-1-.6-2.4 6 2.5v2.8l-8.4 4.9-2.5-1.4V2.4Z"/></svg>',
  google: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M10.2 8.5v3.1h4.4c-.4 1.9-2.1 3.2-4.4 3.2-2.7 0-4.9-2.2-4.9-4.8s2.2-4.8 4.9-4.8c1.3 0 2.4.5 3.2 1.2l2.3-2.2C14.3 2.9 12.4 2 10.2 2 5.7 2 2 5.6 2 10s3.7 8 8.2 8c4.7 0 7.8-3.3 7.8-7.9 0-.6-.1-1.1-.2-1.6h-7.6Z"/></svg>',
  yuanbao: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M10 2.5 12 6.8l4.5 1.3-3.6 3 1 4.5L10 13.3l-3.9 2.3 1-4.5-3.6-3L8 6.8 10 2.5Z"/></svg>',
};

const ENGINE_SUBS = {
  baidu: '中文综合检索',
  bing: '国际与学术搜索',
  google: '全球技术与资讯',
  yuanbao: '腾讯 AI 深度问答',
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

function monogramHue(seed) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const palette = [215, 226, 198, 245, 172, 262, 190, 32];
  return palette[hash % palette.length];
}

function monogramText(name) {
  const trimmed = String(name || '').trim();
  if (!trimmed) return 'L';
  const ascii = trimmed.match(/^[A-Za-z0-9]{1,2}/);
  return ascii ? ascii[0].toUpperCase() : [...trimmed][0];
}

function readJsonList(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [...fallback];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(x => typeof x === 'string') : [...fallback];
  } catch {
    return [...fallback];
  }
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

function greetingForHour(hour) {
  if (hour < 6) return '夜深了，专注亦需劳逸结合';
  if (hour < 12) return '上午好，开启高效工作流';
  if (hour < 14) return '中午好，祝您午间状态充沛';
  if (hour < 18) return '下午好，保持节奏稳步推进';
  return '晚上好，欢迎回到商务工作台';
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

  let starredIds = new Set(readJsonList(STARRED_KEY, DEFAULT_STARS));
  let recentIds = readJsonList(RECENT_KEY, []);
  let density = (() => {
    try { return localStorage.getItem(DENSITY_KEY) === 'compact' ? 'compact' : 'standard'; }
    catch { return 'standard'; }
  })();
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
    <div class="biz-ambient" aria-hidden="true">
      <div class="biz-ambient-glow"></div>
      <div class="biz-ambient-grid"></div>
    </div>

    <header class="biz-header" id="biz-header">
      <div class="biz-header-inner">
        <a class="biz-brand" href="#biz-top" aria-label="Li+ 商务导航首页">
          <span class="biz-brand-mark" aria-hidden="true">
            <span>Li</span><i>+</i>
          </span>
          <span class="biz-brand-text">
            <strong>Li+ 商务导航</strong>
            <small>EXECUTIVE PORTAL</small>
          </span>
        </a>

        <nav class="biz-top-nav" aria-label="商务板块直达">
          ${SECTORS.map(sector => `<a href="#biz-sector-${sector.id}" data-biz-jump="${sector.id}">${esc(sector.short)}</a>`).join('')}
        </nav>

        <div class="biz-header-actions">
          <button type="button" class="biz-cmdk-trigger" data-open-cmdk aria-label="打开全局快速检索 (Ctrl+K)">
            <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.6"/><path d="m13 13 4.2 4.2" stroke-linecap="round"/></svg>
            <span class="biz-cmdk-label">快速检索</span>
            <kbd>Ctrl K</kbd>
          </button>

          <button type="button" class="biz-icon-btn" data-toggle-biz-theme title="切换皓白/深邃商务主题" aria-label="切换皓白与深邃商务主题">
            <svg class="biz-icon-sun" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10" cy="10" r="3.6"/><path stroke-linecap="round" d="M10 2.2v2M10 15.8v2M2.2 10h2M15.8 10h2M4.5 4.5l1.4 1.4M14.1 14.1l1.4 1.4M15.5 4.5l-1.4 1.4M5.9 14.1l-1.4 1.4"/></svg>
            <svg class="biz-icon-moon" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M15.6 12.8A6.5 6.5 0 0 1 7.2 4.4a6.6 6.6 0 1 0 8.4 8.4Z"/></svg>
          </button>

          <a class="biz-manage-link" href="directory.html?zone=blog&home=1" title="管理与备份本地网址目录">
            <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M3 5.2A1.7 1.7 0 0 1 4.7 3.5h3.5l1.6 1.8h5.5A1.7 1.7 0 0 1 17 7v7.8a1.7 1.7 0 0 1-1.7 1.7H4.7A1.7 1.7 0 0 1 3 14.8V5.2Z"/></svg>
            <span>目录管理</span>
          </a>

          <button type="button" class="biz-style-switch" data-switch-style="craft" title="切换为我的世界像素风格" aria-label="切换为我的世界像素风格">
            <svg class="biz-cube-svg" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <path fill="#34d399" d="M10 2 17.5 6.2 10 10.4 2.5 6.2 10 2Z"/>
              <path fill="#10b981" d="M2.5 6.2 10 10.4V18L2.5 13.8V6.2Z"/>
              <path fill="#059669" d="M17.5 6.2 10 10.4V18l7.5-4.2V6.2Z"/>
            </svg>
            <span>像素风格</span>
          </button>
        </div>
      </div>
    </header>

    <div class="biz-page" id="biz-top">
      <section class="biz-hero" aria-labelledby="biz-hero-title">
        <div class="biz-telemetry">
          <div class="biz-greeting-wrap">
            <span class="biz-live-dot" aria-hidden="true"></span>
            <span class="biz-clock" data-biz-clock>--:--</span>
            <span class="biz-divider" aria-hidden="true">·</span>
            <span class="biz-date" data-biz-date>正在同步时间</span>
            <span class="biz-divider biz-hide-sm" aria-hidden="true">·</span>
            <span class="biz-greeting biz-hide-sm" data-biz-greeting>欢迎使用商务工作台</span>
          </div>
          <div class="biz-horizon-pills" aria-label="周期进度概览">
            <div class="biz-kpi-pill" data-biz-kpi="week">
              <span>本周剩余 <strong data-kpi-days>—</strong> 天</span>
              <i aria-hidden="true"><b data-kpi-bar></b></i>
            </div>
            <div class="biz-kpi-pill" data-biz-kpi="month">
              <span>本月剩余 <strong data-kpi-days>—</strong> 天</span>
              <i aria-hidden="true"><b data-kpi-bar></b></i>
            </div>
            <div class="biz-kpi-pill biz-hide-sm" data-biz-kpi="year">
              <span>全年剩余 <strong data-kpi-days>—</strong> 天</span>
              <i aria-hidden="true"><b data-kpi-bar></b></i>
            </div>
          </div>
        </div>

        <div class="biz-hero-center">
          <div class="biz-title-block">
            <p class="biz-eyebrow">INTELLIGENT EXECUTIVE NAVIGATION</p>
            <h1 id="biz-hero-title">全域检索，<span>智享高效办公</span></h1>
          </div>

          <form class="biz-search-form" action="https://www.baidu.com/s" method="get" target="_blank" rel="noopener noreferrer" role="search" aria-label="商务全域搜索">
            <div class="biz-engine-tabs" role="radiogroup" aria-label="选择搜索引擎">
              <span class="biz-engine-glider" aria-hidden="true"></span>
              ${Object.entries(providers).map(([id, p]) => `
                <label class="biz-engine-tab" data-engine-tab="${id}">
                  <input type="radio" name="biz-engine" value="${id}" ${id === activeEngine ? 'checked' : ''}>
                  ${ENGINE_ICONS[id] || ''}
                  <span class="biz-engine-name">${esc(p.label)}</span>
                  <small class="biz-engine-sub">${esc(ENGINE_SUBS[id] || '')}</small>
                </label>
              `).join('')}
            </div>

            <div class="biz-omnibox">
              <span class="biz-omnibox-badge" data-omnibox-badge aria-hidden="true">${ENGINE_ICONS[activeEngine] || ''}</span>
              <label class="visually-hidden" for="biz-query">输入搜索关键词</label>
              <input id="biz-query" type="search" name="wd" placeholder="百度一下，你就知道" autocomplete="off" maxlength="2000">
              <button type="button" class="biz-query-clear" data-clear-query hidden aria-label="清空输入">×</button>
              <kbd class="biz-slash-hint" aria-hidden="true">/</kbd>
              <button type="submit" class="biz-search-submit" aria-label="使用百度搜索">
                <span>搜索</span>
                <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M5 15 15 5M7.5 5H15v7.5"/></svg>
              </button>
            </div>

            <div class="biz-suggest" data-biz-suggest hidden role="listbox" aria-label="站内网址智能匹配"></div>
          </form>

          <div class="biz-quick-dock" aria-label="高频直达栏">
            <span class="biz-quick-label">高频直达</span>
            <div class="biz-quick-list" data-biz-quick></div>
          </div>
        </div>
      </section>

      <div class="biz-workspace">
        <aside class="biz-sidebar" aria-label="工作台视图与分类">
          <div class="biz-side-card">
            <div class="biz-side-heading">工作台视图</div>
            <div class="biz-view-nav" role="tablist" aria-label="切换网址视图">
              <button type="button" role="tab" aria-selected="true" data-biz-view="all">
                <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="2.5" y="3" width="15" height="14" rx="2"/><path d="M2.5 7.5h15M7.5 7.5V17"/></svg>
                <span>全部业务板块</span>
                <b data-count-all>0</b>
              </button>
              <button type="button" role="tab" aria-selected="false" data-biz-view="starred">
                <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path stroke-linejoin="round" d="m10 2.6 2.3 4.6 5.1.7-3.7 3.6.9 5.1-4.6-2.4-4.6 2.4.9-5.1-3.7-3.6 5.1-.7L10 2.6Z"/></svg>
                <span>星标常用</span>
                <b data-count-starred>0</b>
              </button>
              <button type="button" role="tab" aria-selected="false" data-biz-view="recent">
                <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10" cy="10" r="7.3"/><path stroke-linecap="round" d="M10 5.8v4.5l3 1.8"/></svg>
                <span>最近访问</span>
                <b data-count-recent>0</b>
              </button>
            </div>
          </div>

          <div class="biz-side-card">
            <div class="biz-side-heading">业务板块索引</div>
            <nav class="biz-sector-nav" aria-label="业务板块导航">
              <button type="button" class="biz-sector-btn" data-sector-filter="all" aria-current="true">
                <span class="biz-sector-icon"><svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="7.2"/><path d="M6.8 10h6.4M10 6.8v6.4" stroke-linecap="round"/></svg></span>
                <span class="biz-sector-label">显示全部板块</span>
                <b data-sector-count="all">0</b>
              </button>
              ${SECTORS.map(sector => `
                <button type="button" class="biz-sector-btn" data-sector-filter="${sector.id}" style="--sector-accent:${sector.accent}">
                  <span class="biz-sector-icon">${sector.icon}</span>
                  <span class="biz-sector-label">${esc(sector.name)}</span>
                  <b data-sector-count="${sector.id}">0</b>
                </button>
              `).join('')}
            </nav>
          </div>

          <div class="biz-side-card biz-schedule-card" aria-label="时间进度面板">
            <div class="biz-side-heading">周期经营看板</div>
            <div class="biz-schedule-list">
              <div class="biz-schedule-row" data-biz-gauge="week">
                <div class="biz-schedule-meta"><span>本周剩余</span><strong data-gauge-text>—</strong></div>
                <div class="biz-schedule-track"><i data-gauge-fill></i></div>
              </div>
              <div class="biz-schedule-row" data-biz-gauge="month">
                <div class="biz-schedule-meta"><span>本月剩余</span><strong data-gauge-text>—</strong></div>
                <div class="biz-schedule-track"><i data-gauge-fill></i></div>
              </div>
              <div class="biz-schedule-row" data-biz-gauge="year">
                <div class="biz-schedule-meta"><span>本年剩余</span><strong data-gauge-text>—</strong></div>
                <div class="biz-schedule-track"><i data-gauge-fill></i></div>
              </div>
            </div>
            <div class="biz-side-portal">
              <a href="?view=3d" class="biz-3d-entry">
                <span>探索 3D 沉浸家园</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
        </aside>

        <main class="biz-main" id="biz-main" aria-label="商务网址导航目录">
          <div class="biz-toolbar">
            <div class="biz-filter-box">
              <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.5"/><path d="m13 13 4.2 4.2" stroke-linecap="round"/></svg>
              <label class="visually-hidden" for="biz-filter">筛选导航站点</label>
              <input id="biz-filter" type="search" placeholder="筛选站内网址、域名、分类或别名..." autocomplete="off">
              <button type="button" class="biz-filter-clear" data-clear-filter hidden aria-label="清除筛选">×</button>
            </div>

            <div class="biz-toolbar-right">
              <span class="biz-result-stat" data-biz-stat role="status">正在加载目录...</span>
              <div class="biz-density-switch" role="group" aria-label="卡片布局密度">
                <button type="button" data-density="standard" aria-pressed="${density === 'standard'}" title="标准详情卡片">
                  <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="2.5" y="3" width="6.3" height="6" rx="1.3"/><rect x="11.2" y="3" width="6.3" height="6" rx="1.3"/><rect x="2.5" y="11" width="6.3" height="6" rx="1.3"/><rect x="11.2" y="11" width="6.3" height="6" rx="1.3"/></svg>
                  <span>标准</span>
                </button>
                <button type="button" data-density="compact" aria-pressed="${density === 'compact'}" title="高密度矩阵视图">
                  <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path stroke-linecap="round" d="M3 5h14M3 10h14M3 15h14"/></svg>
                  <span>紧凑</span>
                </button>
              </div>
            </div>
          </div>

          <div class="biz-sectors" data-biz-sectors></div>
        </main>
      </div>

      <section class="biz-about" aria-labelledby="biz-about-title">
        <div class="biz-about-header">
          <div>
            <p class="biz-eyebrow">ABOUT LI+ WORKSPACE</p>
            <h2 id="biz-about-title">以专业工具体系，驱动高确定性产出</h2>
          </div>
          <p class="biz-about-lead">专注效率软件工程、AI 生产力落地、专业硬件配置与数字化内容沉淀，将高频工具井然有序地纳入一套工作台。</p>
        </div>
        <div class="biz-about-grid">
          <article class="biz-about-card">
            <span class="biz-about-index">01 / DIGITAL WORKFLOW</span>
            <h3>软件工程与 AI 生产力</h3>
            <p>深度整合 Photoshop、Premiere、InDesign、WordPress 与前沿大模型 API 工具链，将复杂创意与内容制作沉淀为标准化SOP。</p>
            <div class="biz-tag-row"><span>AI 工作流</span><span>Adobe 套件</span><span>WordPress</span><span>效率工程</span></div>
          </article>
          <article class="biz-about-card">
            <span class="biz-about-index">02 / HARDWARE & STUDIO</span>
            <h3>专业硬件与摄制系统</h3>
            <p>围绕主力工作站维护、人体工学外设矩阵以及多机位拍摄与活动直播方案，以最优投入产出比构建稳定顺手的生产力环境。</p>
            <div class="biz-tag-row"><span>工作站维护</span><span>外设矩阵</span><span>商业摄制</span><span>多机位直播</span></div>
          </article>
          <article class="biz-about-card">
            <span class="biz-about-index">03 / KNOWLEDGE ARCHIVE</span>
            <h3>知识管理与内容实践</h3>
            <p>持续运营公众号「践行」，用结构化图文与实战视频记录每一次技术探索，让工具经验可检索、可复用、可分享。</p>
            <div class="biz-tag-row"><span>图文方法论</span><span>视频实录</span><span>公众号践行</span><span>精选导航</span></div>
          </article>
        </div>
      </section>

      <footer class="biz-footer">
        <div class="biz-footer-brand">
          <span class="biz-brand-mark biz-brand-mark-sm" aria-hidden="true"><span>Li</span><i>+</i></span>
          <div>
            <strong>Li+ 商务导航</strong>
            <span>Executive Navigation & Productivity Portal</span>
          </div>
        </div>
        <div class="biz-footer-icp">鲁ICP备18009664号</div>
        <div class="biz-footer-links">
          <a href="directory.html?zone=blog&home=1">管理网址目录</a>
          <button type="button" data-switch-style="craft">切换像素风格</button>
          <button type="button" data-biz-top>返回顶部 ↑</button>
        </div>
      </footer>
    </div>

    <dialog class="biz-cmdk" id="biz-cmdk" aria-label="商务工作台全局命令面板">
      <div class="biz-cmdk-box">
        <div class="biz-cmdk-head">
          <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.6"/><path d="m13 13 4.2 4.2" stroke-linecap="round"/></svg>
          <input type="search" id="biz-cmdk-input" placeholder="输入网站名称、域名、分类或快捷命令..." autocomplete="off">
          <button type="button" class="biz-cmdk-esc" data-close-cmdk>ESC</button>
        </div>
        <div class="biz-cmdk-list" data-cmdk-list role="listbox"></div>
        <div class="biz-cmdk-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
          <span><kbd>Enter</kbd> 打开</span>
          <span><kbd>Esc</kbd> 关闭</span>
        </div>
      </div>
    </dialog>
  `;

  const header = shell.querySelector('#biz-header');
  const form = shell.querySelector('.biz-search-form');
  const queryInput = shell.querySelector('#biz-query');
  const clearQueryBtn = shell.querySelector('[data-clear-query]');
  const omniboxBadge = shell.querySelector('[data-omnibox-badge]');
  const submitBtn = shell.querySelector('.biz-search-submit');
  const glider = shell.querySelector('.biz-engine-glider');
  const suggestBox = shell.querySelector('[data-biz-suggest]');
  const quickList = shell.querySelector('[data-biz-quick]');
  const filterInput = shell.querySelector('#biz-filter');
  const clearFilterBtn = shell.querySelector('[data-clear-filter]');
  const sectorsContainer = shell.querySelector('[data-biz-sectors]');
  const statLabel = shell.querySelector('[data-biz-stat]');
  const cmdkDialog = shell.querySelector('#biz-cmdk');
  const cmdkInput = shell.querySelector('#biz-cmdk-input');
  const cmdkList = shell.querySelector('[data-cmdk-list]');

  // --- 1. Search Engine Selection & Sliding Glider ---
  function updateEngineGlider() {
    const activeLabel = form.querySelector(`.biz-engine-tab[data-engine-tab="${activeEngine}"]`);
    if (!activeLabel || !glider) return;
    glider.style.width = `${activeLabel.offsetWidth}px`;
    glider.style.transform = `translateX(${activeLabel.offsetLeft}px)`;
  }

  function applyEngine(id, broadcast = false) {
    const next = Object.hasOwn(providers, id) ? id : 'baidu';
    activeEngine = next;
    const provider = providers[next];
    form.action = provider.action;
    form.dataset.engine = next;
    queryInput.name = provider.query;
    queryInput.placeholder = provider.placeholder;
    submitBtn.setAttribute('aria-label', `使用${provider.label}搜索`);
    omniboxBadge.innerHTML = ENGINE_ICONS[next] || '';
    for (const radio of form.querySelectorAll('input[name="biz-engine"]')) {
      radio.checked = radio.value === next;
    }
    requestAnimationFrame(updateEngineGlider);
    if (broadcast) {
      try { localStorage.setItem('li-search-engine', next); } catch {}
      window.dispatchEvent(new CustomEvent('li-engine-change', { detail: { engine: next, source: form } }));
    }
    if (!suggestBox.hidden) renderSuggestions();
  }

  applyEngine(activeEngine, false);
  window.addEventListener('resize', () => requestAnimationFrame(updateEngineGlider), { passive: true });
  window.addEventListener('li-style-change', () => {
    if (getSiteStyle() === 'business') {
      requestAnimationFrame(updateEngineGlider);
      updateClockAndTelemetry();
    }
  });
  window.addEventListener('li-engine-change', event => {
    if (event.detail?.source === form) return;
    if (Object.hasOwn(providers, event.detail?.engine)) applyEngine(event.detail.engine, false);
  });

  form.addEventListener('change', event => {
    if (event.target.name === 'biz-engine') {
      applyEngine(event.target.value, true);
      queryInput.focus();
    }
  });

  form.addEventListener('formdata', event => {
    event.formData.delete('biz-engine');
    setTimeout(() => {
      queryInput.value = '';
      clearQueryBtn.hidden = true;
      closeSuggestions();
    }, 0);
  });

  form.addEventListener('submit', event => {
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

  // --- 2. Live Typeahead Suggestions Under Omnibox ---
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
      const name = entry.name.toLocaleLowerCase();
      const host = entry.host.toLocaleLowerCase();
      const hay = entry.searchBlob;
      if (!hay.includes(q)) continue;
      let score = 1;
      if (name === q) score = 100;
      else if (name.startsWith(q)) score = 70;
      else if (name.includes(q)) score = 45;
      else if (host.includes(q)) score = 30;
      if (starredIds.has(entry.id)) score += 10;
      scored.push({ entry, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map(s => s.entry);
  }

  function renderSuggestions() {
    const raw = queryInput.value.trim();
    clearQueryBtn.hidden = !raw;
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
        <span>按 <kbd>Enter</kbd> 使用 <b>${esc(provider.label)}</b> 搜索 “${esc(raw)}”，或直达站内匹配收藏：</span>
      </div>
      ${suggestMatches.map((item, idx) => `
        <a class="biz-suggest-item ${idx === suggestIndex ? 'is-active' : ''}" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" data-visit-id="${esc(item.id)}" data-suggest-idx="${idx}" role="option" aria-selected="${idx === suggestIndex}">
          ${renderMarkHtml(item, 28)}
          <span class="biz-suggest-copy">
            <strong>${esc(item.name)}</strong>
            <small>${esc(item.groupTitle)} · ${esc(item.host)}</small>
          </span>
          <span class="biz-suggest-go">直达 ↗</span>
        </a>
      `).join('')}
    `;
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
    closeSuggestions();
    queryInput.focus();
  });

  document.addEventListener('click', event => {
    if (!form.contains(event.target)) closeSuggestions();
  });

  // --- 3. Live Clock & Executive Telemetry ---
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
    dateEl.textContent = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 ${DAYS_ZH[now.getDay()]} · W${isoWeekNumber(now)}`;
    greetingEl.textContent = greetingForHour(now.getHours());

    const periods = getCountdownPeriods(now);
    for (const key of ['week', 'month', 'year']) {
      const info = periods[key];
      if (!info) continue;
      const pct = info.percent === 100 ? '100' : Math.min(99.9, Math.max(0.1, info.percent)).toFixed(1);
      const pill = shell.querySelector(`[data-biz-kpi="${key}"]`);
      if (pill) {
        pill.querySelector('[data-kpi-days]').textContent = String(info.days);
        pill.querySelector('[data-kpi-bar]').style.width = `${info.percent}%`;
      }
      const gauge = shell.querySelector(`[data-biz-gauge="${key}"]`);
      if (gauge) {
        gauge.querySelector('[data-gauge-text]').textContent = `${info.days} 天 (${pct}%)`;
        gauge.querySelector('[data-gauge-fill]').style.width = `${info.percent}%`;
      }
    }
  }
  updateClockAndTelemetry();
  setInterval(updateClockAndTelemetry, 30000);
  document.addEventListener('visibilitychange', updateClockAndTelemetry);

  // --- 4. Render Icons, Quick Dock, and Sector Cards ---
  function renderMarkHtml(item, size = 36) {
    const hue = monogramHue(item.host || item.name);
    const mono = esc(monogramText(item.name));
    if (item.localIcon) {
      return `<span class="biz-mark" style="--mark-hue:${hue}"><img src="${esc(item.localIcon)}" width="${size}" height="${size}" loading="lazy" decoding="async" alt="" data-biz-icon><b class="biz-mark-fallback" hidden>${mono}</b></span>`;
    }
    return `<span class="biz-mark is-monogram" style="--mark-hue:${hue}"><b class="biz-mark-fallback">${mono}</b></span>`;
  }

  function bindBrokenIcons(root) {
    for (const img of root.querySelectorAll('img[data-biz-icon]')) {
      if (img.dataset.boundError) continue;
      img.dataset.boundError = '1';
      img.addEventListener('error', () => {
        const mark = img.closest('.biz-mark');
        const fallback = mark?.querySelector('.biz-mark-fallback');
        img.remove();
        if (mark) mark.classList.add('is-monogram');
        if (fallback) fallback.hidden = false;
      }, { once: true });
    }
  }

  function recordVisit(id) {
    if (!id || !itemById.has(id)) return;
    recentIds = [id, ...recentIds.filter(x => x !== id)].slice(0, 16);
    saveJsonList(RECENT_KEY, recentIds);
    updateSidebarCounts();
    if (viewMode === 'recent') renderWorkspace();
  }

  function toggleStar(id) {
    if (!id || !itemById.has(id)) return;
    const item = itemById.get(id);
    if (starredIds.has(id)) {
      starredIds.delete(id);
      showStyleToast(`已移出星标常用：${item.name}`);
    } else {
      starredIds.add(id);
      showStyleToast(`已加入星标常用：${item.name}`);
    }
    saveJsonList(STARRED_KEY, [...starredIds]);
    updateSidebarCounts();
    renderQuickDock();
    if (viewMode === 'starred') {
      renderWorkspace();
    } else {
      for (const btn of shell.querySelectorAll(`[data-star-id="${CSS.escape(id)}"]`)) {
        const active = starredIds.has(id);
        btn.setAttribute('aria-pressed', String(active));
        btn.title = active ? '取消星标常用' : '设为星标常用';
      }
    }
  }

  function renderQuickDock() {
    if (!flatItems.length) return;
    const quickGroup = directoryGroups.find(g => g.id === 'quickLinks')?.items || [];
    const starredItems = [...starredIds].map(id => itemById.get(id)).filter(Boolean);
    const seen = new Set();
    const combined = [];
    for (const raw of [...quickGroup, ...starredItems]) {
      const entry = itemById.get(raw.id);
      if (!entry || seen.has(entry.id)) continue;
      seen.add(entry.id);
      combined.push(entry);
      if (combined.length >= 9) break;
    }
    quickList.innerHTML = combined.map(item => `
      <a class="biz-quick-chip" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" data-visit-id="${esc(item.id)}" title="${esc(item.name)} · ${esc(item.description || item.host)}">
        ${renderMarkHtml(item, 20)}
        <span>${esc(item.name)}</span>
      </a>
    `).join('');
    bindBrokenIcons(quickList);
  }

  function updateSidebarCounts() {
    shell.querySelector('[data-count-all]').textContent = String(flatItems.length);
    const validStars = [...starredIds].filter(id => itemById.has(id)).length;
    const validRecent = recentIds.filter(id => itemById.has(id)).length;
    shell.querySelector('[data-count-starred]').textContent = String(validStars);
    shell.querySelector('[data-count-recent]').textContent = String(validRecent);
    shell.querySelector('[data-sector-count="all"]').textContent = String(flatItems.length);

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

  function renderCardHtml(item) {
    const starred = starredIds.has(item.id);
    const subtitle = item.description || item.host;
    return `
      <article class="biz-card" data-site-id="${esc(item.id)}">
        <a class="biz-card-link" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" data-visit-id="${esc(item.id)}">
          ${renderMarkHtml(item, 36)}
          <span class="biz-card-body">
            <span class="biz-card-title-row">
              <strong class="biz-card-title">${esc(item.name)}</strong>
              ${item.section ? `<em class="biz-card-badge">${esc(item.section)}</em>` : ''}
            </span>
            <small class="biz-card-desc">${esc(subtitle)}</small>
          </span>
          <span class="biz-card-arrow" aria-hidden="true">↗</span>
        </a>
        <button type="button" class="biz-star-btn" data-star-id="${esc(item.id)}" aria-pressed="${starred}" title="${starred ? '取消星标常用' : '设为星标常用'}" aria-label="${starred ? '取消星标' : '添加星标'}：${esc(item.name)}">
          <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="m10 2.5 2.3 4.7 5.2.8-3.8 3.6.9 5.2-4.6-2.4-4.6 2.4.9-5.2-3.8-3.6 5.2-.8L10 2.5Z"/></svg>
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

    // Special views: Starred or Recent
    if (viewMode === 'starred' || viewMode === 'recent') {
      const sourceIds = viewMode === 'starred' ? [...starredIds] : recentIds;
      const list = sourceIds
        .map(id => itemById.get(id))
        .filter(item => item && matchesFilter(item, q));

      statLabel.textContent = `${viewMode === 'starred' ? '星标常用' : '最近访问'} · ${list.length} 个站点`;

      if (!list.length) {
        sectorsContainer.innerHTML = `
          <div class="biz-empty">
            <h3>${viewMode === 'starred' ? '暂无匹配的星标站点' : '暂无最近访问记录'}</h3>
            <p>${viewMode === 'starred' ? '点击任意网址卡片右上角的星标按钮，即可将其固定至此处。' : '您在商务工作台点击访问过的网址会自动记录在本地，方便随时回溯。'}</p>
            <button type="button" class="biz-reset-btn" data-reset-view>返回全部业务板块</button>
          </div>
        `;
        return;
      }

      sectorsContainer.innerHTML = `
        <section class="biz-sector-block">
          <header class="biz-sector-header">
            <div class="biz-sector-title">
              <span class="biz-sector-emblem">${viewMode === 'starred' ? '★' : '⏱'}</span>
              <div>
                <h2>${viewMode === 'starred' ? '星标常用工作集' : '最近访问足迹'}</h2>
                <p>${viewMode === 'starred' ? 'PINNED FAVORITES · 保存在当前浏览器本地' : 'RECENTLY VISITED · 按最近打开时间排序'}</p>
              </div>
            </div>
            ${viewMode === 'recent' ? '<button type="button" class="biz-text-action" data-clear-recent>清空记录</button>' : ''}
          </header>
          <div class="biz-card-grid">
            ${list.map(renderCardHtml).join('')}
          </div>
        </section>
      `;
      bindBrokenIcons(sectorsContainer);
      return;
    }

    // Standard Sector View ('all')
    const assignedGroups = new Set();
    const sectorBlocks = [];
    let visibleTotal = 0;

    const sectorDefinitions = [...SECTORS];
    const knownGroupIds = new Set(SECTORS.flatMap(s => s.groups));
    const extraGroups = directoryGroups.filter(g => !knownGroupIds.has(g.id)).map(g => g.id);
    if (extraGroups.length) {
      sectorDefinitions.push({
        id: 'other',
        name: '更多精选分类',
        short: '更多分类',
        en: 'ADDITIONAL COLLECTIONS',
        desc: '自定义新增分类与扩展网址收藏。',
        groups: extraGroups,
        accent: '#475569',
        icon: SECTORS[0].icon,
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
              <span>${filtered.length}</span>
            </div>
            <div class="biz-card-grid">
              ${filtered.map(renderCardHtml).join('')}
            </div>
          </div>
        `);
      }

      if (!groupHtmlParts.length) continue;

      sectorBlocks.push(`
        <section class="biz-sector-block" id="biz-sector-${esc(sector.id)}" data-sector-id="${esc(sector.id)}" style="--sector-accent:${sector.accent}">
          <header class="biz-sector-header">
            <div class="biz-sector-title">
              <span class="biz-sector-emblem">${sector.icon}</span>
              <div>
                <div class="biz-sector-heading-line">
                  <h2>${esc(sector.name)}</h2>
                  <small>${esc(sector.en)}</small>
                </div>
                <p>${esc(sector.desc)}</p>
              </div>
            </div>
            <span class="biz-sector-badge">${sectorItemCount} 个站点</span>
          </header>
          <div class="biz-sector-groups">
            ${groupHtmlParts.join('')}
          </div>
        </section>
      `);
    }

    statLabel.textContent = q
      ? `匹配 ${visibleTotal} / ${flatItems.length} 个站点`
      : `共 ${visibleTotal} 个精选站点`;

    if (!sectorBlocks.length) {
      sectorsContainer.innerHTML = `
        <div class="biz-empty">
          <h3>未找到匹配的导航网址</h3>
          <p>请尝试更换筛选关键词，或使用上方四大搜索引擎直接检索互联网。</p>
          <button type="button" class="biz-reset-btn" data-reset-view>清除筛选条件</button>
        </div>
      `;
      return;
    }

    sectorsContainer.innerHTML = sectorBlocks.join('');
    bindBrokenIcons(sectorsContainer);
    setupScrollSpy();
  }

  // --- 5. Scroll Spy & Header Elevation ---
  let spyObserver = null;
  function setupScrollSpy() {
    if (spyObserver) spyObserver.disconnect();
    const sections = [...sectorsContainer.querySelectorAll('.biz-sector-block[data-sector-id]')];
    if (!sections.length) return;
    spyObserver = new IntersectionObserver(entries => {
      if (getSiteStyle() !== 'business') return;
      const visible = entries.filter(e => e.isIntersecting);
      if (!visible.length) return;
      const topId = visible[0].target.getAttribute('data-sector-id');
      for (const link of shell.querySelectorAll('.biz-top-nav a')) {
        link.toggleAttribute('data-active', link.getAttribute('data-biz-jump') === topId);
      }
    }, { rootMargin: '-96px 0px -62% 0px' });
    for (const sec of sections) spyObserver.observe(sec);
  }

  window.addEventListener('scroll', () => {
    if (getSiteStyle() !== 'business') return;
    header.classList.toggle('is-scrolled', window.scrollY > 16);
  }, { passive: true });

  // --- 6. Mouse-Tracking Specular Card Spotlight (Linear / Stripe Style) ---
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

  // --- 7. Interactive Controls & Event Delegation ---
  filterInput.addEventListener('input', () => {
    filterKeyword = filterInput.value;
    renderWorkspace();
  });

  clearFilterBtn.addEventListener('click', () => {
    filterInput.value = '';
    filterKeyword = '';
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
      density = densityBtn.getAttribute('data-density') === 'compact' ? 'compact' : 'standard';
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
      updateSidebarCounts();
      renderWorkspace();
      showStyleToast('已清空最近访问记录');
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

  // --- 8. Enterprise Command Palette (Ctrl+K / Cmd+K & Slash Shortcut) ---
  function buildCmdkEntries(rawQuery) {
    const q = rawQuery.trim().toLocaleLowerCase();
    const actions = [
      {
        kind: 'action',
        title: '切换为 我的世界 · 像素风格',
        sub: '风格切换 · 返回像素海岛与 3D 世界入口',
        run: () => switchSiteStyle('craft'),
      },
      {
        kind: 'action',
        title: getBizTheme() === 'dark' ? '切换为 皓白铂金商务主题' : '切换为 深邃黑金商务主题',
        sub: '外观偏好 · 切换日间/夜间商务视觉',
        run: () => setBizTheme(getBizTheme() === 'dark' ? 'light' : 'dark'),
      },
      {
        kind: 'action',
        title: '打开 网址目录与备份管理',
        sub: '数据管理 · 新增网址、导入或导出 JSON 备份',
        run: () => { location.href = 'directory.html?zone=blog&home=1'; },
      },
    ].filter(a => !q || (a.title + ' ' + a.sub).toLocaleLowerCase().includes(q));

    const siteResults = q
      ? searchItems(rawQuery, 18)
      : flatItems.filter(item => starredIds.has(item.id)).concat(flatItems).filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 12);

    return [
      ...siteResults.map(site => ({ kind: 'site', site })),
      ...actions,
    ];
  }

  function renderCmdkList() {
    cmdkMatches = buildCmdkEntries(cmdkInput.value);
    if (cmdkIndex >= cmdkMatches.length) cmdkIndex = 0;
    if (!cmdkMatches.length) {
      cmdkList.innerHTML = `<div class="biz-cmdk-empty">没有找到匹配的站内网址，按 <kbd>Enter</kbd> 使用 ${esc(providers[activeEngine].label)} 搜索 “${esc(cmdkInput.value.trim())}”</div>`;
      return;
    }
    cmdkList.innerHTML = cmdkMatches.map((item, idx) => {
      if (item.kind === 'site') {
        const s = item.site;
        return `
          <button type="button" class="biz-cmdk-item ${idx === cmdkIndex ? 'is-active' : ''}" data-cmdk-idx="${idx}" role="option" aria-selected="${idx === cmdkIndex}">
            ${renderMarkHtml(s, 28)}
            <span class="biz-cmdk-copy">
              <strong>${esc(s.name)}</strong>
              <small>${esc(s.groupTitle)} · ${esc(s.description || s.host)}</small>
            </span>
            <span class="biz-cmdk-tag">打开 ↗</span>
          </button>
        `;
      }
      return `
        <button type="button" class="biz-cmdk-item is-command ${idx === cmdkIndex ? 'is-active' : ''}" data-cmdk-idx="${idx}" role="option" aria-selected="${idx === cmdkIndex}">
          <span class="biz-mark is-monogram" style="--mark-hue:220"><b class="biz-mark-fallback">⌘</b></span>
          <span class="biz-cmdk-copy">
            <strong>${esc(item.title)}</strong>
            <small>${esc(item.sub)}</small>
          </span>
          <span class="biz-cmdk-tag">执行</span>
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
        const p = providers[activeEngine] || providers.baidu;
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
        const enriched = {
          ...item,
          host,
          localIcon: resolveLocalIcon(item.icon),
          groupId: group.id,
          groupTitle: group.title,
          searchBlob: [
            item.name,
            item.url,
            host,
            item.description,
            item.section,
            group.title,
            ...(item.aliases || []),
          ].filter(Boolean).join(' ').toLocaleLowerCase(),
        };
        itemById.set(item.id, enriched);
        flatItems.push(enriched);
      }
    }

    updateSidebarCounts();
    renderQuickDock();
    renderWorkspace();
    requestAnimationFrame(updateEngineGlider);
  }

  document.addEventListener('li-directory-update', event => ingestSnapshot(event.detail));
  if (window.__liDirectorySnapshot) {
    ingestSnapshot(window.__liDirectorySnapshot);
  }
}
