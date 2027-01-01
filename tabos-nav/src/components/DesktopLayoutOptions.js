import { state } from '../store/state.js';
import { setDesktopMode, showHome } from './HeroClockSearch.js';

// The quick display dialog and desktop settings edit the same saved preferences.
export const DesktopLayoutOptions = {
  setup() {
    const presets = {简洁:[], 日常:['calendar','music','upcoming','weather','notes'], 办公:['calendar','notes','events'], 完整:null, 自定:null};
    function applyPreset(name) {
      if (!state.settings.homePreset || state.settings.homePreset==='自定') {
        state.settings.personalWidgets=state.settings.homeWidgets || ['calendar','notes','holidays','events'];
      }
      showHome(name === '完整');
      setDesktopMode('desktop');
      state.settings.homePreset=name;
      if (name==='自定') state.settings.homeWidgets=state.settings.personalWidgets;
      else if (presets[name]) state.settings.homeWidgets=[...presets[name]];
    }
    function activePreset() {
      if (state.settings.classicHome) return '完整';
      const name = state.settings.homePreset;
      return name && name !== '完整' ? name : '自定';
    }
    return { state, setDesktopMode, showHome, presets, applyPreset, activePreset };
  },
  template: `
    <div class="setting-row">
      <span>桌面预设<small>下次打开时沿用所选布局</small></span>
      <div class="pill-tabs li-presets" role="group" aria-label="桌面预设">
        <button v-for="(_,name) in presets" :key="name" :class="{active: activePreset()===name}" :aria-pressed="activePreset()===name" @click="applyPreset(name)">{{name}}</button>
      </div>
    </div>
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
      <span>时间格式</span>
      <div class="pill-tabs" role="group" aria-label="时间格式">
        <button v-for="hours in [24, 12]" :key="hours" :class="{ active: state.settings.hourCycle === hours }"
          :aria-pressed="state.settings.hourCycle === hours" @click="state.settings.hourCycle = hours">{{ hours }} 小时制</button>
      </div>
    </div>
    <div class="setting-row">
      <span>时钟样式</span>
      <div class="pill-tabs layout-options" role="group" aria-label="时钟样式">
        <button v-for="(label, style) in {system: '系统', rounded: '圆体', serif: '衬线', mono: '等宽'}" :key="style"
          :class="{ active: state.settings.clockStyle === style }" :aria-pressed="state.settings.clockStyle === style"
          @click="state.settings.clockStyle = style">{{ label }}</button>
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
