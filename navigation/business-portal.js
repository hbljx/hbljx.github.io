import { bindSearch, providers } from './search-providers.js';
import { getCountdownPeriods } from './about-countdown.js';
import { getBizTheme, getSiteStyle, setBizTheme, showStyleToast } from './style-switcher.js';
import { mountBusinessCarousel } from './business-carousel.js';
import { mountReader, vignette } from './business-reader.js';
import { indexDirectory, ranked, normalize, localDay, picksForDay } from './business-discovery.js';
import { NavigationStore } from './navigation-store.js';

const STARRED_KEY = 'li-observe-stars-v1';
const VISITS_KEY = 'li-observe-visits-v1';
const EDITION_KEY = 'li-observe-edition-v1';
const DENSITY_KEY = 'li-biz-density';
const HERO_KEY = 'li-biz-hero-cycle';
const heroLayouts = ['panorama', 'split', 'dock'];

const layouts = [
  ['standard', 'layout-grid', '卡片视图'],
  ['compact', 'grid-3x3', '紧凑视图'],
  ['ledger', 'list', '列表视图'],
];
const art = 'assets/ui/business/';
function escape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
function highlight(value, keyword) {
  const start = keyword ? value.toLowerCase().indexOf(keyword) : -1;
  if (start < 0) return escape(value);
  const end = start + keyword.length;
  return escape(value.slice(0, start)) + '<mark>' + escape(value.slice(start, end)) + '</mark>' + escape(value.slice(end));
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
function storedJSON(key) {
  try { return JSON.parse(getStored(key)); } catch { return null; }
}
function storedIds(key) {
  const ids = storedJSON(key);
  return Array.isArray(ids) ? [...new Set(ids.filter(id => typeof id === 'string'))] : [];
}

// Draw each layout once per round. Keep the last draw across round boundaries.
function nextHeroLayout() {
  const saved = storedJSON(HERO_KEY) ?? history.state?.[HERO_KEY];
  const round = Array.isArray(saved) ? [...new Set(saved.filter(id => heroLayouts.includes(id)))] : [];
  const last = round[round.length - 1];
  if (round.length === heroLayouts.length) round.length = 0;
  const available = heroLayouts.filter(id => id !== last && !round.includes(id));
  const next = last ? available[Math.floor(Math.random() * available.length)] : heroLayouts[0];
  round.push(next);
  try { localStorage.setItem(HERO_KEY, JSON.stringify(round)); }
  catch {
    // Even with site storage disabled, this history entry survives a refresh.
    try { history.replaceState({ ...history.state, [HERO_KEY]: round }, ''); } catch {}
  }
  return next;
}

function header() {
  return `<header class="biz-header">
    <div class="biz-wrap">
      <button class="biz-brand" data-home aria-label="Li+ 世界观察首页">
        <svg class="biz-globe" viewBox="0 0 52 48" aria-hidden="true" fill="none">
          <defs>
            <linearGradient id="biz-ocean" x1="0" y1="0" x2=".65" y2="1">
              <stop stop-color="#47c5ff"/><stop offset=".58" stop-color="#2566ed"/><stop offset="1" stop-color="#133db4"/>
            </linearGradient>
          </defs>
          <g id="biz-planet" transform="rotate(-23 26 24)">
            <ellipse cx="26" cy="24" rx="26" ry="8.6" stroke="var(--b-blue)" stroke-width="1.8"/>
            <circle cx="26" cy="24" r="19" fill="url(#biz-ocean)"/>
            <g stroke="#fff" stroke-width="1.35">
              <ellipse cx="26" cy="24" rx="9" ry="18.2" opacity=".9"/>
              <path d="M10 14Q26 21 42 14M10 34Q26 41 42 34M7 24H45" opacity=".65"/>
            </g>
            <path d="M0 24a26 8.6 0 0 0 52 0" stroke="var(--b-panel)" stroke-width="4.8"/>
            <path d="M0 24a26 8.6 0 0 0 52 0" stroke="var(--b-blue)" stroke-width="1.9"/>
            <ellipse class="biz-orbit" cx="26" cy="24" rx="26" ry="8.6" pathLength="100" stroke="#4ddbef" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="3 97"/>
          </g>
        </svg>
        <b>Li<span>+</span></b><span>世界观察</span>
      </button>
      <nav aria-label="主导航">
        <button data-home aria-current="page">首页</button>
        <button data-feature hidden>同题对读</button>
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
        <button data-feature hidden>${icon('columns-3')}同题对读</button>
        <button data-category="starred">${icon('star')}我的收藏</button>
        <a href="?view=3d">${icon('box')}3D 家园</a>
        <button data-theme></button>
      </div>
    </div>
  </header>`;
}

function countdown() {
  return [['week', '本周', 'blue'], ['month', '本月', 'teal'], ['year', '今年', 'purple']].map(([id, label, color]) => `
    <div class="biz-period" data-period="${id}" data-color="${color}" role="progressbar" aria-label="${label}剩余时间">
      <span>${label}还剩</span>
      <div class="biz-dial">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="45"/>
          <circle cx="50" cy="50" r="45" pathLength="100" stroke-dasharray="100"/>
        </svg>
        <span><strong></strong> 天</span>
      </div>
    </div>`).join('');
}

function hero() {
  return `<section class="biz-hero" data-hero-layout="${nextHeroLayout()}" aria-label="风景与搜索">
    <div class="biz-landscape" aria-hidden="true"></div>
    <div class="biz-wrap">
      <div class="biz-now">
        <time></time>
        <button data-calendar title="查看本周、本月和今年的剩余天数" aria-expanded="false" aria-controls="biz-periods">
          <span class="biz-date"><span></span> <span></span></span>${icon('chevron-down')}
        </button>
        <div id="biz-periods" hidden>${countdown()}</div>
      </div>
      <form class="biz-search" role="search" aria-label="网页搜索" method="get" target="_blank" rel="noopener noreferrer" autocomplete="off" data-placeholder="用{engine}搜索网页">
        <fieldset>
          <legend class="visually-hidden">选择搜索引擎</legend>
          ${Object.entries(providers).map(([id, { label }]) => `<label>
            <input class="visually-hidden" type="radio" name="engine" value="${id}">
            <span><img src="${art}${id}.svg" width="24" height="24" alt="">${id === 'google' ? 'Google' : label}</span>
          </label>`).join('')}
        </fieldset>
        <div class="biz-box">
          <div class="biz-entry">
            ${icon('search')}
            <input type="search" id="biz-query" required autocomplete="off" aria-label="搜索关键词" maxlength="2000">
            <kbd>/</kbd>
          </div>
          <button type="submit">搜索</button>
        </div>
      </form>
      <div class="biz-carousel" role="group" aria-label="风景轮播"></div>
    </div>
  </section>`;
}

function directory() {
  return `<div id="biz-workspace" class="biz-wrap">
    <nav class="biz-categories" aria-label="探索主题">
      <div class="biz-category-head">
        <h2>探索主题</h2>
        <button data-catalog aria-haspopup="dialog" aria-controls="biz-catalog" title="查看全部主题">
          ${icon('panels-top-left')}<span>总览</span><b>分类</b>
        </button>
      </div>
      <div class="biz-category-list"></div>
    </nav>
    <section class="biz-content" aria-labelledby="biz-title">
      <div class="biz-list-head">
        <h2 id="biz-title" tabindex="-1"></h2>
        <button data-shuffle hidden>${icon('shuffle')}换个世界</button>
        <button data-undo hidden aria-label="恢复上一组推荐" title="恢复上一组推荐">${icon('history')}</button>
        <span id="biz-count" role="status" class="visually-hidden"></span>
        <label class="biz-filter">${icon('search')}
          <input id="biz-filter" type="search" placeholder="筛选网址" aria-label="筛选当前分类的网址" autocomplete="off">
        </label>
        <div class="biz-layout" role="group" aria-label="显示方式">
          ${layouts.map(([id, symbol, label]) => `<button data-density="${id}" title="${label}" aria-label="${label}">${icon(symbol)}</button>`).join('')}
        </div>
      </div>
      <div id="biz-intro"></div>
      <div id="biz-groups"></div>
    </section>
  </div>`;
}

function footerGlobe() {
  return `<svg class="biz-horizon" viewBox="0 0 560 112" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="biz-stream" x1="0" y1="0" x2="1" y2="0">
        <stop stop-color="currentColor" stop-opacity="0"/>
        <stop offset=".6" stop-color="currentColor" stop-opacity=".45"/>
        <stop offset="1" stop-color="#28c7ed" stop-opacity=".8"/>
      </linearGradient>
      <path id="biz-wave" d="M0 55 C84 55 114 19 184 44 S257 77 280 56" pathLength="100"/>
      <g id="biz-waves" stroke="url(#biz-stream)" stroke-width="1.4">
        <use href="#biz-wave"/>
        <path d="M0 55 C96 57 138 91 204 67 S252 34 280 56" opacity=".7"/>
        <path d="M0 55 C118 50 149 78 202 40 S256 33 280 56" opacity=".5" stroke-dasharray="2 5"/>
        <use class="biz-signal" href="#biz-wave" stroke-width="4" stroke-dasharray="3 97" stroke-linecap="round"/>
        <circle cx="184" cy="44" r="3.5" fill="currentColor" stroke="none"/>
      </g>
    </defs>
    <use href="#biz-waves"/>
    <use href="#biz-waves" transform="translate(560 112) rotate(180)"/>
    <g class="biz-core">
      <circle class="biz-halo" cx="280" cy="56" r="35" fill="currentColor" opacity=".08"/>
      <g transform="rotate(18 280 56)" stroke="currentColor">
        <ellipse cx="280" cy="56" rx="74" ry="29" opacity=".32"/>
        <ellipse class="biz-satellite" cx="280" cy="56" rx="74" ry="29" pathLength="100"
          stroke-width="6" stroke-linecap="round" stroke-dasharray=".1 99.9"/>
      </g>
      <use href="#biz-planet" transform="translate(241 20) scale(1.5)"/>
    </g>
  </svg>`;
}

function extras() {
  return `<footer class="biz-footer">
    <div class="biz-wrap">
      <details><summary>关于 Li+ ${icon('chevron-down')}</summary>
        <p>每天一个问题，六个领域。点击“换个世界”探索更多来源，优先显示近期没点过的内容。收藏、推荐和最近打开的时间只保存在本浏览器。专题中的日期标注资料时间。</p>
      </details>
      ${footerGlobe()}
      <span>鲁ICP备18009664号</span>
    </div>
  </footer>
  <button class="biz-top" data-top hidden aria-label="返回顶部">${icon('arrow-up')}</button>
  <dialog id="biz-catalog" aria-labelledby="biz-catalog-title">
    <div class="biz-catalog-head">
      <h2 id="biz-catalog-title">全部主题</h2>
      <button data-close-catalog aria-label="关闭分类总览">${icon('x')}</button>
    </div>
    <div class="biz-catalog-grid"></div>
  </dialog>
  <dialog id="biz-cmdk" aria-label="站内查找">
    <div class="biz-find-row">${icon('search')}
      <input type="search" placeholder="查找来源、问题、主题或操作" aria-label="查找来源、问题、主题或操作" autofocus autocomplete="off">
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
  const banner = $('.biz-hero');
  const resetCarousel = mountBusinessCarousel(banner, icon);
  const filter = $('#biz-filter');
  const dialog = $('#biz-cmdk');
  const findInput = $('#biz-cmdk input');
  const catalog = $('#biz-catalog');
  const categoryList = $('.biz-category-list');
  const list = $('#biz-groups');
  const menu = $('#biz-mobile');
  const periods = $('#biz-periods');
  const byId = new Map();
  const choices = new Map();
  const reader = mountReader(shell, { icon, escape, linkAttrs, choices, selectCategory });
  let visibleSites = [], previousPicks;
  const today = { id: 'today', title: '今日探索', icon: 'compass', color: 'blue', items: [] };
  const legacyIds = storedIds(getStored('li-biz-starred-v2') === null ? 'li-biz-starred-v1' : 'li-biz-starred-v2');
  let groups = [], feature;
  let edition = storedJSON(EDITION_KEY);
  if (!Array.isArray(edition?.ids)) edition = null;
  let visits = { ...storedJSON(VISITS_KEY) };
  let stars = storedIds(STARRED_KEY);
  let category = 'today';
  let status = 'loading';
  let timer;
  let layout = getStored(DENSITY_KEY);

  function clock() {
    clearTimeout(timer);
    if (document.hidden || getSiteStyle() !== 'business') return;
    const now = new Date();
    if (status === 'ready' && edition.day !== localDay(now)) {
      daily();
      if (category === 'today') renderGroups();
    }
    const pad = n => String(n).padStart(2, '0');
    $('.biz-now time').textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    $('.biz-date span:first-child').textContent = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日`;
    $('.biz-date span:last-child').textContent = `星期${'日一二三四五六'[now.getDay()]}`;
    const remaining = getCountdownPeriods(now);
    for (const period of periods.children) {
      const { days, percent } = remaining[period.dataset.period];
      period.querySelector('strong').textContent = days;
      period.querySelector('circle:last-child').setAttribute('stroke-dashoffset', 100 - percent);
      period.setAttribute('aria-valuenow', percent.toFixed(2));
      period.setAttribute('aria-valuetext', `还剩 ${days} 天`);
    }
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
    return `href="${escape(site.url)}" data-visit="${site.id}" target="_blank" rel="noopener noreferrer"`;
  }
  const favorites = () => stars.map(id => byId.get(id)).filter(Boolean);
  const mark = site => `<span class="biz-logo">${icon(choices.get(site.topic).icon)}</span>`;

  function starButton(site) {
    const saved = stars.includes(site.id);
    const label = (saved ? '取消收藏' : '收藏') + escape(site.name);
    return `<button data-star="${site.id}" aria-pressed="${saved}" aria-label="${label}" title="${label}">${icon('star')}</button>`;
  }

  function card(site, explain) {
    const group = choices.get(site.topic);
    const index = category === 'starred' ? favorites().findIndex(item => item.id === site.id) : -1;
    const label = group.feature ? site.perspective : group.title;
    const saved = category === 'starred';
    const language = site.format.split(' · ')[0];
    const name = site.name.split(' · ')[0];
    const title = escape(site.name + ' · ' + site.host);
    return `<article class="biz-card" data-topic="${site.topic}" data-color="${group.color}">
      <a ${linkAttrs(site)} title="${title}">
        ${vignette(group)}
        <span class="biz-byline">${mark(site)}${escape(label)}</span>
        <strong>${escape(site.prompt)}</strong>
        ${explain ? `<span class="biz-note">${escape(site.description)}</span>` : ''}
        <small>${escape(name)}${site.date ? ' · ' + escape(site.date) : ''}${language !== '中文' ? `<span class="biz-lang"> · ${escape(language)}</span>` : ''}</small>
        <span class="biz-domain">${escape(language)} · ${escape(site.host)}</span>
      </a>
      <button data-preview="${site.id}" aria-label="导读，${escape(site.prompt)}" title="查看导读" aria-haspopup="dialog">${icon('book-open-text')}</button>
      ${starButton(site)}
      ${saved ? `<div class="biz-order"><span>${index < 8 ? 'Alt + ' + (index + 1) : '第 ' + (index + 1) + ' 项'}</span>
        ${index > 0 ? `<button data-pin="${site.id}" aria-label="置顶${escape(site.name)}">置顶</button>` : ''}</div>` : ''}
    </article>`;
  }

  function renderCategories() {
    const markup = Array.from(choices.values(), group =>
      `<div class="biz-topic" data-topic="${group.id}" data-color="${group.color}">
        <button class="biz-category-main" data-category="${group.id}">
          ${icon(group.icon)}${escape(group.title)}<small>${group.items.length}</small>
        </button>
      </div>`).join('');
    categoryList.innerHTML = markup;
    $('.biz-catalog-grid').innerHTML = markup;
  }

  function daily(shuffle = false, undo = false) {
    const day = localDay();
    const prior = undo && previousPicks?.day === day ? previousPicks : edition;
    previousPicks = shuffle && edition?.day === day ? edition : null;
    const result = picksForDay(groups, visits, prior, day, shuffle);
    today.question = result.question;
    today.items = result.picks;
    const ids = today.items.map(site => site.id);
    if (edition?.day !== day || ids.join() !== edition.ids.join()) {
      const shown = { ...edition?.shown };
      for (const id of ids) shown[id] = Date.now();
      edition = { day, ids, shown };
      save(EDITION_KEY, JSON.stringify(edition));
    }
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function revealCards() {
    if (reduced.matches) return;
    // Animate only the first rows, even when browsing the entire directory.
    [...list.querySelectorAll('.biz-card')].slice(0, 6).forEach((node, i) => {
      node.animate([{ opacity:.35, transform:'translateY(12px)' }, { opacity:1, transform:'translateY(0)' }],
        { duration:320, delay:32*i, fill:'backwards', easing:'cubic-bezier(.2,.7,.2,1)' });
    });
  }

  function renderGroups() {
    const saved = category === 'starred';
    const active = saved ? {title: '我的收藏', items: favorites()} : choices.get(category);
    const keyword = filter.value.trim();
    const entries = ranked(active?.items || [], keyword);
    visibleSites = entries;
    const heading = active?.title || '今日探索';
    const headingCount = status === 'ready' ? `<small>${entries.length}</small>` : '';
    $('#biz-title').innerHTML = escape(heading) + headingCount;
    $('#biz-count').textContent = `${heading}，共 ${entries.length} 条${keyword ? '筛选结果' : '来源'}`;
    const isToday = category === 'today';
    $('[data-shuffle]').hidden = !isToday || !!keyword || status !== 'ready';
    $('[data-undo]').hidden = $('[data-shuffle]').hidden || !previousPicks;
    filter.placeholder = isToday ? '筛选今日' : saved ? '筛选收藏' : category === 'all' ? '筛选全部' : '筛选本主题';
    filter.setAttribute('aria-label', '筛选' + heading);
    const intro = $('#biz-intro');
    intro.innerHTML = '';
    if (status === 'ready' && !keyword) {
      if (isToday) {
        intro.innerHTML = `<button data-question data-category="${today.question.id}">
          <b>${icon('earth')}每日一问</b><span>${escape(today.question.question)}</span>${icon('arrow-right')}</button>`;
      } else if (saved) {
        intro.innerHTML = `<div class="biz-explain">收藏保存在此浏览器，按 Alt + 1 至 8 打开对应网址。
          ${legacyIds.length ? '<button data-archive>导出旧版收藏</button>' : ''}</div>`;
      } else if (active.question) {
        intro.innerHTML = `<p class="biz-lead">${escape(active.question)}</p>`;
        if (active.feature) intro.insertAdjacentHTML('beforeend',
          `<button data-compare aria-haspopup="dialog">${icon('columns-3')}选择两个视角对读</button>`);
      }
    }
    const grid = (items, explain = false) => `<div class="biz-grid${explain ? ' has-notes' : ''}">${items.map(site => card(site, explain)).join('')}</div>`;
    if (entries.length) {
      list.innerHTML = category === 'all' && !keyword
        ? groups.map(group => `<section><h3><button data-category="${group.id}">${escape(group.title)} ${icon('chevron-right')}</button></h3>
          <p class="biz-lead">${escape(group.question)}</p>${grid(group.items)}</section>`).join('')
        : grid(entries, (!isToday && !!active.question) || !!keyword);
      if (isToday && !keyword) {
        list.insertAdjacentHTML('beforeend', `<button class="biz-feature" data-category="${feature.id}">
          ${icon('columns-3')}<span><b>同题对读 · ${feature.items.length} 个来源</b>${escape(feature.question)}</span>${icon('arrow-right')}</button>
          <div class="biz-end"><button data-category="all">浏览全部 ${byId.size} 个来源</button>
          <button data-save-all>收藏这 6 个推荐</button></div>`);
      }
    } else {
      const message = status === 'error' ? '暂时无法加载观察目录。<button data-reload>重新加载</button>'
        : status === 'loading' ? '正在加载观察目录…'
        : keyword ? `${escape(heading)}中没有找到“${escape(keyword)}”。<br>
          ${category !== 'all' ? '<button data-expand-search>在全部网址中查找</button>' : ''}<button data-clear>清空筛选</button>`
        : '还没有收藏。点击卡片上的星标即可收藏。<br><button data-category="today">看看今日探索</button>';
      list.innerHTML = `<p class="biz-empty" role="status">${message}</p>`;
    }
    for (const button of $$('.biz-topic button')) button.setAttribute('aria-pressed', String(button.dataset.category === category));
    for (const button of $$('.biz-header nav button')) {
      const selected = button.hasAttribute('data-home') ? isToday : button.dataset.category === category;
      if (selected) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
  }

  async function loadDirectory() {
    renderGroups();
    try {
      const response = await fetch('navigation/business-sources.json');
      if (!response.ok) throw new Error('Directory unavailable');
      groups = indexDirectory(await response.json());
      feature = groups.find(group => group.feature);
      if (!feature || feature.items.length < 2 || groups.length < 7) throw new Error('Incomplete directory');
      for (const group of groups) for (const site of group.items) byId.set(site.id, site);
      daily();
      choices.set('today', today);
      choices.set('all', { id: 'all', title: '全部网址', icon: 'layout-grid', color: 'blue', items: [...byId.values()] });
      choices.set(feature.id, feature);
      for (const button of $$('[data-feature]')) {
        button.dataset.category = feature.id;
        button.hidden = false;
      }
      for (const group of groups) choices.set(group.id, group);
      renderCategories();
      status = 'ready';
    } catch (error) {
      console.error('世界观察目录加载失败', error);
      status = 'error';
    }
    renderGroups();
    revealCards();
    if (dialog.open) showMatches();
  }

  function recordVisit(id) {
    if (!byId.has(id)) return;
    visits[id] = Date.now();
    save(VISITS_KEY, JSON.stringify(visits));
  }

  // Old bookmarks stay in their original storage. Resolve them only on explicit export.
  async function exportLegacy() {
    try {
      const response = await fetch('navigation/data.json');
      if (!response.ok) throw new Error();
      const original = await response.json();
      let data = original;
      try { data = NavigationStore.create(original, localStorage).getData(); } catch {}
      const links = values => [...values.quickLinks, ...values.groups.flatMap(group => group.items)];
      const sources = new Map([...links(original), ...links(data)].map(site => [site.id, site]));
      const records = legacyIds.map(id => sources.get(id) || {id});
      const file = new Blob([JSON.stringify(records, null, 2)], {type: 'application/json'});
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = 'Li-旧版收藏.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    } catch { showStyleToast('旧版收藏暂时无法导出，请稍后重试'); }
  }

  function toggleStar(button) {
    const id = button.dataset.star;
    const saved = stars.includes(id);
    stars = saved ? stars.filter(key => key !== id) : [...stars, id];
    save(STARRED_KEY, JSON.stringify(stars));
    if (category === 'starred') {
      const index = [...list.querySelectorAll('[data-star]')].indexOf(button);
      renderGroups();
      const remaining = list.querySelectorAll('[data-star]');
      (remaining[index] || remaining[index - 1] || list.querySelector('button'))?.focus({ preventScroll: true });
    } else {
      const hadFocus = button === document.activeElement;
      const parent = button.parentElement;
      button.outerHTML = starButton(byId.get(id));
      const next = parent.querySelector('[data-star]');
      if (hadFocus) next.focus({ preventScroll: true });
      if (!saved) next.classList.add('just-saved');
    }
  }

  function selectCategory(id, home = false, keepQuery = false) {
    if (id !== 'starred' && !choices.has(id)) return;
    category = id;
    if (!keepQuery) filter.value = '';
    renderGroups();
    revealCards();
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
    const saved = favorites();
    const matches = keyword ? ranked([...byId.values()], keyword) : (saved.length ? saved : today.items);
    const actions = [
      ...Array.from(choices.values(), cat => [cat.title, cat.icon, `data-category="${escape(cat.id)}"`]),
      ['我的收藏', 'star', 'data-category="starred"'],
      [getBizTheme() === 'dark' ? '浅色模式' : '深色模式', 'moon', 'data-theme-toggle'],
      ['切换到像素风格', 'box', 'data-switch-style="craft"'],
      ['3D 家园', 'box', 'href="?view=3d"'],
      ...layouts.map(([id, symbol, label]) => [label, symbol, `data-layout="${id}"`]),
    ].filter(([label]) => normalize(label).includes(normalize(keyword)));
    const websites = matches.map(site => `<a ${linkAttrs(site)} data-color="${choices.get(site.topic).color}">${mark(site)}<span>${highlight(site.prompt, keyword)}<small>${highlight(site.name.split(' · ')[0], keyword)} · ${highlight(site.host, keyword)}</small></span></a>`);
    const commands = actions.map(([label, symbol, attrs]) => {
      const tag = attrs.startsWith('href') ? 'a' : 'button';
      return `<${tag} ${attrs}>${icon(symbol)}${escape(label)}${attrs.startsWith('data-category') ? '<small>主题</small>' : '<small>操作</small>'}</${tag}>`;
    });
    const links = websites.concat(commands);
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
    if ('home' in data) selectCategory('today', true);
    if (data.preview) reader.open(visibleSites, data.preview);
    if ('compare' in data) reader.open(feature.items, feature.items[0].id, true);
    if ('shuffle' in data || 'undo' in data) {
      daily('shuffle' in data, 'undo' in data);
      renderGroups();
      revealCards();
      if (!reduced.matches) $('[data-shuffle] .bi').animate(
        [{ transform:'rotate(0deg)' }, { transform:'rotate(180deg)' }], {duration:370, easing:'ease-out'});
      if ('undo' in data) $('[data-shuffle]').focus({ preventScroll: true });
      $('#biz-count').textContent = ('undo' in data ? '已恢复上一组，' : '已更换推荐，') + today.items.map(site => choices.get(site.topic).title).join('、');
    }
    if ('expandSearch' in data) {
      selectCategory('all', false, true);
      filter.focus({ preventScroll: true });
    }
    if ('archive' in data) void exportLegacy();
    if ('saveAll' in data || data.pin) {
      stars = data.pin ? [data.pin, ...stars.filter(id => id !== data.pin)]
        : [...new Set([...stars, ...today.items.map(site => site.id)])];
      save(STARRED_KEY, JSON.stringify(stars));
      renderGroups();
      if (data.pin) list.querySelector('a')?.focus();
      else showStyleToast('本组已加入我的收藏');
    }
    if (data.category) selectCategory(data.category);
    if (data.star) toggleStar(button);
    if (data.density || data.layout) {
      layout = data.density || data.layout;
      updateLayout();
      revealCards();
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
    if (getSiteStyle() !== 'business' || catalog.open || reader.dialog.open || event.isComposing || event.defaultPrevented) return;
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
      const site = favorites()[Number(event.key) - 1];
      if (site) {
        recordVisit(site.id);
        window.open(site.url, '_blank', 'noopener,noreferrer');
      }
    }
  });
  const topButton = $('.biz-top');
  function updateTop() {
    topButton.hidden = window.scrollY < 480;
  }
  function styleChanged() {
    if (getSiteStyle() === 'business') {
      banner.dataset.heroLayout = nextHeroLayout();
      resetCarousel();
    }
    if (reader.dialog.open) reader.dialog.close();
    if (dialog.open) dialog.close();
    if (catalog.open) catalog.close();
    closePopups();
    clock();
    updateTop();
  }
  function trackLink(event) {
    const link = event.target.closest('a[data-visit]');
    if (link && event.button < 2) recordVisit(link.dataset.visit);
  }
  shell.addEventListener('click', trackLink);
  shell.addEventListener('auxclick', trackLink);
  filter.addEventListener('input', renderGroups);
  findInput.addEventListener('input', showMatches);
  window.addEventListener('scroll', updateTop, { passive: true });
  window.addEventListener('li-style-change', styleChanged);
  window.addEventListener('li-biz-theme-change', updateTheme);
  window.addEventListener('storage', event => {
    if (event.key === VISITS_KEY || event.key === null) visits = { ...storedJSON(VISITS_KEY) };
    if (event.key === STARRED_KEY || event.key === null) {
      stars = storedIds(STARRED_KEY);
      renderGroups();
    }
  });
  document.addEventListener('visibilitychange', clock);
  window.addEventListener('pageshow', event => {
    if (event.persisted) styleChanged();
    else clock();
  });
  updateLayout();
  updateTheme();
  updateTop();
  clock();
  void loadDirectory();
}
