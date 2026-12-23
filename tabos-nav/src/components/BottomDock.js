/**
 * Bottom Crystal Refractive Dock
 */
import { ref, computed, onMounted, onBeforeUnmount } from '../../vendor/vue.esm-browser.prod.js';
import { state, openApp, focusWindow, moveItemToTrash, APP_META } from '../store/state.js';
import { resolveIconSvg } from '../data/icons.js';

export const BottomDock = {
  setup() {
    const dockRef = ref(null);
    const mouseX = ref(null);

    const pinnedLeft = computed(() => [
      { id: 'dock-phone', appId: 'phone', title: '电话', iconHtml: resolveIconSvg({ iconKey: 'phone' }) },
      { id: 'dock-mail', appId: 'mail', title: '邮箱', iconHtml: resolveIconSvg({ iconKey: 'mail' }) },
      { id: 'dock-messages', appId: 'messages', title: '信息', iconHtml: resolveIconSvg({ iconKey: 'messages' }) },
      { id: 'dock-lock', appId: 'lockscreen', title: '锁屏', iconHtml: resolveIconSvg({ iconKey: 'lockscreen' }) }
    ]);

    const rightItems = computed(() => {
      const pinnedIds = new Set(['phone', 'mail', 'messages', 'lockscreen', 'settings']);
      const list = [
        { id: 'dock-settings', appId: 'settings', title: '设置', iconHtml: resolveIconSvg({ iconKey: 'settings' }) }
      ];
      for (const win of state.windows) {
        if (!pinnedIds.has(win.appId) && !list.some((x) => x.appId === win.appId)) {
          const meta = APP_META[win.appId] || {};
          list.push({
            id: 'dock-run-' + win.appId,
            appId: win.appId,
            title: win.title,
            iconHtml: resolveIconSvg({ iconKey: meta.iconKey || 'browser' }),
            winId: win.id
          });
        }
      }
      return list;
    });

    // Allow horizontal scrolling instead of clipping items on small screens or with many windows open.
    const viewportWidth = ref(window.innerWidth);
    const updateWidth = () => { viewportWidth.value = window.innerWidth; };
    onMounted(() => window.addEventListener('resize', updateWidth));
    onBeforeUnmount(() => window.removeEventListener('resize', updateWidth));
    const compact = computed(() =>
      viewportWidth.value < (pinnedLeft.value.length + rightItems.value.length + 1) * 70 + 100
    );

    const trashIconHtml = computed(() =>
      resolveIconSvg({ iconKey: state.trash.length ? 'trashFull' : 'trashEmpty' })
    );

    function isRunning(appId) {
      return state.windows.some((w) => w.appId === appId);
    }

    function clickDockApp(item) {
      const existing = state.windows.find((w) => w.appId === item.appId);
      if (existing) {
        focusWindow(existing.id);
      } else {
        openApp(item.appId);
      }
    }

    function openTrash() {
      openApp('files', { filesSection: 'trash', title: '废纸篓' });
    }

    function onDockMouseMove(e) {
      if (!state.settings.dockMagnification) return;
      mouseX.value = e.clientX;
    }

    function onDockMouseLeave() {
      mouseX.value = null;
    }

    function getScaleStyle(index, totalLeft) {
      if (compact.value || mouseX.value === null || !dockRef.value || !state.settings.dockMagnification) {
        return {};
      }
      const rect = dockRef.value.getBoundingClientRect();
      const approxCenter = rect.left + 42 + index * 70 + (index >= totalLeft ? 10 : 0);
      const dist = Math.abs(mouseX.value - approxCenter);
      const maxDist = 140;
      if (dist >= maxDist) return {};
      const ratio = Math.cos((dist / maxDist) * (Math.PI / 2));
      const scale = 1 + 0.35 * ratio;
      const lift = -7 * ratio;
      return {
        transform: `translateY(${lift.toFixed(1)}px) scale(${scale.toFixed(3)})`,
        margin: `0 ${(10 * ratio).toFixed(1)}px`
      };
    }

    function onTrashDrop(e) {
      e.preventDefault();
      const raw = e.dataTransfer.getData('application/x-tabos-item');
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        moveItemToTrash(parsed.item, parsed.pageId);
      } catch {}
    }

    return {
      state,
      dockRef,
      compact,
      pinnedLeft,
      rightItems,
      trashIconHtml,
      isRunning,
      clickDockApp,
      openTrash,
      onDockMouseMove,
      onDockMouseLeave,
      getScaleStyle,
      onTrashDrop
    };
  },
  template: `
    <div v-if="state.settings.showDock" class="dock-wrapper">
      <div
        ref="dockRef"
        class="dock-bar dock-glass-surface"
        :class="{ 'is-compact': compact }"
        @mousemove="onDockMouseMove"
        @mouseleave="onDockMouseLeave"
      >
        <button
          v-for="(item, idx) in pinnedLeft"
          :key="item.id"
          class="dock-item"
          :aria-label="'在程序坞打开' + item.title"
          :title="compact ? item.title : null"
          :style="getScaleStyle(idx, pinnedLeft.length)"
          @click="clickDockApp(item)"
        >
          <span class="dock-tooltip">{{ item.title }}</span>
          <div class="dock-icon-inner">
            <div v-html="item.iconHtml" style="width:100%;height:100%;"></div>
          </div>
          <span v-if="isRunning(item.appId)" class="dock-running-dot"></span>
        </button>

        <div class="dock-divider"></div>

        <button
          v-for="(item, rIdx) in rightItems"
          :key="item.id"
          class="dock-item"
          :aria-label="'在程序坞打开' + item.title"
          :title="compact ? item.title : null"
          :style="getScaleStyle(pinnedLeft.length + rIdx, pinnedLeft.length)"
          @click="clickDockApp(item)"
        >
          <span class="dock-tooltip">{{ item.title }}</span>
          <div class="dock-icon-inner">
            <div v-html="item.iconHtml" style="width:100%;height:100%;"></div>
          </div>
          <span v-if="isRunning(item.appId)" class="dock-running-dot"></span>
        </button>

        <button
          class="dock-item" aria-label="打开废纸篓"
          :title="compact ? '废纸篓' : null"
          :style="getScaleStyle(pinnedLeft.length + rightItems.length, pinnedLeft.length)"
          @click="openTrash"
          @dragover.prevent
          @drop="onTrashDrop"
        >
          <span class="dock-tooltip">废纸篓 ({{ state.trash.length }})</span>
          <div class="dock-icon-inner">
            <div v-html="trashIconHtml" style="width:100%;height:100%;"></div>
          </div>
        </button>
      </div>
    </div>
  `
};
