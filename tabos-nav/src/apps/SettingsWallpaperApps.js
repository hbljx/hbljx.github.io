/**
 * SettingsApp (设置 — Mac OS system preferences with 5-tab Liquid Glass tuning)
 * & WallpaperApp (壁纸中心 — dynamic/static themes, custom URL & local image upload)
 */
import { ref, computed, onMounted, watch } from '../../vendor/vue.esm-browser.prod.js';
import {
  state,
  notify,
  resetDesktopPages,
  isAutoApiWallpaper,
  refreshAutoWallpaper
} from '../store/state.js';
import { BackupPanel } from './BackupPanel.js';
import { AboutDevice } from './AboutDevice.js';
import { PRESET_WALLPAPERS } from '../data/defaults.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { DesktopLayoutOptions } from '../components/DesktopLayoutOptions.js';
import { confirmAction } from '../components/Dialogs.js';

function switchAutoFeed(targetId, feedKey) {
  state.settings.dayNight=false;
  const alreadyActive = !state.settings.customWallpaperUrl && state.settings.wallpaperId === targetId;
  state.settings.customWallpaperUrl = '';
  state.settings.wallpaperId = targetId;
  if (alreadyActive) {
    refreshAutoWallpaper(feedKey, { silent: false });
  }
}

const buildSections = mobile => [
  { label: '个性化', items: [
    ['display', '显示与亮度', 'sun', '#e48719'],
    ['wallpaper', '壁纸与个性化', 'photos', '#159c85'],
    ['desktop', mobile ? '主屏幕与布局' : '桌面与程序坞', 'display', '#3a80de'],
    ['font', mobile ? '字体与外观' : '字体与指针', 'text', '#727783']
  ] },
  { label: '通用', items: [
    ['backup','账号与备份','cloud','#0879df'],
    ['sound', '声音', 'sound', '#e34666'],
    ['wlan', '网络状态', 'globe', '#0878e5'],
    ['guide', mobile ? '系统使用指南' : '桌面使用指南', 'book', '#7857cf'],
    ['about', '关于本机', 'info', '#727783']
  ] }
];

