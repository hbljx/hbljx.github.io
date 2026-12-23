/**
 * System Overlays:
 * - Control Center (控制中心)
 * - Sonoma Lock Screen (锁屏界面) & TabOS Auth Modal (登录 TabOS)
 * - Add Custom Bookmark / Folder Modal
 * - Display & Grid Quick Modal
 * - System Announcement & OOBE Guide
 * - Desktop Floating Lyrics Pill & Sonner Toast Notifications
 */
import { ref, computed } from '../../vendor/vue.esm-browser.prod.js';
import {
  state,
  openApp,
  currentTrack,
  currentLyricLine,
  togglePlayMusic,
  nextTrack,
  prevTrack,
  savePages,
  notify
} from '../store/state.js';
import { makeBrandIcon } from '../data/icons.js';

export const SystemOverlays = {
  setup() {
    const authUser = ref('');
    const authPass = ref('');
    const lockPin = ref('');

    const lockTime = computed(() => {
      const d = state.now;
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    });

    const lockDate = computed(() => {
      const d = state.now;
      const weeks = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
      return `${d.getMonth() + 1}月${d.getDate()}日 ${weeks[d.getDay()]}`;
    });

    const previewCustomSvg = computed(() =>
      makeBrandIcon(
        state.addBookmarkModal.title || '新',
        state.addBookmarkModal.color1,
        state.addBookmarkModal.color2,
        state.addBookmarkModal.glyph
      )
    );

    function submitAuth() {
      const name = authUser.value.trim() || 'TabOS 极客';
      state.user.loggedIn = true;
      state.user.username = name;
      state.showAuthModal = false;
      notify('欢迎回来', `${name} · 本地账户与数字钱包已激活`);
    }

    async function submitAddBookmark() {
      const m = state.addBookmarkModal;
      const title = m.title.trim();
      if (!title) return;
      const curPage = state.pages.find((p) => p.id === state.currentPageId) || state.pages[0];

      if (m.mode === 'folder') {
        curPage.items.push({
          id: 'f-custom-' + Date.now(),
          title,
          kind: 'folder',
          folderStyle: '2x2',
          w: 2,
          h: 2,
          children: []
        });
        notify('已新建文件夹', title);
      } else {
        const rawUrl = m.url.trim();
        const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : 'https://' + rawUrl;
        curPage.items.push({
          id: 'bm-' + Date.now(),
          title,
          kind: 'link',
          url,
          w: 1,
          h: 1,
          color1: m.color1,
          color2: m.color2,
          glyph: m.glyph.trim()
        });
        notify('已添加桌面书签', title);
      }
      m.visible = false;
      await savePages();
    }

    return {
      state,
      authUser,
      authPass,
      lockPin,
      lockTime,
      lockDate,
      previewCustomSvg,
      currentTrack,
      currentLyricLine,
      togglePlayMusic,
      nextTrack,
      prevTrack,
      submitAuth,
      submitAddBookmark,
      openApp
    };
  },
  template: `
    <!-- 1. Control Center Panel (Top-Right) -->
    <div
      v-if="state.showControlCenter"
      class="menu-dropdown-glass"
      style="position:fixed;top:34px;right:14px;width:316px;padding:14px;border-radius:20px;z-index:1300;"
      @click.stop
    >
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
        <button
          class="glass-panel-card"
          style="margin:0;padding:11px;text-align:left;"
          :style="state.settings.wifiEnabled ? 'background:rgba(10,132,255,0.32);border-color:var(--accent-blue);' : ''"
          @click="state.settings.wifiEnabled = !state.settings.wifiEnabled"
        >
          <div style="font-weight:700;font-size:13px;">📶 Wi-Fi</div>
          <div style="font-size:11px;opacity:0.75;">{{ state.settings.wifiEnabled ? '已连接 5G' : '已关闭' }}</div>
        </button>

        <button
          class="glass-panel-card"
          style="margin:0;padding:11px;text-align:left;"
          :style="state.settings.eyeCare ? 'background:rgba(255,159,10,0.32);border-color:var(--accent-orange);' : ''"
          @click="state.settings.eyeCare = !state.settings.eyeCare"
        >
          <div style="font-weight:700;font-size:13px;">🌅 护眼夜览</div>
          <div style="font-size:11px;opacity:0.75;">{{ state.settings.eyeCare ? '暖光开启' : '标准色温' }}</div>
        </button>
      </div>

      <!-- Mini Music Player -->
      <div class="glass-panel-card" style="margin:0 0 10px;display:flex;align-items:center;justify-content:space-between;padding:10px 12px;">
        <div style="min-width:0;cursor:pointer;" @click="openApp('music'); state.showControlCenter=false">
          <div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">{{ currentTrack()?.title }}</div>
          <div style="font-size:11px;color:var(--text-secondary);">{{ currentTrack()?.artist }}</div>
        </div>
        <div style="display:flex;gap:6px;">
          <button class="apple-btn secondary" style="padding:4px 8px;" @click="prevTrack">⏮</button>
          <button class="apple-btn" style="padding:4px 10px;" @click="togglePlayMusic()">{{ state.music.playing ? '⏸' : '▶' }}</button>
          <button class="apple-btn secondary" style="padding:4px 8px;" @click="nextTrack">⏭</button>
        </div>
      </div>

      <!-- Brightness & Volume Sliders -->
      <div class="glass-panel-card" style="margin:0 0 10px;padding:10px 12px;">
        <div style="font-size:12px;font-weight:600;margin-bottom:4px;">☀️ 显示器亮度 ({{ state.settings.screenBrightness }}%)</div>
        <input type="range" min="45" max="115" v-model.number="state.settings.screenBrightness" style="width:100%;" />
      </div>

      <div class="glass-panel-card" style="margin:0;padding:10px 12px;">
        <div style="font-size:12px;font-weight:600;margin-bottom:4px;">🔊 声音音量 ({{ state.settings.soundVolume }}%)</div>
        <input type="range" min="0" max="100" v-model.number="state.settings.soundVolume" style="width:100%;" />
      </div>
    </div>

    <!-- 2. Floating Desktop Lyrics Bar -->
    <div
      v-if="state.music.showDesktopLyrics"
      class="menu-dropdown-glass"
      style="position:fixed;bottom:98px;left:50%;transform:translateX(-50%);padding:8px 22px;border-radius:999px;z-index:245;display:flex;align-items:center;gap:12px;color:#fff;"
      @click.stop
    >
      <span style="font-size:14.5px;font-weight:600;letter-spacing:0.5px;text-shadow:0 2px 6px rgba(0,0,0,0.4);">🎵 {{ currentLyricLine() }}</span>
      <button style="font-size:12px;opacity:0.7;" @click="state.music.showDesktopLyrics = false">✕</button>
    </div>

    <!-- 3. TabOS Login Modal (Matches screenshot's 登录 TabOS) -->
    <div v-if="state.showAuthModal" class="folder-overlay" @click="state.showAuthModal = false">
      <div class="menu-dropdown-glass" style="width:min(380px,92vw);padding:26px;border-radius:22px;" @click.stop>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
          <div style="font-size:20px;font-weight:800;">登录 TabOS</div>
          <button @click="state.showAuthModal = false" style="opacity:0.65;">✕</button>
        </div>
        <form @submit.prevent="submitAuth" style="display:flex;flex-direction:column;gap:12px;">
          <input v-model="authUser" class="apple-input" placeholder="输入昵称或邮箱 (本地离线账号)" required />
          <input type="password" v-model="authPass" class="apple-input" placeholder="任意密码即可激活本地数据空间" />
          <button type="submit" class="apple-btn" style="height:38px;">立即登录 / 激活钱包</button>
          <button type="button" class="apple-btn secondary" @click="state.showAuthModal = false; state.isScreenLocked = true">
            🔒 直接进入沉浸锁屏画面
          </button>
        </form>
      </div>
    </div>

    <!-- 4. Add Custom Bookmark / Folder Modal -->
    <div v-if="state.addBookmarkModal.visible" class="folder-overlay" @click="state.addBookmarkModal.visible = false">
      <div class="menu-dropdown-glass" style="width:min(420px,92vw);padding:24px;border-radius:22px;" @click.stop>
        <div style="font-size:18px;font-weight:800;margin-bottom:14px;">
          {{ state.addBookmarkModal.mode === 'folder' ? '新建桌面文件夹' : '添加自定义网址导航' }}
        </div>
        <form @submit.prevent="submitAddBookmark" style="display:flex;flex-direction:column;gap:10px;">
          <div v-if="state.addBookmarkModal.mode === 'bookmark'" style="display:flex;align-items:center;gap:14px;margin-bottom:4px;">
            <div style="width:56px;height:56px;" v-html="previewCustomSvg"></div>
            <div style="display:flex;gap:8px;align-items:center;font-size:12px;">
              <label>渐变1 <input type="color" v-model="state.addBookmarkModal.color1" /></label>
              <label>渐变2 <input type="color" v-model="state.addBookmarkModal.color2" /></label>
            </div>
          </div>
          <input v-model="state.addBookmarkModal.title" class="apple-input" placeholder="名称 (如 哔哩哔哩 / 工作资料)" required />
          <template v-if="state.addBookmarkModal.mode === 'bookmark'">
            <input v-model="state.addBookmarkModal.url" class="apple-input" placeholder="https://example.com" required />
            <input v-model="state.addBookmarkModal.glyph" maxlength="3" class="apple-input" placeholder="图标文字简称 (可选，最多 2-3 字)" />
          </template>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px;">
            <button type="button" class="apple-btn secondary" @click="state.addBookmarkModal.visible = false">取消</button>
            <button type="submit" class="apple-btn">保存到桌面</button>
          </div>
        </form>
      </div>
    </div>

    <!-- 5. Display & Grid Quick Modal -->
    <div v-if="state.displayGridModal" class="folder-overlay" @click="state.displayGridModal = false">
      <div class="menu-dropdown-glass" style="width:min(400px,92vw);padding:22px;border-radius:22px;" @click.stop>
        <div style="display:flex;justify-content:space-between;margin-bottom:14px;">
          <span style="font-size:17px;font-weight:800;">显示与网格设置</span>
          <button @click="state.displayGridModal = false">✕</button>
        </div>
        <div class="setting-row">
          <span>桌面布局模式</span>
          <div class="pill-tabs">
            <button :class="{ active: state.settings.desktopMode === 'desktop' }" @click="state.settings.desktopMode = 'desktop'">桌面</button>
            <button :class="{ active: state.settings.desktopMode === 'tabs' }" @click="state.settings.desktopMode = 'tabs'">标签</button>
            <button :class="{ active: state.settings.desktopMode === 'minimal' }" @click="state.settings.desktopMode = 'minimal'">简洁</button>
          </div>
        </div>
        <div class="setting-row">
          <span>图标玻璃背板</span>
          <button class="apple-switch" :class="{ on: state.settings.iconBgEnabled }" @click="state.settings.iconBgEnabled = !state.settings.iconBgEnabled"></button>
        </div>
        <div class="setting-row">
          <span>图标抖动整理模式</span>
          <button class="apple-switch" :class="{ on: state.editJiggleMode }" @click="state.editJiggleMode = !state.editJiggleMode"></button>
        </div>
      </div>
    </div>

    <!-- 6. System Announcement & OOBE Guide -->
    <div v-if="state.showAnnouncement || state.showOobeGuide" class="folder-overlay" @click="state.showAnnouncement = false; state.showOobeGuide = false">
      <div class="menu-dropdown-glass" style="width:min(440px,92vw);padding:24px;border-radius:22px;line-height:1.7;" @click.stop>
        <div style="font-size:18px;font-weight:800;margin-bottom:8px;">
          {{ state.showOobeGuide ? '🧭 TabOS 桌面交互快速引导' : '❄️ 系统说明 · TabOS 1.0.6' }}
        </div>
        <div v-if="state.showOobeGuide" style="font-size:13.5px;color:var(--text-secondary);">
          <p>1. <b>灵动岛交互</b>：左键切换 5 个桌面分页，右键展开 6 合 1 实时总览，点顶栏星标唤起 AI 助手。</p>
          <p>2. <b>全自由网格</b>：支持直接拖拽图标换位；右键任意图标可切换 <code>1×1</code> / <code>2×1</code> / <code>2×2</code> / <code>4×2</code> 尺寸。</p>
          <p>3. <b>液态毛玻璃定制</b>：进入「设置 → 显示与亮度 → 液态玻璃」可实时调节折射率与毛玻璃通透度。</p>
        </div>
        <div v-else style="font-size:13.5px;color:var(--text-secondary);">
          本源码完整复刻苹果 macOS 26 / iOS 液态玻璃云桌面导航交互，纯前端模块化架构 + 本地 IndexedDB 数据库，双击或静态部署即可永久免费自用。
        </div>
        <div style="text-align:right;margin-top:16px;">
          <button class="apple-btn" @click="state.showAnnouncement = false; state.showOobeGuide = false">我知道了</button>
        </div>
      </div>
    </div>

    <!-- 7. macOS Sonoma Fullscreen Lock Screen -->
    <div
      v-if="state.isScreenLocked"
      style="position:fixed;inset:0;z-index:5000;backdrop-filter:blur(22px) brightness(0.82);background:rgba(0,0,0,0.32);display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:72px 24px 56px;color:#fff;"
      @click.stop
    >
      <div style="text-align:center;">
        <div style="font-size:18px;font-weight:600;opacity:0.9;">{{ lockDate }}</div>
        <div style="font-size:88px;font-weight:300;line-height:1.05;letter-spacing:2px;margin-top:4px;">{{ lockTime }}</div>
      </div>

      <form @submit.prevent="state.isScreenLocked = false; lockPin = ''" style="display:flex;flex-direction:column;align-items:center;gap:12px;">
        <div style="width:64px;height:64px;border-radius:50%;background:rgba(255,255,255,0.2);backdrop-filter:blur(12px);display:flex;align-items:center;justify-content:center;font-size:28px;">
          🔒
        </div>
        <div style="font-weight:600;">{{ state.user.loggedIn ? state.user.username : 'TabOS 桌面已锁定' }}</div>
        <div style="display:flex;gap:8px;">
          <input
            type="password"
            v-model="lockPin"
            placeholder="输入任意密码或直接点击解锁"
            style="height:36px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,0.35);background:rgba(255,255,255,0.18);color:#fff;outline:none;text-align:center;"
          />
          <button type="submit" class="apple-btn" style="border-radius:999px;">解锁进入</button>
        </div>
      </form>
    </div>

    <!-- 8. Sonner-Style Liquid Glass Toast Stack -->
    <div style="position:fixed;bottom:96px;right:18px;z-index:6000;display:flex;flex-direction:column;gap:8px;pointer-events:none;">
      <div
        v-for="t in state.toasts"
        :key="t.id"
        class="menu-dropdown-glass"
        style="min-width:240px;max-width:340px;padding:11px 15px;border-radius:14px;pointer-events:auto;animation:tabos-window-in 0.22s ease;"
      >
        <div style="font-weight:700;font-size:13px;">{{ t.title }}</div>
        <div v-if="t.message" style="font-size:12px;color:var(--text-secondary);margin-top:2px;">{{ t.message }}</div>
      </div>
    </div>
  `
};
