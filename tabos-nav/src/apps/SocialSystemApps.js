/**
 * Built-in Social, Store, AI, Map & System Utility Apps:
 * StoreApp, RankingApp, WalletApp, AiAssistantApp, MessagesApp, PhoneApp, ContactsApp, MapsApp, TaskManagerApp
 */
import { ref, reactive, computed, onMounted, onBeforeUnmount } from '../../vendor/vue.esm-browser.prod.js';
import { marked } from '../../vendor/marked.esm.js';
import {
  state,
  openApp,
  focusWindow,
  closeWindow,
  minimizeWindow,
  playDtmfTone,
  savePages,
  notify
} from '../store/state.js';
import { storePut, storeDelete } from '../store/db.js';
import { STORE_CATALOG, DEFAULT_LEADERBOARD } from '../data/defaults.js';
import { resolveIconSvg } from '../data/icons.js';

export const StoreApp = {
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
          :class="{ active: category === cat }"
          @click="category = cat"
        >{{ cat }}</button>
      </aside>

      <main class="app-main-pane">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px;">
          <div>
            <div style="font-size:21px;font-weight:800;">精选应用与网站商店</div>
            <div style="font-size:12.5px;color:var(--text-secondary);">点击「获取」即可一键添加图标到当前桌面页</div>
          </div>
          <input v-model="search" class="apple-input" style="width:220px;" placeholder="搜索应用或网站…" />
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(265px,1fr));gap:12px;">
          <div v-for="item in filtered" :key="item.id" class="glass-panel-card" style="margin:0;display:flex;align-items:center;gap:12px;">
            <div style="width:52px;height:52px;flex-shrink:0;" v-html="resolveIconSvg(item)"></div>
            <div style="flex:1;min-width:0;">
              <div style="font-weight:700;font-size:14.5px;">{{ item.title }}</div>
              <div style="font-size:11.5px;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">{{ item.desc }}</div>
              <div style="font-size:10.5px;color:var(--text-muted);margin-top:2px;">{{ item.category }}</div>
            </div>
            <button
              class="apple-btn"
              :class="{ secondary: isInstalled(item) }"
              style="border-radius:999px;padding:6px 15px;"
              @click="handleGetOrOpen(item)"
            >{{ isInstalled(item) ? '打开' : '获取' }}</button>
          </div>
        </div>
      </main>
    </div>
  `
};

export const RankingApp = {
  setup() {
    const tab = ref('score');
    const checkedToday = computed(() => state.user.lastCheckInDate === new Date().toLocaleDateString('zh-CN'));

    function dailySignIn() {
      if (!state.user.loggedIn) {
        state.showAuthModal = true;
        return;
      }
      if (checkedToday.value) {
        notify('今日已签到', '明天再来领取连签奖励吧');
        return;
      }
      state.user.lastCheckInDate = new Date().toLocaleDateString('zh-CN');
      state.user.checkInStreak++;
      state.user.points += 100;
      state.user.balance += 1.88;
      state.user.transactions.unshift({
        id: 'tx-' + Date.now(),
        type: 'points',
        title: `赛季每日签到 (连签 ${state.user.checkInStreak} 天)`,
        amount: '+100 积分 / +¥1.88',
        time: new Date().toLocaleString('zh-CN')
      });
      notify('签到成功！', '已获得 +100 积分与 ¥1.88 体验金，可前往钱包查看');
    }

    return { state, tab, DEFAULT_LEADERBOARD, checkedToday, dailySignIn };
  },
  template: `
    <div class="app-main-pane">
      <div style="border-radius:16px;padding:20px 24px;background:linear-gradient(135deg,#dc2626,#991b1b);color:#fff;display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
        <div>
          <div style="font-size:12px;opacity:0.85;">TabOS 企业赛季中心 · S1 赛季</div>
          <div style="font-size:22px;font-weight:800;margin-top:3px;">感谢支持一段插曲 #1 · 全服荣耀排行榜</div>
          <div style="font-size:12.5px;opacity:0.85;margin-top:4px;">当前连签：{{ state.user.checkInStreak }} 天 · 我的积分：{{ state.user.points }}</div>
        </div>
        <button class="apple-btn" style="background:#fbbf24;color:#451a03;font-weight:800;" @click="dailySignIn">
          {{ checkedToday ? '✓ 今日已签到' : '✨ 每日签到领积分' }}
        </button>
      </div>

      <div class="pill-tabs" style="margin-bottom:14px;">
        <button :class="{ active: tab === 'score' }" @click="tab = 'score'">🏆 综合榜</button>
        <button :class="{ active: tab === 'streak' }" @click="tab = 'streak'">🔥 连续签到</button>
        <button :class="{ active: tab === 'hours' }" @click="tab = 'hours'">⏱ 在线时长</button>
        <button :class="{ active: tab === 'songs' }" @click="tab = 'songs'">🎵 听歌榜</button>
      </div>

      <div class="glass-panel-card">
        <div v-for="row in DEFAULT_LEADERBOARD" :key="row.rank" class="setting-row">
          <div style="display:flex;align-items:center;gap:14px;">
            <span style="width:28px;height:28px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-weight:800;background:var(--surface-input);">
              {{ row.rank }}
            </span>
            <div>
              <div style="font-weight:700;">{{ row.name }} <span style="font-size:11.5px;color:var(--accent-blue);">{{ row.level }}</span></div>
              <div style="font-size:11.5px;color:var(--text-secondary);">{{ row.badge }}</div>
            </div>
          </div>
          <div style="font-weight:700;font-size:14.5px;">
            <span v-if="tab === 'score'">{{ row.score }} 分</span>
            <span v-else-if="tab === 'streak'">连签 {{ row.streak }} 天</span>
            <span v-else-if="tab === 'hours'">{{ row.hours }}</span>
            <span v-else>累计 {{ row.songs }} 首</span>
          </div>
        </div>
      </div>
    </div>
  `
};

export const WalletApp = {
  setup() {
    const tab = ref('assets');
    const mask = ref(false);

    function exchangeGift(title, cost) {
      if (!state.user.loggedIn) { state.showAuthModal = true; return; }
      if (state.user.points < cost) {
        notify('积分不足', `还需要 ${cost - state.user.points} 积分，可前往排行榜每日签到获取`, 'warn');
        return;
      }
      state.user.points -= cost;
      state.user.transactions.unshift({
        id: 'tx-' + Date.now(),
        type: 'points',
        title: `兑换：${title}`,
        amount: `-${cost} 积分`,
        time: new Date().toLocaleString('zh-CN')
      });
      notify('兑换成功', `已解锁「${title}」`);
    }

    return { state, tab, mask, exchangeGift };
  },
  template: `
    <div class="app-main-pane">
      <div v-if="!state.user.loggedIn" class="glass-panel-card" style="text-align:center;padding:32px;">
        <div style="font-size:38px;margin-bottom:8px;">🐱</div>
        <div style="font-size:18px;font-weight:700;margin-bottom:6px;">登录本地 TabOS 账号解锁数字钱包</div>
        <div style="font-size:13px;color:var(--text-secondary);margin-bottom:16px;">纯本地账号存储于浏览器 IndexedDB，无需绑定任何真实手机号或外部服务器</div>
        <button class="apple-btn" @click="state.showAuthModal = true">立即一键登录 / 注册</button>
      </div>

      <template v-else>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <div class="pill-tabs">
            <button :class="{ active: tab === 'assets' }" @click="tab = 'assets'">💳 资产概览</button>
            <button :class="{ active: tab === 'shop' }" @click="tab = 'shop'">🎁 积分商城</button>
          </div>
          <button class="apple-btn secondary" @click="mask = !mask">{{ mask ? '👁 显示金额' : '🙈 隐藏金额' }}</button>
        </div>

        <template v-if="tab === 'assets'">
          <div style="border-radius:18px;padding:22px 26px;background:linear-gradient(135deg,#1e293b,#334155,#0f172a);color:#fff;margin-bottom:14px;border:1px solid rgba(255,255,255,0.18);">
            <div style="display:flex;justify-content:space-between;font-size:12.5px;opacity:0.78;">
              <span>TabOS Virtual Titanium Card · 保障中</span>
              <span>有效期 12/99</span>
            </div>
            <div style="font-size:21px;letter-spacing:3px;margin:16px 0;font-family:var(--font-family-mono);">
              ••••  ••••  ••••  2580
            </div>
            <div style="display:flex;gap:36px;">
              <div>
                <div style="font-size:11.5px;opacity:0.7;">体验金余额</div>
                <div style="font-size:24px;font-weight:700;">{{ mask ? '¥ ****' : ('¥ ' + state.user.balance.toFixed(2)) }}</div>
              </div>
              <div>
                <div style="font-size:11.5px;opacity:0.7;">赛季积分</div>
                <div style="font-size:24px;font-weight:700;color:#fbbf24;">{{ mask ? '****' : state.user.points }}</div>
              </div>
            </div>
          </div>

          <div class="glass-panel-card">
            <div style="font-weight:700;margin-bottom:8px;">资产流水明细</div>
            <div v-for="tx in state.user.transactions" :key="tx.id" class="setting-row">
              <div>
                <div style="font-weight:600;">{{ tx.title }}</div>
                <div style="font-size:11.5px;color:var(--text-muted);">{{ tx.time }}</div>
              </div>
              <span style="font-weight:700;color:var(--accent-green);">{{ tx.amount }}</span>
            </div>
          </div>
        </template>

        <div v-else style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;">
          <div
            v-for="g in [
              { title: 'SVIP 钻石纪念勋章', cost: 300, desc: '点亮个人主页专属钻石徽章' },
              { title: '液态极光限定主题包', cost: 500, desc: '解锁全套动态流体壁纸特效' },
              { title: '神龙进化双倍积分卡', cost: 200, desc: '内置小游戏赛季荣誉加成' }
            ]"
            :key="g.title"
            class="glass-panel-card"
            style="margin:0;"
          >
            <div style="font-weight:700;font-size:15px;">{{ g.title }}</div>
            <div style="font-size:12px;color:var(--text-secondary);margin:6px 0 12px;">{{ g.desc }}</div>
            <button class="apple-btn" @click="exchangeGift(g.title, g.cost)">{{ g.cost }} 积分兑换</button>
          </div>
        </div>
      </template>
    </div>
  `
};

export const AiAssistantApp = {
  setup() {
    const subTab = ref('chat');
    const input = ref('');
    const loading = ref(false);
    const history = reactive([
      {
        role: 'assistant',
        content: '你好！我是 **TabOS 内置 AI 助手**。\n\n你可以直接让我帮你操控桌面（如：`打开设置`、`播放音乐`、`切换浅色主题`），或者在左侧 **API 配置** 中填入任何兼容 OpenAI 格式的接口（如 DeepSeek / 通义千问 / OpenAI）开启真实大模型对话！'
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
        reply = '### TabOS 隐藏高效玩法\n1. **右键桌面任意图标**：可实时把图标调整为 `1×1`、`2×1`、`2×2` 等不同网格卡片。\n2. **顶部灵动岛**：左键快速切 5 个工作区分页，右键展开 6 合 1 概览。\n3. **显示与亮度 → 玻璃**：可无级微调液态玻璃折射强度与饱和度。';
      } else {
        reply = `已收到你的指令：**“${text}”**\n\n当前处于本地离线智能模式。如需连接云端大模型，可在左侧「⚙️ API 配置」中填入 DeepSeek / OpenAI 兼容接口密钥。`;
      }
      history.push({ role: 'assistant', content: reply });
    }

    return { state, subTab, input, loading, history, renderMd, sendPrompt };
  },
  template: `
    <div class="app-split-layout">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">工作台</div>
        <button class="sidebar-nav-btn" :class="{ active: subTab === 'chat' }" @click="subTab = 'chat'">💬 智能对话</button>
        <button class="sidebar-nav-btn" :class="{ active: subTab === 'config' }" @click="subTab = 'config'">⚙️ API 接入配置</button>
        <div class="sidebar-group-title" style="margin-top:10px;">快捷提示词</div>
        <button class="sidebar-nav-btn" @click="subTab='chat'; sendPrompt('探索系统隐藏玩法')">✨ 探索系统隐藏玩法</button>
        <button class="sidebar-nav-btn" @click="subTab='chat'; sendPrompt('写一段液态毛玻璃 CSS 代码')">💻 生成毛玻璃代码示例</button>
      </aside>

      <main class="app-main-pane" style="display:flex;flex-direction:column;">
        <template v-if="subTab === 'chat'">
          <div style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:10px;padding-bottom:12px;">
            <div
              v-for="(m, i) in history"
              :key="i"
              class="glass-panel-card selectable-text"
              style="margin:0;max-width:86%;"
              :style="m.role === 'user' ? 'align-self:flex-end;background:rgba(10,132,255,0.25);' : 'align-self:flex-start;'"
            >
              <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px;">{{ m.role === 'user' ? '我' : ('AI 助手 · ' + state.settings.aiModel) }}</div>
              <div style="font-size:13.5px;line-height:1.65;" v-html="renderMd(m.content)"></div>
            </div>
          </div>

          <form @submit.prevent="sendPrompt()" style="display:flex;gap:8px;padding-top:10px;border-top:1px solid var(--border-subtle);">
            <input v-model="input" class="apple-input" style="flex:1;" placeholder="输入问题或系统指令，回车发送…" />
            <button type="submit" class="apple-btn">{{ loading ? '思考中…' : '发送' }}</button>
          </form>
        </template>

        <div v-else class="glass-panel-card">
          <div style="font-size:17px;font-weight:700;margin-bottom:12px;">自定义 OpenAI 兼容大模型接口</div>
          <div style="display:flex;flex-direction:column;gap:10px;max-width:480px;">
            <label style="font-size:12.5px;">API Base URL (例如 https://api.deepseek.com/v1)</label>
            <input v-model="state.settings.aiBaseUrl" class="apple-input" placeholder="https://api.openai.com/v1" />
            <label style="font-size:12.5px;">API Key (仅保存在你的本地浏览器 IndexedDB)</label>
            <input type="password" v-model="state.settings.aiApiKey" class="apple-input" placeholder="sk-..." />
            <label style="font-size:12.5px;">模型名称</label>
            <input v-model="state.settings.aiModel" class="apple-input" placeholder="deepseek-chat / gpt-4o-mini" />
          </div>
        </div>
      </main>
    </div>
  `
};

export const MessagesApp = {
  setup() {
    const activeConv = ref(state.messages[0]);
    const text = ref('');

    function selectConv(c) {
      activeConv.value = c;
      c.unread = 0;
    }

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

    return { state, activeConv, text, selectConv, sendMsg };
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
          style="justify-content:space-between;"
          @click="selectConv(c)"
        >
          <span>💬 {{ c.sender }}</span>
          <span v-if="c.unread" style="padding:1px 7px;border-radius:999px;background:#ff3b30;color:#fff;font-size:11px;">{{ c.unread }}</span>
        </button>
      </aside>

      <main class="app-main-pane" style="display:flex;flex-direction:column;" v-if="activeConv">
        <div style="font-size:16px;font-weight:700;padding-bottom:10px;border-bottom:1px solid var(--border-subtle);">{{ activeConv.sender }}</div>
        <div style="flex:1;overflow-y:auto;padding:12px 0;display:flex;flex-direction:column;gap:10px;">
          <div
            v-for="(m, idx) in activeConv.messages"
            :key="idx"
            class="glass-panel-card"
            style="margin:0;max-width:80%;"
            :style="m.from === '我' ? 'align-self:flex-end;background:rgba(48,209,88,0.25);' : 'align-self:flex-start;'"
          >
            <div style="font-size:11px;color:var(--text-muted);margin-bottom:3px;">{{ m.from }} · {{ m.time }}</div>
            <div style="font-size:13.5px;">{{ m.text }}</div>
          </div>
        </div>
        <form @submit.prevent="sendMsg" style="display:flex;gap:8px;">
          <input v-model="text" class="apple-input" style="flex:1;" placeholder="发送 iMessage 信息…" />
          <button type="submit" class="apple-btn">发送</button>
        </form>
      </main>
    </div>
  `
};

