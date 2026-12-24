// Client hints may be unavailable or restricted by the page's Permissions Policy.
export async function readClientHints(nav = navigator) {
  try {
    return await nav.userAgentData?.getHighEntropyValues?.([
      'platformVersion', 'architecture', 'bitness', 'model', 'fullVersionList', 'formFactors'
    ]) ?? {};
  } catch {
    return {};
  }
}

const withVersion = (name, version) => version ? `${name} ${version.replaceAll('_', '.')}` : name;

function identifyOS(ua, platform, version, ipad) {
  const system = `${platform} ${ua}`;
  if (ipad || /iPhone|iPod|iOS/.test(system)) {
    return withVersion(ipad ? 'iPadOS' : 'iOS', version || ua.match(/OS ([\d_.]+)/)?.[1]);
  }
  if (/Android/.test(system)) {
    // Chromium's reduced Android UA fixes the version to 10 and the model to K.
    const reported = /Android 10; K\)/.test(ua) ? null : ua.match(/Android ([\d.]+)/)?.[1];
    return withVersion('Android', version || reported);
  }
  if (/Windows|Win32|Win64/.test(system)) {
    // Windows platformVersion reports the Universal API Contract, not the OS version.
    const major = parseInt(version, 10);
    if (major >= 13) return 'Windows 11 或更高版本';
    if (major >= 1 && major <= 10) return 'Windows 10';
    return /Windows NT 10\.0/.test(ua) ? 'Windows 10 / 11' : 'Windows';
  }
  if (/Mac/.test(system)) {
    const reported = ua.match(/Mac OS X ([\d_.]+)/)?.[1]?.replaceAll('_', '.');
    return withVersion('macOS', version || (reported === '10.15.7' ? null : reported));
  }
  if (/CrOS|Chrome OS/.test(system)) return withVersion('ChromeOS', version);
  if (/Linux/.test(system)) return 'Linux';
  return platform || '未识别';
}

function identifyBrowser(ua, brands) {
  const tokens = [
    ['微信', /MicroMessenger\/([\d.]+)/],
    ['QQ 浏览器', /MQQBrowser\/([\d.]+)/],
    ['Microsoft Edge', /Edg(?:A|iOS|e)?\/([\d.]+)/],
    ['Opera', /OPR\/([\d.]+)/],
    ['Samsung Internet', /SamsungBrowser\/([\d.]+)/],
    ['Vivaldi', /Vivaldi\/([\d.]+)/],
    ['Brave', /Brave\/([\d.]+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/],
    ['Android WebView', /; wv\).*Chrome\/([\d.]+)/]
  ];
  for (const [name, pattern] of tokens) {
    const version = brands.find(({ brand }) => brand === name)?.version || ua.match(pattern)?.[1];
    if (version) return withVersion(name, version.replace(/\.0\.0\.0$/, ''));
  }
  const safari = ua.match(/Version\/([\d.]+).*Safari\//)?.[1];
  if (safari && !/Chrome\//.test(ua)) return withVersion('Safari', safari);
  const chrome = brands.find(({ brand }) => brand === 'Google Chrome')
    || brands.find(({ brand }) => brand === 'Chromium');
  if (chrome) return withVersion(chrome.brand, chrome.version);
  const version = ua.match(/(?:Chrome|CriOS)\/([\d.]+)/)?.[1];
  if (version) return withVersion('Google Chrome', version.replace(/\.0\.0\.0$/, ''));
  return '未识别';
}

export function readDeviceSystem(nav = navigator, hints = {}) {
  const ua = nav.userAgent || '';
  const data = nav.userAgentData;
  const platform = hints.platform || data?.platform || nav.platform || '';
  const ipad = /iPad/.test(platform + ua) || (/Mac/.test(platform) && /Macintosh/.test(ua) && nav.maxTouchPoints > 1);
  const appleMobile = ipad || /iPhone|iPod|iOS/.test(platform + ua);
  const os = identifyOS(ua, platform, appleMobile && !/iOS|iPadOS/.test(platform) ? null : hints.platformVersion, ipad);
  const factors = hints.formFactors || [];
  let kind = 'unknown';
  if (ipad || factors.includes('Tablet') || /Tablet/.test(ua)) kind = 'tablet';
  else if (hints.mobile || data?.mobile || factors.includes('Mobile') || /iPhone|iPod|Mobile/.test(platform + ua)) kind = 'phone';
  else if (os.startsWith('Android') && !/TV/.test(ua)) kind = 'tablet';
  else if (factors.includes('Desktop') || /^(macOS|Windows|ChromeOS|Linux)/.test(os)) kind = 'desktop';

  const model = hints.model || ua.match(/Android [\d.]+; (?:[a-z]{2}-[A-Z]{2}; )?([^;)]+?) Build\//)?.[1] || null;
  const arch = [hints.architecture, hints.bitness && `${hints.bitness} 位`].filter(Boolean).join(' · ')
    || ua.match(/\b(?:x86_64|x64|aarch64|arm64|i[3-6]86)\b/i)?.[0] || null;
  const brands = hints.fullVersionList?.length ? hints.fullVersionList : data?.brands || [];
  const browser = identifyBrowser(ua, brands);
  let engine = null;
  if (/Edge\//.test(ua)) engine = 'EdgeHTML';
  else if (appleMobile && /AppleWebKit\//.test(ua)) engine = 'WebKit';
  else if (/Chrome\/|Chromium\//.test(ua) || brands.some(({ brand }) => brand === 'Chromium')) engine = 'Blink';
  else if (/AppleWebKit\//.test(ua)) engine = 'WebKit';
  else if (/Gecko\//.test(ua)) engine = 'Gecko';

  const hardwareRows = [
    ['设备型号', model],
    ['处理器架构（CPU）', arch],
    ['可用逻辑处理器', nav.hardwareConcurrency || null],
    ['设备内存（估算）', nav.deviceMemory ? `约 ${nav.deviceMemory} GiB` : null]
  ];
  const browserRows = [
    ['渲染引擎', engine],
    ['平台标识', nav.platform || null],
    ['浏览器供应商', nav.vendor || null],
    ['用户代理（User Agent）', ua || null]
  ];
  return { os, browser, kind, model, hardwareRows, browserRows };
}
