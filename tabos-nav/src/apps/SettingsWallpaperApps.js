/**
 * SettingsApp (设置 — Mac OS system preferences with 5-tab Liquid Glass tuning)
 * & WallpaperApp (壁纸中心 — dynamic/static themes, custom URL & local image upload)
 */
import { ref, computed, onMounted } from '../../vendor/vue.esm-browser.prod.js';
import {
  state,
  notify,
  resetDesktopPages,
  isAutoApiWallpaper,
  refreshAutoWallpaper,
  resolveWallpaperEndpoint
} from '../store/state.js';
import { getStorageQuotaInfo } from '../store/db.js';
import { PRESET_WALLPAPERS } from '../data/defaults.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { confirmAction } from '../components/Dialogs.js';

const sections = [
  { label: '网络', items: [
    ['wlan', 'WLAN 无线网络', 'wifi', '#0878e5'],
    ['bt', '蓝牙', 'bluetooth', '#0878e5'],
    ['guide', '桌面引导', 'sparkles', '#7857cf']
  ] },
  { label: '个性化', items: [
    ['wallpaper', '壁纸与个性化', 'photos', '#159c85'],
    ['desktop', '桌面与锁屏', 'display', '#3a80de'],
    ['display', '显示与亮度', 'sun', '#e48719'],
    ['battery', '电池', 'battery', '#26ab4f'],
    ['font', '字体与指针', 'text', '#727783']
  ] },
  { label: '系统', items: [
    ['sound', '声音与通知', 'sound', '#e34666'],
    ['about', '关于本机', 'info', '#727783']
  ] }
];

const WallpaperGallery = {
  components: { MacSymbol },
  props: { images: Array, compact: Boolean },
  setup() {
    function previewSrc(wp) {
      if (wp.type === 'auto-api' && state.wallpaperRuntime.blobUrls[wp.feedKey]) {
        return state.wallpaperRuntime.blobUrls[wp.feedKey];
      }
      return wp.url;
    }
    function badgeLabel(wp) {
      if (wp.type === 'auto-api') return '自动更新';
      if (wp.type === 'dynamic') return '动态';
      return wp.category;
    }
    function applyWallpaper(wp) {
      const alreadyActive = !state.settings.customWallpaperUrl && state.settings.wallpaperId === wp.id;
      state.settings.customWallpaperUrl = '';
      state.settings.wallpaperId = wp.id;
      if (wp.type === 'auto-api') {
        if (alreadyActive) {
          refreshAutoWallpaper(wp.feedKey, { silent: false });
        } else {
          notify('壁纸已应用', `${wp.title}（支持自动轮换）`);
        }
      } else {
        notify('壁纸已应用', wp.title);
      }
    }
    function fallback(event, wp) {
      if (wp.fallbackUrl && event.target.src !== wp.fallbackUrl) event.target.src = wp.fallbackUrl;
      else event.target.hidden = true;
    }
    return { state, previewSrc, badgeLabel, applyWallpaper, fallback };
  },
  template: `
    <div class="wallpaper-gallery" :class="{ compact }">
      <button v-for="wp in images" :key="wp.id" class="wallpaper-choice"
        :aria-pressed="!state.settings.customWallpaperUrl && state.settings.wallpaperId === wp.id"
        @click="applyWallpaper(wp)">
        <span class="wallpaper-preview">
          <MacSymbol name="photos" :size="30" />
          <img :src="previewSrc(wp)" alt="" loading="lazy" @error="fallback($event, wp)" />
          <span class="wallpaper-check"><MacSymbol name="check" :size="14" /></span>
        </span>
        <span class="wallpaper-caption">
          <span>{{ wp.title }}</span>
          <small v-if="!compact">{{ badgeLabel(wp) }}</small>
        </span>
      </button>
    </div>
  `
};

