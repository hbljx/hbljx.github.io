import { ref, computed, watch, defineAsyncComponent } from '../../vendor/vue.esm-browser.prod.js';
import {
  state,
  openApp,
  switchSiteStyle,
  currentTrack,
  currentLyricLine,
  togglePlayMusic,
  nextTrack,
  prevTrack,
  savePages,
  notify
} from '../store/state.js';
import { makeBrandIcon, resolveIconSvg } from '../data/icons.js';
import { resolveSmartBookmarkIcon, resolveBookmarkIconForItem } from '../data/bookmark-icons.js';

import { ConfirmationDialog, MacDialog, bookmarkUrl } from './Dialogs.js';
import { restoreDesktopMode } from './HeroClockSearch.js';
import { DesktopLayoutOptions } from './DesktopLayoutOptions.js';
import { FolderSize } from './FolderSize.js';
import { MacSymbol } from './MacSymbol.js';

const GuidedTour = defineAsyncComponent(() =>
  import('./GuidedTour.js').then(mod => mod.GuidedTour)
);

export const SystemOverlays = {
  components: { MacDialog, ConfirmationDialog, MacSymbol, DesktopLayoutOptions, FolderSize, GuidedTour },
  setup() {
    const lockDialog = ref(null);
    const controlCenter = ref(null);
    const modifier = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
    watch(controlCenter, panel => panel?.querySelector('button')?.focus({ preventScroll: true }), { flush: 'post' });

    function closeControls() {
      state.showControlCenter = false;
      document.querySelector('.menubar-control-center')?.focus({ preventScroll: true });
    }

    function dismissToast(toast, runAction = false) {
      const index = state.toasts.indexOf(toast);
      if (index === -1) return;
      state.toasts.splice(index, 1);
      if (runAction) toast.action?.run();
    }

    function toggleEditing() {
      restoreDesktopMode();
      state.editJiggleMode = !state.editJiggleMode;
    }
    // Show only the wallpaper behind the clock, never a blurred copy of an open window.
    watch(lockDialog, dialog => {
      if (!dialog) return;
      const wallpaper = document.querySelector('.wallpaper-layer');
      if (wallpaper) dialog.style.setProperty('--lock-wallpaper', getComputedStyle(wallpaper).backgroundImage);
      dialog.showModal();
    }, { flush: 'post' });

    function unlock() {
      lockDialog.value?.close();
      state.isScreenLocked = false;
    }

    const lockTime = computed(() => {
      const d = state.now;
      return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0'));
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

    const bookmark = state.addBookmarkModal;
    const size = ref('2x2');
    const iconPreview = ref({
      status: 'idle', // 'idle' | 'probing-site' | 'searching-web' | 'done'
      source: 'text', // 'site' | 'search' | 'text'
      iconUrl: '',
      candidates: [],
      forceText: false,
      resolvedForKey: ''
    });
    let iconProbeController = null;
    let iconDebounceTimer = 0;

    function resetIconPreview() {
      clearTimeout(iconDebounceTimer);
      iconProbeController?.abort();
      iconProbeController = null;
      iconPreview.value = {
        status: 'idle',
        source: 'text',
        iconUrl: '',
        candidates: [],
        forceText: false,
        resolvedForKey: ''
      };
    }

    function scheduleIconProbe() {
      clearTimeout(iconDebounceTimer);
      iconProbeController?.abort();
      if (!bookmark.visible || bookmark.mode !== 'bookmark' || bookmark.glyph.trim()) {
        iconPreview.value.status = 'idle';
        return;
      }
      const parsedUrl = bookmarkUrl(bookmark.url);
      const title = bookmark.title.trim();
      if (!parsedUrl && !title) {
        resetIconPreview();
        return;
      }
      const probeKey = `${parsedUrl}|${title}`;
      iconDebounceTimer = setTimeout(async () => {
        const ctrl = new AbortController();
        iconProbeController = ctrl;
        const result = await resolveSmartBookmarkIcon({
          url: parsedUrl,
          title,
          signal: ctrl.signal,
          onStage: (stage) => {
            if (!ctrl.signal.aborted) iconPreview.value.status = stage;
          }
        });
        if (ctrl.signal.aborted || !result) return;
        iconPreview.value = {
          status: 'done',
          source: result.source,
          iconUrl: result.url || '',
          candidates: result.candidates || [],
          forceText: false,
          resolvedForKey: probeKey
        };
      }, 280);
    }

    function selectCandidateIcon(url) {
      iconPreview.value.iconUrl = url;
      iconPreview.value.forceText = false;
    }

    function useTextFallbackIcon() {
      iconPreview.value.forceText = true;
    }

    const iconTierBadge = computed(() => {
      if (bookmark.glyph.trim() || iconPreview.value.forceText) return '当前使用：文字图标';
      const st = iconPreview.value.status;
      if (st === 'probing-site') return '正在检测网站自带图标…';
      if (st === 'searching-web') return '未检测到自带图标，正在网上搜索相关图标…';
      if (st === 'done') {
        if (iconPreview.value.iconUrl && iconPreview.value.source === 'site') return '已优先匹配：网站自带图标';
        if (iconPreview.value.iconUrl && iconPreview.value.source === 'search') return '已联网匹配：相关高清图标';
        return '未匹配到网络图标，已使用文字图标';
      }
      return '输入网址与名称后自动获取图标';
    });

    const destination = computed(() => state.pages.find(p => p.id === state.currentPageId) || state.pages[0]);
    const destinationName = computed(() => destination.value.id === 'home' ? '首页' : destination.value.name);
    watch(() => bookmark.visible, visible => {
      resetIconPreview();
      if (visible) size.value = '2x2';
      if (visible && bookmark.url === 'https://') bookmark.url = '';
    });
    watch(() => [bookmark.url, bookmark.title, bookmark.glyph, bookmark.mode], () => {
      if (bookmark.visible && bookmark.mode === 'bookmark') scheduleIconProbe();
    });
    const canSubmit = computed(() => bookmark.title.trim() &&
      (bookmark.mode === 'folder' || bookmarkUrl(bookmark.url)));

    function dismissGuide() {
      state.showAnnouncement = false;
      state.showOobeGuide = false;
    }

    async function submitAddBookmark() {
      const m = state.addBookmarkModal;
      const title = m.title.trim();
      if (!canSubmit.value) return;
      const curPage = destination.value;
      let pendingIconItem = null;

      if (m.mode === 'folder') {
        const [w, h] = size.value.split('x').map(Number);
        curPage.items.push({
          id: 'f-custom-' + Date.now(),
          title,
          kind: 'folder',
          folderStyle: size.value, w, h,
          children: []
        });
      } else {
        const url = bookmarkUrl(m.url);
        const customGlyph = m.glyph.trim();
        const currentKey = `${url}|${title}`;
        const prev = iconPreview.value;
        const hasReadyIcon = !customGlyph && !prev.forceText && prev.resolvedForKey === currentKey;
        const newItem = {
          id: 'bm-' + Date.now(),
          title,
          kind: 'link',
          url,
          w: 1,
          h: 1,
          color1: m.color1,
          color2: m.color2,
          glyph: customGlyph
        };
        if (customGlyph || prev.forceText) {
          newItem.forceTextIcon = true;
          newItem.iconFallback = 'text';
          newItem.iconSource = 'text';
        } else if (hasReadyIcon && prev.iconUrl) {
          newItem.iconUrl = prev.iconUrl;
          newItem.iconSource = prev.source;
        } else if (hasReadyIcon && prev.status === 'done' && !prev.iconUrl) {
          newItem.iconFallback = 'text';
          newItem.iconSource = 'text';
        } else {
          newItem.iconPending = true;
        }
        curPage.items.push(newItem);
        if (!newItem.iconUrl && !newItem.iconFallback) {
          pendingIconItem = curPage.items[curPage.items.length - 1];
        }
      }
      resetIconPreview();
      restoreDesktopMode();
      m.visible = false;
      await savePages();
      notify('已添加到' + (curPage.id === 'home' ? '首页' : curPage.name), title);
      if (pendingIconItem) {
        resolveBookmarkIconForItem(pendingIconItem, savePages);
      }
    }

    function enter3DWorld() {
      state.showControlCenter = false;
      try {
        if (window.parent && window.parent !== window) {
          window.top.location.href = new URL('?view=3d', window.parent.location.href).href;
          return;
        }
      } catch {}
      window.location.href = new URL('../?view=3d', window.location.href).href;
    }

    function unlockToCamera() {
      unlock();
      openApp('camera');
    }

    return {
      state, bookmark, size, canSubmit, dismissGuide, controlCenter, closeControls, dismissToast,
      modifier, toggleEditing, destinationName,
      resolveIconSvg,
      lockDialog,
      unlock,
      unlockToCamera,
      enter3DWorld,
      switchSiteStyle,
      lockTime,
      lockDate,
      previewCustomSvg,
      iconPreview,
      iconTierBadge,
      selectCandidateIcon,
      useTextFallbackIcon,
      currentTrack,
      currentLyricLine,
      togglePlayMusic,
      nextTrack,
      prevTrack,
      submitAddBookmark,
      openApp
    };
  },
  template: `
    <ConfirmationDialog />
    <section v-if="state.showControlCenter" id="control-center" ref="controlCenter"
      class="menu-dropdown-glass control-center" aria-label="控制中心" @click.stop @keydown.esc.stop.prevent="closeControls">
      <div class="cc-header">
        <span>控制中心</span>
        <small>{{ state.networkOnline ? 'Wi-Fi 已连接' : '离线模式' }}</small>
      </div>
      <button class="cc-toggle" :aria-pressed="state.appearance.dark" @click="state.settings.theme = state.appearance.dark ? 'light' : 'dark'">
        <span class="cc-symbol"><MacSymbol :name="state.appearance.dark ? 'night' : 'sun'" :size="20" /></span>
        <span>深色模式<small>{{ state.settings.theme === 'auto' ? '跟随系统' : state.appearance.dark ? '已开启' : '已关闭' }}</small></span>
      </button>
      <button class="cc-toggle cc-night" :aria-pressed="state.settings.eyeCare" @click="state.settings.eyeCare = !state.settings.eyeCare">
        <span class="cc-symbol"><MacSymbol name="eye" :size="19" /></span>
        <span>夜览<small>{{ state.settings.eyeCare ? '暖光开启' : '标准色温' }}</small></span>
      </button>
      <div class="cc-player">
        <button class="cc-track" title="打开音乐" @click="openApp('music'); state.showControlCenter=false">
          <span class="cc-cover" v-html="resolveIconSvg({iconKey:'music'})"></span>
          <span>{{ currentTrack()?.title || '唱片机歌单' }}<small>{{ currentTrack()?.artist }}</small></span>
        </button>
        <button class="icon-btn" title="上一首" @click="prevTrack"><MacSymbol name="previous" /></button>
        <button class="icon-btn" :title="state.music.playing ? '暂停' : '播放'" @click="togglePlayMusic()">
          <MacSymbol :name="state.music.playing ? 'pause' : 'play'" :size="20" />
        </button>
        <button class="icon-btn" title="下一首" @click="nextTrack"><MacSymbol name="next" /></button>
      </div>
      <label class="cc-slider">
        <span>网页亮度<small>{{ state.settings.screenBrightness }}%</small></span>
        <MacSymbol name="sun" :size="18" />
        <input type="range" v-slider min="45" max="115" v-model.number="state.settings.screenBrightness" />
      </label>
      <label class="cc-slider">
        <span>音乐音量<small>{{ state.settings.soundVolume }}%</small></span>
        <MacSymbol name="sound" :size="18" />
        <input type="range" v-slider min="0" max="100" v-model.number="state.settings.soundVolume" />
      </label>
      <div v-if="state.isMobile" class="cc-ios-actions" role="group" aria-label="iOS 快捷操作">
        <button type="button" class="cc-pill-btn" :aria-pressed="state.editJiggleMode" @click="toggleEditing(); state.showControlCenter=false">
          <MacSymbol name="grid" :size="16" /><span>{{ state.editJiggleMode ? '完成整理' : '编辑主屏' }}</span>
        </button>
        <button type="button" class="cc-pill-btn" @click="state.showControlCenter=false; openApp('lockscreen')">
          <MacSymbol name="lock" :size="16" /><span>锁定屏幕</span>
        </button>
        <button type="button" class="cc-pill-btn" @click="state.showControlCenter=false; openApp('settings', { settingsTab: 'about' })">
          <MacSymbol name="info" :size="16" /><span>关于本机</span>
        </button>
        <button type="button" class="cc-pill-btn" @click="state.showControlCenter=false; switchSiteStyle('craft')">
          <MacSymbol name="home" :size="16" /><span>像素风格</span>
        </button>
        <button type="button" class="cc-pill-btn" @click="state.showControlCenter=false; switchSiteStyle('business')">
          <MacSymbol name="globe" :size="16" /><span>商务风格</span>
        </button>
        <button type="button" class="cc-pill-btn" @click="enter3DWorld">
          <MacSymbol name="sparkles" :size="16" /><span>3D 世界</span>
        </button>
      </div>
    </section>

    <div v-if="state.music.showDesktopLyrics" class="desktop-lyrics menu-dropdown-glass" @click.stop>
      <MacSymbol name="music" />
      <span>{{ currentLyricLine() }}</span>
      <button class="icon-btn" title="关闭桌面歌词" @click="state.music.showDesktopLyrics = false"><MacSymbol name="close" /></button>
    </div>

    <MacDialog v-if="bookmark.visible" :title="bookmark.mode === 'folder' ? '新建文件夹' : '添加书签'" @dismiss="bookmark.visible = false">
      <template #icon>
        <div v-if="bookmark.mode === 'bookmark' && !bookmark.glyph.trim() && !iconPreview.forceText && iconPreview.iconUrl" class="dialog-emblem dialog-emblem-img">
          <img :src="iconPreview.iconUrl" alt="" />
        </div>
        <div v-else-if="bookmark.mode === 'bookmark'" class="dialog-emblem" v-html="previewCustomSvg"></div>
        <span v-else class="dialog-emblem"><MacSymbol name="folder" :size="28" /></span>
      </template>
      <form class="bookmark-form" @submit.prevent="submitAddBookmark">
        <label>名称<input v-model="bookmark.title" class="apple-input" autofocus :placeholder="bookmark.mode === 'folder' ? '文件夹名称' : '网站名称'" required /></label>
        <FolderSize v-if="bookmark.mode === 'folder'" v-model="size" />
        <template v-else>
          <label>网址<input v-model="bookmark.url" class="apple-input" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://example.com" required /></label>
          <div class="bookmark-icon-status" role="status">
            <span class="icon-tier-text" :class="{ 'is-loading': iconPreview.status === 'probing-site' || iconPreview.status === 'searching-web' }">{{ iconTierBadge }}</span>
            <div v-if="!bookmark.glyph.trim() && iconPreview.candidates.length" class="bookmark-icon-candidates" role="group" aria-label="可选图标">
              <button
                v-for="cand in iconPreview.candidates"
                :key="cand"
                type="button"
                class="icon-candidate-btn"
                :class="{ active: !iconPreview.forceText && iconPreview.iconUrl === cand }"
                title="使用此图标"
                @click="selectCandidateIcon(cand)"
              ><img :src="cand" alt="" /></button>
              <button
                type="button"
                class="icon-candidate-btn is-text-choice"
                :class="{ active: iconPreview.forceText }"
                title="使用文字图标"
                @click="useTextFallbackIcon"
              >文</button>
            </div>
          </div>
          <details class="bookmark-customize">
            <summary><MacSymbol name="forward" :size="14" />自定图标</summary>
            <label>图标文字<input v-model="bookmark.glyph" maxlength="3" class="apple-input" placeholder="最多 3 个字" /></label>
            <div class="bookmark-colors">渐变颜色
              <input aria-label="渐变起始颜色" type="color" v-model="bookmark.color1" />
              <input aria-label="渐变结束颜色" type="color" v-model="bookmark.color2" />
            </div>
          </details>
        </template>
        <div class="dialog-actions">
          <button type="button" class="apple-btn secondary" @click="bookmark.visible = false">取消</button>
          <button type="submit" class="apple-btn" :disabled="!canSubmit">{{ bookmark.mode === 'folder' ? '在' + destinationName + '创建' : '添加到' + destinationName }}</button>
        </div>
      </form>
    </MacDialog>

    <MacDialog v-if="state.displayGridModal" title="显示与网格" @dismiss="state.displayGridModal = false">
      <template #icon><span class="dialog-emblem"><MacSymbol name="display" :size="28" /></span></template>
      <DesktopLayoutOptions />
      <div class="setting-row">
        <span>图标玻璃背板</span>
        <button class="apple-switch" role="switch" aria-label="图标玻璃背板" :aria-checked="state.settings.iconBgEnabled"
          :class="{ on: state.settings.iconBgEnabled }" @click="state.settings.iconBgEnabled = !state.settings.iconBgEnabled"></button>
      </div>
      <div class="setting-row">
        <span>整理图标</span>
        <button class="apple-switch" role="switch" aria-label="整理图标" :aria-checked="state.editJiggleMode"
          :class="{ on: state.editJiggleMode }" @click="toggleEditing"></button>
      </div>
      <div class="dialog-actions"><button class="apple-btn" autofocus @click="state.displayGridModal = false">完成</button></div>
    </MacDialog>

    <GuidedTour v-if="state.showOobeGuide" />

    <MacDialog v-if="state.showAnnouncement"
      title="关于 Li+ 导航" @dismiss="dismissGuide">
      <template #icon><span class="dialog-emblem"><MacSymbol name="info" :size="28" /></span></template>
      <p class="dialog-message">Li+ 导航采用液态玻璃设计语言，提供桌面端与移动端自适应导航体验。所有布局、个性化设置和备忘录均保存在当前浏览器中。</p>
      <div class="dialog-actions"><button class="apple-btn" autofocus @click="dismissGuide">我知道了</button></div>
    </MacDialog>

    <dialog v-if="state.isScreenLocked" ref="lockDialog" class="lock-screen" :class="{ 'is-ios-lock': state.isMobile }" aria-label="Li+ 导航网页已锁定"
      @cancel.prevent @keydown.stop @contextmenu.stop.prevent @click.stop>
      <div class="lock-backdrop" aria-hidden="true"></div>
      <div class="lock-clock">
        <div class="lock-date">{{ lockDate }}</div>
        <time class="lock-time" :datetime="lockTime.join(':')" :aria-label="lockTime.join(':')">
          <span v-for="(value, index) in lockTime" :key="index" class="flip-card" aria-hidden="true"
            :hidden="index === 2">{{ index === 1 ? ':' : '' }}{{ value }}</span>
        </time>
      </div>
      <div class="lock-bottom-bar">
        <button v-if="state.isMobile" type="button" class="lock-corner-btn" aria-label="切换夜览护眼" :aria-pressed="state.settings.eyeCare" @click="state.settings.eyeCare = !state.settings.eyeCare">
          <MacSymbol name="sun" :size="21" />
        </button>
        <button type="button" class="lock-unlock" autofocus @click="unlock">
          <span class="unlock-symbol"><MacSymbol name="lock" :size="24" /></span>
          <span>解锁进入</span>
        </button>
        <button v-if="state.isMobile" type="button" class="lock-corner-btn" aria-label="打开相机" @click="unlockToCamera">
          <MacSymbol name="camera" :size="21" />
        </button>
      </div>
    </dialog>

    <div class="toast-stack" aria-live="polite">
      <div v-for="t in state.toasts" :key="t.id" class="menu-dropdown-glass toast" :class="{ 'has-action': t.action }">
        <MacSymbol :name="t.type === 'success' ? 'check' : 'info'" :size="20" />
        <div><strong>{{ t.title }}</strong><p v-if="t.message">{{ t.message }}</p></div>
        <button v-if="t.action" class="toast-action" @click.stop="dismissToast(t, true)">{{ t.action.label }}</button>
        <button class="icon-btn" title="关闭通知" @click.stop="dismissToast(t)"><MacSymbol name="close" /></button>
      </div>
    </div>
  `
};
