// Entries are track IDs. A queue is a snapshot of the view that started playback.
// The cursor also makes Previous retrace the actual order of a shuffled list.
function mix(ids, previous) {
  const result = ids.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  if (result[0] === previous) {
    const next = result.findIndex(id => id !== previous);
    if (next > 0) [result[0], result[next]] = [result[next], result[0]];
  }
  return result;
}

export function setOrder(m, ids, start, shuffle) {
  m.shuffle = shuffle;
  m.original = ids.slice();
  m.order = ids.slice();
  m.cursor = start;
  if (shuffle && ids.length) {
    const [first] = m.order.splice(start, 1);
    m.order = [first, ...mix(m.order)];
    m.cursor = 0;
  }
}

export function toggleShuffle(m) {
  if (m.shuffle) {
    const id = m.order[m.cursor];
    setOrder(m, m.original, Math.max(0, m.original.indexOf(id)), false);
  } else {
    setOrder(m, m.order, m.cursor, true);
  }
}

export function editQueue(m, from, to, insertId) {
  // Only edit the unplayed portion. An explicit edit supersedes the old order.
  const pending = m.order.slice(m.cursor + 1);
  if (insertId !== undefined) {
    const existing = pending.indexOf(insertId);
    if (existing >= 0) pending.splice(existing, 1);
    pending.splice(to, 0, insertId);
  } else if (from != null) {
    if (from < 0 || from >= pending.length) return;
    const [id] = pending.splice(from, 1);
    if (to != null) pending.splice(to, 0, id);
  } else {
    pending.length = 0;
  }
  m.order = [...m.order.slice(0, m.cursor + 1), ...pending];
  m.original = m.order.slice();
}

function recommendations(m) {
  const current = m.tracks.find(t => t.id === m.order[m.cursor]);
  const other = m.tracks.filter(t => !t.isOnline && t.id !== current?.id);
  const fresh = other.filter(t => !m.order.includes(t.id));
  const pool = fresh.length ? fresh : other;
  return mix(pool).sort((a, b) => Number(b.artist === current?.artist) - Number(a.artist === current?.artist))
    .map(t => t.id);
}

// Manual Next always skips, even in repeat-one. Only natural completion can stop.
export function advance(m, automatic) {
  if (!m.order.length) return false;
  if (automatic && m.repeat === 'one') return true;
  if (m.cursor + 1 < m.order.length) {
    m.cursor++;
    return true;
  }
  if (m.repeat === 'off') {
    if (m.autoplay) {
      const more = recommendations(m);
      if (more.length) {
        setOrder(m, more, 0, m.shuffle);
        return true;
      }
    }
    if (automatic) return false;
  }
  if (m.shuffle) m.order = mix(m.order, m.order[m.cursor]);
  m.cursor = 0;
  return true;
}

export function nextTitle(m) {
  if (!m.order.length) return '下一首';
  if (m.cursor + 1 === m.order.length && (m.shuffle || m.autoplay)) return '下一首 · ' + (m.shuffle ? '随机播放' : '自动连播');
  const id = m.order[(m.cursor + 1) % m.order.length];
  const next = m.tracks.find(t => t.id === id);
  return next ? '下一首 · ' + next.title + ' — ' + next.artist : '下一首';
}
