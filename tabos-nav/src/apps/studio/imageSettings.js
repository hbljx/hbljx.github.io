export const DIMENSION_STEP = 16;

export const IMAGE_QUALITY_OPTIONS = [
  { value: 'auto', label: '自动' },
  { value: 'low', label: '低' },
  { value: 'medium', label: '中' },
  { value: 'high', label: '高' },
  { value: 'xhigh', label: '极高' },
  { value: 'max', label: '最高' }
];

export const IMAGE_SCALE_OPTIONS = [
  { value: '1k', label: '1K' },
  { value: '2k', label: '2K' },
  { value: '4k', label: '4K' },
  { value: 'auto', label: '自动' }
];

export const IMAGE_RATIO_OPTIONS = [
  { value: '1:1', label: '1:1', width: 1, height: 1 },
  { value: '2:3', label: '2:3', width: 2, height: 3 },
  { value: '3:2', label: '3:2', width: 3, height: 2 },
  { value: '4:3', label: '4:3', width: 4, height: 3 },
  { value: '3:4', label: '3:4', width: 3, height: 4 },
  { value: '16:9', label: '16:9', width: 16, height: 9 },
  { value: '9:16', label: '9:16', width: 9, height: 16 },
  { value: '21:9', label: '21:9', width: 21, height: 9 },
  { value: '9:21', label: '9:21', width: 9, height: 21 },
  { value: 'auto', label: '自动', width: 0, height: 0 }
];

export const IMAGE_COUNT_OPTIONS = ['1', '2', '3', '4', '5', '6'].map(value => ({
  value,
  label: `${value} 张`
}));

export const IMAGE_SIZE_PRESETS = {
  '1k': {
    '1:1': '1024x1024', '2:1': '1536x768', '2:3': '1024x1536', '3:2': '1536x1024',
    '4:3': '1024x768', '3:4': '768x1024', '16:9': '1536x864', '9:16': '864x1536',
    '21:9': '2016x864', '9:21': '864x2016'
  },
  '2k': {
    '1:1': '2048x2048', '2:1': '2048x1024', '2:3': '1360x2048', '3:2': '2048x1360',
    '4:3': '2048x1536', '3:4': '1536x2048', '16:9': '2048x1152', '9:16': '1152x2048',
    '21:9': '2688x1152', '9:21': '1152x2688'
  },
  '4k': {
    '1:1': '2880x2880', '2:1': '3840x1920', '2:3': '2336x3520', '3:2': '3520x2336',
    '4:3': '3312x2480', '3:4': '2480x3312', '16:9': '3840x2160', '9:16': '2160x3840',
    '21:9': '3840x1648', '9:21': '1648x3840'
  }
};

export function defaultImageSettings() {
  return {
    quality: 'auto',
    size: '1024x1024',
    imageScale: '1k',
    background: '',
    count: '1',
    snapTo16: true
  };
}

export function parsePixelSize(value) {
  const match = String(value || '').trim().match(/^(\d+)x(\d+)$/i);
  if (!match) return null;
  const width = Number(match[1]);
  const height = Number(match[2]);
  if (!width || !height) return null;
  return { width, height };
}

