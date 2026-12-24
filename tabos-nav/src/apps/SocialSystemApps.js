/**
 * Built-in Social, Store, AI, Map & System Utility Apps:
 * StoreApp, CountdownApp, AiAssistantApp, MessagesApp, PhoneApp, ContactsApp, MapsApp, TaskManagerApp
 */
import { ref, reactive, computed, onMounted, onBeforeUnmount, watch } from '../../vendor/vue.esm-browser.prod.js';
import { marked } from '../../vendor/marked.esm.js';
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
import { buildCountdownMetrics } from '../data/countdown.js';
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
        h: 1,
        iconKey: storeItem.iconKey,
        color1: storeItem.color1,
        color2: storeItem.color2,
        glyph: storeItem.glyph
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

    const headerMeta = computed(() => {
      const d = state.now;
      const weeks = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
      const pad = (n) => String(n).padStart(2, '0');
      const timeText = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
      let lunarText = '';
      try {
        if (window.Lunar) {
          const l = window.Lunar.fromDate(d);
          lunarText = ` · 农历${l.getMonthInChinese()}月${l.getDayInChinese()}`;
        }
      } catch {}
      return {
        dateText: `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${weeks[d.getDay()]}${lunarText}`,
        timeText
      };
    });

    return { metrics, headerMeta };
  },
  template: `
    <div class="app-main-pane countdown-app">
      <header class="cd-hero-bar glass-panel-card">
        <div class="cd-hero-copy">
          <div class="cd-hero-date">{{ headerMeta.dateText }}</div>
          <div class="cd-hero-sub">本地时间实时倒计时 · 日历剩余天数包含今日，每周自周一起算</div>
        </div>
        <time class="cd-hero-clock"><MacSymbol name="clock" :size="15" />{{ headerMeta.timeText }}</time>
      </header>

      <section class="cd-cards-grid" aria-label="时间倒计时概览">
        <article
          v-for="item in metrics.items"
          :key="item.id"
          class="cd-period-card glass-panel-card"
          :data-countdown="item.id"
          :data-tone="item.tone"
        >
          <div class="cd-card-top">
            <h3 class="cd-card-title"><i class="cd-tone-dot" aria-hidden="true"></i>{{ item.title }}</h3>
            <span class="cd-card-badge">{{ item.progressLabel }}</span>
          </div>

          <div class="cd-card-body">
            <div
              class="cd-ring-wrap"
              role="progressbar"
              :aria-label="item.title + '剩余比例'"
              aria-valuemin="0"
              aria-valuemax="100"
              :aria-valuenow="item.displayPct"
              :aria-valuetext="'还剩 ' + item.days + ' 天，剩余 ' + item.percentText"
            >
              <svg viewBox="0 0 100 100" class="cd-ring-svg" aria-hidden="true">
                <circle class="cd-ring-bg" cx="50" cy="50" r="41" />
                <circle
                  class="cd-ring-fg"
                  cx="50"
                  cy="50"
                  r="41"
                  pathLength="100"
                  stroke-dasharray="100"
                  :stroke-dashoffset="100 - item.percent"
                />
              </svg>
              <div class="cd-ring-center">
                <strong>{{ item.percentText }}</strong>
                <span>剩余</span>
              </div>
            </div>

            <div class="cd-card-info">
              <div class="cd-days-line">
                <span>还剩</span>
                <strong>{{ item.days }}</strong>
                <span>天</span>
              </div>
              <div class="cd-exact-clock">距结束 {{ item.exactClock }}</div>
              <div class="cd-range-text">{{ item.rangeText }}</div>
            </div>
          </div>

          <div class="cd-bar-track" aria-hidden="true">
            <div class="cd-bar-fill" :style="{ width: item.percent + '%' }"></div>
          </div>
          <div class="cd-card-foot">
            <span>剩余时间 {{ item.percentText }}</span>
            <span>已度过 {{ item.elapsedText }}</span>
          </div>
        </article>
      </section>

      <section class="glass-panel-card cd-scales-panel" aria-label="时间刻度分布">
        <div class="cd-scale-block" data-tone="blue">
          <div class="cd-scale-head">
            <span class="cd-scale-title">本周七日刻度</span>
            <span class="cd-scale-meta">还剩 {{ metrics.items[0].days }} 天 · {{ metrics.items[0].percentText }}</span>
          </div>
          <div class="cd-week-grid">
            <span
              v-for="cell in metrics.weekCells"
              :key="cell.key"
              class="cd-scale-chip"
              :class="'is-' + cell.state"
            >{{ cell.label }}</span>
          </div>
        </div>

        <div class="cd-scale-block" data-tone="emerald">
          <div class="cd-scale-head">
            <span class="cd-scale-title">本月日历刻度</span>
            <span class="cd-scale-meta">还剩 {{ metrics.items[1].days }} 天 · {{ metrics.items[1].percentText }}</span>
          </div>
          <div class="cd-month-grid">
            <span
              v-for="cell in metrics.monthCells"
              :key="cell.key"
              class="cd-scale-chip is-compact"
              :class="'is-' + cell.state"
            >{{ cell.label }}</span>
          </div>
        </div>

        <div class="cd-scale-block" data-tone="amber">
          <div class="cd-scale-head">
            <span class="cd-scale-title">今年月份刻度</span>
            <span class="cd-scale-meta">还剩 {{ metrics.items[2].days }} 天 · {{ metrics.items[2].percentText }}</span>
          </div>
          <div class="cd-year-grid">
            <span
              v-for="cell in metrics.yearCells"
              :key="cell.key"
              class="cd-scale-chip"
              :class="'is-' + cell.state"
            >{{ cell.label }}</span>
          </div>
        </div>
      </section>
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

export const AiAssistantApp = {
  components: { MacSymbol },
  setup() {
    const subTab = ref('chat');
    const input = ref('');
    const loading = ref(false);
    const history = reactive([
      {
        role: 'assistant',
        content: '你好！我是 **Mac OS 内置 AI 助手**。\n\n你可以直接让我帮你操控桌面（如：`打开设置`、`播放音乐`、`切换浅色主题`），或者在 **API 接入配置** 中填入任何兼容 OpenAI 格式的接口（如 DeepSeek / 通义千问 / OpenAI）开启真实大模型对话！'
      }
    ]);

    function renderMd(txt) {
      try { return marked.parse(txt || ''); } catch { return txt; }
    }

    async function sendPrompt(presetText) {
      const text = (presetText ?? input.value).trim();
      if (!text || loading.value) return;
      input.value = '';
      history.push({ role: 'user', content: text });

      if (state.settings.aiApiKey && state.settings.aiBaseUrl) {
        loading.value = true;
        try {
          const endpoint = state.settings.aiBaseUrl.replace(/\/$/, '') + '/chat/completions';
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${state.settings.aiApiKey}`
            },
            body: JSON.stringify({
              model: state.settings.aiModel || 'gpt-4o-mini',
              messages: history.map((m) => ({ role: m.role, content: m.content }))
            })
          });
          const data = await res.json();
          const reply = data?.choices?.[0]?.message?.content || '接口未返回内容，请检查模型名称与 Base URL。';
          history.push({ role: 'assistant', content: reply });
        } catch (err) {
          history.push({ role: 'assistant', content: `请求自定义 API 失败：\`${err.message}\`` });
        } finally {
          loading.value = false;
        }
        return;
      }

      /* Smart Built-in Local Assistant */
      let reply = '';
      if (text.includes('代码') || text.toLowerCase().includes('vue')) {
        reply = '这是一段 **Vue 3 + Liquid Glass** 毛玻璃卡片示例：\n```css\n.glass-card {\n  background: rgba(255, 255, 255, 0.12);\n  backdrop-filter: blur(24px) saturate(145%);\n  border: 1px solid rgba(255, 255, 255, 0.28);\n  border-radius: 22px;\n}\n```';
      } else if (text.includes('玩法') || text.includes('功能')) {
        reply = '### Mac OS 隐藏高效玩法\n1. **右键桌面任意图标**：可实时把图标调整为 `1×1`、`2×1`、`2×2` 等不同网格卡片。\n2. **顶部灵动岛**：点击可选择工作区，右键展开总览。也可以在桌面空白处按住鼠标左右拖动，切换工作区。\n3. **显示与亮度 → 玻璃**：可无级微调液态玻璃折射强度与饱和度。';
      } else {
        reply = `已收到你的指令：**“${text}”**\n\n当前处于本地离线智能模式。如需连接云端大模型，可在「API 接入配置」中填入 DeepSeek / OpenAI 兼容接口密钥。`;
      }
      history.push({ role: 'assistant', content: reply });
    }

    const thread = useChatScroll([subTab, () => history.length]);
    return { state, subTab, input, loading, history, thread, renderMd, sendPrompt };
  },
  template: `
    <div class="app-split-layout">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">工作台</div>
        <button class="sidebar-nav-btn" :class="{ active: subTab === 'chat' }" :aria-pressed="subTab === 'chat'" @click="subTab = 'chat'">
          <MacSymbol name="chat" />智能对话
        </button>
        <button class="sidebar-nav-btn" :class="{ active: subTab === 'config' }" :aria-pressed="subTab === 'config'" @click="subTab = 'config'">
          <MacSymbol name="gear" />API 接入配置
        </button>
        <div class="sidebar-group-title">快捷提示词</div>
        <button class="sidebar-nav-btn" :disabled="loading" @click="subTab='chat'; sendPrompt('探索系统隐藏玩法')">
          <MacSymbol name="sparkles" />探索系统隐藏玩法
        </button>
        <button class="sidebar-nav-btn" :disabled="loading" @click="subTab='chat'; sendPrompt('写一段液态毛玻璃 CSS 代码')">
          <MacSymbol name="display" />生成毛玻璃代码示例
        </button>
      </aside>
      <main v-if="subTab === 'chat'" class="app-main-pane system-chat">
        <div ref="thread" class="chat-history" role="log" aria-label="智能对话">
          <article v-for="(m, i) in history" :key="i" class="chat-message selectable-text" :class="{ outgoing: m.role === 'user' }">
            <small>{{ m.role === 'user' ? '我' : ('AI 助手 · ' + state.settings.aiModel) }}</small>
            <div class="chat-bubble" v-html="renderMd(m.content)"></div>
          </article>
        </div>
        <form class="system-inline-form" @submit.prevent="sendPrompt()">
          <input v-model="input" class="apple-input" aria-label="输入问题或系统指令" placeholder="输入问题或系统指令…" />
          <button type="submit" class="apple-btn" :disabled="loading || !input.trim()">{{ loading ? '思考中…' : '发送' }}</button>
        </form>
      </main>
      <main v-else class="app-main-pane">
        <h2 class="system-heading">自定义 OpenAI 兼容接口</h2>
        <div class="glass-panel-card system-fields">
          <label>API Base URL
            <input v-model="state.settings.aiBaseUrl" class="apple-input" placeholder="https://api.openai.com/v1" />
          </label>
          <label>API Key
            <input type="password" v-model="state.settings.aiApiKey" autocomplete="off" class="apple-input" placeholder="sk-..." />
          </label>
          <small>配置自动保存在此浏览器的 IndexedDB 中。</small>
          <label>模型名称
            <input v-model="state.settings.aiModel" class="apple-input" placeholder="deepseek-chat / gpt-4o-mini" />
          </label>
        </div>
      </main>
    </div>
  `
};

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
  components: { MacSymbol },
  setup() {
    const num = ref('');
    const calling = ref(false);
    const freqs = [697, 770, 852, 941];

    function dialKey(k, i) {
      num.value += k;
      playDtmfTone(freqs[i % freqs.length]);
    }

    function toggleCall() {
      if (!num.value && !calling.value) return;
      calling.value = !calling.value;
      if (calling.value) notify('正在呼叫', num.value);
    }

    return { num, calling, dialKey, toggleCall, openApp };
  },
  template: `
    <div class="dialer">
      <div class="dialer-display" role="status">
        <div>{{ num || '输入号码' }}</div>
        <small v-if="calling">正在通话演示中…</small>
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
        <button class="dialer-call" :class="{ calling }" :disabled="!calling && !num"
          :aria-label="calling ? '挂断' : '呼叫'" @click="toggleCall">
          <MacSymbol name="phone" :size="24" />
        </button>
        <button class="icon-btn" aria-label="删除上一位" :disabled="!num" @click="num = num.slice(0, -1)">
          <MacSymbol name="backspace" :size="21" />
        </button>
      </div>
    </div>
  `
};

