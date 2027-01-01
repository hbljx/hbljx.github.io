import assert from 'node:assert/strict';
import { parseTimedLyrics } from '../navigation/music-timed-lyrics.js';
import { prepareLyrics } from '../navigation/music-lyrics.js';

const yrc = [
  '{"t":0,"c":[{"tx":"metadata"}]}',
  '[4600,200](4600,200,0)末',
  '[1200,1700](1300,500,0)甲🎧(1800,900,0)乙丙',
  '[2000,1000](2500,450,0)逆(2200,100,0)序'
].join('\r\n');
const qrc = '[ti:metadata]\n[1000,800]甲乙(1010,300) 丙(1310,490)';
const lrc = '[offset:100]\n[ti:metadata]\n[00:02.00][00:04.00]丁\nno timing';
const entries = parseTimedLyrics({ yrc, qrc, lrc }, 10);
assert.deepEqual(entries.map(({ time, text }) => [time, text]), [[1.2, '甲🎧乙丙'], [4.6, '末']]);
assert.deepEqual(prepareLyrics(entries, '测试', 10).lines[1].times, [1.3, 1.3, 1.8, 1.8]);
for (const invalid of ['[1000,300]文本', '[1000,300](500,200,0)甲', '[1000,300](1000,20,0)乙(1020,坏)丙', null]) {
  const [line] = parseTimedLyrics({ yrc: invalid, qrc, lrc });
  assert.equal(line.text, '甲乙 丙');
  assert.deepEqual(line.words.map(cue => cue.time), [1.01, 1.01, 1.31, 1.31]);
}
assert.deepEqual(parseTimedLyrics({ yrc: qrc, qrc: yrc, lrc }), [
  { time: 1.9, text: '丁' }, { time: 3.9, text: '丁' }
]);
for (const data of [undefined, {}, { qrc: 12, lrc: {} }, { lrc: '[ar:metadata]\n未计时\n[00:90]无效' }]) {
  assert.deepEqual(parseTimedLyrics(data, 20), []);
}
console.log('Timed lyrics OK: YRC, QRC, LRC, Unicode, absolute cues and malformed input.');
