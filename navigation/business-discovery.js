// Calendar days in the reader's timezone, including days spanning a clock change.
export function localDay(now = new Date()) {
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
}

export function normalize(text) {
  return text.normalize('NFKC').toLowerCase().replace(/[\s·，。！？、,?!：:]/gu, '');
}

export function indexDirectory(data) {
  const ids = new Set(['today', 'all', 'starred']);
  function register(id) {
    if (!/^[a-z0-9-]+$/.test(id) || ids.has(id)) throw new Error('Invalid or duplicate directory ID');
    ids.add(id);
  }
  return data.groups.map(group => {
    register(group.id);
    if (!/^[a-z0-9-]+$/.test(group.icon) || !/^[a-z]+$/.test(group.color)) throw new Error('Invalid topic style');
    if (!group.items.length) throw new Error('Empty topic');
    const items = group.items.map(item => {
      register(item.id);
      const url = new URL(item.url);
      if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Invalid URL');
      const host = url.hostname.replace(/^www\./i, '');
      const keys = [item.name, item.prompt, ...item.aliases].map(normalize);
      const context = [group.title, group.question, item.description, item.format, item.date || '', item.perspective || ''].map(normalize);
      return { ...item, url: url.href, host, topic: group.id, keys, context };
    });
    return { ...group, items };
  });
}

export function ranked(sites, keyword) {
  const q = normalize(keyword);
  if (!q) return sites;
  function score(site) {
    if (site.keys[0] === q) return 0;
    if (site.keys.includes(q)) return 1;
    if (site.keys.some(value => value.includes(q))) return 2;
    if (site.host.includes(q.replace(/^www\.(?=.)/, ''))) return 3;
    if (site.context.some(value => value.includes(q))) return 4;
    return 5;
  }
  return sites.map(site => ({ site, score: score(site) }))
    .filter(match => match.score < 5)
    .sort((a, b) => a.score - b.score).map(match => match.site);
}

// Keep the question on a predictable rotation. Mix the other five fields, giving
// unseen sources priority, then older visits. Never use visit counts as weights.
export function picksForDay(groups, visits, previous, day, shuffle = false) {
  const pool = groups.filter(group => !group.feature);
  const question = pool[day % pool.length];
  const old = new Set(previous?.ids || []);
  const count = Math.min(pool.length, 6);
  const kept = pool.flatMap(group => group.items.filter(site => old.has(site.id)));
  if (!shuffle && day === previous?.day && previous.ids.length === count && kept.length === count && new Set(kept.map(s => s.topic)).size === count) {
    const byId = new Map(kept.map(site => [site.id, site]));
    return { question, picks: previous.ids.map(id => byId.get(id)) };
  }
  const previousTopics = new Set(kept.map(site => site.topic));
  const shown = previous?.shown || {};
  const candidates = pool.map(group => {
    const options = group.items.map(site => ({
      site, last: visits[site.id] || 0, shown: shown[site.id] || 0, tie: Math.random(),
    })).sort((a, b) => a.last - b.last || a.shown - b.shown || a.tie - b.tie);
    return options.find(o => !old.has(o.site.id)) || options[0];
  });
  const tier = entry => !shuffle && entry.site.topic === question.id ? -1 : Number(previousTopics.has(entry.site.topic));
  candidates.sort((a, b) => tier(a) - tier(b) || a.last - b.last || a.shown - b.shown || a.tie - b.tie);
  return { question, picks: candidates.slice(0, count).map(entry => entry.site) };
}
