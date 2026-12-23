/**
 * SettingsApp (设置 — complete TabOS 1.0.6 system preferences with 5-tab Liquid Glass tuning)
 * & WallpaperApp (壁纸中心 — dynamic/static themes, custom URL & local image upload)
 */
import { ref, computed, onMounted } from '../../vendor/vue.esm-browser.prod.js';
import { state, notify, savePages } from '../store/state.js';
import { getStorageQuotaInfo } from '../store/db.js';
import { PRESET_WALLPAPERS, DEFAULT_PAGES } from '../data/defaults.js';

export const SettingsApp = {
  setup() {
    const tab = ref(state.settingsInitialTab || 'about');
    const displaySubTab = ref('glass'); // 'general' | 'window' | 'desktop' | 'glass' | 'perf'
    const storageInfo = ref({ usedMB: '11.2', quotaGB: '132.1', availGB: '132.1' });

    onMounted(async () => {
      storageInfo.value = await getStorageQuotaInfo();
    });

    function applyWallpaper(wp) {
      state.settings.customWallpaperUrl = '';
      state.settings.wallpaperId = wp.id;
      notify('壁纸已应用', wp.title);
    }

    function resetGlassDefaults() {
      Object.assign(state.settings, {
        windowOpacity: 0.65,
        sidebarOpacity: 0.65,
        dockOpacity: 0.5,
        windowBlur: 20,
        sidebarBlur: 40,
        dockBlur: 2,
        folderBlur: 3,
        searchBlur: 3,
        refractionStrength: 24,
        glassSaturation: 135,
        glassHighlight: 0.46,
        glassDisabled: false,
        liquidGlass: 'refractive'
      });
      notify('已重置材质参数', '恢复为 TabOS 1.0.6 液态玻璃默认光学配置');
    }

    async function resetDefaultDesktop() {
      state.pages = JSON.parse(JSON.stringify(DEFAULT_PAGES));
      state.currentPageId = 'home';
      await savePages();
      notify('桌面布局已恢复', '已还原默认 27 项小组件与 5 个工作区');
    }

    const platformName = window.navigator?.platform || 'Windows / Desktop Web';
    const cpuCores = window.navigator?.hardwareConcurrency || 8;

    return {
      state,
      tab,
      displaySubTab,
      storageInfo,
      platformName,
      cpuCores,
      PRESET_WALLPAPERS,
      applyWallpaper,
      resetGlassDefaults,
      resetDefaultDesktop
    };
  },
  template: `
    <div class="app-split-layout">
      <aside class="app-sidebar">
        <!-- User Profile Card -->
        <div
          class="glass-panel-card"
          style="margin:0 0 8px;padding:10px;display:flex;align-items:center;gap:10px;cursor:pointer;"
          @click="state.user.loggedIn ? (tab = 'about') : (state.showAuthModal = true)"
        >
          <div style="width:36px;height:36px;border-radius:50%;background:var(--accent-blue);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;">
            {{ state.user.loggedIn ? Array.from(state.user.username)[0] : '👤' }}
          </div>
          <div style="min-width:0;">
            <div style="font-weight:700;font-size:13px;">{{ state.user.loggedIn ? state.user.username : '未登录' }}</div>
            <div style="font-size:11px;color:var(--text-secondary);">{{ state.user.loggedIn ? '本地数据已同步' : '点击登录本地账号' }}</div>
          </div>
        </div>

        <div class="sidebar-group-title">网络</div>
        <button class="sidebar-nav-btn" :class="{ active: tab === 'wlan' }" @click="tab = 'wlan'">📶 WLAN 无线网络</button>
        <button class="sidebar-nav-btn" :class="{ active: tab === 'bt' }" @click="tab = 'bt'">🔹 蓝牙</button>
        <button class="sidebar-nav-btn" @click="state.showOobeGuide = true">🧭 桌面引导</button>

        <div class="sidebar-group-title">个性化</div>
        <button class="sidebar-nav-btn" :class="{ active: tab === 'wallpaper' }" @click="tab = 'wallpaper'">🖼️ 壁纸与个性化</button>
        <button class="sidebar-nav-btn" :class="{ active: tab === 'desktop' }" @click="tab = 'desktop'">🖥️ 桌面与锁屏</button>
        <button class="sidebar-nav-btn" :class="{ active: tab === 'display' }" @click="tab = 'display'">☀️ 显示与亮度 (玻璃)</button>
        <button class="sidebar-nav-btn" :class="{ active: tab === 'battery' }" @click="tab = 'battery'">🔋 电池</button>
        <button class="sidebar-nav-btn" :class="{ active: tab === 'font' }" @click="tab = 'font'">🔤 字体与指针</button>

        <div class="sidebar-group-title">系统</div>
        <button class="sidebar-nav-btn" :class="{ active: tab === 'sound' }" @click="tab = 'sound'">🔊 声音与通知</button>
        <button class="sidebar-nav-btn" :class="{ active: tab === 'about' }" @click="tab = 'about'">💻 关于本机</button>
      </aside>

      <main class="app-main-pane">
        <!-- 1. 关于本机 (Matches TabOS 1.0.6 screenshot!) -->
        <template v-if="tab === 'about'">
          <div class="glass-panel-card" style="text-align:center;padding:24px;position:relative;overflow:hidden;">
            <div style="position:absolute;top:14px;right:-28px;background:#ef4444;color:#fff;font-size:11px;font-weight:800;padding:3px 34px;transform:rotate(38deg);">本地完整版</div>
            <div style="width:96px;height:62px;margin:0 auto 10px;border-radius:8px;border:3px solid #cbd5e1;background:linear-gradient(180deg,#38bdf8,#1e3a8a);display:flex;align-items:center;justify-content:center;font-size:24px;">🏔️</div>
            <div style="font-size:22px;font-weight:800;">TabOS 1.0.6</div>
            <div style="font-size:12.5px;color:var(--text-secondary);margin-top:4px;">Apple Liquid Glass 本地开源复刻版</div>
          </div>

          <div class="glass-panel-card">
            <div style="font-weight:700;margin-bottom:8px;">设备与系统信息</div>
            <div class="setting-row"><span>框架引擎</span><span>Vue 3.5 + Native ES Modules + IndexedDB</span></div>
            <div class="setting-row"><span>操作系统平台</span><span>{{ platformName }}</span></div>
            <div class="setting-row"><span>逻辑处理器核心</span><span>{{ cpuCores }} 核</span></div>
            <div class="setting-row"><span>版本号</span><span>2026.06.06.1057 (Channel: stable)</span></div>
          </div>

          <div class="glass-panel-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;font-weight:700;margin-bottom:8px;flex-wrap:wrap;">
              <span style="white-space:nowrap;">💽 浏览器本地存储空间 (IndexedDB)</span>
              <span style="white-space:nowrap;">已使用 {{ storageInfo.usedMB }} MB / 共 {{ storageInfo.quotaGB }} GB</span>
            </div>
            <div style="height:8px;border-radius:999px;background:var(--surface-input);overflow:hidden;">
              <div style="width:6%;height:100%;background:var(--accent-blue);border-radius:999px;"></div>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;">
              <span style="font-size:12px;color:var(--text-secondary);">可用空间 {{ storageInfo.availGB }} GB</span>
              <button class="apple-btn secondary" @click="resetDefaultDesktop">恢复默认桌面图标布局</button>
            </div>
          </div>
        </template>

        <!-- 2. 显示与亮度 (5 Sub-Tabs: 常用 / 窗口 / 桌面 / 玻璃 / 性能) -->
        <template v-else-if="tab === 'display'">
          <div class="pill-tabs" style="margin-bottom:14px;">
            <button :class="{ active: displaySubTab === 'general' }" @click="displaySubTab = 'general'">常用</button>
            <button :class="{ active: displaySubTab === 'window' }" @click="displaySubTab = 'window'">窗口</button>
            <button :class="{ active: displaySubTab === 'desktop' }" @click="displaySubTab = 'desktop'">桌面</button>
            <button :class="{ active: displaySubTab === 'glass' }" @click="displaySubTab = 'glass'">液态玻璃</button>
            <button :class="{ active: displaySubTab === 'perf' }" @click="displaySubTab = 'perf'">性能动画</button>
          </div>

          <div v-if="displaySubTab === 'general'" class="glass-panel-card">
            <div class="setting-row">
              <span>外观主题</span>
              <div class="pill-tabs">
                <button :class="{ active: state.settings.theme === 'dark' }" @click="state.settings.theme = 'dark'">🌙 深色</button>
                <button :class="{ active: state.settings.theme === 'light' }" @click="state.settings.theme = 'light'">☀️ 浅色</button>
              </div>
            </div>
            <div class="setting-row">
              <span>显示器亮度 ({{ state.settings.screenBrightness }}%)</span>
              <input type="range" min="45" max="115" v-model.number="state.settings.screenBrightness" />
            </div>
            <div class="setting-row">
              <span>夜览护眼模式</span>
              <button class="apple-switch" :class="{ on: state.settings.eyeCare }" @click="state.settings.eyeCare = !state.settings.eyeCare"></button>
            </div>
            <div class="setting-row">
              <span>屏幕色彩模式</span>
              <div class="pill-tabs">
                <button v-for="m in [['standard','标准'],['vivid','鲜艳'],['soft','柔和'],['natural','自然']]" :key="m[0]" :class="{ active: state.settings.colorMode === m[0] }" @click="state.settings.colorMode = m[0]">{{ m[1] }}</button>
              </div>
            </div>
          </div>

          <div v-else-if="displaySubTab === 'window'" class="glass-panel-card">
            <div class="setting-row">
              <div>
                <div style="font-weight:600;">窗口侧边栏风格</div>
                <div style="font-size:11.5px;color:var(--text-secondary);">macOS 26 悬浮圆角面板 vs macOS 27 一体铺满</div>
              </div>
              <div class="pill-tabs">
                <button :class="{ active: state.settings.windowStyle === 'mac26' }" @click="state.settings.windowStyle = 'mac26'">macOS 26</button>
                <button :class="{ active: state.settings.windowStyle === 'mac27' }" @click="state.settings.windowStyle = 'mac27'">macOS 27</button>
              </div>
            </div>
            <div class="setting-row">
              <span>窗口不透明度 ({{ Math.round(state.settings.windowOpacity * 100) }}%)</span>
              <input type="range" min="0.3" max="0.96" step="0.02" v-model.number="state.settings.windowOpacity" />
            </div>
            <div class="setting-row">
              <span>侧边栏不透明度 ({{ Math.round(state.settings.sidebarOpacity * 100) }}%)</span>
              <input type="range" min="0.3" max="0.96" step="0.02" v-model.number="state.settings.sidebarOpacity" />
            </div>
            <div class="setting-row">
              <span>窗口毛玻璃模糊 ({{ state.settings.windowBlur }}px)</span>
              <input type="range" min="0" max="48" v-model.number="state.settings.windowBlur" />
            </div>
          </div>

          <div v-else-if="displaySubTab === 'desktop'" class="glass-panel-card">
            <div class="setting-row">
              <span>Dock 不透明度 ({{ Math.round(state.settings.dockOpacity * 100) }}%)</span>
              <input type="range" min="0.2" max="0.9" step="0.02" v-model.number="state.settings.dockOpacity" />
            </div>
            <div class="setting-row">
              <span>Dock 模糊半径 ({{ state.settings.dockBlur }}px)</span>
              <input type="range" min="0" max="36" v-model.number="state.settings.dockBlur" />
            </div>
            <div class="setting-row">
              <span>搜索框模糊半径 ({{ state.settings.searchBlur }}px)</span>
              <input type="range" min="0" max="32" v-model.number="state.settings.searchBlur" />
            </div>
            <div class="setting-row">
              <span>启用桌面图标玻璃底板</span>
              <button class="apple-switch" :class="{ on: state.settings.iconBgEnabled }" @click="state.settings.iconBgEnabled = !state.settings.iconBgEnabled"></button>
            </div>
          </div>

          <div v-else-if="displaySubTab === 'glass'" class="glass-panel-card">
            <div class="setting-row">
              <span>禁用所有透明毛玻璃效果</span>
              <button class="apple-switch" :class="{ on: state.settings.glassDisabled }" @click="state.settings.glassDisabled = !state.settings.glassDisabled"></button>
            </div>
            <div class="setting-row">
              <span>液态玻璃边缘折射高光</span>
              <button class="apple-switch" :class="{ on: state.settings.liquidGlass === 'refractive' }" @click="state.settings.liquidGlass = state.settings.liquidGlass === 'refractive' ? 'standard' : 'refractive'"></button>
            </div>
            <div class="setting-row">
              <span>光学折射强度 ({{ state.settings.refractionStrength }})</span>
              <input type="range" min="0" max="60" v-model.number="state.settings.refractionStrength" />
            </div>
            <div class="setting-row">
              <span>玻璃色彩饱和度 ({{ state.settings.glassSaturation }}%)</span>
              <input type="range" min="100" max="210" v-model.number="state.settings.glassSaturation" />
            </div>
            <div class="setting-row">
              <span>表面边缘高光 ({{ Math.round(state.settings.glassHighlight * 100) }}%)</span>
              <input type="range" min="0" max="0.95" step="0.02" v-model.number="state.settings.glassHighlight" />
            </div>
            <div style="padding-top:10px;text-align:right;">
              <button class="apple-btn secondary" @click="resetGlassDefaults">重置液态玻璃参数</button>
            </div>
          </div>

          <div v-else class="glass-panel-card">
            <div class="setting-row">
              <span>减少动画 (低配极速模式)</span>
              <button class="apple-switch" :class="{ on: state.settings.reduceMotion }" @click="state.settings.reduceMotion = !state.settings.reduceMotion"></button>
            </div>
            <div class="setting-row">
              <span>窗口灯神动画速度 ({{ state.settings.genieDuration }}ms)</span>
              <input type="range" min="120" max="650" step="10" v-model.number="state.settings.genieDuration" />
            </div>
          </div>
        </template>

        <!-- 3. 桌面与锁屏 -->
        <template v-else-if="tab === 'desktop'">
          <div class="glass-panel-card">
            <div class="setting-row">
              <span>桌面呈现模式</span>
              <div class="pill-tabs">
                <button :class="{ active: state.settings.desktopMode === 'desktop' }" @click="state.settings.desktopMode = 'desktop'">桌面模式</button>
                <button :class="{ active: state.settings.desktopMode === 'tabs' }" @click="state.settings.desktopMode = 'tabs'">标签模式</button>
                <button :class="{ active: state.settings.desktopMode === 'minimal' }" @click="state.settings.desktopMode = 'minimal'">简洁模式</button>
              </div>
            </div>
            <div class="setting-row">
              <span>显示底部 Dock 栏</span>
              <button class="apple-switch" :class="{ on: state.settings.showDock }" @click="state.settings.showDock = !state.settings.showDock"></button>
            </div>
            <div class="setting-row">
              <span>Dock 图标悬停灵动放大</span>
              <button class="apple-switch" :class="{ on: state.settings.dockMagnification }" @click="state.settings.dockMagnification = !state.settings.dockMagnification"></button>
            </div>
            <div class="setting-row">
              <span>锁定桌面布局 (防止误拖拽)</span>
              <button class="apple-switch" :class="{ on: state.settings.lockDesktop }" @click="state.settings.lockDesktop = !state.settings.lockDesktop"></button>
            </div>
            <div class="setting-row">
              <span>立即开启屏幕锁定</span>
              <button class="apple-btn" @click="state.isScreenLocked = true">🔒 锁定屏幕</button>
            </div>
          </div>
        </template>

        <!-- 4. 壁纸与个性化 -->
        <template v-else-if="tab === 'wallpaper'">
          <div class="glass-panel-card">
            <div class="setting-row">
              <span>背景模糊程度 ({{ state.settings.wallpaperBlur }}px)</span>
              <input type="range" min="0" max="24" v-model.number="state.settings.wallpaperBlur" />
            </div>
            <div class="setting-row">
              <span>背景亮度 ({{ state.settings.wallpaperBrightness }}%)</span>
              <input type="range" min="45" max="125" v-model.number="state.settings.wallpaperBrightness" />
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px;">
            <div
              v-for="wp in PRESET_WALLPAPERS"
              :key="wp.id"
              style="border-radius:12px;overflow:hidden;border:2px solid transparent;cursor:pointer;background:var(--surface-card);"
              :style="!state.settings.customWallpaperUrl && state.settings.wallpaperId === wp.id ? 'border-color:var(--accent-blue);' : ''"
              @click="applyWallpaper(wp)"
            >
              <img :src="wp.url" style="width:100%;height:96px;object-fit:cover;display:block;" />
              <div style="padding:6px 8px;font-size:12px;font-weight:600;">{{ wp.title }}</div>
            </div>
          </div>
        </template>

        <!-- 5. 字体与指针 -->
        <template v-else-if="tab === 'font'">
          <div class="glass-panel-card">
            <div class="setting-row">
              <span>全局字体风格</span>
              <div class="pill-tabs">
                <button v-for="f in [['system','系统默认'],['rounded','苹果圆体'],['serif','人文衬线'],['mono','极客等宽']]" :key="f[0]" :class="{ active: state.settings.fontStyle === f[0] }" @click="state.settings.fontStyle = f[0]">{{ f[1] }}</button>
              </div>
            </div>
            <div class="setting-row">
              <span>鼠标指针样式</span>
              <div class="pill-tabs">
                <button :class="{ active: state.settings.cursorStyle === 'mac' }" @click="state.settings.cursorStyle = 'mac'">macOS 经典指针</button>
                <button :class="{ active: state.settings.cursorStyle === 'native' }" @click="state.settings.cursorStyle = 'native'">系统原生</button>
              </div>
            </div>
          </div>
        </template>

        <!-- 6. 其它常规面板 (WLAN / 蓝牙 / 电池 / 声音) -->
        <template v-else>
          <div class="glass-panel-card">
            <div class="setting-row">
              <span>无线局域网 (WLAN · TabOS_5G_Pro)</span>
              <button class="apple-switch" :class="{ on: state.settings.wifiEnabled }" @click="state.settings.wifiEnabled = !state.settings.wifiEnabled"></button>
            </div>
            <div class="setting-row">
              <span>蓝牙外设连接</span>
              <button class="apple-switch" :class="{ on: state.settings.bluetoothEnabled }" @click="state.settings.bluetoothEnabled = !state.settings.bluetoothEnabled"></button>
            </div>
            <div class="setting-row">
              <span>系统媒体音量 ({{ state.settings.soundVolume }}%)</span>
              <input type="range" min="0" max="100" v-model.number="state.settings.soundVolume" />
            </div>
            <div class="setting-row">
              <span>电池健康度</span>
              <span style="color:var(--accent-green);font-weight:700;">94% · 电源适配器供电中</span>
            </div>
          </div>
        </template>
      </main>
    </div>
  `
};

