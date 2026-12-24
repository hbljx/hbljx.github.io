import { ref, computed, watch } from '../../vendor/vue.esm-browser.prod.js';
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
import { makeBrandIcon, resolveIconSvg } from '../data/icons.js';

import { ConfirmationDialog, MacDialog, bookmarkUrl } from './Dialogs.js';
import { MacSymbol } from './MacSymbol.js';

export const SystemOverlays = {
  components: { MacDialog, ConfirmationDialog, MacSymbol },
  setup() {
    const lockDialog = ref(null);
    // A native modal keeps keyboard focus on the unlock control.
    watch(lockDialog, (dialog) => dialog?.showModal(), { flush: 'post' });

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
        const url = bookmarkUrl(m.url);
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
      state, bookmark, canSubmit, dismissGuide,
      resolveIconSvg,
      lockDialog,
      lockTime,
      lockDate,
      previewCustomSvg,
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
    <section v-if="state.showControlCenter" class="menu-dropdown-glass control-center" aria-label="控制中心" @click.stop>
      <button class="cc-toggle" :aria-pressed="state.settings.wifiEnabled" @click="state.settings.wifiEnabled = !state.settings.wifiEnabled">
        <span class="cc-symbol"><MacSymbol name="wifi" :size="20" /></span>
        <span>Wi-Fi<small>{{ state.settings.wifiEnabled ? '已连接 5G' : '已关闭' }}</small></span>
      </button>
      <button class="cc-toggle cc-night" :aria-pressed="state.settings.eyeCare" @click="state.settings.eyeCare = !state.settings.eyeCare">
        <span class="cc-symbol"><MacSymbol name="night" :size="19" /></span>
        <span>护眼夜览<small>{{ state.settings.eyeCare ? '暖光开启' : '标准色温' }}</small></span>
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
        <span>显示器亮度<small>{{ state.settings.screenBrightness }}%</small></span>
        <MacSymbol name="sun" :size="18" />
        <input type="range" v-slider min="45" max="115" v-model.number="state.settings.screenBrightness" />
      </label>
      <label class="cc-slider">
        <span>声音<small>{{ state.settings.soundVolume }}%</small></span>
        <MacSymbol name="sound" :size="18" />
        <input type="range" v-slider min="0" max="100" v-model.number="state.settings.soundVolume" />
      </label>
    </section>

    <div v-if="state.music.showDesktopLyrics" class="desktop-lyrics menu-dropdown-glass" @click.stop>
      <MacSymbol name="music" />
      <span>{{ currentLyricLine() }}</span>
      <button class="icon-btn" title="关闭桌面歌词" @click="state.music.showDesktopLyrics = false"><MacSymbol name="close" /></button>
    </div>

    <MacDialog v-if="bookmark.visible" :title="bookmark.mode === 'folder' ? '新建桌面文件夹' : '添加网址书签'" @dismiss="bookmark.visible = false">
      <template #icon>
        <div v-if="bookmark.mode === 'bookmark'" class="dialog-emblem" v-html="previewCustomSvg"></div>
        <span v-else class="dialog-emblem"><MacSymbol name="folder" :size="28" /></span>
      </template>
      <form class="bookmark-form" @submit.prevent="submitAddBookmark">
        <label>名称<input v-model="bookmark.title" class="apple-input" autofocus :placeholder="bookmark.mode === 'folder' ? '文件夹名称' : '网站名称'" required /></label>
        <template v-if="bookmark.mode === 'bookmark'">
          <label>网址<input v-model="bookmark.url" class="apple-input" inputmode="url" placeholder="https://example.com" required /></label>
          <label>图标文字<input v-model="bookmark.glyph" maxlength="3" class="apple-input" placeholder="可选，最多 3 个字" /></label>
          <div class="bookmark-colors">渐变颜色
            <input aria-label="渐变起始颜色" type="color" v-model="bookmark.color1" />
            <input aria-label="渐变结束颜色" type="color" v-model="bookmark.color2" />
          </div>
        </template>
        <div class="dialog-actions">
          <button type="button" class="apple-btn secondary" @click="bookmark.visible = false">取消</button>
          <button type="submit" class="apple-btn" :disabled="!canSubmit">{{ bookmark.mode === 'folder' ? '创建' : '添加到桌面' }}</button>
        </div>
      </form>
    </MacDialog>

    <MacDialog v-if="state.displayGridModal" title="显示与网格" @dismiss="state.displayGridModal = false">
      <template #icon><span class="dialog-emblem"><MacSymbol name="display" :size="28" /></span></template>
      <div class="setting-row">
        <span>桌面布局</span>
        <div class="pill-tabs">
          <button v-for="(label, mode) in {desktop: '桌面', tabs: '标签', minimal: '简洁'}" :key="mode"
            :class="{ active: state.settings.desktopMode === mode }" :aria-pressed="state.settings.desktopMode === mode"
            @click="state.settings.desktopMode = mode">{{ label }}</button>
        </div>
      </div>
      <div class="setting-row">
        <span>图标玻璃背板</span>
        <button class="apple-switch" role="switch" aria-label="图标玻璃背板" :aria-checked="state.settings.iconBgEnabled"
          :class="{ on: state.settings.iconBgEnabled }" @click="state.settings.iconBgEnabled = !state.settings.iconBgEnabled"></button>
      </div>
      <div class="setting-row">
        <span>整理图标</span>
        <button class="apple-switch" role="switch" aria-label="整理图标" :aria-checked="state.editJiggleMode"
          :class="{ on: state.editJiggleMode }" @click="state.editJiggleMode = !state.editJiggleMode"></button>
      </div>
      <div class="dialog-actions"><button class="apple-btn" autofocus @click="state.displayGridModal = false">完成</button></div>
    </MacDialog>

    <MacDialog v-if="state.showAnnouncement || state.showOobeGuide"
      :title="state.showOobeGuide ? '桌面使用指南' : '关于 Mac OS 桌面'" @dismiss="dismissGuide">
      <template #icon><span class="dialog-emblem"><MacSymbol name="info" :size="28" /></span></template>
      <ol v-if="state.showOobeGuide" class="dialog-message">
        <li>左右拖动桌面空白处，或点按顶部灵动岛切换工作区。</li>
        <li>拖动图标调整顺序。右键点按图标可以更改大小或移到其他工作区。</li>
        <li>在「设置 → 显示与亮度」中调整液态玻璃效果。</li>
      </ol>
      <p v-else class="dialog-message">Mac OS 1.0.6 是一款液态玻璃风格的网页导航桌面。桌面布局、个性化设置和备忘录保存在当前浏览器中。</p>
      <div class="dialog-actions"><button class="apple-btn" autofocus @click="dismissGuide">我知道了</button></div>
    </MacDialog>

    <dialog v-if="state.isScreenLocked" ref="lockDialog" class="lock-screen" aria-label="Mac OS 桌面已锁定"
      @cancel.prevent @keydown.stop @contextmenu.stop.prevent @click.stop>
      <div class="lock-date">{{ lockDate }}</div>
      <time class="lock-time" :datetime="lockTime.join(':')" :aria-label="lockTime.join(':')">
        <span v-for="(value, index) in lockTime" :key="index" class="flip-card" aria-hidden="true">
          <Transition name="flip" :duration="520">
            <span class="flip-sheet" :key="value">
              <span class="flip-top"><span>{{ value }}</span></span>
              <span class="flip-bottom"><span>{{ value }}</span></span>
            </span>
          </Transition>
        </span>
      </time>
      <button type="button" class="apple-btn lock-unlock" @click="state.isScreenLocked = false">
        <MacSymbol name="lock" :size="16" />解锁进入
      </button>
    </dialog>

    <div class="toast-stack" aria-live="polite">
      <div v-for="t in state.toasts" :key="t.id" class="menu-dropdown-glass toast">
        <MacSymbol :name="t.type === 'success' ? 'check' : 'info'" :size="20" />
        <div><strong>{{ t.title }}</strong><p v-if="t.message">{{ t.message }}</p></div>
        <button class="icon-btn" title="关闭通知" @click.stop="state.toasts.splice(state.toasts.indexOf(t), 1)"><MacSymbol name="close" /></button>
      </div>
    </div>
  `
};
