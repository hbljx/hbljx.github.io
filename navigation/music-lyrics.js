// Standard LRC and enhanced LRC with inline <mm:ss.xx> word cues.
const timestamp = match => Number(match[1]) * 60 + Number(match[2])
  + Number((match[3] || '').padEnd(3, '0')) / 1000;

export function parseLrc(raw, duration = 180) {
  if (typeof raw !== 'string') return [];
  const offset = Number(raw.match(/\[offset:\s*([+-]?\d+)\s*\]/i)?.[1] || 0) / 1000;
  const entries = [];
  const plain = [];
  const stamp = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
  const word = /<(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?>/g;
  for (const row of raw.split(/\r?\n/)) {
    const line = row.trim();
    if (!line || /^\[(ti|ar|al|by|au|length|re|ve|offset):.*\]$/i.test(line)) continue;
    const stamps = [...line.matchAll(stamp)];
    const body = line.replace(stamp, '').trim();
    const text = body.replace(word, '').trim();
    if (!text) continue;
    if (!stamps.length) {
      if (!/^\[.*\]$/.test(text)) plain.push(text);
      continue;
    }
    const cues = [...body.matchAll(word)];
    for (const m of stamps) {
      const start = timestamp(m);
      const item = { time: Math.max(0, start - offset), text };
      if (cues.length) {
        const shift = start - timestamp(stamps[0]) - offset;
        const words = [{ index: 0, time: item.time }];
        for (let i = 0; i < cues.length; i++) {
          const c = cues[i];
          const index = [...body.slice(0, c.index).replace(word, '').trimStart()].length;
          const time = Math.max(item.time, timestamp(c) + shift);
          if (index === words[words.length - 1].index) words[words.length - 1].time = time;
          else if (time >= words[words.length - 1].time) words.push({ index, time });
        }
        item.words = words;
      }
      entries.push(item);
    }
  }
  if (entries.length) return entries.sort((a, b) => a.time - b.time);
  const step = (duration || 180) / Math.max(1, plain.length);
  return plain.map((text, i) => ({ text, time: i * step }));
}

// Keep credits available in the song details, outside the synchronized text.
export function prepareLyrics(entries, title, duration) {
  const credits = [];
  const lines = [];
  const normalized = s => s.replace(/[\s()（）-]/g, '').toLowerCase();
  const heading = normalized(title);
  for (const entry of entries) {
    const { text, time } = entry;
    const isTitle = time === 0 && heading && normalized(text).startsWith(heading);
    const isSource = time === 0 && /^欢迎来访.*(?:www\.|https?:\/\/)/i.test(text);
    const isCredit = /^(演唱|作词|词|作曲|曲|编曲|和声|吉他|混音|缩混|母带|制作|录音|监制|出品|宣推|原唱|翻唱|策划|发行|歌手|词曲)[^:：]{0,32}[:：]/.test(text);
    if (isTitle || isSource || isCredit || /未经著作权人许可/.test(text)) {
      if (text !== title) credits.push(text);
    } else {
      lines.push(entry);
    }
  }
  if (lines[0]?.time > 0.35) lines.unshift({ text: '前奏', time: 0, intro: true });
  return { credits, lines: lines.map((line, i) => {
    const chars = [...line.text];
    // Limit the inferred vocal interval so long instrumental breaks stay quiet.
    const end = Math.min(lines[i + 1]?.time ?? (duration || Infinity),
      line.time + Math.max(2, chars.length * 0.58));
    const cues = line.words || [{ index: 0, time: line.time }];
    let cue = 0;
    const times = chars.map((_, index) => {
      while (cue + 1 < cues.length && cues[cue + 1].index <= index) cue++;
      const a = cues[cue];
      const b = cues[cue + 1] || { index: chars.length, time: Math.max(end, a.time) };
      return a.time + (b.time - a.time) * (index - a.index) / (b.index - a.index);
    });
    return { ...line, times };
  }) };
}

export function indexAt(items, time) {
  let low = 0;
  let high = items.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (items[mid].time <= time) low = mid + 1;
    else high = mid;
  }
  return Math.max(0, low - 1);
}
