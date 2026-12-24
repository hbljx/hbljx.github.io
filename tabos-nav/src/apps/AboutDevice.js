import { computed, onBeforeUnmount, onMounted, ref, shallowReactive, version } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { getStorageQuotaInfo } from '../store/db.js';
import { IOS_VERSION, MACOS_VERSION, state } from '../store/state.js';
import { readClientHints, readDeviceSystem } from './deviceSystem.js';
import { readMediaDevices, watchDevicePermissions } from './devicePermissions.js';
import {
  available, bytes, readBattery, readCapabilities, readDisplay, readGraphics, readInput,
  readNetwork, readPage, readPreferences, readPrivacy, readRegion, readStorage
} from './deviceInfo.js';

// Keep observations in the pane. Never copy them into the persistent desktop store.
function useDeviceInfo() {
  const info = shallowReactive({
    system: readDeviceSystem(), permissions: [], media: [], storage: {}, battery: readBattery(null)
  });
  const cleanups = [];
  function listen(target, events, handler) {
    if (!target?.addEventListener) return;
    for (const event of events) {
      target.addEventListener(event, handler);
      cleanups.push(() => target.removeEventListener(event, handler));
    }
  }

  const queries = new Map();
  function match(feature, values) {
    return values.find(value => {
      const key = `(${feature}: ${value})`;
      if (!queries.has(key)) {
        const query = window.matchMedia(key);
        queries.set(key, query);
        listen(query, ['change'], updateDisplay);
      }
      return queries.get(key).matches;
    });
  }
  function updateDisplay() {
    info.display = readDisplay(match);
    info.preferences = readPreferences(match);
    info.input = readInput(match);
  }

  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const updateNetwork = () => { info.network = readNetwork(connection); };
  let mediaRequest = 0;
  async function updateMedia() {
    const request = ++mediaRequest;
    const rows = await readMediaDevices();
    if (request === mediaRequest) info.media = rows;
  }

  let revision = 0;
  let stopPermissions;
  function refresh() {
    const current = ++revision;
    updateDisplay();
    updateNetwork();
    info.page = readPage();
    info.region = readRegion();
    info.privacy = readPrivacy();
    info.capabilities = readCapabilities();
    info.updated = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    readClientHints().then(hints => {
      if (current === revision) info.system = readDeviceSystem(navigator, hints);
    });
    getStorageQuotaInfo().then(storage => {
      if (current === revision) info.storage = storage;
    });
    updateMedia();
    stopPermissions?.();
    stopPermissions = watchDevicePermissions((rows, changed) => {
      info.permissions = rows;
      if (changed === 'camera' || changed === 'microphone') updateMedia();
    });
  }
  refresh();

  onMounted(async () => {
    listen(window, ['resize', 'pageshow'], updateDisplay);
    listen(window.visualViewport, ['resize'], updateDisplay);
    listen(screen.orientation, ['change'], updateDisplay);
    listen(window, ['online', 'offline'], updateNetwork);
    listen(connection, ['change'], updateNetwork);
    listen(window, ['languagechange'], () => { info.region = readRegion(); });
    if (available(navigator, 'mediaDevices')) listen(navigator.mediaDevices, ['devicechange'], updateMedia);
    try {
      const battery = await navigator.getBattery?.();
      if (!battery || !revision) return;
      const update = () => { info.battery = readBattery(battery); };
      listen(battery, ['levelchange', 'chargingchange', 'chargingtimechange', 'dischargingtimechange'], update);
      update();
    } catch { /* The browser may restrict battery data. */ }
  });
  onBeforeUnmount(() => {
    revision = 0;
    mediaRequest++;
    stopPermissions?.();
    cleanups.forEach(remove => remove());
  });
  return { info, refresh };
}

