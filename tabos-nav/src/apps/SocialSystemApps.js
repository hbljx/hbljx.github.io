/**
 * Built-in Social, Store, AI, Map & System Utility Apps:
 * StoreApp, CountdownApp, MessagesApp, PhoneApp, ContactsApp, MapsApp, TaskManagerApp
 */
import { ref, computed, onMounted, onBeforeUnmount, watch } from '../../vendor/vue.esm-browser.prod.js';
import {
  state,
  openApp,
  focusWindow,
  closeWindow,
  playDtmfTone,
  savePages,
  notify
} from '../store/state.js';
import { storePut, storeDelete } from '../store/db.js';
import { STORE_CATALOG } from '../data/defaults.js';
import { buildCountdownMetrics, formatDuration } from '../data/countdown.js';
import { formatLiteLunar } from '../data/lunar-lite.js';
import { PublicPhones } from '../components/PublicPhones.js';
import { resolveIconSvg } from '../data/icons.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { confirmAction } from '../components/Dialogs.js';

export const StoreApp = {
  components: { MacSymbol },
  setup() {
    const category = ref('全部');
    const search = ref('');

    const categories = computed(() => {
      const set = new Set(['全部']);
      STORE_CATALOG.forEach((s) => set.add(s.category));
      return Array.from(set);
    });

    const filtered = computed(() => {
      const q = search.value.trim().toLowerCase();
      return STORE_CATALOG.filter((item) => {
        const matchCat = category.value === '全部' || item.category === category.value;
        const matchQ = !q || item.title.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q);
        return matchCat && matchQ;
      });
    });

    function isInstalled(storeItem) {
      return state.pages.some((p) =>
        p.items.some((i) => i.url === storeItem.url || i.title === storeItem.title)
      );
    }

    async function handleGetOrOpen(storeItem) {
      if (isInstalled(storeItem)) {
        window.open(storeItem.url, '_blank', 'noopener');
        return;
      }
      const curPage = state.pages.find((p) => p.id === state.currentPageId) || state.pages[0];
      curPage.items.push({
        id: 'app-' + Date.now(),
        title: storeItem.title,
        kind: 'link',
        url: storeItem.url,
        w: 1,
        h: 1
      });
      await savePages();
      notify('已添加到桌面', `「${storeItem.title}」已安装到 ${curPage.name}`);
    }

    return { category, search, categories, filtered, resolveIconSvg, isInstalled, handleGetOrOpen };
  },
  template: `
    <div class="app-split-layout">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">App Store 分类</div>
        <button
          v-for="cat in categories"
          :key="cat"
          class="sidebar-nav-btn"
          :class="{ active: category === cat }" :aria-pressed="category === cat"
          @click="category = cat"
        ><MacSymbol :name="cat === '全部' ? 'sparkles' : 'folder'" />{{ cat }}</button>
      </aside>

      <main class="app-main-pane">
        <header class="system-toolbar">
          <h2 class="system-heading">精选应用与网站</h2>
          <input type="search" v-model="search" class="apple-input" aria-label="搜索应用或网站" placeholder="搜索应用或网站…" />
        </header>
        <p v-if="!filtered.length" class="system-empty">没有找到匹配的应用或网站</p>
        <div class="store-grid">
          <div v-for="item in filtered" :key="item.id" class="store-entry">
            <div class="store-icon" aria-hidden="true" v-html="resolveIconSvg(item)"></div>
            <div style="flex:1;min-width:0;" :title="item.desc">
              <div style="font-weight:700;font-size:14.5px;">{{ item.title }}</div>
              <div style="font-size:11.5px;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">{{ item.desc }}</div>
              <div style="font-size:10.5px;color:var(--text-muted);margin-top:2px;">{{ item.category }}</div>
            </div>
            <button
              class="apple-btn secondary"
              :title="isInstalled(item) ? '在新标签页中打开' : '添加到当前桌面页'"
              @click="handleGetOrOpen(item)"
            >{{ isInstalled(item) ? '打开' : '获取' }}</button>
          </div>
        </div>
      </main>
    </div>
  `
};

