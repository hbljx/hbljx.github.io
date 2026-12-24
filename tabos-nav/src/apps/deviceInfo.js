// All values are local observations. Missing measurements stay distinct from zero.
const yesNo = (value, yes = '是', no = '否') => value == null ? null : value ? yes : no;
const unit = (value, suffix) => Number.isFinite(value) ? `${value} ${suffix}` : null;
const size = (width, height) => width && height ? `${Math.round(width)} × ${Math.round(height)}` : null;

export function bytes(value) {
  if (!Number.isFinite(value) || value < 0) return null;
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let index = 0;
  while (value >= 1000 && index < units.length - 1) {
    value /= 1000;
    index++;
  }
  return `${Number(value.toFixed(2))} ${units[index]}`;
}

// Some browsers throw on property access when site storage is blocked.
export function available(target, property) {
  try { return target[property] != null; } catch { return false; }
}

export function readStorage({ usage, quota, persisted, usageDetails }) {
  const remaining = Number.isFinite(quota) && Number.isFinite(usage) ? Math.max(0, quota - usage) : null;
  const rows = [
    ['本站已使用', bytes(usage)],
    ['本站存储配额', bytes(quota)],
    ['剩余配额', bytes(remaining)],
    ['持久化存储', yesNo(persisted, '已启用', '未启用')],
    ['本地存储接口', yesNo(available(window, 'localStorage'), '可用', '不可用')],
    ['会话存储接口', yesNo(available(window, 'sessionStorage'), '可用', '不可用')],
    ['IndexedDB 接口', yesNo(available(window, 'indexedDB'), '可用', '不可用')]
  ];
  const categories = { indexedDB: 'IndexedDB', caches: '缓存', serviceWorkerRegistrations: '服务工作线程', fileSystem: '文件系统' };
  for (const [key, value] of Object.entries(usageDetails || {})) {
    rows.push([`${categories[key] || key} 占用`, bytes(value)]);
  }
  return rows;
}

export function readNetwork(connection) {
  const types = { wifi: 'Wi-Fi', cellular: '蜂窝网络', ethernet: '以太网', bluetooth: '蓝牙', none: '无连接', other: '其他', unknown: '未知' };
  const online = yesNo(navigator.onLine, '在线', '离线');
  const rate = unit(connection?.downlink, 'Mbps');
  const rows = [['浏览器网络状态', online]];
  if (connection) {
    rows.push(
      ['连接方式', types[connection.type] || connection.type],
      ['等效网络类型', connection.effectiveType?.toUpperCase()],
      ['下行带宽（估算）', rate],
      ['往返延迟（估算）', unit(connection.rtt, 'ms')],
      ['节省流量', yesNo(connection.saveData, '已开启', '已关闭')]
    );
    if (Number.isFinite(connection.downlinkMax)) rows.push(['最大下行速率', unit(connection.downlinkMax, 'Mbps')]);
  } else rows.push(['连接详情', '浏览器未提供']);
  return { summary: [online, navigator.onLine && rate].filter(Boolean).join(' · '), rows };
}

export function readBattery(battery) {
  if (!battery) return { summary: '未提供', rows: [['电池状态', '浏览器未提供']] };
  const level = Number.isFinite(battery.level) ? `${Math.round(battery.level * 100)}%` : null;
  const power = yesNo(battery.charging, battery.level === 1 ? '已充满或接通电源' : '充电中', '使用电池');
  const rows = [['当前电量', level], ['供电状态', power]];
  const seconds = battery.charging ? battery.chargingTime : battery.dischargingTime;
  if (Number.isFinite(seconds) && seconds > 0) {
    rows.push([battery.charging ? '预计充满时间' : '预计剩余时间', unit(Math.ceil(seconds / 60), '分钟')]);
  }
  return { summary: [level, battery.level !== 1 && power].filter(Boolean).join(' · '), rows };
}

export function readRegion() {
  const { locale, timeZone, calendar, numberingSystem, hourCycle } = Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
  const offset = -new Date().getTimezoneOffset();
  const pad = n => String(n).padStart(2, '0');
  const zone = `UTC${offset >= 0 ? '+' : '−'}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`;
  return {
    summary: timeZone || zone,
    rows: [
      ['首选语言', navigator.language],
      ['语言优先顺序', navigator.languages?.join('、')],
      ['区域格式', locale],
      ['时区', timeZone],
      ['时差', zone],
      ['时间格式', hourCycle && (['h11', 'h12'].includes(hourCycle) ? '12 小时制' : '24 小时制')],
      ['日历', calendar === 'gregory' ? '公历' : calendar],
      ['数字系统', numberingSystem === 'latn' ? '西方阿拉伯数字' : numberingSystem]
    ]
  };
}

export function readDisplay(match) {
  const { width, height, availWidth, availHeight, colorDepth, pixelDepth, orientation, isExtended } = screen;
  const ratio = window.devicePixelRatio;
  const viewport = window.visualViewport;
  const direction = orientation?.type?.split('-')[0];
  const gamut = match('color-gamut', ['rec2020', 'p3', 'srgb']);
  return {
    summary: size(width, height),
    rows: [
      ['屏幕分辨率（CSS 像素）', size(width, height)],
      ['屏幕可用区域', size(availWidth, availHeight)],
      ['浏览器外窗', size(window.outerWidth, window.outerHeight)],
      ['页面视口', size(window.innerWidth, window.innerHeight)],
      ['可视区域', size(viewport?.width, viewport?.height)],
      ['双指缩放比例', viewport && `${Math.round(viewport.scale * 100)}%`],
      ['设备像素比', ratio && `${+ratio.toFixed(3)}×`],
      ['屏幕方向', [{ portrait: '纵向', landscape: '横向' }[direction], orientation && `${orientation.angle}°`].filter(Boolean).join(' · ')],
      ['多显示器', yesNo(isExtended)],
      ['颜色深度', unit(colorDepth, '位')],
      ['像素深度', unit(pixelDepth, '位')],
      ['显示色域', { rec2020: 'Rec. 2020', p3: 'P3', srgb: 'sRGB' }[gamut]],
      ['动态范围', { high: 'HDR', standard: '标准' }[match('dynamic-range', ['high', 'standard'])]]
    ]
  };
}

