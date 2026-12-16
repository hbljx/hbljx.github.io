import { bindSearch, providers } from './search-providers.js';
import { getCountdownPeriods } from './about-countdown.js';
import { getBizTheme, getSiteStyle, setBizTheme, showStyleToast } from './style-switcher.js';
import { mountBusinessCarousel } from './business-carousel.js';
import { buildCategories } from './business-categories.js';

const STARRED_KEY = 'li-biz-starred-v2';
const DENSITY_KEY = 'li-biz-density';
const DEFAULT_STARS = [
  'site-1tj7a38', 'site-1rg9kkr', 'site-1dx2srv', 'site-38puz2',
  'site-9ruonp', 'site-1jzpuzc', 'site-k2h6x8', 'site-u5x50i',
];

const layouts = [
  ['standard', 'layout-grid', '卡片视图'],
  ['compact', 'grid-3x3', '紧凑视图'],
  ['ledger', 'list', '列表视图'],
];
const art = 'assets/ui/business/';
const brands = {
  'gemini.google.com': 'gemini.svg', 'github.com': 'github.svg', 'mail.google.com': 'gmail.svg',
  'chat.deepseek.com': 'deepseek.svg', 'chatgpt.com': 'openai.svg', 'cnki.net': 'cnki.webp',
};
const shortNames = {
  'site-1jzpuzc': 'QDII 基金限额',
  'site-1o80sad': '国际原油期货',
  'site-19ct3vq': '30 年期国债收益率',
  'site-1ira1u5': '中证白酒指数',
  'site-khknnj': 'CPI 与 PPI',
};
// Keep the original bookmark and its notes searchable even when the label is shortened.
const notes = new Set(['site-1o80sad', 'site-19ct3vq', 'site-1ira1u5']);
const charts = {
  'site-1jzpuzc': 'chart-no-axes-combined', 'site-k2h6x8': 'chart-candlestick',
  'site-1ix5jj2': 'chart-candlestick', 'site-1fplqij': 'chart-no-axes-combined',
  'site-19ct3vq': 'chart-no-axes-combined',
};

