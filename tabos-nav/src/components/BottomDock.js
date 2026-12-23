/**
 * Bottom Crystal Refractive Dock (Exact 56x56 icons, 2px blur + SVG lens refraction, original recycle.png)
 */
import { ref, computed } from '../../vendor/vue.esm-browser.prod.js';
import { state, openApp, focusWindow, moveItemToTrash, APP_META } from '../store/state.js';
import { resolveIconSvg } from '../data/icons.js';

export const BottomDock = {
  setup() {
    const dockRef = ref(null);
    const mouseX = ref(null);

    const pinnedLeft = computed(() => [
      { id: 'dock-phone', appId: 'phone', title: '电话', iconHtml: resolveIconSvg({ iconKey: 'phone' }) },
      { id: 'dock-mail', appId: 'mail', title: '邮箱', iconHtml: resolveIconSvg({ iconKey: 'mail' }) },
      {
        id: 'dock-messages',
        appId: 'messages',
        title: '信息',
        iconHtml: resolveIconSvg({ iconKey: 'messages' }),
        badge: state.messages.reduce((sum, m) => sum + (m.unread || 0), 0)
      },
      { id: 'dock-lock', appId: 'lockscreen', title: '锁屏', iconHtml: resolveIconSvg({ iconKey: 'lockscreen' }) }
    ]);

    const rightItems = computed(() => {
      const pinnedIds = new Set(['phone', 'mail', 'messages', 'lockscreen', 'settings']);
      const list = [
        { id: 'dock-settings', appId: 'settings', title: '设置', iconHtml: resolveIconSvg({ iconKey: 'settings' }), badge: 1 }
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

    const trashIconHtml = computed(() =>
      resolveIconSvg({ iconKey: state.trash.length ? 'trashFull' : 'trashEmpty' })
    );

    function isRunning(appId) {
      return state.windows.some((w) => w.appId === appId);
    }

    function clickDockApp(item) {
      const existing = state.windows.find((w) => w.appId === item.appId);
      if (existing) {
        existing.minimized = false;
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
      if (mouseX.value === null || !dockRef.value || !state.settings.dockMagnification) {
        return {};
      }
      const rect = dockRef.value.getBoundingClientRect();
      const approxCenter = rect.left + 42 + index * 70 + (index >= totalLeft ? 10 : 0);
      const dist = Math.abs(mouseX.value - approxCenter);
      const maxDist = 140;
      if (dist >= maxDist) return {};
      const ratio = Math.cos((dist / maxDist) * (Math.PI / 2));
      const scale = 1 + 0.55 * ratio;
      const lift = -12 * ratio;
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
    <div v-if="state.settings.showDock" class="dock-wrapper" @click.stop>
      <div
        ref="dockRef"
        class="dock-bar dock-glass-surface"
        @mousemove="onDockMouseMove"
        @mouseleave="onDockMouseLeave"
      >
        <div
          v-for="(item, idx) in pinnedLeft"
          :key="item.id"
          class="dock-item"
          :style="getScaleStyle(idx, pinnedLeft.length)"
          @click="clickDockApp(item)"
        >
          <span class="dock-tooltip">{{ item.title }}</span>
          <div class="dock-icon-inner">
            <div v-html="item.iconHtml" style="width:100%;height:100%;"></div>
            <span v-if="item.badge" class="icon-badge">{{ item.badge }}</span>
          </div>
          <span v-if="isRunning(item.appId)" class="dock-running-dot"></span>
        </div>

        <div class="dock-divider"></div>

        <div
          v-for="(item, rIdx) in rightItems"
          :key="item.id"
          class="dock-item"
          :style="getScaleStyle(pinnedLeft.length + rIdx, pinnedLeft.length)"
          @click="clickDockApp(item)"
        >
          <span class="dock-tooltip">{{ item.title }}</span>
          <div class="dock-icon-inner">
            <div v-html="item.iconHtml" style="width:100%;height:100%;"></div>
            <span v-if="item.badge" class="icon-badge">{{ item.badge }}</span>
          </div>
          <span v-if="isRunning(item.appId)" class="dock-running-dot"></span>
        </div>

        <div
          class="dock-item"
          :style="getScaleStyle(pinnedLeft.length + rightItems.length, pinnedLeft.length)"
          @click="openTrash"
          @dragover.prevent
          @drop="onTrashDrop"
        >
          <span class="dock-tooltip">废纸篓 ({{ state.trash.length }})</span>
          <div class="dock-icon-inner" style="width:58px;height:58px;">
            <div v-html="trashIconHtml" style="width:100%;height:100%;"></div>
          </div>
        </div>
      </div>
    </div>
  `
};
