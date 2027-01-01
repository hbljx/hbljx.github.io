// Read only bounded metadata from local files, never decode or upload the audio.
const maxBytes = 12 * 1024 * 1024;
const read = async (file, start, length) =>
  new Uint8Array(await file.slice(start, start + length).arrayBuffer());
const tag = (bytes, at) => String.fromCharCode(...bytes.subarray(at, at + 4));
const uint32 = (bytes, at) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(at);

// Ignore untrusted MIME labels, linked pictures, SVG and other active content.
function picture(bytes) {
  if (bytes.length < 12) return null;
  let type;
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) type = 'image/jpeg';
  else if (uint32(bytes, 0) === 0x89504e47 && uint32(bytes, 4) === 0x0d0a1a0a) type = 'image/png';
  else if (tag(bytes, 0) === 'RIFF' && tag(bytes, 8) === 'WEBP') type = 'image/webp';
  else if (tag(bytes, 0) === 'GIF8') type = 'image/gif';
  return type ? new Blob([bytes], { type }) : null;
}

function syncSize(bytes, at) {
  if (uint32(bytes, at) & 0x80808080) return NaN;
  return bytes.subarray(at, at + 4).reduce((size, n) => size * 128 + n, 0);
}

async function id3(file, header) {
  const version = header[3];
  const size = syncSize(header, 6);
  if (![3, 4].includes(version) || !size || size > maxBytes || size + 10 > file.size || header[5] & 128) return null;
  const bytes = await read(file, 10, size);
  // ID3v2.4 uses synchsafe sizes even for individual frames.
  const length = version === 4 ? syncSize : uint32;
  const start = header[5] & 64 ? length(bytes, 0) + (version === 3 ? 4 : 0) : 0;
  let fallback = null;
  for (let at = start; at + 10 <= size && bytes[at];) {
    const end = at + 10 + length(bytes, at + 4);
    if (!(end <= size)) break;
    const apic = tag(bytes, at) === 'APIC' && !bytes[at + 9];
    const frame = bytes.subarray(at + 10, end);
    at = end;
    if (!apic) continue;
    const mimeEnd = frame.indexOf(0, 1);
    if (mimeEnd < 0) continue;
    const step = frame[0] === 1 || frame[0] === 2 ? 2 : 1;
    // Skip the NUL-terminated picture description, including UTF-16 descriptions.
    let pos = mimeEnd + 2;
    while (pos < frame.length && (frame[pos] || (step === 2 && frame[pos + 1]))) pos += step;
    const image = picture(frame.subarray(pos + step));
    if (image && frame[mimeEnd + 1] === 3) return image;
    fallback ||= image;
  }
  return fallback;
}

async function flac(file) {
  let at = 4, fallback = null;
  for (let i = 0; i < 128 && at + 4 <= file.size; i++) {
    const block = await read(file, at, 4);
    const size = uint32(block, 0) & 0xffffff;
    at += 4;
    if (at + size > file.size || at + size > maxBytes) break;
    if ((block[0] & 127) === 6) {
      const bytes = await read(file, at, size);
      const desc = 8 + uint32(bytes, 4);
      const length = desc + 4 + uint32(bytes, desc) + 16;
      const end = length + 4 + uint32(bytes, length);
      if (end <= size) {
        const image = picture(bytes.subarray(length + 4, end));
        if (image && uint32(bytes, 0) === 3) return image;
        fallback ||= image;
      }
    }
    if (block[0] & 128) break;
    at += size;
  }
  return fallback;
}

// M4A can store moov after the entire audio stream. Skip mdat by its declared size.
async function m4a(file) {
  let remaining = 256;
  async function boxes(at, end, parent) {
    while (at + 8 <= end && remaining-- > 0) {
      const header = await read(file, at, 8);
      const size = uint32(header, 0);
      const name = tag(header, 4);
      if (size < 8 || at + size > end) break;
      if (parent === 'covr' && name === 'data' && size > 16 && size <= maxBytes) {
        return picture(await read(file, at + 16, size - 16));
      }
      if (['/moov', 'moov/udta', 'moov/meta', 'udta/meta', 'meta/ilst', 'ilst/covr'].includes(parent + '/' + name)) {
        const image = await boxes(at + (name === 'meta' ? 12 : 8), at + size, name);
        if (image) return image;
      }
      at += size;
    }
    return null;
  }
  return boxes(0, file.size, '');
}

export async function embeddedCover(file) {
  try {
    const header = await read(file, 0, 10);
    if (tag(header, 0).startsWith('ID3')) return await id3(file, header);
    if (tag(header, 0) === 'fLaC') return await flac(file);
    if (tag(header, 4) === 'ftyp') return await m4a(file);
  } catch { /* Missing or malformed metadata should never block playback. */ }
  return null;
}