export const SettingsApp = {
  components: { MacSymbol, WallpaperGallery },
  setup() {
    const tab = computed({
      get: () => state.settingsInitialTab || 'about',
      set: (value) => { state.settingsInitialTab = value; }
    });
    const displaySubTab = ref('glass'); // 'general' | 'window' | 'desktop' | 'glass' | 'perf'
    const storageInfo = ref({ usedMB: '11.2', quotaGB: '132.1', availGB: '132.1' });

    onMounted(async () => {
      storageInfo.value = await getStorageQuotaInfo();
    });

    async function resetGlassDefaults() {
      if (!await confirmAction({
        title: '重置液态玻璃参数？',
        message: '窗口、侧边栏、程序坞和搜索框等将恢复默认的透明度、模糊与折射效果。',
        confirmLabel: '重置', destructive: true
      })) return;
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
      notify('已重置材质参数', '已恢复 Mac OS 默认的液态玻璃效果');
    }

    async function resetDefaultDesktop() {
      if (!await confirmAction({
        title: '恢复默认桌面布局？',
        message: '将还原默认工作区和图标。自定义页面、文件夹和添加的书签都会从桌面移除，此操作无法撤销。',
        confirmLabel: '恢复默认布局', destructive: true
      })) return;
      await resetDesktopPages();
      notify('桌面布局已恢复', '已还原默认工作区和桌面图标');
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
      sections,
      sectionTitle: computed(() => sections.flatMap(group => group.items).find(([id]) => id === tab.value)?.[1]),
      preview: computed(() => {
        if (state.settings.customWallpaperUrl) return state.settings.customWallpaperUrl;
        const wp = PRESET_WALLPAPERS.find((w) => w.id === state.settings.wallpaperId);
        if (wp?.type === 'auto-api' && state.wallpaperRuntime.blobUrls[wp.feedKey]) {
          return state.wallpaperRuntime.blobUrls[wp.feedKey];
        }
        return wp?.url;
      }),
      isAutoApiWallpaper,
      refreshAutoWallpaper,
      resetGlassDefaults,
      resetDefaultDesktop
    };
  },
  template: `
    <div class="app-split-layout settings-layout">
      <aside class="app-sidebar">
        <button class="settings-profile" @click="tab = 'about'">
          <span class="system-avatar" aria-hidden="true">{{ state.user.username[0] }}</span>
          <span><strong>{{ state.user.username }}</strong><small>Mac OS</small></span>
        </button>
        <template v-for="group in sections" :key="group.label">
          <div class="sidebar-group-title">{{ group.label }}</div>
          <button v-for="[id, label, icon, tint] in group.items" :key="id"
            class="sidebar-nav-btn" :class="{ active: tab === id }" :aria-current="tab === id ? 'page' : null"
            @click="id === 'guide' ? state.showOobeGuide = true : tab = id">
            <span class="settings-tile" :style="{ '--tile-tint': tint }"><MacSymbol :name="icon" :size="15" /></span>
            {{ label }}
          </button>
        </template>
      </aside>

      <main :key="tab" class="app-main-pane">
        <h2 v-if="tab !== 'about'" class="system-heading">{{ sectionTitle }}</h2>
        <!-- 1. 关于本机 -->
        <template v-if="tab === 'about'">
          <header class="settings-about">
            <div class="settings-monitor" aria-hidden="true">
              <img :src="preview" alt="" @error="$event.target.hidden = true" @load="$event.target.hidden = false" />
            </div>
            <h2>Mac OS</h2>
            <p>液态玻璃导航桌面 · 版本 1.0.6</p>
          </header>

          <div class="glass-panel-card">
            <div style="font-weight:700;margin-bottom:8px;">设备与系统信息</div>
            <div class="setting-row"><span>页面框架</span><span>Vue 3.5</span></div>
            <div class="setting-row"><span>操作系统平台</span><span>{{ platformName }}</span></div>
            <div class="setting-row"><span>逻辑处理器核心</span><span>{{ cpuCores }} 核</span></div>
            <div class="setting-row"><span>构建版本</span><span>2026.06.06.1057</span></div>
          </div>

          <div class="glass-panel-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;font-weight:700;margin-bottom:8px;flex-wrap:wrap;">
              <span>浏览器本地存储空间</span>
              <span>已使用 {{ storageInfo.usedMB }} MB / 共 {{ storageInfo.quotaGB }} GB</span>
            </div>
            <div style="height:8px;border-radius:999px;background:var(--surface-input);overflow:hidden;">
              <div :style="{width: (storageInfo.usedMB / (storageInfo.quotaGB * 1024) * 100) + '%'}" style="height:100%;background:var(--accent-blue);border-radius:999px;"></div>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px;">
              <span style="font-size:12px;color:var(--text-secondary);">可用空间 {{ storageInfo.availGB }} GB</span>
              <button class="apple-btn secondary" @click="resetDefaultDesktop">恢复默认桌面图标布局</button>
            </div>
          </div>
        </template>

        <!-- 2. 显示与亮度 (5 Sub-Tabs: 常用 / 窗口 / 桌面 / 玻璃 / 性能) -->
        <template v-else-if="tab === 'display'">
          <div class="pill-tabs" style="margin-bottom:14px;">
            <button :class="{ active: displaySubTab === 'general' }" :aria-pressed="displaySubTab === 'general'" @click="displaySubTab = 'general'">常用</button>
            <button :class="{ active: displaySubTab === 'window' }" :aria-pressed="displaySubTab === 'window'" @click="displaySubTab = 'window'">窗口</button>
            <button :class="{ active: displaySubTab === 'desktop' }" :aria-pressed="displaySubTab === 'desktop'" @click="displaySubTab = 'desktop'">桌面</button>
            <button :class="{ active: displaySubTab === 'glass' }" :aria-pressed="displaySubTab === 'glass'" @click="displaySubTab = 'glass'">液态玻璃</button>
            <button :class="{ active: displaySubTab === 'perf' }" :aria-pressed="displaySubTab === 'perf'" @click="displaySubTab = 'perf'">性能动画</button>
          </div>

          <div v-if="displaySubTab === 'general'" class="glass-panel-card">
            <div class="setting-row">
              <span>外观主题</span>
              <div class="pill-tabs">
                <button :class="{ active: state.settings.theme === 'dark' }" :aria-pressed="state.settings.theme === 'dark'" @click="state.settings.theme = 'dark'"><MacSymbol name="night" :size="14" />深色</button>
                <button :class="{ active: state.settings.theme === 'light' }" :aria-pressed="state.settings.theme === 'light'" @click="state.settings.theme = 'light'"><MacSymbol name="sun" :size="14" />浅色</button>
              </div>
            </div>
            <div class="setting-row">
              <span>显示器亮度 ({{ state.settings.screenBrightness }}%)</span>
              <input type="range" v-slider aria-label="显示器亮度" min="45" max="115" v-model.number="state.settings.screenBrightness" />
            </div>
            <div class="setting-row">
              <span>夜览护眼模式</span>
              <button class="apple-switch" role="switch" aria-label="夜览护眼模式" :aria-checked="state.settings.eyeCare"
                :class="{ on: state.settings.eyeCare }" @click="state.settings.eyeCare = !state.settings.eyeCare"></button>
            </div>
            <div class="setting-row">
              <span>屏幕色彩模式</span>
              <div class="pill-tabs">
                <button v-for="m in [['standard','标准'],['vivid','鲜艳'],['soft','柔和'],['natural','自然']]" :key="m[0]" :class="{ active: state.settings.colorMode === m[0] }" :aria-pressed="state.settings.colorMode === m[0]" @click="state.settings.colorMode = m[0]">{{ m[1] }}</button>
              </div>
            </div>
          </div>

          <div v-else-if="displaySubTab === 'window'" class="glass-panel-card">
            <div class="setting-row">
              <div>
                <div style="font-weight:600;">窗口侧边栏风格</div>
                <div style="font-size:11.5px;color:var(--text-secondary);">macOS 26 使用悬浮面板，macOS 27 使用全高侧边栏</div>
              </div>
              <div class="pill-tabs">
                <button :class="{ active: state.settings.windowStyle === 'mac26' }" :aria-pressed="state.settings.windowStyle === 'mac26'" @click="state.settings.windowStyle = 'mac26'">macOS 26</button>
                <button :class="{ active: state.settings.windowStyle === 'mac27' }" :aria-pressed="state.settings.windowStyle === 'mac27'" @click="state.settings.windowStyle = 'mac27'">macOS 27</button>
              </div>
            </div>
            <div class="setting-row">
              <span>窗口不透明度 ({{ Math.round(state.settings.windowOpacity * 100) }}%)</span>
              <input type="range" v-slider aria-label="窗口不透明度" min="0.3" max="0.96" step="0.01" v-model.number="state.settings.windowOpacity" />
            </div>
            <div class="setting-row">
              <span>侧边栏不透明度 ({{ Math.round(state.settings.sidebarOpacity * 100) }}%)</span>
              <input type="range" v-slider aria-label="侧边栏不透明度" min="0.3" max="0.96" step="0.01" v-model.number="state.settings.sidebarOpacity" />
            </div>
            <div class="setting-row">
              <span>窗口毛玻璃模糊 ({{ state.settings.windowBlur }}px)</span>
              <input type="range" v-slider aria-label="窗口毛玻璃模糊" min="0" max="48" v-model.number="state.settings.windowBlur" />
            </div>
          </div>

          <div v-else-if="displaySubTab === 'desktop'" class="glass-panel-card">
            <div class="setting-row">
              <span>Dock 不透明度 ({{ Math.round(state.settings.dockOpacity * 100) }}%)</span>
              <input type="range" v-slider aria-label="Dock 不透明度" min="0.2" max="0.9" step="0.02" v-model.number="state.settings.dockOpacity" />
            </div>
            <div class="setting-row">
              <span>Dock 模糊半径 ({{ state.settings.dockBlur }}px)</span>
              <input type="range" v-slider aria-label="Dock 模糊半径" min="0" max="36" v-model.number="state.settings.dockBlur" />
            </div>
            <div class="setting-row">
              <span>搜索框模糊半径 ({{ state.settings.searchBlur }}px)</span>
              <input type="range" v-slider aria-label="搜索框模糊半径" min="0" max="32" v-model.number="state.settings.searchBlur" />
            </div>
            <div class="setting-row">
              <span>启用桌面图标玻璃底板</span>
              <button class="apple-switch" role="switch" aria-label="启用桌面图标玻璃底板" :aria-checked="state.settings.iconBgEnabled"
                :class="{ on: state.settings.iconBgEnabled }" @click="state.settings.iconBgEnabled = !state.settings.iconBgEnabled"></button>
            </div>
          </div>

          <div v-else-if="displaySubTab === 'glass'" class="glass-panel-card">
            <div class="setting-row">
              <span>禁用所有透明毛玻璃效果</span>
              <button class="apple-switch" role="switch" aria-label="禁用所有透明毛玻璃效果" :aria-checked="state.settings.glassDisabled"
                :class="{ on: state.settings.glassDisabled }" @click="state.settings.glassDisabled = !state.settings.glassDisabled"></button>
            </div>
            <div class="setting-row">
              <span>液态玻璃边缘折射高光</span>
              <button class="apple-switch" role="switch" aria-label="液态玻璃边缘折射高光" :aria-checked="state.settings.liquidGlass === 'refractive'"
                :class="{ on: state.settings.liquidGlass === 'refractive' }" @click="state.settings.liquidGlass = state.settings.liquidGlass === 'refractive' ? 'standard' : 'refractive'"></button>
            </div>
            <div class="setting-row">
              <span>光学折射强度 ({{ state.settings.refractionStrength }})</span>
              <input type="range" v-slider aria-label="光学折射强度" min="0" max="60" v-model.number="state.settings.refractionStrength" />
            </div>
            <div class="setting-row">
              <span>玻璃色彩饱和度 ({{ state.settings.glassSaturation }}%)</span>
              <input type="range" v-slider aria-label="玻璃色彩饱和度" min="100" max="210" v-model.number="state.settings.glassSaturation" />
            </div>
            <div class="setting-row">
              <span>表面边缘高光 ({{ Math.round(state.settings.glassHighlight * 100) }}%)</span>
              <input type="range" v-slider aria-label="表面边缘高光" min="0" max="0.95" step="0.01" v-model.number="state.settings.glassHighlight" />
            </div>
            <div style="padding-top:10px;text-align:right;">
              <button class="apple-btn secondary" @click="resetGlassDefaults">重置液态玻璃参数</button>
            </div>
          </div>

          <div v-else class="glass-panel-card">
            <div class="setting-row">
              <span>减少动画 (低配极速模式)</span>
              <button class="apple-switch" role="switch" aria-label="减少动画 (低配极速模式)" :aria-checked="state.settings.reduceMotion"
                :class="{ on: state.settings.reduceMotion }" @click="state.settings.reduceMotion = !state.settings.reduceMotion"></button>
            </div>
            <div class="setting-row">
              <span>窗口灯神动画速度 ({{ state.settings.genieDuration }}ms)</span>
              <input type="range" v-slider aria-label="窗口灯神动画速度" min="120" max="650" step="10" v-model.number="state.settings.genieDuration" />
            </div>
          </div>
        </template>

        <!-- 3. 桌面与锁屏 -->
        <template v-else-if="tab === 'desktop'">
          <div class="glass-panel-card">
            <div class="setting-row">
              <span>桌面呈现模式</span>
              <div class="pill-tabs">
                <button :class="{ active: state.settings.desktopMode === 'desktop' }" :aria-pressed="state.settings.desktopMode === 'desktop'" @click="state.settings.desktopMode = 'desktop'">桌面模式</button>
                <button :class="{ active: state.settings.desktopMode === 'tabs' }" :aria-pressed="state.settings.desktopMode === 'tabs'" @click="state.settings.desktopMode = 'tabs'">标签模式</button>
                <button :class="{ active: state.settings.desktopMode === 'minimal' }" :aria-pressed="state.settings.desktopMode === 'minimal'" @click="state.settings.desktopMode = 'minimal'">简洁模式</button>
              </div>
            </div>
            <div class="setting-row">
              <span>显示底部 Dock 栏</span>
              <button class="apple-switch" role="switch" aria-label="显示底部 Dock 栏" :aria-checked="state.settings.showDock"
                :class="{ on: state.settings.showDock }" @click="state.settings.showDock = !state.settings.showDock"></button>
            </div>
            <div class="setting-row">
              <span>Dock 图标悬停灵动放大</span>
              <button class="apple-switch" role="switch" aria-label="Dock 图标悬停灵动放大" :aria-checked="state.settings.dockMagnification"
                :class="{ on: state.settings.dockMagnification }" @click="state.settings.dockMagnification = !state.settings.dockMagnification"></button>
            </div>
            <div class="setting-row">
              <span>锁定桌面布局 (防止误拖拽)</span>
              <button class="apple-switch" role="switch" aria-label="锁定桌面布局 (防止误拖拽)" :aria-checked="state.settings.lockDesktop"
                :class="{ on: state.settings.lockDesktop }" @click="state.settings.lockDesktop = !state.settings.lockDesktop"></button>
            </div>
            <div class="setting-row">
              <span>立即开启屏幕锁定</span>
              <button class="apple-btn" @click="state.isScreenLocked = true"><MacSymbol name="lock" :size="15" />锁定屏幕</button>
            </div>
          </div>
        </template>

        <!-- 4. 壁纸与个性化 -->
        <template v-else-if="tab === 'wallpaper'">
          <div class="glass-panel-card">
            <div class="setting-row">
              <span>背景模糊程度 ({{ state.settings.wallpaperBlur }}px)</span>
              <input type="range" v-slider aria-label="背景模糊程度" min="0" max="24" v-model.number="state.settings.wallpaperBlur" />
            </div>
            <div class="setting-row">
              <span>背景亮度 ({{ state.settings.wallpaperBrightness }}%)</span>
              <input type="range" v-slider aria-label="背景亮度" min="45" max="125" v-model.number="state.settings.wallpaperBrightness" />
            </div>
            <div v-if="isAutoApiWallpaper()" class="setting-row">
              <span>自动壁纸更新频率</span>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <div class="pill-tabs">
                  <button
                    v-for="opt in [[0,'仅打开时'],[5,'5分钟'],[10,'10分钟'],[30,'30分钟']]"
                    :key="opt[0]"
                    :class="{ active: state.settings.wallpaperAutoMinutes === opt[0] }"
                    :aria-pressed="state.settings.wallpaperAutoMinutes === opt[0]"
                    @click="state.settings.wallpaperAutoMinutes = opt[0]"
                  >{{ opt[1] }}</button>
                </div>
                <button class="apple-btn secondary" :disabled="state.wallpaperRuntime.loading" @click="refreshAutoWallpaper(null, { silent: false })">
                  <MacSymbol name="refresh" :size="14" />{{ state.wallpaperRuntime.loading ? '换图中…' : '换一张' }}
                </button>
              </div>
            </div>
          </div>

          <WallpaperGallery compact :images="PRESET_WALLPAPERS" />
        </template>

        <!-- 5. 字体与指针 -->
        <template v-else-if="tab === 'font'">
          <div class="glass-panel-card">
            <div class="setting-row">
              <span>全局字体风格</span>
              <div class="pill-tabs">
                <button v-for="f in [['system','系统默认'],['rounded','苹果圆体'],['serif','人文衬线'],['mono','极客等宽']]" :key="f[0]" :class="{ active: state.settings.fontStyle === f[0] }" :aria-pressed="state.settings.fontStyle === f[0]" @click="state.settings.fontStyle = f[0]">{{ f[1] }}</button>
              </div>
            </div>
            <div class="setting-row">
              <span>鼠标指针样式</span>
              <div class="pill-tabs">
                <button :class="{ active: state.settings.cursorStyle === 'mac' }" :aria-pressed="state.settings.cursorStyle === 'mac'" @click="state.settings.cursorStyle = 'mac'">macOS 经典指针</button>
                <button :class="{ active: state.settings.cursorStyle === 'native' }" :aria-pressed="state.settings.cursorStyle === 'native'" @click="state.settings.cursorStyle = 'native'">系统原生</button>
              </div>
            </div>
          </div>
        </template>

        <section v-else-if="tab === 'wlan'" class="glass-panel-card">
          <div class="setting-row">
            <span>无线局域网</span>
            <button class="apple-switch" role="switch" aria-label="无线局域网" :aria-checked="state.settings.wifiEnabled"
              :class="{ on: state.settings.wifiEnabled }" @click="state.settings.wifiEnabled = !state.settings.wifiEnabled"></button>
          </div>
          <div class="setting-row">
            <span>当前网络</span><span>{{ state.settings.wifiEnabled ? 'Mac OS 5G' : '已关闭' }}</span>
          </div>
        </section>
        <section v-else-if="tab === 'bt'" class="glass-panel-card">
          <div class="setting-row">
            <span>蓝牙外设连接</span>
            <button class="apple-switch" role="switch" aria-label="蓝牙外设连接" :aria-checked="state.settings.bluetoothEnabled"
              :class="{ on: state.settings.bluetoothEnabled }" @click="state.settings.bluetoothEnabled = !state.settings.bluetoothEnabled"></button>
          </div>
          <div class="setting-row">
            <span>蓝牙状态</span><span>{{ state.settings.bluetoothEnabled ? '已开启' : '已关闭' }}</span>
          </div>
        </section>
        <section v-else-if="tab === 'sound'" class="glass-panel-card">
          <div class="setting-row">
            <span>系统媒体音量 ({{ state.settings.soundVolume }}%)</span>
            <input type="range" v-slider aria-label="系统媒体音量" min="0" max="100" v-model.number="state.settings.soundVolume" />
          </div>
        </section>
        <section v-else-if="tab === 'battery'" class="glass-panel-card">
          <div class="setting-row"><span>当前电量</span><span style="color:var(--accent-green)">94%</span></div>
          <div class="setting-row"><span>电源</span><span>电源适配器供电中</span></div>
        </section>
      </main>
    </div>
  `
};

