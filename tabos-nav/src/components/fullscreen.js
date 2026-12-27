import { ref } from '../../vendor/vue.esm-browser.prod.js';
import { state, notify } from '../store/state.js';

export const fullscreen = ref(false);

export function syncFullscreen() {
  fullscreen.value = !!(document.fullscreenElement || document.webkitFullscreenElement);
}

export async function toggleFullscreen() {
  state.contextMenu.visible = state.showControlCenter = false;
  state.activeTopMenu = null;
  state.islandMode = 'collapsed';
  const root = document.documentElement;
  const enter = root.requestFullscreen || root.webkitRequestFullscreen;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  if (!enter || !exit) {
    notify('无法全屏显示', '当前浏览器不支持网页全屏。', 'warn');
    return;
  }
  try {
    syncFullscreen();
    if (fullscreen.value) await exit.call(document);
    else await enter.call(root);
  } catch {
    notify('无法切换全屏', '请检查浏览器的全屏权限。', 'warn');
  }
}
