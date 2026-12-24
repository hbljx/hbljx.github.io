// Private wallpaper reverse-proxy Worker.
// Upstream API URLs live exclusively in Cloudflare Worker Secrets
// (SCENERY_API_URL and BEAUTY_API_URL) so visitors never see them in
// page source, DOM, or browser DevTools Network requests.

const FEEDS = {
  scenery: 'SCENERY_API_URL',
  beauty: 'BEAUTY_API_URL',
};

function parseAllowedOrigins(raw) {
  return String(raw || '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

function isOriginPermitted(request, allowed) {
  if (!allowed.length) return true;
  const origin = request.headers.get('Origin');
  if (origin) return allowed.includes(origin);
  const referer = request.headers.get('Referer');
  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      return allowed.includes(refOrigin);
    } catch {
      return false;
    }
  }
  return true;
}

function findImageUrlInJson(node, depth = 0) {
  if (!node || depth > 5) return '';
  if (typeof node === 'string') {
    const s = node.trim();
    if (/^https?:\/\/\S+/i.test(s)) return s;
    return '';
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      const hit = findImageUrlInJson(item, depth + 1);
      if (hit) return hit;
    }
    return '';
  }
  if (typeof node === 'object') {
    for (const key of ['compressedUrl', 'imageUrl', 'imgUrl', 'url', 'src', 'originUrl', 'data', 'result']) {
      if (key in node) {
        const hit = findImageUrlInJson(node[key], depth + 1);
        if (hit) return hit;
      }
    }
    for (const val of Object.values(node)) {
      const hit = findImageUrlInJson(val, depth + 1);
      if (hit) return hit;
    }
  }
  return '';
}

export default {
  async fetch(request, env) {
    const allowed = parseAllowedOrigins(env.SITE);
    const origin = request.headers.get('Origin');
    const cors = origin && (!allowed.length || allowed.includes(origin))
      ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' }
      : !allowed.length
        ? { 'Access-Control-Allow-Origin': '*' }
        : {};

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...cors,
          'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
          'Access-Control-Max-Age': '86400',
        },
      });
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: cors });
    }

    if (!isOriginPermitted(request, allowed)) {
      return new Response('Forbidden', { status: 403, headers: cors });
    }

    const url = new URL(request.url);
    const seg = url.pathname.replace(/^\/+|\/+$/g, '').split('/').pop() || url.searchParams.get('feed') || '';
    const secretKey = FEEDS[seg];
    if (!secretKey) {
      return new Response('Not found', { status: 404, headers: cors });
    }

    const upstreamEndpoint = env[secretKey];
    if (!upstreamEndpoint) {
      return new Response('Feed not configured', { status: 503, headers: cors });
    }

    try {
      const forwardHeaders = {
        Accept: 'image/avif,image/webp,image/apng,image/*,application/json;q=0.9,*/*;q=0.8',
        'User-Agent':
          request.headers.get('User-Agent') ||
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      };

      // Append a cache-busting nonce so upstream never returns a stale edge cache entry.
      const targetUrl = new URL(upstreamEndpoint);
      targetUrl.searchParams.set('_t', String(Date.now()));

      let upstream = await fetch(targetUrl.toString(), {
        method: 'GET',
        redirect: 'follow',
        headers: forwardHeaders,
        signal: AbortSignal.timeout(12000),
      });

      if (!upstream.ok) {
        return new Response('Upstream unavailable', { status: 502, headers: cors });
      }

      const contentType = (upstream.headers.get('Content-Type') || '').toLowerCase();

      // If the upstream random API returns JSON containing an image URL, fetch the image server-side
      // so the upstream CDN address is also completely hidden from the browser.
      if (contentType.includes('application/json') || contentType.includes('text/plain')) {
        const payload = await upstream.json().catch(() => null);
        const imageUrl = findImageUrlInJson(payload);
        if (!imageUrl) {
          return new Response('Invalid upstream payload', { status: 502, headers: cors });
        }
        upstream = await fetch(imageUrl, {
          method: 'GET',
          redirect: 'follow',
          headers: { ...forwardHeaders, Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8' },
          signal: AbortSignal.timeout(12000),
        });
        if (!upstream.ok) {
          return new Response('Upstream image unavailable', { status: 502, headers: cors });
        }
      }

      const finalType = upstream.headers.get('Content-Type') || 'image/jpeg';
      if (!finalType.toLowerCase().startsWith('image/') && !finalType.toLowerCase().includes('octet-stream')) {
        return new Response('Unexpected upstream media type', { status: 502, headers: cors });
      }

      return new Response(request.method === 'HEAD' ? null : upstream.body, {
        status: 200,
        headers: {
          ...cors,
          'Content-Type': finalType,
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          'Cross-Origin-Resource-Policy': 'cross-origin',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch {
      return new Response('Gateway timeout', { status: 504, headers: cors });
    }
  },
};
