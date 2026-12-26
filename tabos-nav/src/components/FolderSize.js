// Keep creation, layout and resizing on the same grid.
export const folderSizes = [[1, 1], [3, 2], [2, 1], [4, 2], [2, 2], [1, 2]];

export const FolderSize = {
  props: { modelValue: String },
  emits: ['update:modelValue'],
  setup() { return { folderSizes }; },
  template: `
    <fieldset class="folder-sizes">
      <legend>文件夹大小</legend>
      <div>
        <label v-for="[w, h] in folderSizes" :key="w + 'x' + h">
          <input type="radio" name="folder-size" :value="w + 'x' + h"
            :checked="modelValue === w + 'x' + h" @change="$emit('update:modelValue', $event.target.value)" />
          <svg viewBox="0 0 36 18" width="36" height="18" fill="currentColor" aria-hidden="true">
            <rect v-for="n in w * h" :key="n" width="7" height="7" rx="2"
              :x="(4 - w) * 4.5 + (n - 1) % w * 9 + 1" :y="(2 - h) * 4.5 + Math.floor((n - 1) / w) * 9 + 1" />
          </svg>
          {{ w }}×{{ h }}
        </label>
      </div>
    </fieldset>
  `
};
