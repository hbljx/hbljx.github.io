import { ref, computed, watch, defineAsyncComponent } from '../../vendor/vue.esm-browser.prod.js';
import {
  state,
  openApp,
  openSyncModal,
  switchSiteStyle,
  currentTrack,
  desktopLyricsPosition,
  togglePlayMusic,
  nextTrack,
  prevTrack,
  savePages,
  notify
} from '../store/state.js';
import { resolveIconSvg } from '../data/icons.js';
import { resolveBookmarkIcons, resolveBookmarkIconForItem } from '../data/bookmark-icons.js';

import { acceptDuplicate, pickIcon, snapshotDesktop, finishUndo } from '../store/bookmarks.js';
import { ConfirmationDialog, MacDialog, bookmarkUrl } from './Dialogs.js';
import { restoreDesktopMode } from './HeroClockSearch.js';
import { DesktopLayoutOptions } from './DesktopLayoutOptions.js';
import { FolderSize, parseFolderSize } from './FolderSize.js';
import { MacSymbol } from './MacSymbol.js';
import { LyricLine } from './LyricLine.js';

const GuidedTour = defineAsyncComponent(() =>
  import('./GuidedTour.js').then(mod => mod.GuidedTour)
);
const BackupPanel = defineAsyncComponent(() =>
  import('../apps/BackupPanel.js').then(mod => mod.BackupPanel)
);

