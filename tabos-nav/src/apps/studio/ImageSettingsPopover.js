import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from '../../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../../components/MacSymbol.js';
import {
  DIMENSION_STEP,
  IMAGE_QUALITY_OPTIONS,
  IMAGE_SCALE_OPTIONS,
  IMAGE_RATIO_OPTIONS,
  IMAGE_COUNT_OPTIONS,
  alignDimension,
  computeMediaSize,
  imageSettingsSummary,
  inferMediaRatio,
  inferMediaScale,
  parseAspectRatio,
  parsePixelSize,
  readMediaDimensions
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
    const draftW = ref('');
    const draftH = ref('');

    const activeSize = computed(() => props.settings.size || 'auto');
    const quality = computed(() => props.settings.quality || 'auto');
    const count = computed(() => String(Math.max(1, Math.min(6, Math.floor(Math.abs(Number(props.settings.count)) || 1)))));
    const transparent = computed(() => props.settings.background === 'transparent');
    const snapTo16 = computed(() => props.settings.snapTo16 !== false);
    const selectedScale = computed(() => inferMediaScale(activeSize.value, props.settings.imageScale));
    const selectedRatio = computed(() => inferMediaRatio(activeSize.value));
    const hasExplicitPixels = computed(() => Boolean(parsePixelSize(activeSize.value)));
    const autoDimensions = computed(() => !hasExplicitPixels.value && selectedScale.value === 'auto');
    const dimensions = computed(() => readMediaDimensions(activeSize.value, selectedScale.value, selectedRatio.value));
    const summary = computed(() => imageSettingsSummary(props.settings));

    function syncDrafts() {
      if (selectedRatio.value === 'auto' || autoDimensions.value) {
        draftW.value = '';
        draftH.value = '';
      } else {
        draftW.value = dimensions.value.width ? String(dimensions.value.width) : '';
        draftH.value = dimensions.value.height ? String(dimensions.value.height) : '';
      }
    }

    watch([dimensions, selectedRatio, autoDimensions], syncDrafts, { immediate: true });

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
      const width = Math.min(396, Math.max(250, hostW - margin * 2));
      const left = Math.max(margin, Math.min(hostW - width - margin, btnRight - width));
      const bottom = Math.max(margin, hostH - btnTop + 8);
      const maxHeight = Math.max(210, btnTop - 8);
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
        updatePosition();
        window.addEventListener('resize', updatePosition);
        window.addEventListener('scroll', updatePosition, true);
        window.addEventListener('pointerdown', onOutsidePointer, true);
        if (typeof ResizeObserver !== 'undefined' && hostEl.value) {
          resizeObserver = new ResizeObserver(updatePosition);
          resizeObserver.observe(hostEl.value);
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

    function applySize(scale, ratio) {
      props.settings.imageScale = scale;
      props.settings.size = computeMediaSize(scale, ratio);
    }

    function selectQuality(val) {
      props.settings.quality = val;
    }

    function selectScale(scale) {
      if (scale === 'auto' && selectedScale.value === 'auto') return;
      const nextScale = scale === selectedScale.value ? 'auto' : scale;
      applySize(nextScale, selectedRatio.value);
    }

    function selectRatio(ratio) {
      applySize(selectedScale.value, ratio);
    }

    function selectCount(val) {
      props.settings.count = val;
    }

    function toggleTransparent() {
      props.settings.background = transparent.value ? '' : 'transparent';
    }

    function toggleSnap() {
      const nextSnap = !snapTo16.value;
      props.settings.snapTo16 = nextSnap;
      if (nextSnap) {
        const px = parsePixelSize(props.settings.size);
        if (px && (px.width % DIMENSION_STEP !== 0 || px.height % DIMENSION_STEP !== 0)) {
          const nextSize = `${alignDimension(px.width, true)}x${alignDimension(px.height, true)}`;
          props.settings.size = nextSize;
          props.settings.imageScale = inferMediaScale(nextSize);
        }
      }
    }

    function commitDimension(axis) {
      if (selectedRatio.value === 'auto') return;
      const raw = String(axis === 'width' ? draftW.value : draftH.value).trim();
      const parsed = Number(raw);
      if (!raw || !Number.isFinite(parsed) || parsed <= 0) {
        syncDrafts();
        return;
      }
      const next = Math.max(1, Math.floor(parsed));
      const parsedRatio = autoDimensions.value ? parseAspectRatio(selectedRatio.value) : null;
      const rawWidth = axis === 'width'
        ? next
        : parsedRatio
          ? Math.max(1, Math.round((next * parsedRatio.width) / parsedRatio.height))
          : (dimensions.value.width || 1024);
      const rawHeight = axis === 'height'
        ? next
        : parsedRatio
          ? Math.max(1, Math.round((next * parsedRatio.height) / parsedRatio.width))
          : (dimensions.value.height || 1024);
      const alignedW = alignDimension(rawWidth, snapTo16.value);
      const alignedH = alignDimension(rawHeight, snapTo16.value);
      const nextSize = `${alignedW}x${alignedH}`;
      props.settings.size = nextSize;
      props.settings.imageScale = inferMediaScale(nextSize);
      syncDrafts();
    }

    return {
      open, triggerRef, panelRef, hostEl, panelStyle, draftW, draftH,
      quality, count, transparent, snapTo16, selectedScale, selectedRatio, autoDimensions, summary,
      IMAGE_QUALITY_OPTIONS, IMAGE_SCALE_OPTIONS, IMAGE_RATIO_OPTIONS, IMAGE_COUNT_OPTIONS,
      aspectBoxStyle, toggle, selectQuality, selectScale, selectRatio, selectCount,
      toggleTransparent, toggleSnap, commitDimension
    };
  },
  template: `
    <button ref="triggerRef" type="button" class="studio-image-trigger"
      aria-label="图像设置" aria-haspopup="dialog" :aria-expanded="open" :disabled="disabled"
      @click="toggle">
      <MacSymbol name="options" :size="15" />
      <span class="studio-truncate">{{ summary }}</span>
    </button>
    <Teleport v-if="open && hostEl" :to="hostEl">
      <div ref="panelRef" class="studio-image-popover" role="dialog" aria-label="图像设置"
        :style="panelStyle" @pointerdown.stop @keydown.esc.stop.prevent="open = false">
        <div class="img-panel-head">
          <strong>图像设置</strong>
          <button type="button" class="icon-btn" title="关闭图像设置" aria-label="关闭图像设置" @click="open = false">
            <MacSymbol name="close" :size="14" />
          </button>
        </div>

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
                :class="{ checked: snapTo16 }" @click="toggleSnap">
                <i></i>
              </button>
            </div>
          </div>
          <div class="img-dim-row">
            <label class="img-dim-field" :class="{ disabled: selectedRatio === 'auto' }">
              <span>W</span>
              <input type="number" min="1" inputmode="numeric" aria-label="宽度 W"
                :disabled="selectedRatio === 'auto'"
                :placeholder="selectedRatio === 'auto' || autoDimensions ? '自动' : ''"
                v-model="draftW"
                @blur="commitDimension('width')"
                @keydown.enter.prevent="$event.target.blur()" />
            </label>
            <svg class="img-dim-swap" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"
              fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <path d="M8 3 4 7l4 4M4 7h16m-4 14 4-4-4-4m4 4H4" />
            </svg>
            <label class="img-dim-field" :class="{ disabled: selectedRatio === 'auto' }">
              <span>H</span>
              <input type="number" min="1" inputmode="numeric" aria-label="高度 H"
                :disabled="selectedRatio === 'auto'"
                :placeholder="selectedRatio === 'auto' || autoDimensions ? '自动' : ''"
                v-model="draftH"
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

        <section class="img-setting-group" aria-labelledby="img-lbl-ratio">
          <div id="img-lbl-ratio" class="img-setting-title">宽高比</div>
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
          <div class="img-setting-title">透明背景</div>
          <span class="img-transparent-hint">开启后生成无背景的透明图像（仅部分模型可用）</span>
          <button type="button" role="switch" class="img-param-switch"
            aria-label="透明背景" :aria-checked="transparent"
            :class="{ checked: transparent }" @click="toggleTransparent">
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
    </Teleport>
  `
};
