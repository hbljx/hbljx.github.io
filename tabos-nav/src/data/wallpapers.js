import config from '../../../home.config.js';

const remaining = new Map();
const current = new Map();
const retainedImages = new Map();
let requestSeq = 0;

// Draw without replacement and avoid showing the same slot across cycles or reloads.
function nextSlot(feed) {
  const storageKey = 'wallpaper-last-' + feed;
  let slots = remaining.get(feed);
  if (!slots?.length) {
    slots = Array.from({ length: config.wallpaper.gallerySize[feed] }, (_, i) => i + 1);
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    if (!current.has(feed)) {
      try { current.set(feed, Number(sessionStorage.getItem(storageKey))); } catch {}
    }
    remaining.set(feed, slots);
  }
  if (slots[slots.length - 1] === current.get(feed)) slots.unshift(slots.pop());
  return slots.pop();
}

function withCacheBuster(rawUrl) {
  const url = new URL(rawUrl, window.location.href);
  url.searchParams.set('_t', `${Date.now()}-${++requestSeq}`);
  return url.href;
}

function findImageUrlInJson(node, depth = 0) {
  if (!node || depth > 5) return '';
  if (typeof node === 'string') {
    const s = node.trim();
    return /^https?:\/\/\S+/i.test(s) ? s : '';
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

function decodeDirectImage(url, signal) {
  if (signal.aborted) return Promise.reject(new Error('Wallpaper request cancelled'));
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.referrerPolicy = 'no-referrer';
    const cleanup = () => {
      signal.removeEventListener('abort', onAbort);
      image.onload = null;
      image.onerror = null;
    };
    const onAbort = () => {
      cleanup();
      image.src = '';
      reject(new Error('Wallpaper request cancelled'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    image.onload = () => {
      image.decode().then(
        () => {
          cleanup();
          if (signal.aborted || !image.naturalWidth) {
            image.src = '';
            reject(new Error('Invalid wallpaper'));
          } else {
            resolve(image);
          }
        },
        (err) => {
          cleanup();
          image.src = '';
          reject(err);
        }
      );
    };
    image.onerror = () => {
      cleanup();
      image.src = '';
      reject(new Error('Wallpaper unavailable'));
    };
    image.src = url;
  });
}

async function loadBlobImage(url, signal, cacheMode = 'default') {
  const response = await fetch(url, { cache: cacheMode, signal });
  if (!response.ok) throw new Error('Wallpaper unavailable');
  const blob = await response.blob();
  // Some static servers label WebP as binary. Require successful decoding in either case.
  if (!/^(image\/(webp|avif|png|jpeg|gif)|application\/octet-stream)(;|$)/.test(blob.type)) {
    throw new Error('Invalid wallpaper');
  }
  const image = new Image();
  image.src = URL.createObjectURL(blob);
  try {
    await image.decode();
    if (signal.aborted) throw new Error('Wallpaper request cancelled');
    return image.src;
  } catch (error) {
    URL.revokeObjectURL(image.src);
    throw error;
  }
}

async function loadRemoteWallpaper(feed, baseRemoteUrl, signal) {
  const targetUrl = withCacheBuster(baseRemoteUrl);
  try {
    // Use no-cors <img> loading first so cross-origin image streams / 302 redirects work without CORS headers.
    const image = await decodeDirectImage(targetUrl, signal);
    retainedImages.set(feed, image);
    return image.src;
  } catch (directError) {
    if (signal.aborted) throw directError;
    // Fallback for JSON-returning random wallpaper APIs that permit CORS.
    const response = await fetch(withCacheBuster(baseRemoteUrl), {
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal
    });
    if (!response.ok) throw new Error('Wallpaper API unavailable');
    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (contentType.startsWith('image/')) {
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      try {
        await decodeDirectImage(blobUrl, signal);
        retainedImages.delete(feed);
        return blobUrl;
      } catch (err) {
        URL.revokeObjectURL(blobUrl);
        throw err;
      }
    }
    const payload = await response.json();
    const extractedUrl = findImageUrlInJson(payload);
    if (!extractedUrl) throw new Error('Invalid wallpaper API payload');
    const image = await decodeDirectImage(extractedUrl, signal);
    retainedImages.set(feed, image);
    return image.src;
  }
}

export function getRetainedWallpaperImage(feed) {
  return retainedImages.get(feed) || null;
}

export function releaseRetainedWallpaper(feed) {
  retainedImages.delete(feed);
}

export async function loadWallpaper(feed, signal) {
  const endpoint = config.wallpaper.endpoint?.trim().replace(/\/+$/, '');
  const directFeedUrl = config.wallpaper.feeds?.[feed]?.trim() || '';
  const remoteBaseUrl = endpoint ? `${endpoint}/${feed}` : directFeedUrl;

  // Try the live API first when configured, then fall back to the bundled same-origin gallery.
  const attempts = remoteBaseUrl ? 3 : 2;
  for (let i = 0; i < attempts; i++) {
    if (signal.aborted) throw new Error('Wallpaper request cancelled');
    const slot = remoteBaseUrl && !i ? null : nextSlot(feed);
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(abort, 12000);
    try {
      if (!slot) {
        const liveUrl = await loadRemoteWallpaper(feed, remoteBaseUrl, controller.signal);
        return { url: liveUrl, source: 'live' };
      }
      const localUrl = `../assets/wallpapers/${feed}-${slot}.webp`;
      const image = await loadBlobImage(localUrl, controller.signal, 'default');
      retainedImages.delete(feed);
      current.set(feed, slot);
      try { sessionStorage.setItem('wallpaper-last-' + feed, String(slot)); } catch {}
      return { url: image, source: remoteBaseUrl ? 'fallback' : 'local' };
    } catch (error) {
      if (signal.aborted || i === attempts - 1) throw error;
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
    }
  }
}
