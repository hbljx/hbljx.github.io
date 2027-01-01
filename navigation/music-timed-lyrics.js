import { parseLrc } from './music-lyrics.js';

function parseWordLine(row, qrc) {
  const line = /^\[(\d{1,10}),(\d{1,10})\](.+)$/.exec(row.trim());
  if (!line || !Number(line[2])) return;
  const start = Number(line[1]);
  const end = start + Number(line[2]);
  // QRC puts the cue after each fragment, YRC before it. Both use absolute ms.
  const parts = line[3].trim().split(qrc
    ? /\((\d{1,10},\d{1,10})\)/
    : /\((\d{1,10},\d{1,10}),\d{1,10}\)/);
  if (qrc ? parts.pop() : parts.shift()) return;
  const words = [];
  let text = '', previous = start;
  for (let i = 0; i < parts.length; i += 2) {
    const [msText, durText] = parts[qrc ? i + 1 : i].split(',');
    const ms = Number(msText);
    const dur = Math.max(0, Number(durText) || 0);
    const fragment = parts[qrc ? i : i + 1];
    if (ms < previous || ms > end || !fragment || /\(\s*-?\d+\s*,/.test(fragment)) return;
    previous = ms;
    // prepareLyrics indexes Unicode code points and interpolates between cues.
    // Keep a multi-character fragment together at the supplied timestamp, while
    // retaining sub-character spanStart/spanEnd for smooth karaoke rendering.
    const clean = text ? fragment : fragment.trimStart();
    const chars = [...clean];
    if (!chars.length) continue;
    for (let c = 0; c < chars.length; c++) {
      text += chars[c];
      words.push({
        index: words.length,
        time: ms / 1000,
        spanStart: (ms + dur * (c / chars.length)) / 1000,
        spanEnd: (ms + dur * ((c + 1) / chars.length)) / 1000
      });
    }
  }
  if (!text) return;
  text = text.trimEnd();
  words.length = [...text].length;
  return { time: start / 1000, endTime: end / 1000, text, words };
}

export function parseTimedLyrics(data, duration) {
  for (const format of ['yrc', 'qrc']) {
    if (typeof data?.[format] !== 'string') continue;
    const entries = data[format].split(/\r?\n/).map(row => parseWordLine(row, format === 'qrc')).filter(Boolean);
    if (entries.length) return entries.sort((a, b) => a.time - b.time);
  }
  if (typeof data?.lrc !== 'string') return [];
  // parseLrc can distribute plain text across a track. Only pass timed rows and offsets.
  const timed = data.lrc.split(/\r?\n/).filter(row =>
    /^\s*\[(?:\d{1,3}:[0-5]\d(?:[.:]\d{1,3})?|offset:\s*[+-]?\d+\s*)\]/i.test(row));
  return parseLrc(timed.join('\n'), duration);
}
