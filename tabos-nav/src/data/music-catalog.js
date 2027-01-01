import config from '../../../home.config.js';
import { searchAudius } from '../../../navigation/music-audius.js';
import { platforms } from '../../../navigation/music-chksz.js';
export { officialPage } from '../../../navigation/music-chksz.js';

export const providers = {
  qq: platforms.qq,
  kugou: platforms.kugou,
  netease: platforms.netease,
  audius: { title: 'Audius', stream: true }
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

// Optional legacy metadata service, never given a listener's key.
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
