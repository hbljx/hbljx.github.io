const text = value => typeof value === 'string' && value !== '未填写' ? value.trim() : '';
const fold = value => String(value ?? '').normalize('NFKC').trim().toLowerCase();
const keys = ['name', 'nickname', 'company', 'job', 'address', 'birthday', 'wechat', 'qq', 'website', 'notes', 'tag'];

export function cleanPhone(number) {
  return fold(number).replace(/^tel:/, '').replace(/%23/gi, '#').replace(/%2b/gi, '+')
    .replace(/[^\d*#+]/g, '').replace(/(?!^)\+/g, '');
}
export function phoneLink(number) {
  const n = cleanPhone(number);
  return /\d/.test(n) ? 'tel:' + n.replaceAll('#', '%23') : null;
}
export function phones(c) {
  return [c.phone, ...(Array.isArray(c.extraPhones) ? c.extraPhones : [])].map(text).filter(Boolean);
}
export function emails(c) {
  return [c.email, ...(Array.isArray(c.extraEmails) ? c.extraEmails : [])].map(text).filter(Boolean);
}
// The browser provides pinyin collation offline. Compare against first syllables
// instead of sending names to a transliteration service.
const collate = new Intl.Collator('zh-CN-u-co-pinyin');
const boundaries = [...'阿八嚓咑妸发旮铪讥咔垃妈拿噢啪七呥仨他挖夕丫匝'];
const alphabet = 'abcdefghjklmnopqrstwxyz';
function initials(name) {
  return [...(name || '')].map(char=>{
    if (!/[\u4e00-\u9fff]/.test(char)) return char.toLowerCase();
    let low=0, high=boundaries.length;
    while (low<high) {
      const mid=(low+high)>>>1;
      if (collate.compare(char,boundaries[mid])<0) high=mid;
      else low=mid+1;
    }
    return alphabet[Math.max(0,low-1)];
  }).join('');
}
export function matchContact(c, query) {
  const q = fold(query);
  if (!q || [...keys.map(key => c[key]), ...emails(c)].some(value => fold(value).includes(q))) return true;
  if (/^[a-z]+$/.test(q) && (initials(c.name).includes(q)||initials(c.nickname).includes(q))) return true;
  const n = cleanPhone(q);
  return !!n && !/[^\d\s+*#().-]/.test(q) && phones(c).some(value => cleanPhone(value).includes(n));
}
export const findContacts = (contacts, query) => contacts.filter(c => matchContact(c, query));
export function websiteLink(value) {
  if (!text(value)) return '';
  try {
    const url = new URL(/^[a-z]+:/i.test(value) ? value : 'https://' + value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
}
export const mapLink = (address, navigate = false) => 'https://maps.apple.com/?' +
  (navigate ? 'daddr=' : 'q=') + encodeURIComponent(address);

export function person(c = {}) {
  const result = Object.fromEntries(keys.map(key => [key, text(c[key])]));
  const [phone = '', ...extraPhones] = [...new Set(phones(c))];
  const [email = '', ...extraEmails] = [...new Set(emails(c))];
  const avatar = /^data:image\/(jpeg|png|webp);base64,[a-z\d+/=]+$/i.test(text(c.avatar)) ? c.avatar : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result.birthday)) result.birthday = '';
  return { ...result, id: c.id, avatar, phone, extraPhones, email, extraEmails,
    favorite: !!c.favorite, lunar: !!c.lunar, tag: result.tag || '个人' };
}

function distinct(list, normalize) {
  const found = new Map();
  for (const item of list) if (!found.has(normalize(item))) found.set(normalize(item), item);
  return [...found.values()];
}

// Only a shared phone number or email establishes a duplicate. Preserve other
// numbers, emails and differing text fields, even for transitive matches.
export function mergePeople(contacts) {
  const byKey = new Map(), groups = new Set();
  for (const item of contacts) {
    const keys = [...phones(item).map(cleanPhone).filter(Boolean), ...emails(item).map(fold)];
    const matches = new Set(keys.map(key => byKey.get(key)).filter(Boolean));
    const group = { keys: new Set(keys), items: [] };
    for (const match of matches) {
      groups.delete(match);
      match.keys.forEach(key => group.keys.add(key));
      group.items.push(...match.items);
    }
    group.items.push(item);
    groups.add(group);
    group.keys.forEach(key => byKey.set(key, group));
  }
  const updates = [], removed = [];
  for (const { items } of groups) {
    if (items.length < 2) continue;
    const base = person(items[0]);
    const lines = new Set([base.notes]);
    for (const c of items.slice(1)) {
      for (const key of keys) {
        if (!text(c[key])) continue;
        if (key === 'notes') lines.add(text(c.notes));
        else if (!base[key]) {
          base[key] = text(c[key]);
          if (key === 'birthday') base.lunar = !!c.lunar;
        } else if (text(c[key]) !== base[key]) lines.add(text(c[key]));
      }
      base.avatar ||= c.avatar;
      base.favorite ||= !!c.favorite;
      removed.push(c.id);
    }
    base.notes = [...lines].filter(Boolean).join('\n');
    [base.phone = '', ...base.extraPhones] = distinct(items.flatMap(phones), cleanPhone);
    [base.email = '', ...base.extraEmails] = distinct(items.flatMap(emails), fold);
    updates.push(person(base));
  }
  return { updates, removed };
}

const vFields = {
  FN: 'name', NICKNAME: 'nickname', ORG: 'company', TITLE: 'job', BDAY: 'birthday',
  URL: 'website', NOTE: 'notes', CATEGORIES: 'tag', 'X-WECHAT': 'wechat', 'X-QQ': 'qq'
};
const escapeValue = value => value.replace(/[\\,;]/g, '\\$&').replace(/\r?\n/g, '\\n');

export function vCards(contacts) {
  const lines = [];
  for (const c of contacts.map(person)) {
    lines.push('BEGIN:VCARD', 'VERSION:3.0', 'N:' + escapeValue(c.name) + ';;;;');
    for (const [field, key] of Object.entries(vFields)) {
      if (c[key]) lines.push(field + ':' + escapeValue(c[key]));
    }
    phones(c).forEach(n => lines.push('TEL;TYPE=CELL:' + escapeValue(n)));
    emails(c).forEach(e => lines.push('EMAIL:' + escapeValue(e)));
    if (c.address) lines.push('ADR;TYPE=HOME:;;' + escapeValue(c.address) + ';;;;');
    if (c.avatar) lines.push('PHOTO;ENCODING=b;TYPE=' + c.avatar.split(/[\/;]/)[1].toUpperCase() + ':' + c.avatar.split(',')[1]);
    if (c.favorite) lines.push('X-FAVORITE:1');
    if (c.lunar) lines.push('X-LUNAR:1');
    lines.push('END:VCARD');
  }
  return lines.join('\r\n') + '\r\n';
}

export function readContacts(fileText) {
  const source = fileText.trim();
  let items;
  if (source.startsWith('[')) {
    items = JSON.parse(source);
  } else {
    items = [];
    let current;
    for (const line of source.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
      const colon = line.indexOf(':');
      if (colon < 0) continue;
      const tag = line.slice(0, colon).toUpperCase();
      const field = tag.split(';')[0].split('.').pop();
      const value = line.slice(colon + 1).replace(/\\([\\nN;,])/g, (_, key) => /[nN]/.test(key) ? '\n' : key);
      if (field === 'BEGIN' && value.toUpperCase() === 'VCARD') current = { extraPhones: [], extraEmails: [] };
      else if (!current) continue;
      else if (field === 'END') { items.push(current); current = null; }
      else if (Object.hasOwn(vFields, field)) current[vFields[field]] = value;
      else if (field === 'N' && !current.name) current.name = value.split(';').filter(Boolean).join(' ');
      else if (field === 'TEL') current.extraPhones.push(value.replace(/^tel:/i, ''));
      else if (field === 'EMAIL') current.extraEmails.push(value);
      else if (field === 'ADR') current.address = value.split(';').filter(Boolean).join(' ');
      else if (field === 'X-FAVORITE') current.favorite = value === '1';
      else if (field === 'X-LUNAR') current.lunar = value === '1';
      else if (field === 'PHOTO' && /ENCODING=B/.test(tag)) {
        current.avatar = 'data:image/' + (/TYPE=PNG/.test(tag) ? 'png' : /TYPE=WEBP/.test(tag) ? 'webp' : 'jpeg') + ';base64,' + value;
      }
    }
  }
  return items.filter(item => item && typeof item === 'object').map(item => person({ ...item, id: undefined })).filter(c => c.name);
}