export function parseAspectRatio(value) {
  const match = String(value || '').trim().match(/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const width = Number(match[1]);
  const height = Number(match[2]);
  if (!width || !height) return null;
  return { width, height };
}

export function findPresetRatio(size) {
  const pixels = parsePixelSize(size);
  if (!pixels) return undefined;
  const normalized = `${pixels.width}x${pixels.height}`;
  for (const presets of Object.values(IMAGE_SIZE_PRESETS)) {
    const entry = Object.entries(presets).find(([, value]) => value === normalized);
    if (entry) return entry[0];
  }
  return undefined;
}

export function normalizeMediaScale(value) {
  const scale = String(value || '').trim().toLowerCase();
  if (scale === '2k' || scale === '2048') return '2k';
  if (scale === '4k' || scale === '3840') return '4k';
  if (scale === 'auto') return 'auto';
  if (scale === '1k' || scale === '1024') return '1k';
  if (/^\d+k$/i.test(scale)) return scale;
  return '1k';
}

export function inferMediaScale(size, storedScale) {
  if (storedScale && String(storedScale).trim()) return normalizeMediaScale(storedScale);
  if (!size || size === 'auto' || parseAspectRatio(size)) return 'auto';
  const pixels = parsePixelSize(size);
  if (!pixels) return 'auto';
  const normalized = `${pixels.width}x${pixels.height}`;
  const presetScale = Object.keys(IMAGE_SIZE_PRESETS).find(scale =>
    Object.values(IMAGE_SIZE_PRESETS[scale]).includes(normalized)
  );
  return presetScale ?? 'auto';
}

export function inferMediaRatio(size, fallback = '1:1') {
  if (!size || size === 'auto') return 'auto';
  if (IMAGE_RATIO_OPTIONS.some(item => item.value === size)) return size;
  if (parseAspectRatio(size)) return size;
  const preset = findPresetRatio(size);
  if (preset) return preset;
  const pixels = parsePixelSize(size);
  if (!pixels) return fallback;
  const target = pixels.width / pixels.height;
  return IMAGE_RATIO_OPTIONS
    .filter(item => item.value !== 'auto')
    .reduce((best, item) => {
      const current = item.width / item.height;
      const bestOption = IMAGE_RATIO_OPTIONS.find(option => option.value === best);
      const bestRatio = (bestOption?.width || 1) / Math.max(1, bestOption?.height || 1);
      return Math.abs(current - target) < Math.abs(bestRatio - target) ? item.value : best;
    }, fallback);
}

export function alignDimension(value, enabled = true) {
  const num = Math.max(1, Math.floor(Number(value) || 1));
  return enabled ? Math.ceil(num / DIMENSION_STEP) * DIMENSION_STEP : num;
}

export function computeMediaSize(scale, ratio) {
  if (ratio === 'auto' || !ratio) return 'auto';
  const normalizedScale = normalizeMediaScale(scale);
  if (normalizedScale === 'auto') return ratio;
  const preset = IMAGE_SIZE_PRESETS[normalizedScale]?.[ratio];
  if (preset) return preset;
  const parsed = parseAspectRatio(ratio);
  if (!parsed) return 'auto';
  const longSide = normalizedScale === '4k' ? 3840 : normalizedScale === '2k' ? 2048 : 1536;
  const landscape = parsed.width >= parsed.height;
  const width = landscape ? longSide : (longSide * parsed.width) / parsed.height;
  const height = landscape ? (longSide * parsed.height) / parsed.width : longSide;
  const round16 = val => Math.max(16, Math.round(val / 16) * 16);
  return `${round16(width)}x${round16(height)}`;
}

export function readMediaDimensions(size, scale, ratio) {
  const pixels = parsePixelSize(size);
  if (pixels) return pixels;
  if (ratio === 'auto' || !ratio) return { width: 0, height: 0 };
  const computedSize = computeMediaSize(scale === 'auto' ? '1k' : scale, ratio);
  return parsePixelSize(computedSize) || { width: 0, height: 0 };
}

function gcd(a, b) {
  let x = Math.abs(Math.round(a)), y = Math.abs(Math.round(b));
  while (y) { const t = y; y = x % y; x = t; }
  return x || 1;
}

export function resolveImageRequestParams(size, imageScale) {
  const raw = String(size || '').trim();
  const effectiveScale = inferMediaScale(raw, imageScale);
  const resolution = effectiveScale !== 'auto' ? effectiveScale.toUpperCase() : undefined;
  if (!raw || raw.toLowerCase() === 'auto') {
    return { size: undefined, ratio: undefined, resolution, resolvedSize: resolution || 'auto' };
  }
  const pixels = parsePixelSize(raw);
  if (pixels) {
    const normalized = `${pixels.width}x${pixels.height}`;
    const d = gcd(pixels.width, pixels.height);
    const ratio = findPresetRatio(normalized) ?? `${pixels.width / d}:${pixels.height / d}`;
    return { size: normalized, ratio, resolution, resolvedSize: normalized };
  }
  const ratioObj = parseAspectRatio(raw);
  if (ratioObj) {
    const computed = effectiveScale !== 'auto' ? computeMediaSize(effectiveScale, raw) : undefined;
    return {
      size: computed,
      ratio: raw,
      resolution,
      resolvedSize: computed || resolution || raw
    };
  }
  throw new Error('图像尺寸格式不支持，请使用自动、比例（如 16:9）或像素尺寸（如 1024x1024）。');
}

export function imageQualityLabel(value) {
  return IMAGE_QUALITY_OPTIONS.find(item => item.value === value)?.label || '自动';
}

export function imageSizeLabel(size, storedScale) {
  const scale = inferMediaScale(size, storedScale);
  const ratio = inferMediaRatio(size);
  const scaleText = scale === 'auto' ? '' : scale.toUpperCase();
  const pixels = parsePixelSize(size);
  if (pixels && !findPresetRatio(`${pixels.width}x${pixels.height}`)) {
    return `${pixels.width}×${pixels.height}`;
  }
  if (ratio === 'auto' || !size || size === 'auto') {
    return scaleText ? `${scaleText} · 自动` : '自动';
  }
  return scaleText ? `${scaleText} · ${ratio}` : ratio;
}

export function imageSettingsSummary(settings = {}) {
  const quality = imageQualityLabel(settings.quality || 'auto');
  const size = imageSizeLabel(settings.size || 'auto', settings.imageScale);
  const count = Math.max(1, Math.min(6, Math.floor(Math.abs(Number(settings.count)) || 1)));
  const parts = [quality, size];
  if (settings.background === 'transparent') parts.push('透明');
  parts.push(`${count} 张`);
  return parts.join(' · ');
}