export const ContactsApp = {
  components: { MacSymbol },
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
  `
};

export const MapsApp = {
  components: { MacSymbol },
  setup() {
    const mapEl = ref(null);
    const searchQuery = ref('');
    let map = null;
    let marker = null;

    const presets = [
      { name: '厦门', lat: 24.4798, lng: 118.0894 },
      { name: '北京', lat: 39.9042, lng: 116.4074 },
      { name: '上海', lat: 31.2304, lng: 121.4737 },
      { name: '深圳', lat: 22.5431, lng: 114.0579 },
      { name: '杭州', lat: 30.2741, lng: 120.1551 }
    ];

    let resizeObs = null;

    function flyTo(lat, lng, label) {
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
      const hit = presets.find((p) => q.includes(p.name));
      if (hit) { flyTo(hit.lat, hit.lng, hit.name); return; }
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=1`);
        const arr = await res.json();
        if (arr && arr[0]) {
          flyTo(parseFloat(arr[0].lat), parseFloat(arr[0].lon), q);
        } else {
          notify('未找到地点', q, 'warn');
        }
      } catch {
        notify('网络受限', '可使用上方城市快捷按钮定位');
      }
    }

    onMounted(() => {
      if (window.L && mapEl.value) {
        map = window.L.map(mapEl.value).setView([24.4798, 118.0894], 12);
        window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© OpenStreetMap'
        }).addTo(map);
        flyTo(24.4798, 118.0894, '厦门 · 环岛海岸');
        if (window.ResizeObserver) {
          resizeObs = new ResizeObserver(() => map?.invalidateSize());
          resizeObs.observe(mapEl.value);
        }
      }
    });

    onBeforeUnmount(() => {
      if (resizeObs) resizeObs.disconnect();
      map?.remove();
      map = null;
      marker = null;
    });

    return { mapEl, searchQuery, presets, flyTo, searchPlace };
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
        </div>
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
