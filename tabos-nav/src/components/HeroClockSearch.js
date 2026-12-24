// The desktop search field and menu-bar Spotlight panel share one set of results.
import { ref, computed, watch } from '../../vendor/vue.esm-browser.prod.js';
import { state, handleDesktopItemClick } from '../store/state.js';
import { STORE_CATALOG } from '../data/defaults.js';

import { resolveIconSvg } from '../data/icons.js';
import { MacSymbol } from './MacSymbol.js';

const engines = [
  { id: 'bing', name: '必应', url: 'https://www.bing.com/search?q=' },
  { id: 'baidu', name: '百度', url: 'https://www.baidu.com/s?wd=' },
  { id: 'google', name: 'Google', url: 'https://www.google.com/search?q=' }
];

export const HeroClockSearch = {
  components: { MacSymbol },
  props: { spotlight: Boolean },
  emits: ['done'],
  setup(props, { emit }) {
    const query = ref('');
    const focused = ref(false);
    const input = ref(null);
    const list = ref(null);
    const selected = ref(0);
    const inputId = props.spotlight ? 'spotlight-search' : 'tabos-hero-search-input';
    const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
    const term = computed(() => query.value.trim());
    const expanded = computed(() => focused.value && !!term.value);

    const timeText = computed(() => {
      const d = state.now;
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      const ss = String(d.getSeconds()).padStart(2, '0');
      return `${hh}:${mm}:${ss}`;
    });

    const dateLunarText = computed(() => {
      const d = state.now;
      const weeks = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
      const base = `${d.getMonth() + 1}月${d.getDate()}日 ${weeks[d.getDay()]}`;
      try {
        if (window.Lunar) {
          const lunar = window.Lunar.fromDate(d);
          const lunarMonthDay = `${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`;
          const ganZhi = lunar.getDayInGanZhi();
          return `${base} ${lunarMonthDay} ${ganZhi}`;
        }
      } catch {}
      return `${base} 冬月十五 辛未`;
    });

    const results = computed(() => {
      const q = term.value.toLowerCase();
      if (!q) return [];
      const matches = [];
      const seen = new Set();
      function add(item, source, category = '') {
        const title = item.title.toLowerCase();
        const match = title.includes(q) || category.toLowerCase().includes(q) ||
          item.keywords?.some((k) => k.toLowerCase().includes(q));
        if (!match) return;
        const key = item.url?.replace(/\/$/, '') || item.id;
        if (seen.has(key)) return;
        seen.add(key);
        const rank = title === q ? 0 : title.startsWith(q) ? 1 : title.includes(q) ? 2 : 3;
        matches.push({ item, id: item.id, title: item.title, source, rank });
      }

      for (const page of state.pages) {
        for (const item of page.items) {
          const source = item.sectionTitle ? `${page.name} · ${item.sectionTitle}` : page.name;
          add(item, source, item.sectionTitle);
          for (const child of item.children || []) add(child, `${page.name} · ${item.title}`);
        }
      }
      for (const site of STORE_CATALOG) {
        add({ ...site, kind: 'link' }, '商店 · ' + site.category, site.category);
      }
      const local = matches.sort((a, b) => a.rank - b.rank).slice(0, 8);
      return local.concat(engines.map(engine => ({
        id: 'web-' + engine.id, engine, title: '使用' + engine.name + '搜索', source: '新标签页'
      })));
    });

    watch([term, expanded], () => {
      selected.value = 0;
      if (list.value) list.value.scrollTop = 0;
    });

    function clearSearch() {
      query.value = '';
      input.value.focus();
    }

    function choose(result) {
      if (!result) return;
      if (result.engine) {
        window.open(result.engine.url + encodeURIComponent(term.value), '_blank', 'noopener');
      } else {
        handleDesktopItemClick(result.item);
      }
      query.value = '';
      input.value.blur();
      if (props.spotlight) emit('done');
    }

    function onKeydown(event) {
      // Arrow keys, Return and Escape belong to the input method during composition.
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (query.value) clearSearch();
        else if (props.spotlight) emit('done');
        else input.value.blur();
      }
      if (!expanded.value || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
      event.preventDefault();
      const count = results.value.length;
      selected.value = (selected.value + (event.key === 'ArrowDown' ? 1 : -1) + count) % count;
      list.value.querySelectorAll('[role="option"]')[selected.value]?.scrollIntoView({ block: 'nearest' });
    }

    function toggleMinimalMode() {
      state.settings.desktopMode = state.settings.desktopMode === 'minimal' ? 'desktop' : 'minimal';
    }

    return {
      input, inputId, query, focused, expanded, shortcut, list, results, selected,
      choose, clearSearch, onKeydown, resolveIconSvg, timeText, dateLunarText, toggleMinimalMode
    };
  },
  template: `
    <div v-if="!spotlight" class="hero-clock-wrap">
      <div class="hero-clock-time" @click="toggleMinimalMode" title="点击切换简洁模式 / 桌面模式">{{ timeText }}</div>
      <div class="hero-clock-lunar">{{ dateLunarText }}</div>
    </div>

    <div class="hero-search-container" :class="{ 'has-results': expanded }"
      @focusout="!$event.currentTarget.contains($event.relatedTarget) && (focused = false)">
      <div class="search-surface">
        <form class="hero-search-pill" role="search" @submit.prevent="choose(results[selected])"
          @click.self="input.focus()">
          <label :for="inputId" class="search-lens" aria-hidden="true"><MacSymbol name="search" :size="24" /></label>
          <input ref="input" :id="inputId" v-model="query" :autofocus="spotlight"
            class="hero-search-input" type="text" role="combobox"
            placeholder="搜索应用、网站或网页" aria-label="搜索应用、网站或网页"
            autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"
            aria-autocomplete="list" :aria-expanded="expanded"
            :aria-controls="expanded ? inputId + '-list' : null"
            :aria-activedescendant="expanded ? inputId + '-' + selected : null"
            @focus="focused = true" @keydown="onKeydown" />
          <button v-if="query" type="button" class="search-control search-clear" aria-label="清除搜索"
            @mousedown.prevent @click="clearSearch"><MacSymbol name="close" :size="16" /></button>
          <button v-if="spotlight" type="button" aria-label="关闭搜索" class="search-cancel" @click="$emit('done')">取消</button>
          <button v-else-if="query" type="submit" aria-label="打开所选结果" class="search-control search-go" @mousedown.prevent>
            <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M10 16V4m-5.5 5.5L10 4l5.5 5.5"/>
            </svg>
          </button>
          <kbd v-else class="search-shortcut" aria-hidden="true">{{ shortcut }}</kbd>
        </form>

        <div v-if="expanded" ref="list" :id="inputId + '-list'" class="hero-search-results"
          role="listbox" aria-label="搜索结果" @mousedown.prevent>
          <template v-for="(res, index) in results" :key="res.id">
            <div v-if="index === 0 || (res.engine && !results[index - 1].engine)" class="search-section" role="presentation">
              {{ res.engine ? '网页搜索' : '应用与网站' }}
            </div>
            <div class="search-result-row" role="option" :aria-selected="selected === index"
              :id="inputId + '-' + index" @click="choose(res)"
              @pointermove="$event.pointerType === 'mouse' && (selected = index)">
              <img v-if="res.engine" class="search-icon search-engine" :src="'../assets/ui/business/' + res.engine.id + '.svg'" alt="" />
              <span v-else-if="res.item.kind === 'folder'" class="search-icon search-folder" aria-hidden="true"><MacSymbol name="folder" :size="22" /></span>
              <span v-else class="search-icon" v-html="resolveIconSvg(res.item)" aria-hidden="true"></span>
              <span class="search-title">{{ res.title }}</span>
              <span class="search-source">{{ res.source }}</span>
              <svg v-if="selected === index" class="search-return" width="16" height="16" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M17 4v5q0 3-3 3H3m4-4-4 4 4 4"/>
              </svg>
            </div>
          </template>
        </div>
      </div>
    </div>
  `
};