export const CountdownApp = {
  components: { MacSymbol },
  setup() {
    const metrics = computed(() => buildCountdownMetrics(state.now));
    const selected = ref(0);
    const period = computed(() => metrics.value.items[selected.value]);
    const cells = computed(() => metrics.value[period.value.id + 'Cells']);
    const elapsed = ref(false);
    const clock = computed(() => elapsed.value
      ? formatDuration(state.now - period.value.start) : period.value.exactClock);
    const boundary = computed(() => {
      const date = elapsed.value ? period.value.start : period.value.end;
      return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 00:00`;
    });

    const headerMeta = computed(() => {
      const d = state.now;
      const weeks = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
      const pad = (n) => String(n).padStart(2, '0');
      const timeText = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
      const info = formatLiteLunar(d);
      const lunarText = info.monthDay ? ` · 农历${info.monthDay}` : '';
      return {
        dateText: `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`,
        subtitle: weeks[d.getDay()] + lunarText,
        timeText
      };
    });

    return { metrics, headerMeta, selected, period, cells, elapsed, clock, boundary, openApp };
  },
  template: `
    <div class="app-main-pane countdown-app">
      <div class="cd-content">
        <header class="cd-hero-bar">
          <div>
            <h2 class="cd-hero-date">{{ headerMeta.dateText }}</h2>
            <p>{{ headerMeta.subtitle }}</p>
          </div>
          <time class="cd-hero-clock" title="本地时间"><MacSymbol name="clock" :size="18" />{{ headerMeta.timeText }}</time>
        </header>

        <section class="cd-cards-grid" aria-label="选择时间范围">
          <article v-for="(item, index) in metrics.items" :key="item.id" class="cd-period-card" :data-countdown="item.id"
            :class="{ 'is-selected': selected === index }">
            <div
              class="cd-ring-wrap"
              role="progressbar"
              :aria-label="item.title + '剩余比例'"
              aria-valuemin="0"
              aria-valuemax="100"
              :aria-valuenow="item.displayPct"
              :aria-valuetext="'还剩 ' + item.days + ' 天，剩余 ' + item.percentText"
            >
              <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="9" aria-hidden="true">
                <circle cx="50" cy="50" r="45" stroke-opacity=".18" />
                <circle cx="50" cy="50" r="45" pathLength="100" stroke-linecap="round"
                  :stroke-dasharray="item.percent + ' 100'" transform="rotate(-90 50 50)" />
              </svg>
              <div class="cd-days-line"><strong>{{ item.days }}</strong>天</div>
            </div>
            <div>
              <h3 class="cd-card-title">{{ item.title }}</h3>
              <span class="cd-percent">剩余 {{ item.percentText }}</span>
            </div>
            <button type="button" :aria-label="item.shortTitle" :aria-pressed="selected === index"
              @click="selected = index"></button>
          </article>
        </section>

        <section class="cd-scales-panel" :aria-label="period.shortTitle + '详情'">
          <div class="cd-stats">
            <div class="pill-tabs" role="group" aria-label="时间显示方式">
              <button :aria-pressed="!elapsed" :class="{ active: !elapsed }" @click="elapsed = false">剩余时间</button>
              <button :aria-pressed="elapsed" :class="{ active: elapsed }" @click="elapsed = true">已用时间</button>
            </div>
            <div class="cd-reading">
              <h3>{{ elapsed ? period.shortTitle + '已过' : '距离' + period.next + '还有' }}</h3>
              <div class="cd-exact-clock" role="timer">{{ clock }}</div>
              <p>{{ elapsed ? '开始于' : '结束于' }} {{ boundary }}</p>
            </div>
            <div class="cd-progress">
              <p>{{ period.shortTitle }}进度 <strong>{{ period.elapsedText }}</strong></p>
              <div aria-hidden="true"><span :style="{ width: (100 - period.percent) + '%' }"></span></div>
            </div>
          </div>

          <div class="cd-calendar">
            <h3 class="cd-scale-title">{{ period.rangeText }}</h3>
            <div :key="period.id" class="cd-scale" :class="'cd-' + period.id + '-grid'">
              <template v-if="period.id === 'month'">
                <span v-for="day in metrics.weekCells" :key="day.label" class="cd-weekday">{{ day.label }}</span>
              </template>
              <div v-for="(cell, i) in cells" :key="cell.key" class="cd-scale-cell"
                :style="period.id === 'month' && i === 0 ? { gridColumnStart: metrics.monthStart + 1 } : null"
                :class="'is-' + cell.state" :aria-current="cell.state === 'current' ? 'date' : null">
                <span v-if="period.id === 'week'" class="cd-weekday">{{ cell.label }}</span>
                <span class="cd-scale-value">{{ cell.day ?? cell.label }}</span>
              </div>
            </div>
            <footer>
              <span>今天是{{ period.shortTitle }}第 {{ period.currentDay }} 天</span>
              <button type="button" @click="openApp('calendar')">查看日历<MacSymbol name="forward" :size="13" /></button>
            </footer>
          </div>
        </section>
        <p class="cd-note">剩余天数包含今天，每周从周一开始。</p>
      </div>
    </div>
  `
};

export const WalletApp = CountdownApp;

function useChatScroll(source) {
  const thread = ref(null);
  function scrollToEnd() {
    if (thread.value) thread.value.scrollTop = thread.value.scrollHeight;
  }
  onMounted(scrollToEnd);
  watch(source, scrollToEnd, { flush: 'post' });
  return thread;
}

export const MessagesApp = {
  setup() {
    const activeConv = ref(state.messages[0]);
    const text = ref('');

    function sendMsg() {
      const t = text.value.trim();
      if (!t || !activeConv.value) return;
      activeConv.value.messages.push({
        from: '我',
        time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
        text: t
      });
      text.value = '';
    }

    const thread = useChatScroll([activeConv, () => activeConv.value?.messages.length]);
    return { state, activeConv, text, thread, sendMsg };
  },
  template: `
    <div class="app-split-layout">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">信息会话</div>
        <button
          v-for="c in state.messages"
          :key="c.id"
          class="sidebar-nav-btn"
          :class="{ active: activeConv?.id === c.id }"
          :aria-pressed="activeConv?.id === c.id"
          @click="activeConv = c"
        >
          <span class="system-avatar" aria-hidden="true" :style="{ background: c.color }">{{ c.avatar }}</span>
          {{ c.sender }}
        </button>
      </aside>

      <main v-if="activeConv" class="app-main-pane system-chat">
        <h2>{{ activeConv.sender }}</h2>
        <div ref="thread" class="chat-history" role="log" :aria-label="activeConv.sender">
          <article v-for="(m, idx) in activeConv.messages" :key="idx"
            class="chat-message selectable-text" :class="{ outgoing: m.from === '我' }">
            <small>{{ m.from }} · {{ m.time }}</small>
            <div class="chat-bubble">{{ m.text }}</div>
          </article>
        </div>
        <form class="system-inline-form" @submit.prevent="sendMsg">
          <input v-model="text" class="apple-input" aria-label="信息" placeholder="发送 iMessage 信息…" />
          <button type="submit" class="apple-btn" :disabled="!text.trim()">发送</button>
        </form>
      </main>
    </div>
  `
};

export const PhoneApp = {
  components: { MacSymbol, PublicPhones },
  setup() {
    const num = ref('');
    const freqs = [697, 770, 852, 941];

    function dialKey(k, i) {
      num.value += k;
      playDtmfTone(freqs[i % freqs.length]);
    }

    const dialUrl = computed(() => num.value ? 'tel:' + encodeURIComponent(num.value) : null);
    return { num, dialUrl, dialKey, openApp };
  },
  template: `
    <PublicPhones tab="拨号键盘" show-hotlines>
    <div class="dialer">
      <div class="dialer-display" role="status">
        <div>{{ num || '输入号码' }}</div>
        <small>使用系统电话拨打</small>
      </div>
      <div class="dialer-grid">
        <button
          v-for="(k, idx) in ['1','2','3','4','5','6','7','8','9','*','0','#']"
          :key="k" @click="dialKey(k, idx)"
        >
          {{ k }}
          <small aria-hidden="true">{{ ['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ', '', '+', ''][idx] }}</small>
        </button>
      </div>
      <div class="dialer-actions">
        <button class="apple-btn secondary" @click="openApp('contacts')">通讯录</button>
        <a class="dialer-call" :href="dialUrl" :aria-disabled="!num" aria-label="拨打电话">
          <MacSymbol name="phone" :size="24" />
        </a>
        <button class="icon-btn" aria-label="删除上一位" :disabled="!num" @click="num = num.slice(0, -1)">
          <MacSymbol name="backspace" :size="21" />
        </button>
      </div>
    </div>
    </PublicPhones>
  `
};

export const ContactsApp = {
  components: { MacSymbol, PublicPhones },
  setup() {
    const name = ref('');
    const phone = ref('');
    const email = ref('');

    async function addContact() {
      if (!name.value.trim()) return;
      const c = {
        id: 'ct-' + Date.now(),
        name: name.value.trim(),
        phone: phone.value.trim() || '未填写',
        email: email.value.trim() || '未填写',
        tag: '个人'
      };
      state.contacts.unshift(c);
      await storePut('contacts', c);
      name.value = ''; phone.value = ''; email.value = '';
      notify('已保存联系人', c.name);
    }

    async function delContact({ id, name }) {
      if (!await confirmAction({
        title: '删除联系人？',
        message: `将从通讯录中移除「${name}」及其联系方式，此操作无法撤销。`,
        confirmLabel: '删除', destructive: true
      })) return;
      const idx = state.contacts.findIndex((c) => c.id === id);
      if (idx !== -1) state.contacts.splice(idx, 1);
      await storeDelete('contacts', id);
    }

    return { state, name, phone, email, addContact, delContact };
  },
  template: `
    <PublicPhones tab="我的联系人">
    <div class="app-main-pane contacts-app">
      <form @submit.prevent="addContact" class="glass-panel-card system-fields">
        <strong>新建联系人</strong>
        <input v-model="name" class="apple-input" aria-label="姓名" placeholder="姓名" required />
        <input v-model="phone" class="apple-input" aria-label="电话号码" type="tel" placeholder="电话号码" />
        <input v-model="email" class="apple-input" aria-label="电子邮箱" type="email" placeholder="电子邮箱" />
        <button type="submit" class="apple-btn" :disabled="!name.trim()">
          <MacSymbol name="plus" :size="15" />添加到通讯录
        </button>
      </form>
      <section v-if="state.contacts.length" class="glass-panel-card">
        <div v-for="c in state.contacts" :key="c.id" class="contact">
          <span class="system-avatar" aria-hidden="true">{{ c.name[0] }}</span>
          <div class="selectable-text">
            <strong>{{ c.name }}</strong>
            <small>{{ c.phone }}</small>
            <small>{{ c.email }}</small>
          </div>
          <button class="icon-btn" :aria-label="'删除联系人 ' + c.name" title="删除" @click="delContact(c)">
            <MacSymbol name="trash" />
          </button>
        </div>
      </section>
      <p v-else class="system-empty">暂无联系人</p>
    </div>
    </PublicPhones>
  `
};

let leafletLoadPromise = null;
function ensureLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (leafletLoadPromise) return leafletLoadPromise;
  const cssHref = document.documentElement.dataset.leafletCss || './vendor/leaflet.css';
  const jsSrc = document.documentElement.dataset.leafletSrc || './vendor/leaflet.js';
  if (!document.querySelector('link[data-tabos-leaflet]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = cssHref;
    link.dataset.tabosLeaflet = '1';
    document.head.append(link);
  }
  leafletLoadPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = jsSrc;
    script.async = true;
    script.onload = () => resolve(window.L || null);
    script.onerror = () => {
      leafletLoadPromise = null;
      resolve(null);
    };
    document.head.append(script);
  });
  return leafletLoadPromise;
}

export const MapsApp = {
  components: { MacSymbol },
  setup() {
    const mapEl = ref(null);
    const searchQuery = ref('');
    const selectedPlace = ref('厦门');
    const amapUrl = computed(() => 'https://uri.amap.com/search?keyword=' +
      encodeURIComponent(searchQuery.value.trim() || selectedPlace.value) + '&src=web&callnative=0');
    const mapError = ref(false);
    let map = null;
    let marker = null;
    let tiles, tileTimer, searchController;
    let lastSearch = 0;

    const presets = [
      { name: '厦门', lat: 24.4798, lng: 118.0894 },
      { name: '北京', lat: 39.9042, lng: 116.4074 },
      { name: '上海', lat: 31.2304, lng: 121.4737 },
      { name: '深圳', lat: 22.5431, lng: 114.0579 },
      { name: '杭州', lat: 30.2741, lng: 120.1551 }
    ];

    let resizeObs = null;

    function flyTo(lat, lng, label) {
      searchController?.abort();
      selectedPlace.value = label;
      if (searchQuery.value.trim() !== label) searchQuery.value = '';
      if (!map || !window.L) return;
      map.invalidateSize();
      map.setView([lat, lng], 12);
      const badge = document.createElement('span');
      badge.textContent = label;
      const pinIcon = window.L.divIcon({
        className: 'tabos-map-pin',
        html: badge,
        iconSize: [0, 0]
      });
      if (marker) marker.remove();
      marker = window.L.marker([lat, lng], { icon: pinIcon }).addTo(map);
    }

    async function searchPlace() {
      const q = searchQuery.value.trim();
      if (!q) return;
      const hit = presets.find((p) => q === p.name || q === p.name + '市');
      if (hit) { flyTo(hit.lat, hit.lng, hit.name); return; }
      if (Date.now() - lastSearch < 1000) {
        notify('请稍后再试', '地点搜索每秒可查询一次');
        return;
      }
      lastSearch = Date.now();
      searchController?.abort();
      const controller = new AbortController();
      searchController = controller;
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=1`, {
          referrerPolicy: 'strict-origin', signal: controller.signal
        });
        if (!res.ok) throw new Error('Search unavailable');
        const arr = await res.json();
        if (controller.signal.aborted || searchQuery.value.trim() !== q) return;
        if (arr && arr[0]) {
          flyTo(parseFloat(arr[0].lat), parseFloat(arr[0].lon), q);
        } else {
          notify('未找到地点', q, 'warn');
        }
      } catch {
        if (searchController === controller && searchQuery.value.trim() === q && map) {
          notify('地点搜索暂不可用', '可选上方城市，或在高德地图中搜索');
        }
      } finally {
        clearTimeout(timeout);
        if (searchController === controller) searchController = null;
      }
    }

    function retryMap() {
      tiles?.redraw();
    }

    const canRetry = ref(!!window.L);
    let unmounted = false;

    onMounted(async () => {
      const L = await ensureLeaflet();
      if (unmounted) return;
      canRetry.value = !!L;
      if (L && mapEl.value) {
        map = L.map(mapEl.value).setView([24.4798, 118.0894], 12);
        tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          // OSM requires the site's origin. Keep the desktop's no-referrer default elsewhere.
          referrerPolicy: 'strict-origin',
          maxZoom: 19,
          attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
        });
        let hasTiles;
        tiles.on('loading', () => {
          hasTiles = false;
          mapError.value = false;
          clearTimeout(tileTimer);
          tileTimer = setTimeout(() => { mapError.value = true; }, 10000);
        });
        tiles.on('tileload', () => {
          hasTiles = true;
          clearTimeout(tileTimer);
          mapError.value = false;
        });
        tiles.on('load', () => {
          clearTimeout(tileTimer);
          mapError.value = !hasTiles;
        });
        tiles.addTo(map);
        flyTo(24.4798, 118.0894, '厦门');
        if (window.ResizeObserver) {
          resizeObs = new ResizeObserver(() => map?.invalidateSize());
          resizeObs.observe(mapEl.value);
        }
      } else {
        mapError.value = true;
      }
    });

    onBeforeUnmount(() => {
      unmounted = true;
      clearTimeout(tileTimer);
      searchController?.abort();
      if (resizeObs) resizeObs.disconnect();
      map?.remove();
      map = null;
      marker = null;
    });

    return { mapEl, searchQuery, presets, flyTo, searchPlace, amapUrl, mapError, retryMap, canRetry };
  },
  template: `
    <div class="maps-app">
      <div class="maps-toolbar">
        <form @submit.prevent="searchPlace" class="system-inline-form">
          <input v-model="searchQuery" type="search" class="apple-input" aria-label="搜索城市或地标" placeholder="搜索城市或地标…" />
          <button type="submit" class="apple-btn" :disabled="!searchQuery.trim()">
            <MacSymbol name="search" :size="14" />搜索定位
          </button>
        </form>
        <div class="maps-presets">
          <button v-for="p in presets" :key="p.name" class="apple-btn secondary" @click="flyTo(p.lat, p.lng, p.name)">{{ p.name }}</button>
          <a class="apple-btn secondary" :href="amapUrl" target="_blank" rel="noopener noreferrer">高德地图 ↗</a>
        </div>
      </div>
      <div v-if="mapError" class="map-error" role="status">
        <span>地图暂时无法加载</span>
        <button v-if="canRetry" class="apple-btn secondary" @click="retryMap"><MacSymbol name="refresh" :size="14" />重试</button>
      </div>
      <div ref="mapEl" class="map-canvas"></div>
    </div>
  `
};

