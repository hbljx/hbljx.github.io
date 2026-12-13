import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseLrc, prepareLyrics, indexAt } from '../navigation/music-lyrics.js';
import { BUNDLED_LYRICS } from '../navigation/music-lyrics-fallback.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const { tracks } = JSON.parse(read('navigation/music-playlist.json'));
for (const t of tracks) {
  const raw = read(t.lrc);
  const { lines, credits } = prepareLyrics(parseLrc(raw), t.title, t.duration);
  assert.equal(BUNDLED_LYRICS[t.lrc]?.trim(), raw.trim(), 'Stale bundled lyrics for ' + t.title);
  assert.ok(lines.length > 1);
  assert.ok(lines.every(({ text, times }) => times.length === [...text].length
    && times.every((sec, i) => Number.isFinite(sec) && sec >= (times[i - 1] || 0))));
  if (t.id === 'yizhi-hunshu') {
    assert.ok(credits.some(s => s.startsWith('作曲')));
    assert.equal(lines[0].intro, true);
    assert.equal(indexAt(lines, 19.43), 0);
    assert.equal(indexAt(lines, 19.44), 1);
  } else if (t.id === 'daitouniao-dj') {
    assert.ok(credits.some(s => s.startsWith('缩混')));
    assert.equal(lines[0].intro, true);
    assert.equal(lines[1].time, 2.21);
  }
}

const sample = '[00:03.0][00:10.0]<00:03.0>甲<00:03.5>乙丙<00:05.5>\n[offset:100]';
const { lines } = prepareLyrics(parseLrc(sample), '独立测试', 20);
assert.deepEqual(lines[1].times, [2.9, 3.4, 4.4]);
assert.deepEqual(lines[2].times, [9.9, 10.4, 11.4]);
assert.equal(lines[2].text, '甲乙丙');
assert.deepEqual(parseLrc('甲\n乙', 6).map(line => line.time), [0, 3]);
assert.deepEqual(prepareLyrics([], '空', 0).lines, []);
console.log('Lyrics OK: ' + tracks.length + ' tracks, credits, offsets, repeated lines, word cues and fallbacks.');
