/**
 * Center Hero Clock (68px weight 600), Lunar Date + GanZhi (16px), and 680x48 Refractive Search Pill
 */
import { ref, computed } from '../../vendor/vue.esm-browser.prod.js';
import { state, handleDesktopItemClick } from '../store/state.js';
import { STORE_CATALOG } from '../data/defaults.js';

import { MacSymbol } from './MacSymbol.js';

export const HeroClockSearch = {
  components: { MacSymbol },
  props: { spotlight: Boolean },
  emits: ['done'],
  setup(props, { emit }) {
    const query = ref('');
    const focused = ref(false);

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

    const matchedItems = computed(() => {
      const q = query.value.trim().toLowerCase();
      if (!q) return [];
      const results = [];
      for (const p of state.pages) {
        for (const item of p.items) {
          const sectionLabel = item.sectionTitle ? `${p.name} · ${item.sectionTitle}` : p.name;
          if (
            item.title.toLowerCase().includes(q) ||
            (item.sectionTitle && item.sectionTitle.toLowerCase().includes(q)) ||
            (item.keywords && item.keywords.some((k) => k.toLowerCase().includes(q)))
          ) {
            results.push({ id: item.id, title: item.title, source: sectionLabel, item });
          }
          if (item.children) {
            for (const child of item.children) {
              if (child.title.toLowerCase().includes(q)) {
                results.push({ id: child.id, title: child.title, source: `${p.name} / ${item.title}`, item: child });
              }
            }
          }
        }
      }
      for (const st of STORE_CATALOG) {
        if (st.title.toLowerCase().includes(q) || st.category.toLowerCase().includes(q)) {
          if (!results.some((r) => r.title === st.title)) {
            results.push({
              id: st.id,
              title: st.title,
              source: `商店 · ${st.category}`,
              item: { kind: 'link', url: st.url, title: st.title }
            });
          }
        }
      }
      return results.slice(0, 8);
    });

    function openSearchResult(entry) {
      handleDesktopItemClick(entry.item);
      query.value = '';
      focused.value = false;
      if (props.spotlight) emit('done');
    }

    function searchOnEngine(engine) {
      const q = encodeURIComponent(query.value.trim());
      if (!q) return;
      const urls = {
        bing: `https://www.bing.com/search?q=${q}`,
        baidu: `https://www.baidu.com/s?wd=${q}`,
        google: `https://www.google.com/search?q=${q}`
      };
      window.open(urls[engine] || urls.bing, '_blank', 'noopener');
      query.value = '';
      focused.value = false;
      if (props.spotlight) emit('done');
    }

    function onEnterSubmit() {
      if (!query.value.trim()) return;
      if (matchedItems.value.length > 0) {
        openSearchResult(matchedItems.value[0]);
      } else {
        searchOnEngine('bing');
      }
    }

    function toggleMinimalMode() {
      state.settings.desktopMode = state.settings.desktopMode === 'minimal' ? 'desktop' : 'minimal';
    }

    return {
      query,
      focused,
      timeText,
      dateLunarText,
      matchedItems,
      openSearchResult,
      searchOnEngine,
      onEnterSubmit,
      toggleMinimalMode
    };
  },
  template: `
    <div v-if="!spotlight" class="hero-clock-wrap">
      <div class="hero-clock-time" @click="toggleMinimalMode" title="点击切换简洁模式 / 桌面模式">{{ timeText }}</div>
      <div class="hero-clock-lunar">{{ dateLunarText }}</div>
    </div>

    <div class="hero-search-container" @focusout="!spotlight && !$event.currentTarget.contains($event.relatedTarget) && (focused = false)" @keydown.esc="focused = false">
      <form class="hero-search-pill" @submit.prevent="onEnterSubmit">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>
        </svg>
        <input
          :id="spotlight ? 'spotlight-search' : 'tabos-hero-search-input'" :autofocus="spotlight"
          v-model="query"
          class="hero-search-input"
          type="text"
          role="searchbox"
          placeholder="搜索"
          autocomplete="off"
          aria-label="搜索"
          @focus="focused = true" @input="focused = true" @click="focused = true"
        />
        <button v-if="spotlight" type="button" title="关闭搜索" class="icon-btn" @click="$emit('done')"><MacSymbol name="close" /></button>
        <button v-else type="submit" title="回车搜索" class="icon-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20 4v7a4 4 0 0 1-4 4H4"/><path d="m9 10-5 5 5 5"/>
          </svg>
        </button>
      </form>

      <!-- Instant Search Dropdown -->
      <div v-if="focused && query.trim()" class="hero-search-results menu-dropdown-glass">
        <template v-if="matchedItems.length">
          <div style="padding:4px 10px;font-size:11.5px;color:var(--text-muted);">桌面与商店匹配项</div>
          <button
            v-for="res in matchedItems"
            :key="res.id"
            class="search-result-row" @mousedown.prevent
            @click="openSearchResult(res)"
          >
            <span style="font-weight:600;">{{ res.title }}</span>
            <span style="font-size:12px;color:var(--text-secondary);">{{ res.source }}</span>
          </button>
          <div class="menu-divider"></div>
        </template>
        <div style="padding:4px 10px;font-size:11.5px;color:var(--text-muted);">网页搜索引擎</div>
        <button class="search-result-row" @click="searchOnEngine('bing')">
          <span><MacSymbol name="search" :size="14" /> 用 <b>必应 Bing</b> 搜索 “{{ query.trim() }}”</span>
          <span style="font-size:12px;color:var(--text-muted);">{{ matchedItems.length ? '新标签页 ↗' : '回车默认 ↵' }}</span>
        </button>
        <button class="search-result-row" @click="searchOnEngine('baidu')">
          <span><MacSymbol name="search" :size="14" /> 用 <b>百度</b> 搜索 “{{ query.trim() }}”</span>
          <span style="font-size:12px;color:var(--text-muted);">新标签页 ↗</span>
        </button>
        <button class="search-result-row" @click="searchOnEngine('google')">
          <span><MacSymbol name="search" :size="14" /> 用 <b>Google</b> 搜索 “{{ query.trim() }}”</span>
          <span style="font-size:12px;color:var(--text-muted);">新标签页 ↗</span>
        </button>
      </div>
    </div>
  `
};