export const TaskManagerApp = {
  components: { MacSymbol },
  setup() {
    async function closeOthers() {
      const others = state.windows.filter(win => win.appId !== 'taskmgr');
      if (!await confirmAction({
        title: '关闭其他所有窗口？',
        message: `将关闭 ${others.length} 个窗口，未保存的更改可能丢失。`,
        confirmLabel: '全部关闭', destructive: true
      })) return;
      others.forEach(win => closeWindow(win.id));
    }
    return { state, focusWindow, closeWindow, closeOthers };
  },
  template: `
    <div class="app-main-pane task-app">
      <header class="system-toolbar">
        <h2 class="system-heading">活跃应用窗口 ({{ state.windows.length }})</h2>
        <button v-if="state.windows.length > 1" class="apple-btn danger" @click="closeOthers">关闭其他所有窗口</button>
      </header>
      <section class="glass-panel-card">
        <div v-for="w in state.windows" :key="w.id" class="setting-row">
          <div>
            <strong>{{ w.title }}</strong>
            <p>{{ w.minimized ? '已最小化至 Dock' : '运行中' }}</p>
          </div>
          <div class="system-inline-form">
            <button class="apple-btn secondary" @click="focusWindow(w.id)">切换至</button>
            <button class="apple-btn secondary" @click="closeWindow(w.id)">
              <MacSymbol name="close" :size="14" />关闭
            </button>
          </div>
        </div>
      </section>
    </div>
  `
};