export const PhoneApp = {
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
    <div style="width:100%;height:100%;padding:20px;display:flex;flex-direction:column;justify-content:space-between;align-items:center;">
      <div style="text-align:center;margin-top:8px;">
        <div style="font-size:30px;font-weight:300;min-height:40px;letter-spacing:1.5px;">{{ num || '输入号码' }}</div>
        <div v-if="calling" style="color:var(--accent-green);font-size:13px;margin-top:4px;">正在通话演示中…</div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(3,70px);gap:14px;">
        <button
          v-for="(k, idx) in ['1','2','3','4','5','6','7','8','9','*','0','#']"
          :key="k"
          @click="dialKey(k, idx)"
          style="width:70px;height:70px;border-radius:50%;background:var(--surface-card-hover);border:1px solid var(--border-subtle);font-size:24px;font-weight:500;"
        >{{ k }}</button>
      </div>

      <div style="display:flex;gap:14px;align-items:center;">
        <button class="apple-btn secondary" @click="openApp('contacts')">通讯录</button>
        <button
          @click="toggleCall"
          style="width:62px;height:62px;border-radius:50%;color:#fff;font-size:22px;"
          :style="calling ? 'background:#ff3b30;' : 'background:#30d158;'"
        >{{ calling ? '✕' : '📞' }}</button>
        <button class="apple-btn secondary" @click="num = num.slice(0, -1)">⌫</button>
      </div>
    </div>
  `
};

export const ContactsApp = {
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

    async function delContact(id) {
      const idx = state.contacts.findIndex((c) => c.id === id);
      if (idx !== -1) state.contacts.splice(idx, 1);
      await storeDelete('contacts', id);
    }

    return { state, name, phone, email, addContact, delContact };
  },
  template: `
    <div class="app-main-pane">
      <form @submit.prevent="addContact" class="glass-panel-card" style="display:flex;flex-direction:column;gap:8px;">
        <div style="font-weight:700;">新建联系人</div>
        <input v-model="name" class="apple-input" placeholder="姓名" required />
        <input v-model="phone" class="apple-input" placeholder="电话号码" />
        <input v-model="email" class="apple-input" placeholder="电子邮箱" />
        <button type="submit" class="apple-btn">＋ 添加到通讯录</button>
      </form>

      <div v-for="c in state.contacts" :key="c.id" class="glass-panel-card" style="display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="font-weight:700;font-size:15px;">👤 {{ c.name }}</div>
          <div style="font-size:12.5px;color:var(--text-secondary);margin-top:3px;">📞 {{ c.phone }} · ✉️ {{ c.email }}</div>
        </div>
        <button class="apple-btn secondary" @click="delContact(c.id)">删除</button>
      </div>
    </div>
  `
};

export const MapsApp = {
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
      const pinIcon = window.L.divIcon({
        className: 'tabos-map-pin',
        html: `<div style="display:inline-block;width:max-content;padding:5px 12px;border-radius:999px;background:#0a84ff;color:#fff;font-size:12px;font-weight:700;box-shadow:0 4px 12px rgba(0,0,0,0.35);white-space:nowrap;transform:translate(-50%,-50%);">📍 ${label}</div>`,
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
        setTimeout(() => map?.invalidateSize(), 180);
        setTimeout(() => map?.invalidateSize(), 420);
        if (window.ResizeObserver) {
          resizeObs = new ResizeObserver(() => map?.invalidateSize());
          resizeObs.observe(mapEl.value);
        }
      }
    });

    onBeforeUnmount(() => {
      if (resizeObs) resizeObs.disconnect();
      if (map) map.remove();
    });

    return { mapEl, searchQuery, presets, flyTo, searchPlace };
  },
  template: `
    <div style="width:100%;height:100%;display:flex;flex-direction:column;">
      <div style="padding:10px 14px;border-bottom:1px solid var(--border-subtle);display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <form @submit.prevent="searchPlace" style="display:flex;gap:6px;flex:1;min-width:200px;">
          <input v-model="searchQuery" class="apple-input" style="flex:1;" placeholder="搜索城市或地标 (如 厦门 / 鼓浪屿 / 西湖)…" />
          <button type="submit" class="apple-btn">搜索定位</button>
        </form>
        <div style="display:flex;gap:6px;">
          <button v-for="p in presets" :key="p.name" class="apple-btn secondary" @click="flyTo(p.lat, p.lng, p.name)">{{ p.name }}</button>
        </div>
      </div>
      <div ref="mapEl" style="flex:1;width:100%;min-height:360px;z-index:1;"></div>
    </div>
  `
};

export const TaskManagerApp = {
  setup() {
    return { state, focusWindow, closeWindow, minimizeWindow };
  },
  template: `
    <div class="app-main-pane">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <div style="font-size:18px;font-weight:700;">活跃应用窗口 ({{ state.windows.length }})</div>
        <button
          v-if="state.windows.length > 1"
          class="apple-btn danger"
          @click="state.windows.filter(w=>w.appId!=='taskmgr').forEach(w=>closeWindow(w.id))"
        >结束其它全部窗口</button>
      </div>

      <div v-for="w in state.windows" :key="w.id" class="glass-panel-card" style="display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="font-weight:700;">{{ w.title }}</div>
          <div style="font-size:12px;color:var(--text-secondary);">状态：{{ w.minimized ? '已最小化至 Dock' : '前台运行中' }}</div>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="apple-btn secondary" @click="w.minimized = false; focusWindow(w.id)">切换至</button>
          <button class="apple-btn danger" @click="closeWindow(w.id)">结束进程</button>
        </div>
      </div>
    </div>
  `
};
