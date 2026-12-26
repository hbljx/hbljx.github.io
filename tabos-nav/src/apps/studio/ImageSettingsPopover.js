import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from '../../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../../components/MacSymbol.js';
import {
  IMAGE_QUALITY_OPTIONS,
  IMAGE_SCALE_OPTIONS,
  IMAGE_RATIO_OPTIONS,
  IMAGE_COUNT_OPTIONS,
  alignDimension,
  computeMediaSize,
  defaultImageSettings,
  imageSettingsSummary,
  inferMediaRatio,
  inferMediaScale,
  normalizeImageCount,
  parseAspectRatio,
  parsePixelSize
} from './imageSettings.js';

function aspectBoxStyle(width, height) {
  if (!width || !height) return {};
  const ratio = width / height;
  const w = ratio >= 1 ? 20 : Math.max(9, +(20 * ratio).toFixed(1));
  const h = ratio >= 1 ? Math.max(9, +(20 / ratio).toFixed(1)) : 20;
  return { width: `${w}px`, height: `${h}px` };
}

export const ImageSettingsPopover = {
  name: 'ImageSettingsPopover',
  components: { MacSymbol },
  props: {
    settings: { type: Object, required: true },
    disabled: Boolean
  },
  setup(props) {
    const open = ref(false);
    const triggerRef = ref(null);
    const panelRef = ref(null);
    const hostEl = ref(null);
    const panelStyle = ref({});
    const wide = ref(false);
    const draftW = ref('');
    const draftH = ref('');

    const activeSize = computed(() => props.settings.size || 'auto');
    const quality = computed(() => props.settings.quality || 'auto');
    const count = computed(() => String(normalizeImageCount(props.settings.count)));
    const transparent = computed(() => props.settings.background === 'transparent');
    const snapTo16 = computed(() => props.settings.snapTo16 !== false);
    const selectedScale = computed(() => inferMediaScale(activeSize.value, props.settings.imageScale));
    const selectedRatio = computed(() => inferMediaRatio(activeSize.value));
    const pixels = computed(() => parsePixelSize(activeSize.value));
    const customRatio = computed(() => !IMAGE_RATIO_OPTIONS.some(item => item.value === selectedRatio.value));
    const canSwap = computed(() => !['1:1', 'auto'].includes(selectedRatio.value));
    const compactSummary = computed(() => {
      const ratio = selectedRatio.value === 'auto' ? '自动' : customRatio.value ? '自定' : selectedRatio.value;
      return `${ratio} · ${count.value} 张`;
    });
    const summary = computed(() => imageSettingsSummary(props.settings));

    function syncDrafts() {
      draftW.value = pixels.value?.width ?? '';
      draftH.value = pixels.value?.height ?? '';
    }

    watch(activeSize, syncDrafts, { immediate: true });

    function updatePosition() {
      const btn = triggerRef.value;
      const host = hostEl.value || btn?.closest('.studio-app');
      if (!btn || !host) return;
      hostEl.value = host;
      const hostRect = host.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      const hostW = host.offsetWidth || hostRect.width;
      const hostH = host.offsetHeight || hostRect.height;
      const scaleX = (hostRect.width / (hostW || 1)) || 1;
      const scaleY = (hostRect.height / (hostH || 1)) || 1;
      const btnRight = (btnRect.right - hostRect.left) / scaleX;
      const btnTop = (btnRect.top - hostRect.top) / scaleY;
      const margin = 10;
      // Short windows use the whole available height and, where possible,
      // two columns. Never position the close button above the window.
      wide.value = hostW >= 720 && btnTop < 465;
      const width = Math.min(wide.value ? 750 : 408, hostW - margin * 2);
      const left = Math.max(margin, Math.min(hostW - width - margin, btnRight - width));
      const anchored = btnTop >= (wide.value ? 330 : 425);
      const bottom = anchored ? Math.max(margin, hostH - btnTop + 8) : margin;
      const maxHeight = hostH - bottom - margin;
      panelStyle.value = {
        left: `${Math.round(left)}px`,
        bottom: `${Math.round(bottom)}px`,
        width: `${Math.round(width)}px`,
        maxHeight: `${Math.round(maxHeight)}px`
      };
    }

    onMounted(() => {
      hostEl.value = triggerRef.value?.closest('.studio-app') || null;
    });

    function onOutsidePointer(event) {
      if (!open.value) return;
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (triggerRef.value?.contains(target) || panelRef.value?.contains(target)) return;
      if (document.activeElement instanceof HTMLElement && panelRef.value?.contains(document.activeElement)) {
        document.activeElement.blur();
      }
      open.value = false;
    }

    let resizeObserver = null;
    watch(open, async isOpen => {
      if (isOpen) {
        updatePosition();
        await nextTick();
        if (!panelRef.value) return;
        updatePosition();
        panelRef.value.focus({ preventScroll: true });
        window.addEventListener('resize', updatePosition);
        window.addEventListener('scroll', updatePosition, true);
        window.addEventListener('pointerdown', onOutsidePointer, true);
        if (typeof ResizeObserver !== 'undefined' && hostEl.value) {
          resizeObserver = new ResizeObserver(updatePosition);
          resizeObserver.observe(hostEl.value);
          resizeObserver.observe(triggerRef.value.parentElement);
        }
      } else {
        cleanupListeners();
      }
    });

    function cleanupListeners() {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('pointerdown', onOutsidePointer, true);
      resizeObserver?.disconnect();
      resizeObserver = null;
    }

    onBeforeUnmount(cleanupListeners);

    function toggle() {
      if (props.disabled) return;
      if (!open.value) updatePosition();
      open.value = !open.value;
    }

    function closePanel() {
      open.value = false;
      triggerRef.value?.focus({ preventScroll: true });
    }

    function resetSettings() {
      Object.assign(props.settings, defaultImageSettings());
    }

    function applySize(scale, ratio) {
      props.settings.imageScale = scale;
      props.settings.size = computeMediaSize(scale, ratio);
    }

    function selectQuality(val) {
      props.settings.quality = val;
    }

    function selectScale(scale) {
      applySize(scale, selectedRatio.value);
    }

    function selectRatio(ratio) {
      applySize(selectedScale.value, ratio);
    }

    function selectCount(val) {
      props.settings.count = val;
    }

    function setTransparent(enabled) {
      props.settings.background = enabled ? 'transparent' : '';
    }

    function setPixels(width, height) {
      const w = alignDimension(width, snapTo16.value);
      const h = alignDimension(height, snapTo16.value);
      if (Number.isSafeInteger(w) && Number.isSafeInteger(h)) {
        props.settings.size = `${w}x${h}`;
        props.settings.imageScale = inferMediaScale(props.settings.size);
      }
      syncDrafts();
    }

    function setSnap(enabled) {
      props.settings.snapTo16 = enabled;
      if (enabled && pixels.value) setPixels(pixels.value.width, pixels.value.height);
    }

    function swapDimensions() {
      if (!canSwap.value) return;
      if (pixels.value) setPixels(pixels.value.height, pixels.value.width);
      else selectRatio(selectedRatio.value.split(':').reverse().join(':'));
    }

    function commitDimension(axis) {
      const parsed = Math.floor(Number(axis === 'width' ? draftW.value : draftH.value));
      if (!Number.isSafeInteger(parsed) || parsed <= 0) return syncDrafts();
      const next = alignDimension(parsed, snapTo16.value);
      // With automatic dimensions the first edit establishes the other side.
      // Once both are explicit the user can edit each side independently.
      const ratio = parseAspectRatio(selectedRatio.value);
      const aspect = ratio ? ratio.width / ratio.height : 1;
      if (axis === 'width') setPixels(next, pixels.value?.height ?? Math.round(next / aspect));
      else setPixels(pixels.value?.width ?? Math.round(next * aspect), next);
    }

    return {
      open, triggerRef, panelRef, hostEl, panelStyle, wide, draftW, draftH,
      quality, count, transparent, snapTo16, selectedScale, selectedRatio, customRatio, compactSummary, summary,
      IMAGE_QUALITY_OPTIONS, IMAGE_SCALE_OPTIONS, IMAGE_RATIO_OPTIONS, IMAGE_COUNT_OPTIONS,
      aspectBoxStyle, toggle, selectQuality, selectScale, selectRatio, selectCount,
      setTransparent, setSnap, commitDimension, canSwap, swapDimensions, closePanel, resetSettings
    };
  },
  template: `
    <button ref="triggerRef" type="button" class="studio-image-trigger"
      aria-label="图像设置" aria-haspopup="dialog" :aria-expanded="open" :disabled="disabled"
      :title="'图像设置 · ' + summary" :aria-description="summary" @click="toggle">
      <MacSymbol name="options" :size="16" />
      <strong>图像设置</strong>
      <span class="studio-truncate img-summary">{{ summary }}</span>
      <span class="img-compact-summary">{{ compactSummary }}</span>
    </button>
    <Teleport v-if="open && hostEl" :to="hostEl">
      <div ref="panelRef" class="studio-image-popover" role="dialog" aria-label="图像设置"
        :style="panelStyle" :class="{ 'is-wide': wide }" tabindex="-1"
        @pointerdown.stop @keydown.esc.stop.prevent="closePanel">
        <div class="img-panel-head">
          <strong>图像设置</strong>
          <button type="button" class="img-reset" @click="resetSettings">恢复默认</button>
          <button type="button" class="icon-btn" title="关闭图像设置" aria-label="关闭图像设置" @click="closePanel">
            <MacSymbol name="close" :size="14" />
          </button>
        </div>

        <div class="img-panel-options">
          <div class="img-panel-column">
            <section class="img-setting-group" aria-labelledby="img-lbl-quality">
              <div id="img-lbl-quality" class="img-setting-title">质量</div>
              <div class="img-opt-grid cols-6" role="group" aria-label="质量">
                <button v-for="item in IMAGE_QUALITY_OPTIONS" :key="item.value" type="button"
                  class="img-opt-pill" :class="{ active: quality === item.value }"
                  :aria-pressed="quality === item.value" @click="selectQuality(item.value)">
                  {{ item.label }}
                </button>
              </div>
            </section>

            <section class="img-setting-group" aria-labelledby="img-lbl-size">
              <div class="img-setting-row">
                <div id="img-lbl-size" class="img-setting-title">尺寸</div>
                <div class="img-snap-toggle" title="输入完成后自动向上补成 16 的倍数">
                  <span>16 倍数对齐</span>
                  <button type="button" role="switch" class="img-param-switch"
                    aria-label="16 倍数对齐" :aria-checked="snapTo16"
                    :class="{ checked: snapTo16 }" @click="setSnap(!snapTo16)"
                    @keydown.left.prevent="setSnap(false)" @keydown.right.prevent="setSnap(true)">
                    <i></i>
                  </button>
                </div>
              </div>
              <div class="img-dim-row">
                <label class="img-dim-field">
                  <span>W</span>
                  <input type="number" min="1" inputmode="numeric" aria-label="宽度 W"
                    placeholder="自动" v-model="draftW"
                    @blur="commitDimension('width')"
                    @keydown.enter.prevent="$event.target.blur()" />
                </label>
                <button type="button" class="img-dim-swap" :disabled="!canSwap" title="交换宽高"
                  aria-label="交换宽高" @click="swapDimensions">
                  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"
                    fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M8 3 4 7l4 4M4 7h16m-4 14 4-4-4-4m4 4H4" />
                  </svg>
                </button>
                <label class="img-dim-field">
                  <span>H</span>
                  <input type="number" min="1" inputmode="numeric" aria-label="高度 H"
                    placeholder="自动" v-model="draftH"
                    @blur="commitDimension('height')"
                    @keydown.enter.prevent="$event.target.blur()" />
                </label>
              </div>
            </section>

            <section class="img-setting-group" aria-labelledby="img-lbl-scale">
              <div id="img-lbl-scale" class="img-setting-title">分辨率</div>
              <div class="img-opt-grid cols-4" role="group" aria-label="分辨率">
                <button v-for="item in IMAGE_SCALE_OPTIONS" :key="item.value" type="button"
                  class="img-opt-pill" :class="{ active: selectedScale === item.value }"
                  :aria-pressed="selectedScale === item.value" @click="selectScale(item.value)">
                  {{ item.label }}
                </button>
              </div>
            </section>
          </div>
          <div class="img-panel-column">
            <section class="img-setting-group" aria-labelledby="img-lbl-ratio">
              <div class="img-setting-row">
                <div id="img-lbl-ratio" class="img-setting-title">宽高比</div>
                <span v-if="customRatio" class="img-custom-ratio">自定 · {{ selectedRatio }}</span>
              </div>
              <div class="img-opt-grid cols-5" role="group" aria-label="宽高比">
                <button v-for="item in IMAGE_RATIO_OPTIONS" :key="item.value" type="button"
                  class="img-ratio-tile" :class="{ active: selectedRatio === item.value }"
                  :aria-pressed="selectedRatio === item.value" @click="selectRatio(item.value)">
                  <span class="img-aspect-icon" :class="{ 'is-auto': item.value === 'auto' }" aria-hidden="true">
                    <i :style="aspectBoxStyle(item.width, item.height)"></i>
                  </span>
                  <span>{{ item.label }}</span>
                </button>
              </div>
            </section>

            <div class="img-transparent-row">
              <div>
                <div class="img-setting-title">透明背景</div>
                <div class="img-transparent-hint" id="img-transparent-help">开启后生成无背景的透明图像（仅部分模型可用）</div>
              </div>
              <button type="button" role="switch" class="img-param-switch"
                aria-label="透明背景" aria-describedby="img-transparent-help" :aria-checked="transparent"
                :class="{ checked: transparent }" @click="setTransparent(!transparent)"
                @keydown.left.prevent="setTransparent(false)" @keydown.right.prevent="setTransparent(true)">
                <i></i>
              </button>
            </div>

            <section class="img-setting-group" aria-labelledby="img-lbl-count">
              <div id="img-lbl-count" class="img-setting-title">生成张数</div>
              <div class="img-opt-grid cols-6" role="group" aria-label="生成张数">
                <button v-for="item in IMAGE_COUNT_OPTIONS" :key="item.value" type="button"
                  class="img-opt-pill" :class="{ active: count === item.value }"
                  :aria-pressed="count === item.value" @click="selectCount(item.value)">
                  {{ item.label }}
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </Teleport>
  `
};
