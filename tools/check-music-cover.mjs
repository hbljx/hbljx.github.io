import assert from 'node:assert/strict';
import { embeddedCover } from '../tabos-nav/src/data/music-cover.js';

const join = (...parts) => Buffer.concat(parts.map(p => Buffer.from(p)));
const int = n => Buffer.from([n >>> 24, n >>> 16, n >>> 8, n]);
const sync = n => Buffer.from([0, 0, n >> 7, n & 127]);
const jpeg = join([255, 216, 255], Buffer.alloc(150));
const png = join([137, 80, 78, 71, 13, 10, 26, 10], Buffer.alloc(32));
const cover = bytes => embeddedCover(new Blob([bytes]));

function frame(version, image, type) {
  const body = join([1], 'image/jpeg\0', [type], Buffer.from('说明\0', 'utf16le'), image);
  return join('APIC', (version === 4 ? sync : int)(body.length), [0, 0], body);
}
function id3(version, ...frames) {
  const body = join(...frames);
  return join('ID3', [version, 0, 0], sync(body.length), body);
}
for (const v of [3, 4]) {
  const tag = id3(v, frame(v, png, 4), frame(v, jpeg, 3));
  const result = await cover(tag);
  assert.equal(result.type, 'image/jpeg');
  assert.deepEqual(Buffer.from(await result.arrayBuffer()), jpeg);
  assert.equal(await cover(tag.subarray(0, -1)), null);
  assert.equal(await cover(id3(v, frame(v, '<svg>untrusted</svg>', 3))), null);
}

const block = join(int(3), int(9), 'image/png', int(0), Buffer.alloc(16), int(png.length), png);
assert.equal((await cover(join('fLaC', [134, 0, 0, block.length], block))).type, 'image/png');
assert.equal(await cover(join('fLaC', [134, 0, 0, 2, 0, 0])), null);
const box = (name, body) => join(int(body.length + 8), name, body);
const data = box('data', join(int(13), int(0), jpeg));
const meta = box('meta', join(int(0), box('ilst', box('covr', data))));
const m4a = join(box('ftyp', 'M4A '), box('mdat', Buffer.alloc(65536)), box('moov', box('udta', meta)));
assert.equal((await cover(m4a)).size, jpeg.length);
assert.equal(await cover(m4a.subarray(0, -1)), null);
assert.equal(await cover('no metadata'), null);
console.log('Cover metadata OK: ID3v2.3/4, FLAC, M4A, missing and malformed tags.');
