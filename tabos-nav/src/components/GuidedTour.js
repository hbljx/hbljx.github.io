import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from '../../vendor/vue.esm-browser.prod.js';
import { state, notify } from '../store/state.js';
import { showHome, setDesktopMode, restoreDesktopMode } from './HeroClockSearch.js';
import { MacSymbol } from './MacSymbol.js';

export const GuidedTour = {
  components: { MacSymbol },
  setup() {
    const stepIndex = ref(0);
    const waitingDialogDone = ref(false);
    const layerRef = ref(null);
    const cardRef = ref(null);
    const spot = ref({ x: 0, y: 0, w: 0, h: 0, r: 16, visible: false });
    const cardPos = ref({ left: '16px', top: '80px', placement: 'bottom', arrowOffset: '50%' });

    const modifier = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

    const steps = computed(() => [
      {
        id: 'toggle-home',
        title: '切换「完整桌面」与「常用网站」',
        hint: '点击高亮的首页切换按钮',
        desc: '当前是包含小组件与系统应用的「完整桌面」。点击高亮按钮，即可一键切换到专注网址分类导航的面板视图。',
        selector: () => state.settings.classicHome
          ? '.nav-toolbar .mobile-desktop-toggle'
          : (state.isMobile ? '.nav-toolbar .mobile-desktop-toggle' : '.workspace-tabs .desktop-toggle, .nav-toolbar .mobile-desktop-toggle'),
        radius: 999,
        prepare: () => {
          closeBlockingDialogs();
          showHome(true);
        },
        runFallback: () => {
          showHome(false);
        }
      },
      {
        id: 'workspaces',
        title: '按场景切换分类工作区',
        hint: '点击任一分类（如「办公」或「设计」）',
        desc: '上下滚动、左右滑动或点按工作区名称都能切换分类。默认使用玻璃面板，可在「显示与网格」的「子页面布局」中选择「与首页同宽」。',
        selector: () => '.workspace-tabs nav',
        radius: state.isMobile ? 36 : 16,
        prepare: () => {
          closeBlockingDialogs();
          if (state.settings.classicHome) showHome(false);
        },
        isValidTargetClick: (target, el) => {
          const btn = target.closest('button');
          return !!btn && el.contains(btn);
        },
        runFallback: () => {
          restoreDesktopMode();
          state.currentPageId = 'office';
        }
      },
      {
        id: 'view-mode',
        title: '切换图标视图与列表视图',
        hint: '点击高亮按钮体验视图切换',
        desc: '「图标视图」紧凑直观，「列表视图」则能同时展示网站域名详情。点击该按钮可在两种排版间自由切换。',
        selector: () => '.toolbar-actions button[aria-label*="视图"]',
        radius: 999,
        prepare: () => {
          closeBlockingDialogs();
          if (state.settings.classicHome) showHome(false);
        },
        advanceDelay: 280,
        runFallback: () => {
          setDesktopMode(state.settings.desktopMode === 'tabs' ? 'desktop' : 'tabs');
        }
      },
      {
        id: 'search',
        title: '全局秒搜应用、书签与网页',
        hint: '点击顶部搜索框激活搜索',
        desc: `按 ${modifier} + K 搜索应用与收藏网址。点击搜索栏左侧的图标，可切换必应、百度或谷歌，并设置联网联想。`,
        selector: () => '.nav-toolbar .hero-search-pill',
        radius: 26,
        prepare: () => {
          closeBlockingDialogs();
          if (state.settings.desktopMode === 'tabs') setDesktopMode('desktop');
        },
        advanceOnFocus: true,
        runFallback: () => {
          document.getElementById('tabos-hero-search-input')?.focus();
        }
      },
      {
        id: 'add-bookmark',
        title: '添加自定义网址书签',
        hint: '点击「＋」打开添加书签面板',
        desc: '点击右上角「＋」（或在桌面空白处右键）可将任意网站收入当前工作区。系统会优先自动抓取网站自带图标，其次智能联网匹配高清图标！',
        dialogHint: '已打开「添加书签」面板！你可以直接试着添加一个网站，或点「下一步」继续引导。',
        selector: () => '.toolbar-actions button[aria-label="添加书签"]',
        radius: 999,
        opensDialog: true,
        prepare: () => {
          closeBlockingDialogs();
          document.getElementById('tabos-hero-search-input')?.blur();
        },
        runFallback: () => {
          closeBlockingDialogs();
        }
      },
      {
        id: 'customize-home',
        title: '编辑常用网站与管理图标',
        hint: '点击「编辑」定制首页常用网站',
        desc: '在首页点击「编辑」可自由勾选高频网站；点击小组件旁「自定」可开关桌面组件。右键或长按任意图标还可拖拽排序、跨区移动或移入废纸篓。',
        dialogHint: '已打开「编辑常用网站」列表！勾选你常逛的网站，完成后点「下一步」进入最后一步。',
        selector: () => '.favorites .text-action',
        radius: 12,
        opensDialog: true,
        prepare: () => {
          closeBlockingDialogs();
          showHome(false);
          setDesktopMode('desktop');
          nextTick(() => {
            document.querySelector('.desktop-workspace .workspace-page')?.scrollTo({ top: 0 });
          });
        },
        runFallback: () => {
          closeBlockingDialogs();
        }
      },
      {
        id: 'personalize',
        title: state.isMobile ? '控制中心与多风格切换' : '程序坞、液态玻璃设置与多风格',
        hint: state.isMobile ? '点击右上角控制中心或点「完成引导」' : '点击底部「设置」或点「完成引导」',
        desc: state.isMobile
          ? '点击右上角「控制中心」可快速切换深色外观、夜览护眼与音乐播放，还能一键切换到像素风格、商务风格或进入 3D 像素家园！'
          : '底部程序坞常驻核心应用（支持把网址拖入固定）。点击「设置」可精细调节液态玻璃折射率与壁纸；左上角苹果菜单还可切换像素/商务风格或进入 3D 世界！',
        selector: () => (!state.isMobile && state.settings.showDock)
          ? '[data-dock-app="settings"]'
          : (state.isMobile ? '.menubar-control-center' : '.classic-grid [data-item-id="a-settings"] .app-icon-box'),
        radius: state.isMobile ? 999 : 16,
        isLast: true,
        prepare: () => {
          closeBlockingDialogs();
          showHome(true);
          setDesktopMode('desktop');
          if (!state.isMobile && !state.settings.showDock) nextTick(() => { state.homePane = 'apps'; });
        },
        runFallback: () => {}
      }
    ]);

    const currentStep = computed(() => steps.value[stepIndex.value] || steps.value[0]);

    function closeBlockingDialogs() {
      waitingDialogDone.value = false;
      state.addBookmarkModal.visible = false;
      state.displayGridModal = false;
      state.activeFolder = null;
      state.activeTopMenu = null;
      state.showControlCenter = false;
      state.contextMenu.visible = false;
      state.islandMode = 'collapsed';
      const openModal = document.querySelector('dialog.mac-dialog[open]');
      if (openModal) {
        openModal.dispatchEvent(new Event('cancel', { cancelable: true }));
      }
    }

    function promoteTopLayer() {
      const el = layerRef.value;
      if (!el || typeof el.showPopover !== 'function') return;
      try {
        if (el.matches(':popover-open')) el.hidePopover();
        el.showPopover();
      } catch {}
    }

    let rafId = 0;
    let pollTimer = 0;

    function resolveTargetEl() {
      const sel = currentStep.value?.selector?.();
      if (!sel) return null;
      const candidates = document.querySelectorAll(sel);
      for (const el of candidates) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) return el;
      }
      return null;
    }

    function measure() {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const cardEl = cardRef.value;
        const cw = cardEl?.offsetWidth || Math.min(348, vw - 24);
        const ch = cardEl?.offsetHeight || 210;

        if (waitingDialogDone.value) {
          spot.value = { x: 0, y: 0, w: 0, h: 0, r: 16, visible: false };
          cardPos.value = {
            left: Math.max(12, Math.round((vw - cw) / 2)) + 'px',
            top: Math.max(12, vh - ch - (state.isMobile ? 18 : 24)) + 'px',
            placement: 'floating',
            arrowOffset: '50%'
          };
          return;
        }

        const el = resolveTargetEl();
        if (!el) {
          spot.value = { x: 0, y: 0, w: 0, h: 0, r: 16, visible: false };
          cardPos.value = {
            left: Math.max(12, Math.round((vw - cw) / 2)) + 'px',
            top: Math.max(48, Math.round((vh - ch) / 2)) + 'px',
            placement: 'floating',
            arrowOffset: '50%'
          };
          return;
        }

        const rect = el.getBoundingClientRect();
        const pad = 6;
        const sx = Math.max(2, Math.round(rect.left - pad));
        const sy = Math.max(2, Math.round(rect.top - pad));
        const sw = Math.min(vw - sx - 2, Math.round(rect.width + pad * 2));
        const sh = Math.min(vh - sy - 2, Math.round(rect.height + pad * 2));
        spot.value = {
          x: sx,
          y: sy,
          w: sw,
          h: sh,
          r: currentStep.value.radius || 16,
          visible: true
        };

        const gap = 14;
        const spaceBottom = vh - (sy + sh);
        const spaceTop = sy;
        const spaceRight = vw - (sx + sw);
        const spaceLeft = sx;

        let placement = 'bottom';
        let left = sx + sw / 2 - cw / 2;
        let top = sy + sh + gap;

        if (spaceBottom >= ch + gap + 10) {
          placement = 'bottom';
          top = sy + sh + gap;
        } else if (spaceTop >= ch + gap + 10) {
          placement = 'top';
          top = sy - ch - gap;
        } else if (!state.isMobile && spaceRight >= cw + gap + 10) {
          placement = 'right';
          left = sx + sw + gap;
          top = sy + sh / 2 - ch / 2;
        } else if (!state.isMobile && spaceLeft >= cw + gap + 10) {
          placement = 'left';
          left = sx - cw - gap;
          top = sy + sh / 2 - ch / 2;
        } else if (spaceTop > spaceBottom) {
          placement = 'top';
          top = Math.max(12, sy - ch - gap);
        } else {
          placement = 'bottom';
          top = Math.min(vh - ch - 12, sy + sh + gap);
        }

        const clampedLeft = Math.max(12, Math.min(vw - cw - 12, Math.round(left)));
        const clampedTop = Math.max(12, Math.min(vh - ch - 12, Math.round(top)));
        const targetCenterX = sx + sw / 2;
        const targetCenterY = sy + sh / 2;
        const arrowOffset = (placement === 'top' || placement === 'bottom')
          ? Math.max(22, Math.min(cw - 22, Math.round(targetCenterX - clampedLeft))) + 'px'
          : Math.max(22, Math.min(ch - 22, Math.round(targetCenterY - clampedTop))) + 'px';

        cardPos.value = {
          left: clampedLeft + 'px',
          top: clampedTop + 'px',
          placement,
          arrowOffset
        };
      });
    }

    async function applyStep(idx) {
      clearTimeout(advanceTimer);
      stepIndex.value = idx;
      const step = steps.value[idx];
      step?.prepare?.();
      await nextTick();
      const el = resolveTargetEl();
      el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      promoteTopLayer();
      measure();
      clearTimeout(pollTimer);
      pollTimer = setTimeout(measure, 180);
    }

    function goPrev() {
      if (stepIndex.value > 0) {
        applyStep(stepIndex.value - 1);
      }
    }

    function goNext(fromTargetClick = false) {
      const step = currentStep.value;
      if (!fromTargetClick) {
        step?.runFallback?.();
      }
      if (stepIndex.value >= steps.value.length - 1) {
        finishTour(true);
        return;
      }
      applyStep(stepIndex.value + 1);
    }

    function jumpStep(idx) {
      if (idx >= 0 && idx < steps.value.length && idx !== stepIndex.value) {
        applyStep(idx);
      }
    }

    function finishTour(completed = false) {
      clearTimeout(advanceTimer);
      clearTimeout(pollTimer);
      cancelAnimationFrame(rafId);
      state.showOobeGuide = false;
      if (completed) {
        notify('桌面交互引导已完成', '随时可在「帮助」或「设置」中重新开启引导', 'success');
      }
    }

    let advanceTimer = 0;

    function onDocumentClickCapture(e) {
      if (!state.showOobeGuide) return;
      if (cardRef.value?.contains(e.target)) return;
      if (waitingDialogDone.value) return;
      const step = currentStep.value;
      const el = resolveTargetEl();
      if (!el || !el.contains(e.target)) return;
      if (step.isValidTargetClick && !step.isValidTargetClick(e.target, el)) return;

      clearTimeout(advanceTimer);
      if (step.isLast) {
        advanceTimer = setTimeout(() => finishTour(true), 120);
        return;
      }
      if (step.opensDialog) {
        advanceTimer = setTimeout(() => {
          waitingDialogDone.value = true;
          promoteTopLayer();
          measure();
        }, 90);
        return;
      }
      advanceTimer = setTimeout(() => {
        goNext(true);
      }, step.advanceDelay || 140);
    }

    function onDocumentFocusIn(e) {
      if (!state.showOobeGuide || waitingDialogDone.value) return;
      const step = currentStep.value;
      if (!step?.advanceOnFocus) return;
      const el = resolveTargetEl();
      if (el && el.contains(e.target)) {
        clearTimeout(advanceTimer);
        advanceTimer = setTimeout(() => goNext(true), 220);
      }
    }

    function onKeydown(e) {
      if (!state.showOobeGuide) return;
      if (e.key === 'Escape' && !waitingDialogDone.value) {
        e.preventDefault();
        e.stopPropagation();
        finishTour(false);
      } else if (e.key === 'ArrowRight' && !e.target.closest?.('input, textarea')) {
        e.preventDefault();
        goNext(false);
      } else if (e.key === 'ArrowLeft' && !e.target.closest?.('input, textarea')) {
        e.preventDefault();
        goPrev();
      }
    }

    // If user closes an opened dialog during an opensDialog step, advance smoothly!
    watch(
      () => [state.addBookmarkModal.visible, !!document.querySelector('dialog.nav-editor[open]')],
      ([bmOpen]) => {
        if (waitingDialogDone.value && !bmOpen && !document.querySelector('dialog.mac-dialog[open]')) {
          waitingDialogDone.value = false;
          goNext(true);
        }
      }
    );

    const shields = computed(() => {
      const { x, y, w, h, visible } = spot.value;
      if (!visible) return [];
      return [
        { key: 'top', style: { left: '0px', top: '0px', right: '0px', height: y + 'px' } },
        { key: 'bottom', style: { left: '0px', top: (y + h) + 'px', right: '0px', bottom: '0px' } },
        { key: 'left', style: { left: '0px', top: y + 'px', width: x + 'px', height: h + 'px' } },
        { key: 'right', style: { left: (x + w) + 'px', top: y + 'px', right: '0px', height: h + 'px' } }
      ];
    });

    onMounted(async () => {
      // Minimize open windows so desktop targets are visible & interactive on both Mac & iOS layouts.
      for (const win of state.windows) {
        clearTimeout(win.minimizeTimer);
        win.minimized = true;
        win.minimizing = false;
      }
      state.editJiggleMode = false;
      restoreDesktopMode();

      document.addEventListener('click', onDocumentClickCapture, true);
      document.addEventListener('focusin', onDocumentFocusIn, true);
      window.addEventListener('keydown', onKeydown, true);
      window.addEventListener('resize', measure);
      window.addEventListener('scroll', measure, true);

      await applyStep(0);
    });

    onBeforeUnmount(() => {
      clearTimeout(advanceTimer);
      clearTimeout(pollTimer);
      cancelAnimationFrame(rafId);
      document.removeEventListener('click', onDocumentClickCapture, true);
      document.removeEventListener('focusin', onDocumentFocusIn, true);
      window.removeEventListener('keydown', onKeydown, true);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      try {
        if (layerRef.value?.matches?.(':popover-open')) layerRef.value.hidePopover();
      } catch {}
    });

    return {
      steps,
      stepIndex,
      currentStep,
      waitingDialogDone,
      layerRef,
      cardRef,
      spot,
      shields,
      cardPos,
      goPrev,
      goNext,
      jumpStep,
      finishTour
    };
  },
  template: `
    <Teleport to="body">
      <div
        ref="layerRef"
        popover="manual"
        class="guided-tour-layer"
        role="dialog"
        aria-label="桌面交互引导"
        @click.stop
      >
        <!-- 4 click-blocking backdrop shields leaving the exact target area directly clickable -->
        <template v-if="!waitingDialogDone && spot.visible">
          <div
            v-for="s in shields"
            :key="s.key"
            class="tour-backdrop-shield"
            :style="s.style"
            @click.stop.prevent
          ></div>
          <div
            class="tour-spotlight-ring"
            :style="{
              left: spot.x + 'px',
              top: spot.y + 'px',
              width: spot.w + 'px',
              height: spot.h + 'px',
              borderRadius: spot.r + 'px'
            }"
            aria-hidden="true"
          >
            <span class="tour-click-beacon">
              <span class="tour-beacon-pulse"></span>
              <span class="tour-beacon-dot"></span>
            </span>
          </div>
        </template>

        <!-- Floating Liquid Glass Step-by-Step Coachmark Card -->
        <section
          ref="cardRef"
          class="tour-coachmark liquid-glass"
          :data-placement="cardPos.placement"
          :style="{
            left: cardPos.left,
            top: cardPos.top,
            '--tour-arrow-offset': cardPos.arrowOffset
          }"
        >
          <span v-if="cardPos.placement !== 'floating'" class="tour-arrow" aria-hidden="true"></span>

          <header class="tour-header">
            <span class="tour-step-badge">步骤 {{ stepIndex + 1 }} / {{ steps.length }}</span>
            <button type="button" class="tour-skip-btn" title="退出引导 (Esc)" aria-label="退出引导" @click="finishTour(false)">
              跳过 <MacSymbol name="close" :size="13" />
            </button>
          </header>

          <h3 class="tour-title">{{ currentStep.title }}</h3>
          <p class="tour-desc">{{ waitingDialogDone && currentStep.dialogHint ? currentStep.dialogHint : currentStep.desc }}</p>

          <div class="tour-action-tip">
            <span class="tour-finger-icon" aria-hidden="true">👆</span>
            <span>{{ waitingDialogDone ? '体验完毕后点击「下一步」继续' : currentStep.hint }}</span>
          </div>

          <footer class="tour-footer">
            <div class="tour-dots" role="tablist" aria-label="引导步骤">
              <button
                v-for="(s, idx) in steps"
                :key="s.id"
                type="button"
                role="tab"
                class="tour-dot"
                :class="{ active: idx === stepIndex, done: idx < stepIndex }"
                :aria-selected="idx === stepIndex"
                :aria-label="'第 ' + (idx + 1) + ' 步：' + s.title"
                @click="jumpStep(idx)"
              ></button>
            </div>
            <div class="tour-nav-btns">
              <button
                v-if="stepIndex > 0"
                type="button"
                class="apple-btn secondary tour-btn"
                @click="goPrev"
              >上一步</button>
              <button
                type="button"
                class="apple-btn tour-btn"
                @click="goNext(false)"
              >{{ currentStep.isLast ? '完成引导' : '下一步' }}</button>
            </div>
          </footer>
        </section>
      </div>
    </Teleport>
  `
};