// Request one fix only after a click, even if the browser previously granted access.
const LocationDetails = {
  components: { MacSymbol },
  setup() {
    const supported = available(navigator, 'geolocation');
    const pending = ref(false);
    const message = ref('');
    const rows = ref([]);
    let active = true;
    onBeforeUnmount(() => { active = false; });

    function locate() {
      pending.value = true;
      message.value = '正在定位…';
      const fail = error => {
        if (!active) return;
        pending.value = false;
        message.value = { 1: '已拒绝定位，请检查网站权限。', 3: '定位超时，请重试。' }[error.code] || '暂时无法确定位置。';
      };
      try {
        navigator.geolocation.getCurrentPosition(({ coords, timestamp }) => {
          if (!active) return;
          pending.value = false;
          message.value = '';
          rows.value = [
            ['纬度', coords.latitude.toFixed(5) + '°'],
            ['经度', coords.longitude.toFixed(5) + '°'],
            ['水平精度', Math.ceil(coords.accuracy) + ' 米'],
            ['获取时间', new Date(timestamp).toLocaleString()]
          ];
          if (coords.altitude != null) rows.value.push(['海拔', Math.round(coords.altitude) + ' 米']);
          if (coords.altitudeAccuracy != null) rows.value.push(['垂直精度', Math.ceil(coords.altitudeAccuracy) + ' 米']);
          if (coords.speed != null) rows.value.push(['速度', coords.speed.toFixed(1) + ' 米/秒']);
          if (coords.heading != null) rows.value.push(['方向', Math.round(coords.heading) + '°']);
        }, fail, { timeout: 10000 });
      } catch (error) { fail(error); }
    }
    return { supported, pending, message, rows, locate };
  },
  template: `
    <div class="about-location">
      <p class="about-note" role="status">{{ message || (supported ? '仅在点击后定位一次。收起此项即清除坐标。' : '定位不可用。请使用 HTTPS 或本机预览。') }}</p>
      <button v-if="supported && !rows.length" class="apple-btn" :disabled="pending" @click="locate">
        <MacSymbol name="location" :size="14" />获取当前位置
      </button>
      <button v-if="rows.length" class="apple-btn secondary" @click="rows = []">清除位置</button>
    </div>
    <dl v-if="rows.length">
      <div v-for="[label, value] in rows" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div>
    </dl>
  `
};

const kinds = { desktop: '电脑', tablet: '平板电脑', phone: '手机', unknown: '未识别' };

function deviceName({ model, os, kind }) {
  if (model) return model;
  if (os.startsWith('Windows')) return 'Windows 电脑';
  if (os.startsWith('macOS')) return 'Mac';
  if (os.startsWith('iPadOS')) return 'iPad';
  if (os.startsWith('iOS')) return /iPod/.test(navigator.userAgent) ? 'iPod' : 'iPhone';
  if (os.startsWith('Android') && kind !== 'unknown') return 'Android ' + kinds[kind];
  return os === '未识别' ? '当前设备' : os;
}

