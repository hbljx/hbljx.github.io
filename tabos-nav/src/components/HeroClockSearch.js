// The desktop search field and menu-bar Spotlight panel share one set of results.
import { ref, computed, watch, nextTick } from '../../vendor/vue.esm-browser.prod.js';
import { state, handleDesktopItemClick } from '../store/state.js';
import { STORE_CATALOG } from '../data/defaults.js';
import { searchEngines, canSuggest, requestSuggestions } from '../data/search-suggestions.js';

import { resolveIconSvg } from '../data/icons.js';
import { formatLiteLunar } from '../data/lunar-lite.js';
import { MacSymbol } from './MacSymbol.js';

// Keep a saved path intact, including the case of its query string.
function webAddress(value) {
  if (!value || /[\s\\]/.test(value)) return null;
  const explicit = /^https?:\/\//i.test(value);
  if (!explicit && !/^[^/?#:@]+\.[^/?#:@]+(?::\d+)?(?:[/?#]|$)/.test(value)) return null;
  try {
    const url = new URL(explicit ? value : 'https://' + value);
    return !url.username && !url.password && url.hostname ? url : null;
  } catch { return null; }
}

export function setDesktopMode(mode) {
  if (state.settings.desktopMode !== 'minimal') {
    state.settings.previousDesktopMode = state.settings.desktopMode;
  }
  state.settings.desktopMode = mode;
  if (mode === 'minimal') state.editJiggleMode = false;
}

export function restoreDesktopMode() {
  if (state.settings.desktopMode === 'minimal') {
    setDesktopMode(state.settings.previousDesktopMode === 'tabs' ? 'tabs' : 'desktop');
  }
}

export function showHome(classic) {
  restoreDesktopMode();
  state.settings.classicHome = classic;
  state.currentPageId = 'home';
}

// Both the menu bar and the desktop use the same local clock and hour cycle.
export function desktopTime() {
  const date = state.now;
  const hour = date.getHours();
  const twelve = state.settings.hourCycle === 12;
  const hours = twelve ? hour % 12 || 12 : String(hour).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return { period: twelve ? (hour < 12 ? '上午' : '下午') : '', digits: `${hours}:${minutes}` };
}

export const HeroClockSearch = {
  components: { MacSymbol },
  props: { spotlight: Boolean, preview: Boolean },
  emits: ['done'],
  setup(props, { emit }) {
    const query = ref('');
    const focused = ref(false);
    const input = ref(null);
    const list = ref(null);
    const selection = ref('');
    const composing = ref(false);
    const picker = ref(null);
    const picking = ref(false);
    const suggestions = ref([]);
    const engine = computed(() => searchEngines.find(e => e.id === state.settings.searchEngine) || searchEngines[0]);
    const onlineSuggestions = computed(() => state.settings.searchSuggestions !== false);
    const inputId = computed(() => props.spotlight ? 'spotlight-search'
      : props.preview ? 'tabos-preview-search-input' : 'tabos-hero-search-input');
    const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
    const term = computed(() => query.value.trim());
    const expanded = computed(() => focused.value && !!term.value && !picking.value && !composing.value);
    const address = computed(() => webAddress(term.value));
    const suggestible = computed(() => !address.value && canSuggest(term.value));

    watch([() => expanded.value && suggestible.value && onlineSuggestions.value &&
      state.networkOnline && !props.preview && term.value, engine], ([text, provider], _, onCleanup) => {
      suggestions.value = [];
      if (!text) return;
      let cancel;
      const timer = setTimeout(() => {
        cancel = requestSuggestions(provider, text, words => {
          if (!selection.value.startsWith('suggest-')) suggestions.value = words;
        });
      }, 220);
      onCleanup(() => { clearTimeout(timer); cancel?.(); });
    });

    const timeText = computed(desktopTime);

    const dateLunarText = computed(() => {
      const d = state.now;
      const weeks = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
      const base = `${d.getMonth() + 1}月${d.getDate()}日 ${weeks[d.getDay()]}`;
      const info = formatLiteLunar(d);
      return info.monthDay ? `${base} ${info.monthDay}` : base;
    });

    const localResults = computed(() => {
      const q = term.value.toLowerCase();
      if (!q) return [];
      const matches = [];
      const seen = new Set();
      function add(item, source, category = '') {
        const title = item.title.toLowerCase();
        const url = webAddress(item.url);
        const host = url?.hostname.replace(/^www\./, '') || '';
        const key = url?.href || item.id;
        if (seen.has(key)) return;
        // A short word like “AI” should find AI tools before “Gmail” or “Baidu”.
        let rank;
        if (url && address.value?.href === url.href) rank = 0;
        else if (title === q || host === q) rank = 1;
        else if (title.startsWith(q) || host.startsWith(q)) rank = 2;
        else if (item.keywords?.some(k => k.toLowerCase().includes(q))) rank = 3;
        else if (q === 'ai' && (/\bai\b/.test(title) || /\bai\b/i.test(category))) rank = 3;
        else if (q === 'ai') return;
        else if (title.includes(q) || category.toLowerCase().includes(q)) rank = 4;
        else if (url?.href.replace(/^https?:\/\//, '').toLowerCase().includes(q)) rank = 5;
        else return;
        seen.add(key);
        matches.push({ item, id: item.id, title: item.title, source: host || source, rank });
      }

      for (const page of state.pages) {
        for (const item of page.items) {
          const pageName = page.id === 'home' ? '首页' : page.name;
          const source = item.sectionTitle ? `${pageName} · ${item.sectionTitle}` : pageName;
          add(item, source, item.sectionTitle);
          for (const child of item.children || []) add(child, `${pageName} · ${item.title}`);
        }
      }
      for (const site of STORE_CATALOG) {
        add({ ...site, kind: 'link' }, '商店 · ' + site.category, site.category);
      }
      const direct = address.value;
      if (direct && !seen.has(direct.href)) {
        matches.push({ id: 'direct', url: direct.href, title: direct.host + direct.pathname + direct.search + direct.hash,
          source: '打开网址', rank: 0 });
      }
      return matches.sort((a, b) => a.rank - b.rank).slice(0, 6);
    });

    const results = computed(() => {
      if (!term.value) return [];
      const local = localResults.value;
      const provider = engine.value;
      const web = [{ id: 'web', engine: provider, title: '搜索“' + term.value + '”', source: provider.name }];
      if (suggestible.value) {
        // Instant, offline suggestions also cover unavailable or slow services.
        const words = suggestions.value.length ? suggestions.value :
          [...new Set(local.filter(r => r.rank === 2 && r.item.kind === 'link').map(r => r.title))].slice(0, 3);
        if (!words.length && term.value.length < 24) {
          words.push(term.value + ' 百科', term.value + ' 图片', term.value + ' 最新消息');
        }
        for (const word of words) {
          web.push({ id: 'suggest-' + word, engine: provider, suggestion: true, title: word });
        }
      }
      // Keep quick app shortcuts above suggestions without crowding them out.
      let top = 0;
      for (const row of local) {
        const limit = props.spotlight ? 4 : row.item?.appId ? 2 : 1;
        if (top === 2 || row.rank > limit) break;
        top++;
      }
      return [...local.slice(0, top), ...web, ...local.slice(top)];
    });
    // A late response must never move a keyboard selection to another result.
    const selected = computed(() => Math.max(0, results.value.findIndex(row => row.id === selection.value)));

    watch([term, expanded, engine], () => {
      selection.value = '';
      if (list.value) list.value.scrollTop = 0;
    });

    function closePicker() {
      picking.value = false;
      input.value.focus({ preventScroll: true });
    }

    async function togglePicker() {
      if (picking.value) return closePicker();
      picking.value = true;
      await nextTick();
      picker.value?.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    }

    function onFocusOut(event) {
      if (event.currentTarget.contains(event.relatedTarget)) return;
      focused.value = picking.value = false;
    }

    function clearSearch() {
      query.value = '';
      input.value.focus();
    }

    function choose(result) {
      if (!result) return;
      state.editJiggleMode = false;
      if (result.engine || result.url) {
        const words = result.suggestion ? result.title : term.value;
        window.open(result.url || result.engine.url + encodeURIComponent(words), '_blank', 'noopener,noreferrer');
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
      if (!expanded.value) return;
      if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        choose(results.value.find(result => result.engine));
        return;
      }
      if (event.key === 'Tab' && !event.shiftKey && results.value[selected.value]?.suggestion) {
        event.preventDefault();
        query.value = results.value[selected.value].title;
        return;
      }
      if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
      event.preventDefault();
      const count = results.value.length;
      const index = (selected.value + (event.key === 'ArrowDown' ? 1 : -1) + count) % count;
      selection.value = results.value[index].id;
      list.value.querySelectorAll('[role="option"]')[index]?.scrollIntoView({ block: 'nearest' });
    }

    function toggleMinimalMode() {
      if (state.settings.desktopMode === 'minimal') restoreDesktopMode();
      else setDesktopMode('minimal');
    }

    return {
      state, input, inputId, query, focused, composing, expanded, shortcut, list, results, selected, selection,
      engine, searchEngines, onlineSuggestions, picking, picker, togglePicker, closePicker, onFocusOut,
      choose, clearSearch, onKeydown, resolveIconSvg, timeText, dateLunarText, toggleMinimalMode
    };
  },
  template: `
    <div v-if="!spotlight" class="hero-clock-wrap" :data-clock-style="state.settings.clockStyle">
      <button type="button" class="hero-clock-time" @click="toggleMinimalMode"
        :title="state.settings.desktopMode === 'minimal' ? '显示桌面' : '进入简洁模式'">
        <span v-if="timeText.period" class="clock-period">{{ timeText.period }}</span>{{ timeText.digits }}
      </button>
      <button type="button" class="hero-clock-lunar" title="设置时间格式与时钟样式"
        @click="state.displayGridModal = true">{{ dateLunarText }}</button>
    </div>

    <div class="hero-search-container" :class="{ 'has-results': expanded || picking }" @contextmenu.stop
      @focusout="onFocusOut">
      <div class="search-surface">
        <form class="hero-search-pill" role="search" @submit.prevent="!composing && choose(results[selected])"
          @click.self="input.focus()">
          <button type="button" class="search-engine-toggle" :aria-label="'切换搜索引擎，当前为' + engine.name"
            :title="'切换搜索引擎 · ' + engine.name" :aria-expanded="picking"
            :aria-controls="picking ? inputId + '-engines' : null" @mousedown.prevent @click="togglePicker">
            <img :src="'../assets/ui/business/' + engine.id + '.svg'" alt="" />
            <span>{{ engine.name }}</span>
            <MacSymbol name="up" :size="14" />
          </button>
          <input ref="input" :id="inputId" v-model="query" :autofocus="spotlight"
            class="hero-search-input" type="text" role="combobox"
            :placeholder="state.isMobile && !spotlight && !focused ? '搜索' : '搜索应用、网站或网址'" aria-label="搜索应用、网站或输入网址"
            autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"
            aria-autocomplete="list" :aria-expanded="expanded"
            :aria-controls="expanded ? inputId + '-list' : null"
            :aria-activedescendant="expanded ? inputId + '-' + selected : null"
            @focus="focused = true; picking = false" @keydown="onKeydown"
            @compositionstart="composing = true" @compositionend="composing = false" />
          <button v-if="query" type="button" class="search-control search-clear" aria-label="清除搜索"
            @mousedown.prevent @click="clearSearch"><MacSymbol name="close" :size="16" /></button>
          <button v-if="spotlight" type="button" aria-label="关闭搜索" class="search-cancel" @click="$emit('done')">取消</button>
          <button v-else-if="query" type="submit" aria-label="打开所选结果" class="search-control search-go" @mousedown.prevent>
            <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M3.5 10h13m-5.7-5.7 5.7 5.7-5.7 5.7"/>
            </svg>
          </button>
          <kbd v-else class="search-shortcut" aria-hidden="true">{{ shortcut }}</kbd>
        </form>

        <div v-if="picking" ref="picker" :id="inputId + '-engines'" class="search-engine-picker"
          @mousedown.prevent @keydown.esc.stop.prevent="closePicker">
          <div class="pill-tabs" role="group" aria-label="搜索引擎">
            <button v-for="choice in searchEngines" :key="choice.id" type="button"
              :class="{ active: choice.id === engine.id }" :aria-pressed="choice.id === engine.id"
              @click="state.settings.searchEngine = choice.id; closePicker()">
              <img :src="'../assets/ui/business/' + choice.id + '.svg'" alt="" />{{ choice.name }}
            </button>
          </div>
          <button type="button" class="search-suggestions-switch" role="switch"
            :aria-checked="onlineSuggestions" aria-label="联网联想"
            @click="state.settings.searchSuggestions = !onlineSuggestions">
            <span>联网联想<small>输入时向{{ engine.name }}获取搜索建议</small></span>
            <span class="apple-switch" :class="{ on: onlineSuggestions }"></span>
          </button>
        </div>
        <div v-else-if="expanded" ref="list" :id="inputId + '-list'" class="hero-search-results"
          role="listbox" aria-label="搜索结果" @mousedown.prevent>
          <template v-for="(res, index) in results" :key="res.id">
            <div v-if="index === 0 || !!res.engine !== !!results[index - 1].engine" class="search-section" role="presentation">
              {{ res.engine ? '网页搜索与建议' : index === 0 ? '最佳匹配' : '应用与网站' }}
            </div>
            <div class="search-result-row" role="option" :aria-selected="selected === index"
              :id="inputId + '-' + index" @click="choose(res)"
              @pointermove="$event.pointerType === 'mouse' && (selection = res.id)">
              <span v-if="res.suggestion" class="search-icon search-suggestion"><MacSymbol name="search" :size="18" /></span>
              <img v-else-if="res.engine" class="search-icon search-engine" :src="'../assets/ui/business/' + res.engine.id + '.svg'" alt="" />
              <span v-else-if="res.url" class="search-icon search-folder"><MacSymbol name="globe" :size="22" /></span>
              <span v-else-if="res.item.kind === 'folder'" class="search-icon search-folder" aria-hidden="true"><MacSymbol name="folder" :size="22" /></span>
              <span v-else class="search-icon" v-html="resolveIconSvg(res.item)" aria-hidden="true"></span>
              <span class="search-title">{{ res.title }}</span>
              <span v-if="res.source" class="search-source">{{ res.source }}</span>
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
