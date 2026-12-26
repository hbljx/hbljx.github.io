import config from '../../../home.config.js';

const remaining = new Map();
const current = new Map();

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

async function loadImage(url, signal, cacheMode = 'default') {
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

export async function loadWallpaper(feed, signal) {
  const endpoint = config.wallpaper.endpoint?.trim().replace(/\/+$/, '');
  // A custom live proxy is optional. Pages always includes a same-origin gallery.
  const attempts = endpoint ? 3 : 2;
  for (let i = 0; i < attempts; i++) {
    if (signal.aborted) throw new Error('Wallpaper request cancelled');
    const slot = endpoint && !i ? null : nextSlot(feed);
    const url = slot ? `../assets/wallpapers/${feed}-${slot}.webp` : `${endpoint}/${feed}?t=${Date.now()}`;
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(abort, 12000);
    try {
      const image = await loadImage(url, controller.signal, slot ? 'default' : 'no-cache');
      if (slot) {
        current.set(feed, slot);
        try { sessionStorage.setItem('wallpaper-last-' + feed, String(slot)); } catch {}
      }
      return image;
    } catch (error) {
      if (signal.aborted || i === attempts - 1) throw error;
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
    }
  }
}