export const SystemOverlays = {
  components: {
    MacDialog, ConfirmationDialog, MacSymbol, DesktopLayoutOptions, FolderSize, GuidedTour, BackupPanel, LyricLine
  },
  setup() {
    const lockDialog = ref(null);
    const controlCenter = ref(null);
    const modifier = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
    watch(controlCenter, panel => panel?.querySelector('button')?.focus({ preventScroll: true }), { flush: 'post' });

    function closeControls() {
      state.showControlCenter = false;
      document.querySelector('.menubar-control-center')?.focus({ preventScroll: true });
    }

    const expandedNotices=ref(false);
    const notifications=computed(()=>{
      const count=expandedNotices.value ? state.toasts.length : state.isMobile ? 1 : 3;
      return state.toasts.slice(-count).reverse();
    });
    watch(()=>state.toasts.length,n=>{if(n<2)expandedNotices.value=false;});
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
    // Keep the live desktop wallpaper running behind the modal, including no-store images.
    watch(lockDialog, dialog => dialog?.showModal(), { flush: 'post' });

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

    const bookmark = state.addBookmarkModal;
    const size = ref('2x2');
    const bookmarkAddress = computed(() =>
      bookmark.visible && bookmark.mode === 'bookmark' ? bookmarkUrl(bookmark.url) : '');
    const candidates = ref([]);
    const selectedIcon = ref('');
    const probingIcon = ref(false);
    async function uploadIcon(input) {
      const url = bookmarkAddress.value;
      try {
        const image = await pickIcon(input);
        if (image && bookmark.visible && url === bookmarkAddress.value) selectedIcon.value = image;
      } catch (err) { notify('无法使用此图标',err.message,'warn'); }
    }

    watch(bookmarkAddress, (url, _, onCleanup) => {
      selectedIcon.value = bookmark.edit?.url === url && bookmark.edit?.iconUrl || '';
      candidates.value = [];
      probingIcon.value = !!url;
      if (!url) return;

      const controller = new AbortController();
      const timer = setTimeout(async () => {
        const icons = await resolveBookmarkIcons(url, controller.signal);
        if (controller.signal.aborted) return;
        candidates.value = icons;
        if (!selectedIcon.value) selectedIcon.value = icons[0] || '';
        probingIcon.value = false;
      }, 280);
      onCleanup(() => {
        clearTimeout(timer);
        controller.abort();
      });
    });

    const iconStatus = computed(() => {
      if (!bookmarkAddress.value) return '输入网址后自动获取网站图标';
      if (selectedIcon.value.startsWith('data:')) return '已选择自定义图标';
      if (probingIcon.value) return '正在获取网站图标…';
      if (selectedIcon.value) return '已获取网站图标';
      return '暂时无法获取网站图标，将显示地球图标';
    });

    const destination = computed(() => state.pages.find(p => p.id === state.currentPageId) || state.pages[0]);
    const destinationName = computed(() => destination.value.id === 'home' ? '首页' : destination.value.name);
    watch(() => bookmark.visible, visible => {
      if (visible) size.value = '2x2';
      if (visible && bookmark.url === 'https://') bookmark.url = '';
    });
    const dimensions = computed(() => parseFolderSize(size.value));
    const canSubmit = computed(() => bookmark.title.trim() &&
      (bookmark.mode === 'folder' ? dimensions.value : bookmarkAddress.value));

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
      if (m.mode==='bookmark' && !await acceptDuplicate(bookmarkAddress.value,m.edit)) return;
      const undo = snapshotDesktop();
      if (m.edit) {
        const target=m.edit;
        if (target.url!==bookmarkAddress.value) delete target.siteIcon;
        Object.assign(target,{title, url:bookmarkAddress.value, userEdited:true, iconUrl:selectedIcon.value, iconSource:selectedIcon.value.startsWith('data:') ? 'upload' : 'site'});
        m.visible=false;
        m.edit=null;
        await savePages();
        finishUndo(undo,'已更新书签');
        return;
      }

      if (m.mode === 'folder') {
        const [w, h] = dimensions.value;
        curPage.items.push({
          id: 'f-custom-' + Date.now(),
          title,
          kind: 'folder',
          folderStyle: size.value, w, h,
          children: []
        });
      } else {
        const newItem = {
          id: 'bm-' + Date.now(),
          title,
          kind: 'link',
          url: bookmarkAddress.value,
          w: 1,
          h: 1
        };
        if (selectedIcon.value) {
          newItem.iconUrl = selectedIcon.value;
          newItem.iconSource = selectedIcon.value.startsWith('data:') ? 'upload' : 'site';
        }
        curPage.items.push(newItem);
        if (!selectedIcon.value && probingIcon.value) pendingIconItem = curPage.items.at(-1);
      }
      restoreDesktopMode();
      m.visible = false;
      await savePages();
      finishUndo(undo,'已添加到' + (curPage.id === 'home' ? '首页' : curPage.name));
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
      state, bookmark, size, canSubmit, dismissGuide, controlCenter, closeControls, dismissToast, notifications, expandedNotices,
      modifier, toggleEditing, destinationName,
      resolveIconSvg,
      lockDialog,
      unlock,
      unlockToCamera,
      enter3DWorld,
      switchSiteStyle,
      lockTime,
      lockDate,
      candidates, selectedIcon, probingIcon, iconStatus, uploadIcon,
      currentTrack,
      desktopLyricsPosition,
      togglePlayMusic,
      nextTrack,
      prevTrack,
      submitAddBookmark,
      openApp,
      openSyncInSettings() {
        state.syncModalVisible = false;
        openApp('settings', { settingsTab: 'backup' });
      }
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

    <div v-if="['left','right','bottom'].includes(desktopLyricsPosition)" class="desktop-lyrics"
      :data-position="desktopLyricsPosition" @click.stop>
      <MacSymbol name="music" :size="16" />
      <LyricLine />
      <button class="icon-btn" title="关闭桌面歌词" @click="state.settings.desktopLyricsPosition = 'off'"><MacSymbol name="close" /></button>
    </div>

    <MacDialog v-if="bookmark.visible" :title="bookmark.mode === 'folder' ? '新建文件夹' : bookmark.edit ? '编辑书签' : '添加书签'" @dismiss="bookmark.visible = false">
      <template #icon>
        <div v-if="bookmark.mode === 'bookmark' && selectedIcon" class="dialog-emblem dialog-emblem-img">
          <img :src="selectedIcon" alt="" referrerpolicy="no-referrer" @error="selectedIcon = ''" />
        </div>
        <span v-else class="dialog-emblem"><MacSymbol :name="bookmark.mode === 'folder' ? 'folder' : 'globe'" :size="28" /></span>
      </template>
      <form class="bookmark-form" @submit.prevent="submitAddBookmark">
        <label>名称<input v-model="bookmark.title" class="apple-input" autofocus :placeholder="bookmark.mode === 'folder' ? '文件夹名称' : '网站名称'" required /></label>
        <FolderSize v-if="bookmark.mode === 'folder'" v-model="size" custom />
        <template v-else>
          <label>网址<input v-model="bookmark.url" class="apple-input" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://example.com" required /></label>
          <label class="li-upload-icon"><input hidden type="file" accept="image/png,image/webp,image/jpeg,image/gif" @change="uploadIcon($event.target)"/><span>从设备选择图标…</span></label>
          <div class="bookmark-icon-status" role="status">
            <span class="icon-tier-text" :class="{ 'is-loading': probingIcon }">{{ iconStatus }}</span>
            <div v-if="candidates.length > 1" class="bookmark-icon-candidates" role="group" aria-label="可选网站图标">
              <button v-for="(cand, index) in candidates" :key="cand" type="button"
                class="icon-candidate-btn" :class="{ active: selectedIcon === cand }"
                :aria-pressed="selectedIcon === cand" :aria-label="'网站图标 ' + (index + 1)"
                @click="selectedIcon = cand">
                <img :src="cand" alt="" referrerpolicy="no-referrer" />
              </button>
            </div>
          </div>
        </template>
        <div class="dialog-actions">
          <button type="button" class="apple-btn secondary" @click="bookmark.visible = false">取消</button>
          <button type="submit" class="apple-btn" :disabled="!canSubmit">{{ bookmark.edit ? '保存更改' : bookmark.mode === 'folder' ? '在' + destinationName + '创建' : '添加到' + destinationName }}</button>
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

    <MacDialog v-if="state.syncModalVisible" class="li-sync-dialog" title="配置导入/导出与云端同步" @dismiss="state.syncModalVisible = false">
      <BackupPanel modal @close="state.syncModalVisible = false" />
      <div class="dialog-actions">
        <button type="button" class="apple-btn secondary" @click="openSyncInSettings">在系统设置中打开</button>
        <button type="button" class="apple-btn" @click="state.syncModalVisible = false">完成</button>
      </div>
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

    <div v-if="!state.isScreenLocked" class="toast-stack" :class="{ 'is-expanded': expandedNotices }" aria-live="polite">
      <div v-for="t in notifications" :key="t.id" class="menu-dropdown-glass toast" :class="{ 'has-action': t.action, 'has-options': t.action?.secondary }">
        <span class="li-notice-symbol" :class="{ warning:t.type==='warn' }">
          <MacSymbol :name="t.action?.secondary ? 'calendar' : t.type === 'success' ? 'check' : 'info'" :size="17"/>
        </span>
        <div><strong>{{ t.title }}</strong><p v-if="t.message">{{ t.message }}</p></div>
        <div v-if="t.action" class="li-notice-controls">
          <button v-if="t.action.secondary" class="toast-action" @click.stop="dismissToast(t);t.action.secondary.run()">{{ t.action.secondary.label }}</button>
          <button class="toast-action" @click.stop="dismissToast(t, true)">{{ t.action.label }}</button>
        </div>
        <button class="icon-btn" title="关闭通知" aria-label="关闭通知" @click.stop="dismissToast(t)"><MacSymbol name="close" /></button>
      </div>
      <button v-if="state.toasts.length > (state.isMobile ? 1 : 3)" class="menu-dropdown-glass li-notice-toggle" :aria-expanded="expandedNotices" @click.stop="expandedNotices=!expandedNotices">{{expandedNotices?'收起通知':'查看全部 '+state.toasts.length+' 条通知'}}</button>
    </div>
  `
};