export const WallpaperApp = {
  setup() {
    const cat = ref('全部');
    const customUrlInput = ref('');

    const categories = ['全部', '风景', '分区', '双屏', '动漫', '萌宠', '游戏'];
    const filtered = computed(() =>
      PRESET_WALLPAPERS.filter((w) => cat.value === '全部' || w.category === cat.value)
    );

    function pick(wp) {
      state.settings.customWallpaperUrl = '';
      state.settings.wallpaperId = wp.id;
      notify('桌面壁纸已切换', wp.title);
    }

    function applyUrl() {
      const u = customUrlInput.value.trim();
      if (!u) return;
      state.settings.customWallpaperUrl = u;
      notify('已应用自定义壁纸直链');
    }

    function onLocalWallpaper(e) {
      const f = e.target.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        state.settings.customWallpaperUrl = reader.result;
        notify('本地高清壁纸已应用', f.name);
      };
      reader.readAsDataURL(f);
    }

    return { state, cat, categories, filtered, customUrlInput, pick, applyUrl, onLocalWallpaper };
  },
  template: `
    <div class="app-split-layout">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">设备专区</div>
        <button
          v-for="c in categories"
          :key="c"
          class="sidebar-nav-btn"
          :class="{ active: cat === c }"
          @click="cat = c"
        >🖼️ {{ c }}</button>

        <div style="margin-top:auto;padding:8px;">
          <label class="apple-btn" style="display:block;text-align:center;cursor:pointer;">
            ＋ 上传本地壁纸
            <input type="file" accept="image/*" style="display:none;" @change="onLocalWallpaper" />
          </label>
        </div>
      </aside>

      <main class="app-main-pane">
        <form @submit.prevent="applyUrl" style="display:flex;gap:8px;margin-bottom:16px;">
          <input v-model="customUrlInput" class="apple-input" style="flex:1;" placeholder="粘贴任意高清图片 URL 直链设为壁纸…" />
          <button type="submit" class="apple-btn">应用直链</button>
        </form>

        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:14px;">
          <div
            v-for="wp in filtered"
            :key="wp.id"
            class="glass-panel-card"
            style="margin:0;padding:8px;cursor:pointer;"
            :style="!state.settings.customWallpaperUrl && state.settings.wallpaperId === wp.id ? 'border-color:var(--accent-blue);box-shadow:0 0 0 2px var(--accent-blue);' : ''"
            @click="pick(wp)"
          >
            <img :src="wp.url" style="width:100%;height:122px;object-fit:cover;border-radius:9px;display:block;" />
            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 4px 2px;">
              <span style="font-weight:700;font-size:13px;">{{ wp.title }}</span>
              <span style="font-size:11px;color:var(--accent-blue);">{{ wp.type === 'dynamic' ? '动态' : wp.category }}</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  `
};
