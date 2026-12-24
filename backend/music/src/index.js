// Only these two JSON catalogs can receive the Worker secret.
const routes = new Map([
  ['/api/qq_music', 'mid'],
  ['/api/kugou_music', 'id']
]);
const validId = /^[a-zA-Z0-9_-]{1,64}$/;
const validIndex = /^(?:[1-9]|[1-4]\d|50)$/;
const qualities = ['128k', '320k', 'flac', 'hires', 'master'];

function normalizeId(idKey, value) {
  const id = String(value ?? '');
  return idKey === 'id' && /^[\da-f]{32}$/i.test(id) ? id.toUpperCase() : id;
}

function catalogQuery(params, idKey) {
  const seen = new Set();
  for (const [name, value] of params) {
    if (seen.has(name) || !['msg', 'n', 'num', idKey, 'size', 'type'].includes(name)
        || !value.trim() || /[\u0000-\u001f\u007f]/.test(value)) return null;
    seen.add(name);
  }
  if (params.has('type') && params.get('type') !== 'json') return null;
  const query = new URLSearchParams({ type: 'json' });
  const byId = params.has(idKey);
  const byIndex = params.has('n');
  if (byId) {
    const id = normalizeId(idKey, params.get(idKey));
    if (!validId.test(id) || byIndex || params.has('msg')) return null;
    query.set(idKey, id);
  } else {
    const msg = params.get('msg')?.trim();
    if (!msg || msg.length > 100) return null;
    query.set('msg', msg);
    if (byIndex) {
      if (!validIndex.test(params.get('n'))) return null;
      query.set('n', params.get('n'));
    }
  }
  if (params.has('num')) {
    if (idKey !== 'mid' || byId || byIndex || !validIndex.test(params.get('num'))) return null;
    query.set('num', params.get('num'));
  }
  if (params.has('size')) {
    if (!(byId || byIndex) || !qualities.includes(params.get('size'))) return null;
    query.set('size', params.get('size'));
  }
  return query;
}

function label(value) {
  if (typeof value !== 'string' || /https?:\/\/|apikey\s*=/i.test(value)) return '';
  return value.trim().slice(0, 160);
}

function songInfo(item, idKey) {
  const id = normalizeId(idKey, item?.[idKey]);
  const name = label(item?.name);
  if (!validId.test(id) || !name) return null;
  const interval = /^(\d{1,4}):([0-5]\d)$/.exec(item.interval);
  const seconds = interval ? Number(interval[1]) * 60 + Number(interval[2]) : Number(item.duration);
  return {
    id, name, singer: label(item.singer), album: label(item.album),
    duration: Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0
  };
}

// Never relay the upstream response, media links, lyrics, headers or errors.
function catalogResult(data, idKey, query) {
  if (query.has(idKey) || query.has('n')) {
    const song = songInfo(data, idKey);
    if (!song || (query.has(idKey) && query.get(idKey) !== song.id)) return null;
    const format = label(data.format || data.bitrate).toLowerCase();
    song.format = qualities.includes(format) ? format : '';
    return { song };
  }
  if (!Array.isArray(data.list)) return null;
  const list = [];
  for (const [index, item] of data.list.slice(0, Number(query.get('num') || 50)).entries()) {
    const song = songInfo(item, idKey);
    if (song) list.push({ ...song, n: validIndex.test(item.n) ? Number(item.n) : index + 1 });
  }
  // A non-empty but unrecognizable list is a schema error, not zero matches.
  return data.list.length && !list.length ? null : { list };
}

// Both HTTP and JSON can carry provider errors. Only return fixed categories.
function providerError(code) {
  if (code >= 300 && code < 400) return 'redirect';
  switch (code) {
    case 400: return 'parameters';
    case 401: return 'auth';
    case 402: return 'quota';
    case 403: return 'denied';
    case 404: return 'missing';
    case 405: return 'method';
    case 429: return 'rate';
    case 502: return 'gateway';
    case 503: return 'offline';
    case 504: return 'timeout';
    default: return 'provider';
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const headers = {
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      Vary: 'Origin'
    };
    const fail = (status, reason) => new Response(JSON.stringify({ status, reason }), { status, headers });
    const upstreamFailure = code => {
      const reason = providerError(code);
      return fail(reason === 'rate' ? 429 : reason === 'timeout' ? 504 : 502, reason);
    };
    if (!origin || origin === 'null' || !env.SITE?.split(',').map(s => s.trim()).includes(origin)) {
      return fail(403);
    }
    headers['Access-Control-Allow-Origin'] = origin;
    const url = new URL(request.url);
    const idKey = routes.get(url.pathname);
    if (!idKey) return fail(404);
    if (request.method !== 'GET') return fail(405);
    const query = catalogQuery(url.searchParams, idKey);
    if (!query) return fail(400, 'parameters');
    const key = env.MUSIC_API_KEY?.trim();
    if (!key) return fail(503, 'configuration');
    if (!env.MUSIC_LIMIT) return fail(503, 'limiter');
    try {
      const client = request.headers.get('CF-Connecting-IP') || 'unknown';
      if (!(await env.MUSIC_LIMIT.limit({ key: client })).success) return fail(429, 'rate');
    } catch {
      return fail(503, 'limiter');
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    let stage = 'network';
    try {
      const upstream = new URL(url.pathname, 'https://api.chksz.com');
      upstream.search = query.toString();
      upstream.searchParams.set('apikey', key);
      const response = await fetch(upstream, {
        method: 'GET', headers: { Accept: 'application/json' },
        // On compatibility date 2026-05-15, 'error' throws before fetch.
        // Never follow a redirect. The response.ok check below rejects 3xx.
        redirect: 'manual', cache: 'no-store', signal: controller.signal
      });
      if (!response.ok) return upstreamFailure(response.status);
      stage = 'format';
      // Accept valid JSON even if the upstream labels it text/plain.
      const data = await response.json();
      const code = Number(data?.code);
      if (code >= 300) return upstreamFailure(code);
      if (data?.code != null && code !== 200 && code !== 0) return fail(502, 'format');
      const payload = (data?.list || data?.[idKey]) ? data : (data?.data ?? data);
      const result = catalogResult(payload, idKey, query);
      if (!result) return fail(502, 'format');
      const body = JSON.stringify(result);
      if (body.includes(key)) return fail(502, 'format');
      return new Response(body, { headers });
    } catch {
      return controller.signal.aborted ? fail(504, 'timeout') : fail(502, stage);
    } finally {
      clearTimeout(timeout);
    }
  }
};
