import { onMounted, onBeforeUnmount, ref, shallowRef } from '../../vendor/vue.esm-browser.prod.js';

// showModal puts the sheet above all windows, makes the desktop inert and restores
// focus to the invoking control when the sheet closes.
export const MacDialog = {
  props: { title: String, alert: Boolean },
  emits: ['dismiss'],
  setup() {
    const panel = ref(null);
    onMounted(() => panel.value.showModal());
    onBeforeUnmount(() => panel.value.close());
    return { panel };
  },
  template: `
    <dialog ref="panel" class="mac-dialog liquid-glass" :aria-label="title"
      :role="alert ? 'alertdialog' : 'dialog'"
      @cancel.prevent="$emit('dismiss')" @click.self.stop="$emit('dismiss')"
      @keydown.stop @contextmenu.stop>
      <div class="dialog-content" @click.stop>
        <slot name="icon"></slot>
        <h2 class="dialog-title">{{ title }}</h2>
        <slot></slot>
      </div>
    </dialog>
  `
};

const pending = shallowRef(null);
export function confirmAction({ title, message, confirmLabel = '确定', destructive = false }) {
  if (pending.value) return Promise.resolve(false);
  return new Promise(resolve => {
    pending.value = { title, message, confirmLabel, destructive, resolve };
  });
}

export const ConfirmationDialog = {
  components: { MacDialog },
  setup() {
    function finish(accepted) {
      pending.value?.resolve(accepted);
      pending.value = null;
    }
    return { pending, finish };
  },
  template: `
    <MacDialog v-if="pending" alert class="confirm-dialog" :title="pending.title" aria-describedby="confirm-detail" @dismiss="finish(false)">
      <template #icon>
        <svg class="dialog-emblem" viewBox="0 0 48 48" aria-hidden="true">
          <path d="M20.4 6.5a4.2 4.2 0 0 1 7.2 0l18 31a4.2 4.2 0 0 1-3.6 6.3H6a4.2 4.2 0 0 1-3.6-6.3z" fill="#ffbd28" stroke="white" stroke-width="2"/>
          <path d="M24 17v11m0 7v.1" stroke="#523305" stroke-linecap="round" stroke-width="4.5"/>
        </svg>
      </template>
      <p id="confirm-detail" class="dialog-message">{{ pending.message }}</p>
      <div class="dialog-actions">
        <button class="apple-btn secondary" :autofocus="pending.destructive" @click="finish(false)">取消</button>
        <button class="apple-btn" :class="{ danger: pending.destructive }" :autofocus="!pending.destructive" @click="finish(true)">{{ pending.confirmLabel }}</button>
      </div>
    </MacDialog>
  `
};

export function bookmarkUrl(input) {
  const value = input.trim();
  if (!value || /[\s\\]/.test(value) || /^(?!https?:)[a-z][\w+.-]*:(?!\d)/i.test(value)) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value);
    return url.hostname && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}