function escape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
function icon(name) {
  return `<svg class="bi" aria-hidden="true"><use href="${art}icons.svg#${name}"></use></svg>`;
}
function getStored(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function save(key, value) {
  try { localStorage.setItem(key, value); } catch { showStyleToast('浏览器未允许保存，设置仅在本页有效'); }
}
function readStars() {
  for (const key of [STARRED_KEY, 'li-biz-starred-v1']) {
    try {
      const ids = JSON.parse(getStored(key));
      if (Array.isArray(ids)) return [...new Set(ids.filter(id => typeof id === 'string'))];
    } catch { /* Try the previous format. */ }
  }
  return DEFAULT_STARS.slice();
}

function siteInfo(item, group) {
  let url;
  try { url = new URL(item.url); } catch { return null; }
  if (!['https:', 'http:'].includes(url.protocol)) return null;
  const host = url.hostname.replace(/^www\./i, '');
  const name = shortNames[item.id] || (item.name === 'Deepseek' ? 'DeepSeek' : item.name);
  const detail = notes.has(item.id) ? item.name : host;
  const text = [name, item.name, item.url, item.description, group.title, ...(item.aliases || [])].join(' ').toLowerCase();
  const image = item.icon || '';
  const src = Object.hasOwn(brands, host) ? art + brands[host]
    : /^(assets|style|uploads)\/[\w./-]+$/.test(image) && !image.includes('..')
      ? 'navigation/icons/' + image.split('/').at(-1) : '';
  return { id: item.id, name, detail, url: item.url, src, text, host };
}

function mark(site) {
  const chart = charts[site.id];
  const fallback = escape([...site.name][0] || '↗');
  if (chart) return `<span class="biz-logo biz-${chart}">${icon(chart)}</span>`;
  return `<span class="biz-logo">${site.src
    ? `<img loading="lazy" decoding="async" alt="" src="${site.src}" width="40" height="40">`
    : ''}<b>${fallback}</b></span>`;
}

function header() {
  return `<header class="biz-header">
    <div class="biz-wrap">
      <button class="biz-brand" data-home aria-label="Li+ 商务导航首页"><b>Li<span>+</span></b>商务导航</button>
      <nav aria-label="主导航">
        <button data-home aria-current="page">首页</button>
        <button data-category="starred">我的收藏</button>
        <a href="?view=3d">3D 家园 ${icon('arrow-up-right')}</a>
      </nav>
      <div class="biz-tools">
        <button data-find aria-label="站内查找" title="站内查找 (Ctrl K)">${icon('search')}<span>站内查找</span><kbd>Ctrl K</kbd></button>
        <button data-theme></button>
        <button data-switch-style="craft" aria-label="切换为我的世界像素风格">${icon('box')}像素风格</button>
        <button data-menu aria-expanded="false" aria-controls="biz-mobile" aria-label="导航菜单">${icon('menu')}</button>
      </div>
      <div id="biz-mobile" hidden>
        <button data-category="starred">${icon('star')}我的收藏</button>
        <a href="?view=3d">${icon('box')}3D 家园</a>
        <button data-theme></button>
      </div>
    </div>
  </header>`;
}

function hero() {
  return `<section class="biz-hero" aria-label="时间与搜索">
    <div class="biz-landscape" aria-hidden="true"></div>
    <div class="biz-wrap">
      <div class="biz-now">
        <time></time>
        <button data-calendar title="查看本周、本月和今年的剩余天数" aria-expanded="false" aria-controls="biz-periods">
          <span></span>${icon('chevron-down')}
        </button>
        <div id="biz-periods" hidden></div>
      </div>
      <form class="biz-search" role="search" aria-label="网页搜索" method="get" target="_blank" rel="noopener noreferrer" autocomplete="off" data-placeholder="输入关键词搜索">
        <fieldset>
          <legend class="visually-hidden">选择搜索引擎</legend>
          ${Object.entries(providers).map(([id, { label }]) => `<label>
            <input class="visually-hidden" type="radio" name="engine" value="${id}">
            <span><img src="${art}${id}.svg" width="24" height="24" alt="">${id === 'google' ? 'Google' : label}</span>
          </label>`).join('')}
        </fieldset>
        <div class="biz-box">
          ${icon('search')}
          <input type="search" id="biz-query" required autocomplete="off" aria-label="搜索关键词" maxlength="2000">
          <kbd>/</kbd>
          <button type="submit">搜索</button>
        </div>
      </form>
      <div class="biz-carousel" role="group" aria-label="风景轮播"></div>
    </div>
  </section>`;
}

function directory() {
  return `<section class="biz-shelf" aria-label="我的收藏">
    <div class="biz-wrap">
      <div class="biz-shelf-title">
        <h2>${icon('star')}我的收藏</h2>
        <button data-category="starred">查看全部 ${icon('chevron-right')}</button>
      </div>
      <div id="biz-pins"></div>
    </div>
  </section>
  <div id="biz-workspace" class="biz-wrap">
    <nav class="biz-categories" aria-label="网址分类">
      <div class="biz-category-head">
        <h2>网址分类</h2>
        <button data-catalog aria-haspopup="dialog" aria-controls="biz-catalog" title="查看全部分类">
          ${icon('panels-top-left')}<span>总览</span><b>分类</b>
        </button>
      </div>
      <div class="biz-category-list"></div>
    </nav>
    <section class="biz-content" aria-labelledby="biz-title">
      <div class="biz-list-head">
        <h2 id="biz-title"></h2>
        <label class="biz-filter">${icon('search')}
          <input id="biz-filter" type="search" placeholder="筛选网址" aria-label="筛选当前分类的网址" autocomplete="off">
        </label>
        <div class="biz-layout" role="group" aria-label="显示方式">
          ${layouts.map(([id, symbol, label]) => `<button data-density="${id}" title="${label}" aria-label="${label}">${icon(symbol)}</button>`).join('')}
        </div>
      </div>
      <div id="biz-groups"></div>
    </section>
  </div>`;
}

function extras() {
  return `<footer class="biz-footer">
    <div class="biz-wrap">
      <details><summary>关于 Li+</summary>
        <p>这里收集了我在软件开发、设计排版和影像制作中用到的网站。我也在公众号「践行」分享软件教程、电脑硬件与活动直播的实操经验。</p>
      </details>
      <span>鲁ICP备18009664号</span>
      <a href="?view=3d">3D 家园</a>
      <button data-top>回到顶部 ${icon('arrow-up')}</button>
    </div>
  </footer>
  <button class="biz-top" data-top hidden aria-label="返回顶部">${icon('arrow-up')}</button>
  <dialog id="biz-catalog" aria-labelledby="biz-catalog-title">
    <div class="biz-catalog-head">
      <h2 id="biz-catalog-title">全部分类</h2>
      <button data-close-catalog aria-label="关闭分类总览">${icon('x')}</button>
    </div>
    <div class="biz-catalog-grid"></div>
  </dialog>
  <dialog id="biz-cmdk" aria-label="站内查找">
    <div class="biz-find-row">${icon('search')}
      <input type="search" placeholder="查找网址、分类或操作" aria-label="查找网址、分类或操作" autofocus autocomplete="off">
      <button data-close aria-label="关闭">${icon('x')}</button>
    </div>
    <div class="biz-options"></div>
  </dialog>`;
}

export function mountBusinessPortal() {
  // Delay markup, icons and the panorama until this style is first opened.
  function start() {
    if (getSiteStyle() !== 'business') return;
    window.removeEventListener('li-style-change', start);
    createPortal();
  }
  window.addEventListener('li-style-change', start);
  start();
}

function createPortal() {
  const shell = document.createElement('div');
  shell.id = 'business-shell';
  shell.innerHTML = header() + '<main>' + hero() + directory() + '</main>' + extras();
  document.querySelector('#flat-home').after(shell);

  const $ = selector => shell.querySelector(selector);
  const $$ = selector => shell.querySelectorAll(selector);
  const query = bindSearch($('.biz-search'));
  mountBusinessCarousel($('.biz-hero'), icon);
  const filter = $('#biz-filter');
  const dialog = $('#biz-cmdk');
  const findInput = $('#biz-cmdk input');
  const catalog = $('#biz-catalog');
  const categoryList = $('.biz-category-list');
  const pins = $('#biz-pins');
  const list = $('#biz-groups');
  const menu = $('#biz-mobile');
  const periods = $('#biz-periods');
  const byId = new Map();
  const choices = new Map();
  let stars = readStars();
  let category = 'all';
  let status = 'loading';
  let timer;
  let layout = getStored(DENSITY_KEY);

  function clock() {
    clearTimeout(timer);
    if (document.hidden || getSiteStyle() !== 'business') return;
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    $('.biz-now time').textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    $('[data-calendar] span').innerHTML = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日<br>星期${'日一二三四五六'[now.getDay()]}`;
    const remaining = getCountdownPeriods(now);
    periods.innerHTML = Object.entries({ week: '本周', month: '本月', year: '今年' }).map(([id, label]) => {
      const { days, percent } = remaining[id];
      return `<div>${label}<progress max="100" value="${percent}"></progress>还剩 ${days} 天</div>`;
    }).join('');
    timer = setTimeout(clock, 60000 - now.getTime() % 60000);
  }

  function updateTheme() {
    const dark = getBizTheme() === 'dark';
    for (const button of $$('[data-theme]')) {
      button.title = dark ? '切换到浅色模式' : '切换到深色模式';
      button.setAttribute('aria-label', button.title);
      button.innerHTML = icon(dark ? 'sun' : 'moon') + `<span>${dark ? '浅色' : '深色'}模式</span>`;
    }
  }

  function updateLayout() {
    if (!layouts.some(([id]) => id === layout)) layout = 'standard';
    list.dataset.layout = layout;
    for (const button of $$('button[data-density]')) {
      button.setAttribute('aria-pressed', String(button.dataset.density === layout));
    }
  }

  function linkAttrs(site) {
    return `href="${escape(site.url)}" target="_blank" rel="noopener noreferrer"`;
  }
  const favorites = () => stars.map(id => byId.get(id)).filter(Boolean);
  function renderPins() {
    const items = favorites();
    pins.innerHTML = items.slice(0, 8).map((site, index) => `<a ${linkAttrs(site)} title="${escape(site.name)} (Alt+${index + 1})">
      ${mark(site)}<span>${escape(site.id === 'site-1jzpuzc' ? 'QDII 限额' : site.name)}</span></a>`).join('');
    if (!items.length && status === 'ready') {
      pins.innerHTML = '<p>点击网址旁的星标，把常用网站放在这里。</p>';
    }
  }
  function starButton(site) {
    const saved = stars.includes(site.id);
    const label = (saved ? '取消收藏' : '收藏') + escape(site.name);
    return `<button data-star="${escape(site.id)}" aria-pressed="${saved}" aria-label="${label}" title="${label}">${icon('star')}</button>`;
  }
  function card(site) {
    return `<article class="biz-card">
      <a ${linkAttrs(site)} title="${escape(site.name)} · ${escape(site.detail)}">${mark(site)}
        <span><strong>${escape(site.name)}</strong><small>${escape(site.detail)}</small></span>
      </a>${starButton(site)}
    </article>`;
  }

  function renderCategories(groups) {
    const topics = buildCategories(groups);
    // Common sites are also in their subject area. Show each URL once in the full list.
    const seen = new Set();
    const overview = topics.map(topic => ({
      title: topic.title,
      items: topic.sections.flatMap(section => section.items).filter(site => {
        if (seen.has(site.id)) return false;
        seen.add(site.id);
        return true;
      }),
    }));
    const all = { id: 'all', title: '全部网址', icon: 'layout-grid', sections: overview };
    choices.clear();
    const markup = [all, ...topics].map(topic => {
      choices.set(topic.id, topic);
      const count = topic.sections.reduce((sum, group) => sum + group.items.length, 0);
      const children = topic === all || topic.id === 'common' ? [] : topic.sections;
      const links = children.map(section => {
        choices.set(section.id, { ...section, parent: topic.id, icon: topic.icon, sections: [section] });
        for (const site of section.items) site.text += ` ${topic.title} ${section.title}`.toLowerCase();
        return `<button data-category="${escape(section.id)}">${escape(section.title)}</button>`;
      }).join('');
      return `<div class="biz-topic" data-topic="${topic.id}">
        <button class="biz-category-main" data-category="${topic.id}">
          ${icon(topic.icon)}${escape(topic.title)}<small>${count}</small>
        </button>
        ${links ? `<div class="biz-subcategories">${links}</div>` : ''}
      </div>`;
    }).join('');
    categoryList.innerHTML = markup;
    $('.biz-catalog-grid').innerHTML = markup;
    if (category !== 'starred' && !choices.has(category)) category = 'all';
  }

  function renderGroups() {
    const saved = category === 'starred';
    const active = choices.get(category);
    const keyword = filter.value.trim().toLowerCase();
    const source = saved ? [{ title: '我的收藏', items: favorites() }]
      : active.sections;
    const sections = source.map(group => ({
      title: group.title,
      items: keyword ? group.items.filter(site => site.text.includes(keyword)) : group.items,
    })).filter(group => group.items.length);
    const grouped = category !== 'all' && !saved && source.length > 1;
    list.classList.toggle('is-grouped', grouped);
    const heading = keyword ? '筛选结果' : grouped ? active.title : sections[0]?.title || (saved ? '我的收藏' : active.title);
    const count = keyword || grouped ? sections.reduce((sum, section) => sum + section.items.length, 0) : sections[0]?.items.length;
    $('#biz-title').innerHTML = escape(heading) + (count ? `<small>${count}</small>` : '');
    list.innerHTML = sections.map(({ title, items }, i) => `<section>
      ${i || keyword || grouped ? `<h3>${escape(title)}<small>${items.length}</small></h3>` : ''}
      <div class="biz-grid">${items.map(card).join('')}</div>
    </section>`).join('');
    if (!sections.length) {
      const message = status === 'error' ? '暂时无法加载网址。<button data-reload>重新加载</button>'
        : status === 'loading' ? '正在加载网址…'
        : keyword ? '没有找到匹配的网址。<button data-clear>清空筛选</button>'
        : saved ? '还没有收藏。点击网址旁的星标即可收藏。<button data-category="all">浏览全部网址</button>'
        : '这个分类还没有网址。<button data-category="all">浏览全部网址</button>';
      list.innerHTML = `<p class="biz-empty" role="status">${message}</p>`;
    }
    for (const button of $$('.biz-topic button')) {
      button.setAttribute('aria-pressed', String(button.dataset.category === category));
      button.classList.toggle('biz-parent-active', button.dataset.category === active?.parent);
    }
    for (const button of $$('.biz-header nav button')) {
      if (button.hasAttribute('data-home') ? !saved : saved) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
  }

  function refresh({ groups: data, error } = {}) {
    status = error ? 'error' : data ? 'ready' : 'loading';
    byId.clear();
    const groups = (data ?? []).map(group => {
      const items = group.items.map(item => siteInfo(item, group)).filter(Boolean);
      for (const site of items) byId.set(site.id, site);
      return { id: group.id, title: group.title, items };
    });
    renderCategories(groups);
    renderPins();
    renderGroups();
    if (dialog.open) showMatches();
  }
  function toggleStar(button) {
    const id = button.dataset.star;
    const saved = stars.includes(id);
    stars = saved ? stars.filter(key => key !== id) : [id, ...stars];
    save(STARRED_KEY, JSON.stringify(stars));
    renderPins();
    if (category === 'starred') {
      const index = [...list.querySelectorAll('[data-star]')].indexOf(button);
      renderGroups();
      const remaining = list.querySelectorAll('[data-star]');
      (remaining[index] || remaining[index - 1] || list.querySelector('button'))?.focus({ preventScroll: true });
    } else {
      const hadFocus = button === document.activeElement;
      const parent = button.parentElement;
      button.outerHTML = starButton(byId.get(id));
      if (hadFocus) parent.querySelector('button').focus({ preventScroll: true });
    }
  }

  function selectCategory(id, home = false) {
    category = id;
    filter.value = '';
    renderGroups();
    if (home) {
      window.scrollTo({ top: 0 });
    } else {
      $('#biz-workspace').scrollIntoView({ block: 'start' });
    }
    const selected = categoryList.querySelector('[aria-pressed="true"]');
    if (categoryList.scrollWidth > categoryList.clientWidth) {
      const main = selected?.closest('.biz-topic');
      categoryList.scrollLeft = main ? main.offsetLeft - (categoryList.clientWidth - main.offsetWidth) / 2 : 0;
    } else if (selected) {
      const top = selected.getBoundingClientRect().top - categoryList.getBoundingClientRect().top;
      if (top < 0 || top + selected.offsetHeight > categoryList.clientHeight) {
        categoryList.scrollTop += top - (categoryList.clientHeight - selected.offsetHeight) / 2;
      }
    }
  }

  // Local lookup and keyboard shortcuts share the live directory, with no network requests.
  function showMatches() {
    const keyword = findInput.value.toLowerCase().trim();
    const matches = keyword ? [...byId.values()].filter(site => site.text.includes(keyword)) : favorites();
    const actions = [
      ...Array.from(choices.values(), cat => [cat.title, cat.icon, `data-category="${escape(cat.id)}"`]),
      ['我的收藏', 'star', 'data-category="starred"'],
      [getBizTheme() === 'dark' ? '浅色模式' : '深色模式', 'moon', 'data-theme-toggle'],
      ['切换到像素风格', 'box', 'data-switch-style="craft"'],
      ['3D 家园', 'box', 'href="?view=3d"'],
      ...layouts.map(([id, symbol, label]) => [label, symbol, `data-layout="${id}"`]),
    ].filter(([label]) => label.toLowerCase().includes(keyword));
    const websites = matches.map(site => `<a ${linkAttrs(site)}>${mark(site)}<span>${escape(site.name)}</span><small>${escape(site.host)}</small></a>`);
    const commands = actions.map(([label, symbol, attrs]) => {
      const tag = attrs.startsWith('href') ? 'a' : 'button';
      return `<${tag} ${attrs}>${icon(symbol)}${escape(label)}${attrs.startsWith('data-category') ? '<small>分类</small>' : ''}</${tag}>`;
    });
    const links = keyword ? commands.concat(websites) : websites.concat(commands);
    $('.biz-options').innerHTML = links.join('') || '<p>没有找到匹配的网址或操作</p>';
    $('.biz-options').scrollTop = 0;
  }
  function openFind() {
    findInput.value = '';
    showMatches();
    dialog.showModal();
    findInput.focus();
  }
  dialog.addEventListener('close', () => {
    findInput.value = '';
    $('.biz-options').replaceChildren();
  });
  dialog.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
      return;
    }
    const options = [...$$('.biz-options :is(a, button)')];
    if (event.key === 'Enter' && event.target === findInput) {
      event.preventDefault();
      options[0]?.click();
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      const entries = [findInput, ...options];
      const step = event.key === 'ArrowDown' ? 1 : -1;
      entries[(entries.indexOf(event.target) + step + entries.length) % entries.length].focus();
    }
  });

  function popup(trigger, panel, open) {
    panel.hidden = !open;
    $(trigger).setAttribute('aria-expanded', String(open));
  }
  function closePopups() {
    popup('[data-menu]', menu, false);
    popup('[data-calendar]', periods, false);
  }
  document.addEventListener('click', event => {
    if (getSiteStyle() !== 'business') return;
    const button = event.target.closest('button');
    if (!button?.hasAttribute('data-menu')) popup('[data-menu]', menu, false);
    if (!button?.hasAttribute('data-calendar')) popup('[data-calendar]', periods, false);
    if (event.target === dialog || event.target.closest('.biz-options a, .biz-options button, [data-close]')) dialog.close();
    if (event.target === catalog || event.target.closest('[data-close-catalog], #biz-catalog [data-category]')) catalog.close();
    if (!button || !shell.contains(button)) return;
    const data = button.dataset;
    if ('menu' in data) popup('[data-menu]', menu, menu.hidden);
    if ('calendar' in data) popup('[data-calendar]', periods, periods.hidden);
    if ('find' in data) openFind();
    if ('catalog' in data) {
      catalog.showModal();
      $('.biz-catalog-grid').scrollTop = 0;
    }
    if ('theme' in data || 'themeToggle' in data) setBizTheme(getBizTheme() === 'dark' ? 'light' : 'dark');
    if ('top' in data) window.scrollTo({ top: 0 });
    if ('home' in data) selectCategory('all', true);
    if (data.category) selectCategory(data.category);
    if (data.star) toggleStar(button);
    if (data.density || data.layout) {
      layout = data.density || data.layout;
      updateLayout();
      save(DENSITY_KEY, layout);
    }
    if ('clear' in data) {
      filter.value = '';
      renderGroups();
      filter.focus();
    }
    if ('reload' in data) location.reload();
  });

  document.addEventListener('keydown', event => {
    if (getSiteStyle() !== 'business' || catalog.open || event.isComposing || event.defaultPrevented) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (dialog.open) dialog.close();
      else openFind();
      return;
    }
    if (dialog.open) return;
    if (event.key === 'Escape') {
      if (!menu.hidden) $('[data-menu]').focus();
      closePopups();
    }
    if (event.target.closest('input:not([type="radio"]), textarea, [contenteditable]') || event.ctrlKey || event.metaKey) return;
    if (event.key === '/' && !event.altKey) {
      event.preventDefault();
      query.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    }
    if (event.altKey && /^[1-8]$/.test(event.key)) {
      event.preventDefault();
      pins.querySelectorAll('a')[Number(event.key) - 1]?.click();
    }
  });
  const topButton = $('.biz-top');
  function updateTop() {
    topButton.hidden = window.scrollY < 480;
  }
  function styleChanged() {
    if (dialog.open) dialog.close();
    if (catalog.open) catalog.close();
    closePopups();
    clock();
    updateTop();
  }
  shell.addEventListener('error', event => {
    if (event.target.matches('.biz-logo img')) event.target.remove();
  }, true);
  filter.addEventListener('input', renderGroups);
  findInput.addEventListener('input', showMatches);
  window.addEventListener('scroll', updateTop, { passive: true });
  window.addEventListener('li-style-change', styleChanged);
  window.addEventListener('li-biz-theme-change', updateTheme);
  window.addEventListener('storage', event => {
    if (event.key === STARRED_KEY || event.key === null) {
      stars = readStars();
      renderPins();
      renderGroups();
    }
  });
  document.addEventListener('li-directory-update', event => refresh(event.detail));
  document.addEventListener('visibilitychange', clock);
  window.addEventListener('pageshow', clock);
  updateLayout();
  updateTheme();
  updateTop();
  clock();
  refresh(window.__liDirectorySnapshot);
}