function deviceSections(info, graphics) {
  const { system, display, battery, network, storage, preferences, region, permissions } = info;
  const cpu = navigator.hardwareConcurrency;
  const memory = navigator.deviceMemory;
  const hardware = [cpu && `${cpu} 线程`, memory && `约 ${memory} GiB`].filter(Boolean).join(' · ');
  const locationPermission = permissions.find(([label]) => label === '定位')?.[1];
  const allowed = permissions.filter(([, value]) => value === '已允许').length;
  const usage = bytes(storage.usage);
  return [
    { title: '设备信息', items: [
      { id: 'hardware', title: '系统与硬件', icon: 'chip', color: '#6366e8', summary: hardware,
        rows: [['操作系统', system.os], ['设备类型', kinds[system.kind]], ...system.hardwareRows],
        note: '浏览器可能简化型号和版本，并限制可用线程数或对内存取整。' },
      { id: 'display', title: '显示与图形', icon: 'display', color: '#1479ea', ...display,
        rows: [...display.rows, ...graphics] },
      { id: 'network', title: '网络连接', icon: 'wifi', color: '#0879f0', ...network,
        note: '网络等级按连接质量估算。浏览器不直接提供公网 IP、Wi-Fi 名称或 MAC 地址。' },
      { id: 'battery', title: '电池与电源', icon: 'battery', color: '#25b64c', ...battery,
        note: '没有电池的设备也可能报告 100% 电量。' },
      { id: 'media', title: '输入与媒体设备', icon: 'camera', color: '#7b8290',
        summary: navigator.maxTouchPoints ? `${navigator.maxTouchPoints} 点触控` : null,
        rows: [...info.input, ...info.media],
        note: '仅列出浏览器公开的设备和默认音频通道，不会开启摄像头或麦克风。' }
    ] },
    { title: '浏览器与网站', items: [
      { id: 'browser', title: '浏览器与功能', icon: 'browser', color: '#128bcf', summary: system.browser,
        rows: [['浏览器', system.browser], ...system.browserRows, ...info.capabilities],
        note: '接口支持情况与实际授权状态可能不同。' },
      { id: 'storage', title: '网站存储', icon: 'drive', color: '#e58a19',
        summary: usage && '已用 ' + usage, rows: readStorage(storage),
        note: '配额是浏览器为本站估算的存储上限，不代表硬盘容量。' },
      { id: 'region', title: '语言与地区', icon: 'globe', color: '#337be6', ...region },
      { id: 'preferences', title: '外观与辅助功能', icon: 'sun', color: '#e9910f', ...preferences },
      { id: 'page', title: '当前网页', icon: 'chart', color: '#139d97', summary: window.location.host,
        rows: info.page }
    ] },
    { title: '隐私与安全', items: [
      { id: 'permissions', title: '网站权限', icon: 'shield', color: '#0879f0',
        summary: allowed ? `已允许 ${allowed} 项` : null, rows: [...info.privacy, ...permissions],
        note: '这里只查询权限状态。如需更改，请打开浏览器的网站设置。' },
      { id: 'location', title: '定位服务', icon: 'location', color: '#8056db', summary: locationPermission, rows: [] }
    ] }
  ];
}

