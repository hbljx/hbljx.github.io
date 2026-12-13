// Chromium can probe a full minute of MP3 audio when the tag also contains
// an image stream. Remove only attached pictures from plain ID3v2.3 tags.
// Leave unknown formats, flagged tags and malformed files untouched.
export function withoutCover(mp3) {
  if (mp3.length < 10 || mp3.toString('ascii', 0, 3) !== 'ID3' ||
      mp3[3] !== 3 || mp3[5] !== 0 || mp3.subarray(6, 10).some(n => n > 127)) return mp3;
  const end = 10 + mp3.subarray(6, 10).reduce((size, byte) => size * 128 + byte, 0);
  if (end >= mp3.length) return mp3;
  let start = 10, removed = 0;
  const keep = [];
  for (let at = 10; at < end && mp3[at] !== 0;) {
    if (at + 10 > end) return mp3;
    const id = mp3.toString('latin1', at, at + 4);
    const next = at + 10 + mp3.readUInt32BE(at + 4);
    if (!/^[A-Z0-9]{4}$/.test(id) || next > end) return mp3;
    if (id === 'APIC') {
      keep.push(mp3.subarray(start, at));
      removed += next - at;
      start = next;
    }
    at = next;
  }
  if (!removed) return mp3;
  const header = Buffer.from(mp3.subarray(0, 10));
  // The tag size uses seven bits per byte, unlike the v2.3 frame sizes.
  let size = end - 10 - removed;
  for (let i = 9; i >= 6; i--, size >>>= 7) header[i] = size & 127;
  return Buffer.concat([header, ...keep, mp3.subarray(start)]);
}
