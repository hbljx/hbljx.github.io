import { state } from '../store/state.js';
import { setDesktopMode, showHome } from './HeroClockSearch.js';

// The quick display dialog and desktop settings edit the same saved preferences.
export const DesktopLayoutOptions = {
  setup() {
    return { state, setDesktopMode, showHome };
  },
  template: `
    <div class="setting-row">
      <span>首页内容</span>
      <div class="pill-tabs" role="group" aria-label="首页内容">
        <button :class="{ active: !state.settings.classicHome }" :aria-pressed="!state.settings.classicHome" @click="showHome(false)">常用网站</button>
        <button :class="{ active: state.settings.classicHome }" :aria-pressed="!!state.settings.classicHome" @click="showHome(true)">完整桌面</button>
      </div>
    </div>
    <div class="setting-row">
      <span>子页面布局</span>
      <div class="pill-tabs" role="group" aria-label="子页面布局">
        <button v-for="(label, layout) in {wide: '与首页同宽', glass: '玻璃面板'}" :key="layout"
          :class="{ active: state.settings.subpageLayout === layout }" :aria-pressed="state.settings.subpageLayout === layout"
          @click="state.settings.subpageLayout = layout">{{ label }}</button>
      </div>
    </div>
    <div class="setting-row">
      <span>显示方式</span>
      <div class="pill-tabs layout-options" role="group" aria-label="显示方式">
        <button v-for="(label, mode) in {desktop: '图标视图', tabs: '列表视图', minimal: '简洁模式'}" :key="mode"
          :class="{ active: state.settings.desktopMode === mode }" :aria-pressed="state.settings.desktopMode === mode"
          @click="setDesktopMode(mode)">{{ label }}</button>
      </div>
    </div>
  `
};
