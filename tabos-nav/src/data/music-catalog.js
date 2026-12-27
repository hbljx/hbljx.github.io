import config from '../../../home.config.js';
import { searchAudius } from '../../../navigation/music-audius.js';

export const providers = {
  audius: { title: 'Audius', stream: true },
  qq: { title: 'QQ 音乐', field: 'mid', label: '歌曲 MID' },
  kugou: { title: '酷狗音乐', field: 'id', label: '歌曲 ID' }
};

// Only a public origin belongs here. Never pass credentials or a query from config.
export function catalogOrigin(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.hostname === 'api.chksz.com' ||
        url.username || url.password || url.pathname !== '/' || url.search || url.hash) return '';
    return url.origin;
  } catch {
    return '';
  }
}

export const endpoint = catalogOrigin(config.music?.endpoint);

export function officialPage(source, value, byId) {
  const text = encodeURIComponent(value);
  if (source === 'audius') return 'https://audius.co/search/' + text;
  if (source === 'qq') {
    return byId ? 'https://y.qq.com/n/ryqq/songDetail/' + text : 'https://y.qq.com/n/ryqq/search?w=' + text;
  }
  return byId ? 'https://www.kugou.com/song/#hash=' + text
    : 'https://www.kugou.com/yy/html/search.html#searchType=song&searchKeyWord=' + text;
}

export async function queryCatalog(source, params, signal) {
  if (source === 'audius') return searchAudius(params.msg, signal);
  const url = new URL('/api/' + source + '_music', endpoint);
  url.search = new URLSearchParams(params).toString();
  const response = await fetch(url, { signal, credentials: 'omit', redirect: 'error', cache: 'no-store' });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    return { status: response.status, reason: error?.reason };
  }
  const data = await response.json();
  if (!data?.song && !Array.isArray(data?.list)) throw new Error('Invalid catalog response');
  return data;
}
