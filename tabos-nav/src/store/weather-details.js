import { notify } from './state.js';

async function weatherJSON(url, params) {
  const response = await fetch(url + '?' + new URLSearchParams(params), {
    credentials: 'omit', signal: AbortSignal.timeout?.(10000)
  });
  if (!response.ok) throw new Error('天气服务暂不可用');
  return response.json();
}
export async function findCities(name) {
  const { results } = await weatherJSON('https://geocoding-api.open-meteo.com/v1/search', {
    name, language: 'zh', count: 6
  });
  return (results || []).map(c => ({
    city: c.name, region: [c.admin1, c.country].filter(Boolean).join(' · '),
    lat: c.latitude, lng: c.longitude
  }));
}
export function clothing(city) {
  if (city.isExample || !Number.isFinite(city.feelsLike)) return '更新实况后提供穿衣建议';
  const t = city.feelsLike;
  const text = t < 0 ? '羽绒服、围巾和手套' : t < 10 ? '厚外套搭配毛衣' : t < 18 ? '长袖和轻便外套'
    : t < 25 ? '薄长袖或衬衫' : '轻薄透气的短袖';
  return text + (city.high - city.low >= 10 ? '，早晚温差大，带件外套' : '') +
    (city.rainChance >= 60 || city.condition?.includes('雨') ? '，外出带伞' : '');
}
export function airLabel(aqi) {
  if (!Number.isFinite(aqi)) return '暂无数据';
  return Math.round(aqi) + ' · ' + (aqi <= 50 ? '优' : aqi <= 100 ? '良' : aqi <= 150 ? '轻度污染'
    : aqi <= 200 ? '中度污染' : aqi <= 300 ? '重度污染' : '严重污染');
}
export async function refreshConditions(city, daily, force = false) {
  if (!city || city.pendingDetails) return;
  if (force || !city.detailsAt || Date.now() - city.detailsAt >= 1800000) {
    city.pendingDetails = true;
    const coords = { latitude: city.lat, longitude: city.lng, timezone: 'auto' };
    const air = await weatherJSON('https://air-quality-api.open-meteo.com/v1/air-quality', {
      ...coords, current: 'us_aqi,pm2_5'
    }).catch(() => null);
    Object.assign(city, {
      aqi: air?.current?.us_aqi, pm: air?.current?.pm2_5,
      detailsAt: Date.now(), pendingDetails: false
    });
  }
  warnForRain(city, daily);
}
export function warnForRain(city, daily) {
  if (daily.rain && city.rainChance >= 60 && Date.now() - (daily.warned[city.city] || 0) > 21600000) {
    daily.warned[city.city] = Date.now();
    notify(city.city + ' · 降雨提醒', '未来 6 小时最高降雨概率 ' + city.rainChance + '%，出门记得带伞。');
  }
}
