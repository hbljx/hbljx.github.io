// Shared by the liquid desktop and the pixel jukebox. Search returns metadata only.
const tracksUrl = 'https://api.audius.co/v1/tracks';
const limit = 15;

function artworkUrls(artwork) {
  // Audius replicates covers across nodes. Only request small cover images.
  const image = /^(https:\/\/[a-z0-9.-]+\.[a-z]+)(\/content\/[a-z0-9]+\/150x150\.jpg)$/i
    .exec(artwork?.['150x150']);
  if (!image) return [];
  const mirrors = Array.isArray(artwork.mirrors) ? artwork.mirrors.slice(0, 3) : [];
  return [...new Set([image[1], ...mirrors])]
    .filter(host => typeof host === 'string' && /^https:\/\/[a-z0-9.-]+\.[a-z]+$/i.test(host))
    .map(host => host + image[2]);
}

function publicTrack(item) {
  if (typeof item?.id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(item.id) ||
      typeof item.title !== 'string' || !item.title.trim() ||
      item.is_available !== true || item.is_streamable !== true || item.access?.stream !== true ||
      item.is_delete || item.is_unlisted || item.is_stream_gated || item.stream_conditions ||
      item.allowed_api_keys?.length || item.access_authorities?.length) return null;

  const page = item.permalink;
  const artist = typeof item.user?.name === 'string' && item.user.name.trim();
  return {
    id: 'audius:' + item.id,
    title: item.title.trim().slice(0, 200),
    artist: artist ? artist.slice(0, 120) : '未知音乐人',
    album: 'Audius',
    duration: Number.isFinite(item.duration) && item.duration > 0 ? Math.floor(item.duration) : 0,
    isOnline: true,
    // Use the official endpoint at play time. Signed node URLs expire.
    audioUrl: tracksUrl + '/' + item.id + '/stream',
    pageUrl: typeof page === 'string' && /^\/[\w.-]+\/[^/\\?#\s]+$/.test(page)
      ? 'https://audius.co' + page : '',
    artwork: artworkUrls(item.artwork)
  };
}

export async function searchAudius(query, signal) {
  const url = new URL(tracksUrl + '/search');
  url.searchParams.set('query', query.trim());
  url.searchParams.set('limit', limit);
  const response = await fetch(url, { signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' });
  if (!response.ok) return { status: response.status };
  const { data } = await response.json();
  if (!Array.isArray(data)) return { status: 502, reason: 'format' };
  const tracks = new Map();
  for (const item of data.slice(0, limit)) {
    const track = publicTrack(item);
    if (track) tracks.set(track.id, track);
  }
  return { list: [...tracks.values()] };
}