export function readPreferences(match) {
  const preference = name => ({ reduce: '已开启', 'no-preference': '无偏好' })[match(name, ['reduce', 'no-preference'])];
  const theme = { dark: '深色', light: '浅色' }[match('prefers-color-scheme', ['dark', 'light'])];
  const contrast = match('prefers-contrast', ['more', 'less', 'custom', 'no-preference']);
  return {
    summary: theme,
    rows: [
      ['浏览器外观偏好', theme],
      ['减弱动态效果', preference('prefers-reduced-motion')],
      ['降低透明度', preference('prefers-reduced-transparency')],
      ['对比度', { more: '增强', less: '降低', custom: '自定', 'no-preference': '无偏好' }[contrast]],
      ['强制颜色', { active: '已开启', none: '未开启' }[match('forced-colors', ['active', 'none'])]],
      ['反转颜色', { inverted: '已开启', none: '未开启' }[match('inverted-colors', ['inverted', 'none'])]]
    ]
  };
}

export function readInput(match) {
  const pointers = { coarse: '触控等低精度输入', fine: '鼠标等高精度输入', none: '无' };
  return [
    ['最大触控点数', navigator.maxTouchPoints],
    ['主要输入方式', pointers[match('pointer', ['fine', 'coarse', 'none'])]],
    ['支持悬停', { hover: '是', none: '否' }[match('any-hover', ['hover', 'none'])]]
  ];
}

// Read capabilities without drawing pixels or keeping a WebGL context alive.
export function readGraphics() {
  let gl;
  try {
    const canvas = document.createElement('canvas');
    gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return [['WebGL', '不可用']];
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    return [
      ['图形处理器（GPU）', gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)],
      ['图形供应商', gl.getParameter(debug?.UNMASKED_VENDOR_WEBGL ?? gl.VENDOR)],
      ['WebGL 版本', gl.getParameter(gl.VERSION)],
      ['着色语言', gl.getParameter(gl.SHADING_LANGUAGE_VERSION)],
      ['最大纹理边长', unit(gl.getParameter(gl.MAX_TEXTURE_SIZE), '像素')]
    ];
  } catch {
    return [['WebGL', '无法读取']];
  } finally {
    gl?.getExtension?.('WEBGL_lose_context')?.loseContext();
  }
}

export function readCapabilities() {
  const support = value => yesNo(value, '支持', '不支持');
  return [
    ['内置 PDF 查看器', support(navigator.pdfViewerEnabled)],
    ['WebGPU', support(available(navigator, 'gpu'))],
    ['WebAssembly', support(available(window, 'WebAssembly'))],
    ['WebRTC', support(available(window, 'RTCPeerConnection'))],
    ['Web Bluetooth', support(available(navigator, 'bluetooth'))],
    ['WebUSB', support(available(navigator, 'usb'))],
    ['串口访问', support(available(navigator, 'serial'))],
    ['全屏显示', support(document.fullscreenEnabled)],
    ['画中画', support(document.pictureInPictureEnabled)],
    ['系统分享', support(available(navigator, 'share'))],
    ['Service Worker', support(available(navigator, 'serviceWorker'))]
  ];
}

export function readPrivacy() {
  const dnt = navigator.doNotTrack ?? window.doNotTrack;
  return [
    ['安全上下文', yesNo(window.isSecureContext)],
    ['跨源隔离', yesNo(window.crossOriginIsolated)],
    ['Cookie', yesNo(navigator.cookieEnabled, '已启用', '已停用')],
    ['请勿跟踪（DNT）', { '1': '已开启', '0': '已关闭', yes: '已开启', unspecified: '未设置' }[dnt]],
    ['全球隐私控制（GPC）', yesNo(navigator.globalPrivacyControl, '已开启', '未开启')]
  ];
}

export function readPage() {
  const timing = performance.getEntriesByType?.('navigation')[0];
  const memory = performance.memory;
  const navigation = { navigate: '直接打开或跳转', reload: '重新加载', back_forward: '前进或后退', prerender: '预渲染' };
  const rows = [
    ['当前站点', location.origin],
    ['打开方式', window.top === window ? '独立页面' : '内嵌页面'],
    ['页面语言', document.documentElement.lang],
    ['文档编码', document.characterSet],
    ['导航方式', navigation[timing?.type]],
    ['连接协议', timing?.nextHopProtocol],
    ['加载耗时', timing?.loadEventEnd > 0 ? unit(Math.round(timing.duration), 'ms') : null],
    ['文档传输量', bytes(timing?.transferSize)]
  ];
  if (memory) rows.push(['JS 堆用量（估算）', bytes(memory.usedJSHeapSize)], ['JS 堆上限', bytes(memory.jsHeapSizeLimit)]);
  return rows;
}