export const AboutDevice = {
  components: { MacSymbol, LocationDetails },
  props: { preview: String },
  emits: ['reset'],
  setup() {
    const { info, refresh } = useDeviceInfo();
    const name = computed(() => deviceName(info.system));
    const subtitle = computed(() => {
      const { os, browser } = info.system;
      return [os !== name.value && os !== '未识别' && os, browser.replace(/(\d+)\.[\d.]+$/, '$1')].filter(Boolean).join(' · ');
    });
    const refreshed = ref(false);
    let timer;
    function reload() {
      refresh();
      refreshed.value = true;
      clearTimeout(timer);
      timer = setTimeout(() => { refreshed.value = false; }, 1200);
    }
    onBeforeUnmount(() => clearTimeout(timer));
    const search = ref('');
    const query = computed(() => search.value.trim().toLowerCase());
    const expanded = ref(new Set());
    const graphics = computed(readGraphics);
    const sections = computed(() => deviceSections(info, query.value || expanded.value.has('display') ? graphics.value : []));
    const visible = computed(() => {
      if (!query.value) return sections.value;
      const matches = text => String(text ?? '').toLowerCase().includes(query.value);
      return sections.value.map(section => ({
        ...section,
        items: section.items.flatMap(item => {
          if (matches(item.title) || matches(section.title)) return [item];
          const rows = item.rows.filter(([label, value]) => matches(label) || matches(value));
          return rows.length ? [{ ...item, rows }] : [];
        })
      })).filter(section => section.items.length);
    });
    const ids = computed(() => sections.value.flatMap(section => section.items.map(item => item.id)));
    const allOpen = computed(() => expanded.value.size === ids.value.length);
    function toggleAll() {
      expanded.value = new Set(allOpen.value ? [] : ids.value);
    }
    function toggle(id) {
      if (expanded.value.has(id)) expanded.value.delete(id);
      else expanded.value.add(id);
    }
    const open = id => !!query.value || expanded.value.has(id);
    return { state, IOS_VERSION, MACOS_VERSION, info, name, subtitle, reload, refreshed, search, query, visible, open, allOpen, toggleAll, toggle, version };
  },
  template: `
    <section class="about-device" aria-labelledby="about-heading">
      <div class="about-toolbar">
        <h2 id="about-heading">关于本机</h2>
        <label class="about-search">
          <MacSymbol name="search" :size="14" />
          <input v-model="search" type="search" aria-label="搜索本机信息" placeholder="搜索本机信息" @keydown.esc.stop="search = ''" />
        </label>
        <button class="about-refresh" title="刷新本机信息" aria-label="刷新本机信息" @click="reload">
          <MacSymbol :name="refreshed ? 'check' : 'refresh'" :size="16" />
        </button>
      </div>
      <header v-if="!query" class="settings-about">
        <div class="settings-monitor" :class="state.isMobile ? 'phone' : info.system.kind" aria-hidden="true">
          <img v-if="preview" :src="preview" alt="" @error="$event.target.hidden = true" @load="$event.target.hidden = false" />
        </div>
        <h3 class="selectable-text">{{ name }}</h3>
        <p class="selectable-text">{{ subtitle }}</p>
        <span class="about-os-badge">{{ state.isMobile ? 'iOS ' + IOS_VERSION + ' · Liquid Glass' : 'macOS ' + MACOS_VERSION + ' · Liquid Glass' }}</span>
      </header>
      <p v-if="!visible.length" role="status" class="system-empty">未找到匹配的本机信息</p>
      <section v-for="(section, index) in visible" :key="section.title" class="about-section">
        <div class="about-section-heading">
          <h3>{{ section.title }}</h3>
          <button v-if="!index && !query" @click="toggleAll">{{ allOpen ? '全部收起' : '全部展开' }}</button>
        </div>
        <div class="about-list">
          <div v-for="item in section.items" :key="item.id" class="about-item" :data-info="item.id">
            <button class="about-summary" :aria-expanded="open(item.id)" :disabled="!!query" @click="toggle(item.id)">
              <span class="settings-tile" :style="{ '--tile-tint': item.color }"><MacSymbol :name="item.icon" :size="17" /></span>
              <span>{{ item.title }}</span>
              <span class="about-value" :title="item.summary">{{ item.summary }}</span>
              <MacSymbol v-if="!query" name="forward" :size="13" />
            </button>
            <div v-if="open(item.id)" class="about-details">
              <LocationDetails v-if="item.id === 'location'" />
              <template v-else>
                <meter v-if="item.id === 'storage' && info.storage.quota > 0 && info.storage.usage >= 0"
                  min="0" :max="info.storage.quota" :value="info.storage.usage" aria-label="本站已用存储配额"></meter>
                <dl>
                  <div v-if="item.id === 'region' && !query"><dt>本地时间</dt><dd>{{ state.now.toLocaleString() }}</dd></div>
                  <div v-for="[label, value] in item.rows" :key="label">
                    <dt>{{ label }}</dt>
                    <dd dir="auto">{{ value == null || value === '' ? '未提供' : value }}</dd>
                  </div>
                </dl>
                <p v-if="item.note && !query" class="about-note">{{ item.note }}</p>
              </template>
            </div>
          </div>
        </div>
      </section>
      <footer v-if="!query" class="about-footer">
        <p class="about-note"><MacSymbol name="lock" :size="13" />本机信息仅在此页面显示，不会上传。</p>
        <div class="about-list">
          <div v-if="state.isMobile" class="about-brand">
            <strong>iOS</strong> {{ IOS_VERSION }} 液态玻璃导航系统
            <span>版本 {{ IOS_VERSION }}</span>
          </div>
          <div v-else class="about-brand">
            <strong>Mac OS</strong> {{ MACOS_VERSION }} 液态玻璃导航桌面
            <span>版本 {{ MACOS_VERSION }}</span>
          </div>
          <div class="about-build about-note">{{ state.isMobile ? '构建版本 27C65 (iOS ' + IOS_VERSION + ')' : '构建版本 27D52 (macOS ' + MACOS_VERSION + ')' }} · Apple Liquid Glass · Vue {{ version }}</div>
        </div>
        <div class="about-actions">
          <span class="about-note" role="status">{{ info.updated }} 更新</span>
          <button class="apple-btn secondary" @click="$emit('reset')">{{ state.isMobile ? '恢复默认主屏幕布局' : '恢复默认桌面图标布局' }}</button>
        </div>
      </footer>
    </section>
  `
};
