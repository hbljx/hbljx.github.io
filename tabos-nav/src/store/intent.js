// Queue an action while a lazy window is mounting, and consume it only once.
import { shallowReactive, watch, onMounted, onBeforeUnmount } from '../../vendor/vue.esm-browser.prod.js';
import { state, openApp } from './state.js';

const pending = shallowReactive(new Map());

export function launch(appId, payload = {}) {
  if (state.isScreenLocked) return;
  openApp(appId);
  const win = state.windows.find(w => w.appId === appId);
  if (win) pending.set(appId, { winId: win.id, payload });
}

export function onIntent(appId, handle) {
  const winId = state.windows.find(w => w.appId === appId)?.id;
  let stop;
  onMounted(() => {
    stop = watch(() => pending.get(appId), intent => {
      if (!intent || intent.winId !== winId) return;
      pending.delete(appId);
      handle(intent.payload);
    }, { immediate: true, flush: 'post' });
  });
  onBeforeUnmount(() => {
    stop?.();
    if (pending.get(appId)?.winId === winId) pending.delete(appId);
  });
}