export const WallpaperApp = {
  components: { MacSymbol, WallpaperGallery },
  setup() {
    const cat = ref('全部');
    const customUrlInput = ref('');

    const categories = ['全部', '风景', '美女', '分区', '双屏', '动漫', '萌宠', '游戏'];
    const filtered = computed(() =>
      PRESET_WALLPAPERS.filter((w) => cat.value === '全部' || w.category === cat.value)
    );

    const fileInput = ref(null);

    function applyUrl() {
      const u = customUrlInput.value.trim();
      if (!u) return;
      state.settings.customWallpaperUrl = u;
      notify('已应用自定义壁纸直链');
    }

    function onLocalWallpaper(e) {
      const f = e.target.files?.[0];
      if (!f) return;
      e.target.value = '';
      const reader = new FileReader();
      reader.onerror = () => notify('壁纸读取失败', '请选择其他图片后重试', 'warn');
      reader.onload = () => {
        state.settings.customWallpaperUrl = reader.result;
        notify('本地高清壁纸已应用', f.name);
      };
      reader.readAsDataURL(f);
    }

    const isLocalPreview = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    const showProxyDeployHint = computed(() => isLocalPreview && !resolveWallpaperEndpoint());

    return {
      state,
      cat,
      categories,
      filtered,
      customUrlInput,
      fileInput,
      showProxyDeployHint,
      isAutoApiWallpaper,
      refreshAutoWallpaper,
      applyUrl,
      onLocalWallpaper
    };
  },
  template: `
    <div class="app-split-layout wallpaper-app">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">壁纸分类</div>
        <button v-for="c in categories" :key="c"
          class="sidebar-nav-btn" :class="{ active: cat === c }" :aria-pressed="cat === c" @click="cat = c">
          <MacSymbol :name="c === '全部' ? 'photos' : 'folder'" />{{ c }}
        </button>
        <button class="apple-btn secondary wallpaper-upload" @click="fileInput.click()">
          <MacSymbol name="plus" :size="15" />上传本地壁纸
        </button>
        <input ref="fileInput" type="file" accept="image/*" hidden @change="onLocalWallpaper" />
      </aside>
      <main class="app-main-pane">
        <div v-if="isAutoApiWallpaper()" class="glass-panel-card" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
          <div>
            <div style="font-weight:650;font-size:13.5px;">{{ isAutoApiWallpaper().title }} · 自动轮换已启用</div>
            <div style="font-size:11.5px;color:var(--text-secondary);">
              {{ state.wallpaperRuntime.lastUpdatedAt ? ('上次更新 ' + state.wallpaperRuntime.lastUpdatedAt) : '每次打开页面或按设定间隔自动切换随机高清壁纸' }}
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <div class="pill-tabs">
              <button
                v-for="opt in [[0,'仅打开时'],[5,'5分钟'],[10,'10分钟'],[30,'30分钟']]"
                :key="opt[0]"
                :class="{ active: state.settings.wallpaperAutoMinutes === opt[0] }"
                :aria-pressed="state.settings.wallpaperAutoMinutes === opt[0]"
                @click="state.settings.wallpaperAutoMinutes = opt[0]"
              >{{ opt[1] }}</button>
            </div>
            <button class="apple-btn" :disabled="state.wallpaperRuntime.loading" @click="refreshAutoWallpaper(null, { silent: false })">
              <MacSymbol name="refresh" :size="14" />{{ state.wallpaperRuntime.loading ? '正在换图…' : '立即换一张' }}
            </button>
          </div>
        </div>
        <div v-if="showProxyDeployHint" class="glass-panel-card" style="font-size:12px;color:var(--text-secondary);margin-bottom:14px;">
          本地预览提示：部署 <code>backend/wallpaper</code> Worker 后，将 Worker 地址填入根目录 <code>home.config.js</code> 的 <code>wallpaper.endpoint</code>，即可在不暴露源 API 地址的前提下启用自动拉取。
        </div>
        <form class="system-inline-form" @submit.prevent="applyUrl">
          <input v-model="customUrlInput" class="apple-input" aria-label="壁纸图片地址" placeholder="粘贴图片地址…" />
          <button type="submit" class="apple-btn" :disabled="!customUrlInput.trim()">应用直链</button>
        </form>
        <WallpaperGallery :images="filtered" />
      </main>
    </div>
  `
};
