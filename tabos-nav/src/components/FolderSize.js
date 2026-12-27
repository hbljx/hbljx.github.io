// Keep custom grids bounded while preserving the requested size on smaller screens.
const maxSize = 20;
export const standardSizes = [[1, 1], [3, 2], [2, 1], [4, 2], [2, 2], [1, 2]];
export const folderSizes = [[1, 1], [1, 2], [2, 1], [2, 2], [3, 1], [3, 2], [3, 3], [4, 2]];

export function parseFolderSize(value) {
  if (typeof value !== 'string' || !/^[1-9]\d?x[1-9]\d?$/.test(value)) return null;
  const [w, h] = value.split('x').map(Number);
  return w <= maxSize && h <= maxSize ? [w, h] : null;
}

export function folderDimensions(item) {
  return parseFolderSize(item.w + 'x' + item.h) || parseFolderSize(item.folderStyle) || [1, 1];
}

// Auto-fill directories can have a different number of columns in each layout.
// Ignore zero-width implicit tracks while a wide folder is being resized.
let directoryColumns;
export const folderGrid = {
  mounted(el) {
    directoryColumns ??= new ResizeObserver(entries => {
      for (const { target } of entries) {
        const tracks = getComputedStyle(target).gridTemplateColumns.split(' ');
        const columns = tracks.filter(track => parseFloat(track) > 0).length;
        target.style.setProperty('--folder-limit', Math.max(1, columns));
      }
    });
    directoryColumns.observe(el);
  },
  unmounted(el) { directoryColumns.unobserve(el); }
};

export const FolderSize = {
  props: { modelValue: String, custom: Boolean },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    function edit(index, value) {
      const dimensions = props.modelValue.split('x');
      dimensions[index] = value;
      emit('update:modelValue', dimensions.join('x'));
    }
    return { folderSizes, standardSizes, maxSize, edit, parseFolderSize };
  },
  template: `
    <fieldset class="folder-sizes" :class="{ 'desktop-sizes': custom }">
      <legend>文件夹大小</legend>
      <div>
        <label v-for="[w, h] in (custom ? folderSizes : standardSizes)" :key="w + 'x' + h">
          <input type="radio" name="folder-size" :value="w + 'x' + h"
            :checked="modelValue === w + 'x' + h" @change="$emit('update:modelValue', $event.target.value)" />
          <svg viewBox="0 0 36 27" width="36" height="27" fill="currentColor" aria-hidden="true">
            <rect v-for="n in w * h" :key="n" width="7" height="7" rx="2"
              :x="(4 - w) * 4.5 + (n - 1) % w * 9 + 1" :y="(3 - h) * 4.5 + Math.floor((n - 1) / w) * 9 + 1" />
          </svg>
          {{ w }}×{{ h }}
        </label>
      </div>
    </fieldset>
    <div v-if="custom" class="folder-dimensions" role="group" aria-label="自定义文件夹大小">
      <span>自定义</span>
      <input type="number" inputmode="numeric" class="apple-input" min="1" :max="maxSize" required
        aria-label="文件夹宽度" placeholder="宽" :value="modelValue.split('x')[0]" @input="edit(0, $event.target.value)" />
      <span aria-hidden="true">×</span>
      <input type="number" inputmode="numeric" class="apple-input" min="1" :max="maxSize" required
        aria-label="文件夹高度" placeholder="高" :value="modelValue.split('x')[1]" @input="edit(1, $event.target.value)" />
      <small :class="{ 'is-invalid': !parseFolderSize(modelValue) }">宽和高均为 1–{{ maxSize }} 的整数</small>
    </div>
  `
};