const WallpaperGallery = {
  components: { MacSymbol },
  props: { images: Array, compact: Boolean },
  setup() {
    function previewSrc(wp) {
      const liveUrl = wp.type === 'auto-api' ? state.wallpaperRuntime.blobUrls[wp.feedKey] : '';
      if (liveUrl && liveUrl.startsWith('blob:')) {
        return liveUrl;
      }
      return wp.url;
    }
    function badgeLabel(wp) {
      if (wp.type === 'auto-api') return '自动更新';
      if (wp.type === 'dynamic') return '动态';
      return wp.category;
    }
    function applyWallpaper(wp) {
      state.settings.dayNight=false;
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
    function favorite(id){
      const current=state.settings.wallpaperFavorites || [];
      state.settings.wallpaperFavorites=current.includes(id)?current.filter(x=>x!==id):[...current,id];
    }
    return { state, previewSrc, badgeLabel, applyWallpaper, fallback,favorite };
  },
  template: `
    <div class="wallpaper-gallery" :class="{ compact }">
      <div v-for="wp in images" :key="wp.id" class="li-wall-item">
      <button class="wallpaper-choice"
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
      <button class="li-fav-wall" :aria-label="'收藏壁纸 '+wp.title" :aria-pressed="!!state.settings.wallpaperFavorites?.includes(wp.id)" @click="favorite(wp.id)"><MacSymbol name="heart" :size="17"/></button>
      </div>
    </div>
  `
};

export const SettingsApp = {
  components: { MacSymbol, WallpaperGallery, AboutDevice, DesktopLayoutOptions,BackupPanel },
  setup() {
    const tab = computed({
      get: () => state.settingsInitialTab || 'display',
      set: (value) => { state.settingsInitialTab = value; }
    });
    const displaySubTab = ref('general');
    const sidebar = ref(null);
    function revealTab() {
      const el = sidebar.value;
      if (!el) return;
      const current = el.querySelector('[aria-current="page"]');
      current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    onMounted(revealTab);
    watch(tab, revealTab, { flush: 'post' });

    async function resetGlassDefaults() {
      if (!await confirmAction({
        title: '重置液态玻璃参数？',
        message: '窗口、侧边栏、程序坞和搜索框等将恢复默认的透明度、模糊与折射效果。',
        confirmLabel: '重置', destructive: true
      })) return;
      Object.assign(state.settings, {
        windowOpacity: 0.68,
        sidebarOpacity: 0.62,
        dockOpacity: 0.52,
        windowBlur: 26,
        sidebarBlur: 42,
        dockBlur: 18,
        folderBlur: 14,
        searchBlur: 18,
        refractionStrength: 24,
        glassSaturation: 155,
        glassHighlight: 0.54,
        glassDisabled: false,
        glassTint: 25,
        liquidGlass: 'refractive'
      });
      notify('已恢复默认的液态玻璃效果');
    }

    async function resetDefaultDesktop() {
      if (!await confirmAction({
        title: '恢复默认桌面布局？',
        message: '将恢复默认工作区、常用网站、小组件和程序坞，移除自定义页面、文件夹和添加的书签。此操作无法撤销。',
        confirmLabel: '恢复默认布局', destructive: true
      })) return;
      await resetDesktopPages();
      notify('桌面布局已恢复', '已还原默认工作区和桌面图标');
    }

    const search=ref('');
    const sections=computed(()=>buildSections(state.isMobile));
    const filteredSections=computed(()=>{
      const q=search.value.toLowerCase().trim();
      const extra={display:'深色 夜间 模式 对比度 液态玻璃 性能 窗口 动画 模糊 透明度 亮度 颜色',desktop:'首页 网格 预设 日常 办公 图标 常用 时间 小组件',wallpaper:'背景 随机 轮换 白天 夜晚',backup:'GitHub Gist Token JSON 导入 WebDAV 云端 同步 恢复 导出 账号 待办 倒计时 壁纸',font:'字号 指针 鼠标',sound:'音效 音量',about:'重置 版本 存储 权限'};
      return sections.value.map(g=>({...g,items:g.items.filter(([id,label])=>
        (id+' '+label+' '+(extra[id]||'')).toLowerCase().includes(q))})).filter(g=>g.items.length);
    });
    return {
      state,
      tab,
      sidebar,
      displaySubTab,
      contrast: computed(() => state.settings.highContrast || state.appearance.increasedContrast),
      opaque: computed(() => state.settings.glassDisabled || state.appearance.reducedTransparency),
      PRESET_WALLPAPERS,
      sections, search,filteredSections,
      sectionTitle: computed(() => sections.value.flatMap(group => group.items).find(([id]) => id === tab.value)?.[1]),
      preview: computed(() => {
        if (state.settings.customWallpaperUrl) return state.settings.customWallpaperUrl;
        const wp = PRESET_WALLPAPERS.find((w) => w.id === state.settings.wallpaperId);
        const liveUrl = wp?.type === 'auto-api' ? state.wallpaperRuntime.blobUrls[wp.feedKey] : '';
        if (liveUrl && liveUrl.startsWith('blob:')) {
          return liveUrl;
        }
        return wp?.url;
      }),
      isAutoApiWallpaper,
      refreshAutoWallpaper,
      switchAutoFeed,
      resetGlassDefaults,
      resetDefaultDesktop
    };
  },
  template: `
    <div class="app-split-layout settings-layout">
      <aside class="app-sidebar" ref="sidebar">
        <button class="settings-profile" @click="tab = 'about'">
          <span class="system-avatar" aria-hidden="true"><MacSymbol name="apple" :size="23" /></span>
          <span><strong>{{ state.user.username }}</strong><small>{{ state.isMobile ? '移动主屏' : '本地桌面' }}</small></span>
        </button>
        <input type="search" class="apple-input li-pref-search" v-model="search" placeholder="搜索设置" aria-label="搜索设置" @keydown.enter="filteredSections[0] && (filteredSections[0].items[0][0]==='guide' ? state.showOobeGuide=true : tab=filteredSections[0].items[0][0])" />
        <small class="li-hint" v-if="!filteredSections.length">找不到匹配的设置</small>
        <template v-for="group in filteredSections" :key="group.label + '-' + (state.isMobile ? 'm' : tab)">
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
        <AboutDevice v-if="tab === 'about'" :preview="preview" @reset="resetDefaultDesktop" />

        <!-- 2. 显示与亮度 (5 Sub-Tabs: 常用 / 窗口 / 桌面 / 玻璃 / 性能) -->
        <BackupPanel v-else-if="tab === 'backup'"/>
        <template v-else-if="tab === 'display'">
          <div class="pill-tabs display-tabs" role="group" aria-label="显示选项">
            <button :class="{ active: displaySubTab === 'general' }" :aria-pressed="displaySubTab === 'general'" @click="displaySubTab = 'general'">常用</button>
            <button :class="{ active: displaySubTab === 'glass' }" :aria-pressed="displaySubTab === 'glass'" @click="displaySubTab = 'glass'">液态玻璃</button>
            <button :class="{ active: displaySubTab === 'window' }" :aria-pressed="displaySubTab === 'window'" @click="displaySubTab = 'window'">窗口</button>
            <button :class="{ active: displaySubTab === 'desktop' }" :aria-pressed="displaySubTab === 'desktop'" @click="displaySubTab = 'desktop'">桌面</button>
            <button :class="{ active: displaySubTab === 'perf' }" :aria-pressed="displaySubTab === 'perf'" @click="displaySubTab = 'perf'">动态效果</button>
          </div>

          <div v-if="displaySubTab === 'general'" class="glass-panel-card">
            <div class="setting-row">
              <span>外观</span>
              <div class="appearance-picker" role="group" aria-label="外观">
                <button v-for="[value, label] in [['light','浅色'],['dark','深色'],['auto','跟随系统']]" :key="value"
                  :aria-pressed="state.settings.theme === value" @click="state.settings.theme = value">
                  <span class="appearance-sample" :data-preview="value" aria-hidden="true"></span>
                  {{ label }}
                </button>
              </div>
            </div>
            <div class="setting-row">
              <span>液态玻璃色调<small>{{ opaque ? '已降低透明度' : contrast ? '提高对比度时自动加深' : '向右拖动，让背景更柔和' }}</small></span>
              <input type="range" v-slider min="0" max="100" aria-label="液态玻璃色调"
                :disabled="opaque || contrast" :value="opaque || contrast ? 100 : state.settings.glassTint"
                :aria-valuetext="(opaque || contrast ? 100 : state.settings.glassTint) + '%'"
                @input="state.settings.glassTint = $event.target.valueAsNumber" />
            </div>
            <div class="setting-row">
              <span>提高对比度<small v-if="state.appearance.increasedContrast">已在系统中开启</small></span>
              <button class="apple-switch" role="switch" aria-label="提高对比度" :disabled="state.appearance.increasedContrast"
                :aria-checked="state.settings.highContrast || state.appearance.increasedContrast"
                :class="{ on: state.settings.highContrast || state.appearance.increasedContrast }" @click="state.settings.highContrast = !state.settings.highContrast"></button>
            </div>
            <div class="setting-row">
              <span>页面亮度 ({{ state.settings.screenBrightness }}%)</span>
              <input type="range" v-slider aria-label="页面亮度" min="45" max="115" v-model.number="state.settings.screenBrightness" />
            </div>
            <div class="setting-row">
              <span>夜览护眼模式</span>
              <button class="apple-switch" role="switch" aria-label="夜览护眼模式" :aria-checked="state.settings.eyeCare"
                :class="{ on: state.settings.eyeCare }" @click="state.settings.eyeCare = !state.settings.eyeCare"></button>
            </div>
            <div class="setting-row">
              <span>页面色彩</span>
              <div class="pill-tabs">
                <button v-for="m in [['standard','标准'],['vivid','鲜艳'],['soft','柔和'],['natural','自然']]" :key="m[0]" :class="{ active: state.settings.colorMode === m[0] }" :aria-pressed="state.settings.colorMode === m[0]" @click="state.settings.colorMode = m[0]">{{ m[1] }}</button>
              </div>
            </div>
          </div>

          <div v-else-if="displaySubTab === 'window'" class="glass-panel-card">
            <div class="setting-row">
              <div>
                <div style="font-weight:600;">窗口侧边栏风格</div>
              </div>
              <div class="pill-tabs">
                <button :class="{ active: state.settings.windowStyle === 'mac26' }" :aria-pressed="state.settings.windowStyle === 'mac26'" @click="state.settings.windowStyle = 'mac26'">悬浮</button>
                <button :class="{ active: state.settings.windowStyle === 'mac27' }" :aria-pressed="state.settings.windowStyle === 'mac27'" @click="state.settings.windowStyle = 'mac27'">贴边</button>
              </div>
            </div>
            <div class="setting-row">
              <span>窗口不透明度 ({{ Math.round(state.settings.windowOpacity * 100) }}%)</span>
              <input type="range" v-slider aria-label="窗口不透明度" :disabled="opaque" min="0.3" max="0.96" step="0.01" v-model.number="state.settings.windowOpacity" />
            </div>
            <div class="setting-row">
              <span>侧边栏不透明度 ({{ Math.round(state.settings.sidebarOpacity * 100) }}%)</span>
              <input type="range" v-slider aria-label="侧边栏不透明度" :disabled="opaque" min="0.3" max="0.96" step="0.01" v-model.number="state.settings.sidebarOpacity" />
            </div>
            <div class="setting-row">
              <span>窗口毛玻璃模糊 ({{ state.settings.windowBlur }}px)</span>
              <input type="range" v-slider aria-label="窗口毛玻璃模糊" :disabled="opaque" min="0" max="48" v-model.number="state.settings.windowBlur" />
            </div>
          </div>

          <div v-else-if="displaySubTab === 'desktop'" class="glass-panel-card">
            <div class="setting-row">
              <span>程序坞不透明度 ({{ Math.round(state.settings.dockOpacity * 100) }}%)</span>
              <input type="range" v-slider aria-label="程序坞不透明度" :disabled="opaque" min="0.2" max="0.9" step="0.02" v-model.number="state.settings.dockOpacity" />
            </div>
            <div class="setting-row">
              <span>程序坞模糊半径 ({{ state.settings.dockBlur }}px)</span>
              <input type="range" v-slider aria-label="程序坞模糊半径" :disabled="opaque" min="0" max="36" v-model.number="state.settings.dockBlur" />
            </div>
            <div class="setting-row">
              <span>搜索框模糊半径 ({{ state.settings.searchBlur }}px)</span>
              <input type="range" v-slider aria-label="搜索框模糊半径" :disabled="opaque" min="0" max="32" v-model.number="state.settings.searchBlur" />
            </div>
            <div class="setting-row">
              <span>启用桌面图标玻璃底板</span>
              <button class="apple-switch" role="switch" aria-label="启用桌面图标玻璃底板" :aria-checked="state.settings.iconBgEnabled"
                :class="{ on: state.settings.iconBgEnabled }" @click="state.settings.iconBgEnabled = !state.settings.iconBgEnabled"></button>
            </div>
          </div>

          <div v-else-if="displaySubTab === 'glass'" class="glass-panel-card">
            <div class="setting-row">
              <span>降低透明度<small>{{ state.appearance.reducedTransparency ? '已在系统中开启' : '为菜单、窗口和程序坞使用不透明背景' }}</small></span>
              <button class="apple-switch" role="switch" aria-label="降低透明度" :aria-checked="opaque" :disabled="state.appearance.reducedTransparency"
                :class="{ on: opaque }" @click="state.settings.glassDisabled = !state.settings.glassDisabled"></button>
            </div>
            <div class="setting-row">
              <span>边缘折射与高光</span>
              <button class="apple-switch" role="switch" aria-label="边缘折射与高光" :disabled="opaque" :aria-checked="!opaque && state.settings.liquidGlass === 'refractive'"
                :class="{ on: !opaque && state.settings.liquidGlass === 'refractive' }" @click="state.settings.liquidGlass = state.settings.liquidGlass === 'refractive' ? 'standard' : 'refractive'"></button>
            </div>
            <div class="setting-row">
              <span>光学折射强度 ({{ state.settings.refractionStrength }})</span>
              <input type="range" v-slider aria-label="光学折射强度" :disabled="opaque || state.settings.liquidGlass !== 'refractive'" min="0" max="60" v-model.number="state.settings.refractionStrength" />
            </div>
            <div class="setting-row">
              <span>玻璃色彩饱和度 ({{ state.settings.glassSaturation }}%)</span>
              <input type="range" v-slider aria-label="玻璃色彩饱和度" :disabled="opaque" min="100" max="210" v-model.number="state.settings.glassSaturation" />
            </div>
            <div class="setting-row">
              <span>表面边缘高光 ({{ Math.round(state.settings.glassHighlight * 100) }}%)</span>
              <input type="range" v-slider aria-label="表面边缘高光" :disabled="opaque || state.settings.liquidGlass !== 'refractive'" min="0" max="0.95" step="0.01" v-model.number="state.settings.glassHighlight" />
            </div>
            <div style="padding-top:10px;text-align:right;">
              <button class="apple-btn secondary" @click="resetGlassDefaults">重置液态玻璃参数</button>
            </div>
          </div>

          <div v-else class="glass-panel-card">
            <div class="setting-row">
              <span>减弱动态效果<small v-if="state.appearance.reducedMotion">已在系统中开启</small></span>
              <button class="apple-switch" role="switch" aria-label="减弱动态效果" :disabled="state.appearance.reducedMotion" :aria-checked="state.settings.reduceMotion || state.appearance.reducedMotion"
                :class="{ on: state.settings.reduceMotion || state.appearance.reducedMotion }" @click="state.settings.reduceMotion = !state.settings.reduceMotion"></button>
            </div>
            <div class="setting-row">
              <span>窗口最小化时长 ({{ state.settings.genieDuration }}ms)</span>
              <input type="range" v-slider aria-label="窗口最小化时长" :disabled="state.settings.reduceMotion || state.appearance.reducedMotion" min="120" max="650" step="10" v-model.number="state.settings.genieDuration" />
            </div>
          </div>
        </template>

        <!-- 3. 桌面与程序坞 -->
        <template v-else-if="tab === 'desktop'">
          <div class="glass-panel-card">
            <DesktopLayoutOptions />
            <div class="setting-row">
              <span>显示程序坞</span>
              <button class="apple-switch" role="switch" aria-label="显示程序坞" :aria-checked="state.settings.showDock"
                :class="{ on: state.settings.showDock }" @click="state.settings.showDock = !state.settings.showDock"></button>
            </div>
            <div class="setting-row">
              <span>悬停时放大程序坞图标</span>
              <button class="apple-switch" role="switch" aria-label="悬停时放大程序坞图标" :disabled="state.settings.reduceMotion || state.appearance.reducedMotion" :aria-checked="state.settings.dockMagnification"
                :class="{ on: state.settings.dockMagnification }" @click="state.settings.dockMagnification = !state.settings.dockMagnification"></button>
            </div>
            <div class="setting-row">
              <span>锁定桌面布局 (防止误拖拽)</span>
              <button class="apple-switch" role="switch" aria-label="锁定桌面布局 (防止误拖拽)" :aria-checked="state.settings.lockDesktop"
                :class="{ on: state.settings.lockDesktop }" @click="state.settings.lockDesktop = !state.settings.lockDesktop"></button>
            </div>
            <div class="setting-row">
              <span>翻页时钟</span>
              <button class="apple-btn" @click="state.isScreenLocked = true"><MacSymbol name="clock" :size="15" />锁定网页</button>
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
            <div class="setting-row">
              <span>在线随机壁纸</span>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <div class="pill-tabs" role="group" aria-label="随机壁纸分类">
                  <button
                    :class="{ active: !state.settings.customWallpaperUrl && state.settings.wallpaperId === 'auto-scenery' }"
                    :aria-pressed="!state.settings.customWallpaperUrl && state.settings.wallpaperId === 'auto-scenery'"
                    @click="switchAutoFeed('auto-scenery', 'scenery')"
                  >自然风景</button>
                  <button
                    :class="{ active: !state.settings.customWallpaperUrl && state.settings.wallpaperId === 'auto-beauty' }"
                    :aria-pressed="!state.settings.customWallpaperUrl && state.settings.wallpaperId === 'auto-beauty'"
                    @click="switchAutoFeed('auto-beauty', 'beauty')"
                  >美女壁纸</button>
                </div>
                <button class="apple-btn secondary" :disabled="state.wallpaperRuntime.loading" @click="refreshAutoWallpaper(null, { silent: false })">
                  <MacSymbol name="refresh" :size="14" />{{ state.wallpaperRuntime.loading ? '换图中…' : '换一张' }}
                </button>
              </div>
            </div>
            <div v-if="isAutoApiWallpaper()" class="setting-row">
              <span>自动壁纸更新频率</span>
              <div class="pill-tabs">
                <button
                  v-for="opt in [[0,'仅打开时'],[5,'5分钟'],[10,'10分钟'],[30,'30分钟']]"
                  :key="opt[0]"
                  :class="{ active: state.settings.wallpaperAutoMinutes === opt[0] }"
                  :aria-pressed="state.settings.wallpaperAutoMinutes === opt[0]"
                  @click="state.settings.wallpaperAutoMinutes = opt[0]"
                >{{ opt[1] }}</button>
              </div>
            </div>
          </div>

          <WallpaperGallery compact :images="PRESET_WALLPAPERS" />
        </template>

        <!-- 5. 字体与指针 -->
        <template v-else-if="tab === 'font'">
          <div class="glass-panel-card">
            <div class="setting-row">
              <span>界面字体</span>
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
          <div class="setting-row" role="status">
            <span>浏览器网络状态<small>如需切换无线网络，请前往设备的系统设置。</small></span>
            <strong>{{ state.networkOnline ? '在线' : '离线' }}</strong>
          </div>
        </section>
        <section v-else-if="tab === 'sound'" class="glass-panel-card">
          <div class="setting-row">
            <span>网页媒体音量 ({{ state.settings.soundVolume }}%)</span>
            <input type="range" v-slider aria-label="网页媒体音量" min="0" max="100" v-model.number="state.settings.soundVolume" />
          </div>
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

    const categories = ['全部','个人收藏', '风景', '美女', '分区', '双屏', '动漫', '萌宠', '游戏'];
    const filtered = computed(() =>
      PRESET_WALLPAPERS.filter(w=>cat.value==='个人收藏'?state.settings.wallpaperFavorites?.includes(w.id):cat.value==='全部'||w.category===cat.value)
    );

    const fileInput = ref(null);

    function applyUrl() {
      const u = customUrlInput.value.trim();
      if (!u) return;
      state.settings.dayNight=false;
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
        state.settings.dayNight=false;
        state.settings.customWallpaperUrl = reader.result;
        notify('本地高清壁纸已应用', f.name);
      };
      reader.readAsDataURL(f);
    }

    return {
      state,
      cat,PRESET_WALLPAPERS,
      enableDayNight() {
        const s=state.settings;
        s.dayWallpaper ||= PRESET_WALLPAPERS[0].id;
        s.nightWallpaper ||= PRESET_WALLPAPERS[1].id;
        s.dayNight=!s.dayNight;
      },
      categories,
      filtered,
      customUrlInput,
      fileInput,
      isAutoApiWallpaper,
      refreshAutoWallpaper,
      switchAutoFeed,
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
        <div class="glass-panel-card" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
          <div>
            <div style="font-weight:650;font-size:13.5px;">{{ isAutoApiWallpaper() ? isAutoApiWallpaper().title : '在线随机壁纸 API' }}</div>
            <div style="font-size:11.5px;color:var(--text-secondary);">
              {{
                state.wallpaperRuntime.loading
                  ? '正在从在线接口加载新壁纸…'
                  : !isAutoApiWallpaper()
                    ? '选择自然风景或美女壁纸即可启用在线随机切换'
                    : state.wallpaperRuntime.lastUpdatedAt
                      ? ('上次更新 ' + state.wallpaperRuntime.lastUpdatedAt + (state.wallpaperRuntime.source === 'live' ? ' · 在线接口实时图源' : state.wallpaperRuntime.source === 'fallback' ? ' · 接口受限，已回退本地图库' : ''))
                      : '打开桌面时随机切换'
              }}
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <div class="pill-tabs" role="group" aria-label="随机壁纸分类">
              <button
                :class="{ active: !state.settings.customWallpaperUrl && state.settings.wallpaperId === 'auto-scenery' }"
                :aria-pressed="!state.settings.customWallpaperUrl && state.settings.wallpaperId === 'auto-scenery'"
                @click="switchAutoFeed('auto-scenery', 'scenery')"
              >自然风景</button>
              <button
                :class="{ active: !state.settings.customWallpaperUrl && state.settings.wallpaperId === 'auto-beauty' }"
                :aria-pressed="!state.settings.customWallpaperUrl && state.settings.wallpaperId === 'auto-beauty'"
                @click="switchAutoFeed('auto-beauty', 'beauty')"
              >美女壁纸</button>
            </div>
            <div v-if="isAutoApiWallpaper()" class="pill-tabs" role="group" aria-label="更新频率">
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
        <form class="system-inline-form" @submit.prevent="applyUrl">
          <input v-model="customUrlInput" class="apple-input" aria-label="壁纸图片地址" placeholder="粘贴图片地址…" />
          <button type="submit" class="apple-btn" :disabled="!customUrlInput.trim()">应用直链</button>
        </form>
        <section class="glass-panel-card li-wall-cycle">
          <div class="setting-row"><span>日夜壁纸<small>每天 7 点切换到白天，19 点切换到夜晚</small></span><button class="apple-switch" :class="{on:state.settings.dayNight}" role="switch" aria-label="日夜壁纸" :aria-checked="!!state.settings.dayNight" @click="enableDayNight"></button></div>
          <template v-if="state.settings.dayNight">
            <label v-for="(label,key) in {dayWallpaper:'白天',nightWallpaper:'夜晚'}" :key="key" class="setting-row">{{label}}
              <select class="apple-input" v-model="state.settings[key]"><option v-for="wp in PRESET_WALLPAPERS" :key="wp.id" :value="wp.id">{{wp.title}}</option></select>
            </label>
          </template>
        </section>
        <p v-if="!filtered.length" class="li-hint">点击壁纸左上角的爱心即可收藏。</p>
        <WallpaperGallery :images="filtered" />
      </main>
    </div>
  `
};
