import { state, notify, openApp, openSyncModal } from '../store/state.js';
import { launch } from '../store/intent.js';
import { calculate } from '../data/calculate.js';
import { matchContact } from '../data/people.js';

export async function copyText(value) {
  try {
    await navigator.clipboard.writeText(String(value));
    notify('已复制', String(value).slice(0, 50));
  } catch { window.prompt('复制内容', String(value)); }
}

export function searchActions(q, privateMode) {
  const rows = [];
  const add = (app, title, source, payload, run) => rows.push({
    id: app + '-' + rows.length, title, source, rank: 0,
    item: { iconKey: app, appId: app }, run: run || (() => launch(app, payload))
  });
  const formula = q.replace(/^计算\s*/, '');
  if (q.startsWith('计算') || /[+*/×÷()-]/.test(q)) {
    const value = calculate(formula);
    if (value !== null) add('calculator', formula + ' = ' + value, '复制结果', null, () => copyText(value));
  }
  if (/^(写邮件|新邮件|发邮件)$/.test(q)) add('mail', '写新邮件', '邮箱', { action:'compose' });
  if (/^(新建笔记|记一笔|新建备忘录)/.test(q)) add('notes', '新建备忘录', '备忘录', { action:'new', body:q.replace(/^(新建笔记|记一笔|新建备忘录)\s*/, '') });
  if (/^(换壁纸|更换壁纸)$/.test(q)) add('wallpaper', '更换壁纸', '壁纸中心', null, () => openApp('wallpaper'));
  if (/^(新建待办|添加待办|待办事项)$/.test(q)) add('calendar', '新建待办事项', '日历与待办', { action:'new' });
  if (/^(新建倒计时|添加倒计时)$/.test(q)) add('countdown', '新建目标日倒计时', '倒计时', null, () => openApp('events', { createNew: true }));
  if (/^(备份|同步|云同步|导出|导入|导入配置|导出配置|gist)$/i.test(q)) add('settings', '配置导入/导出与云端同步', 'JSON · GitHub Gist', null, () => openSyncModal());
  const timer = /^(?:倒计时\s*)?(\d+)\s*(分钟|分|秒|小时)$/.exec(q);
  if (timer) {
    const seconds = Number(timer[1]) * ({分钟:60, 分:60, 秒:1, 小时:3600})[timer[2]];
    if (seconds > 0 && seconds <= 86400) add('clock', '开始 ' + q.replace('倒计时', '')+'倒计时', '时钟', { action:'timer', seconds });
  }
  const day = /^(今天|明天|后天|新建日程)\s*(.*)/.exec(q);
  if (day) {
    const d = new Date();
    d.setDate(d.getDate() + (day[1] === '明天' ? 1 : day[1] === '后天' ? 2 : 0));
    const date = [d.getFullYear(), d.getMonth()+1, d.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
    add('calendar', day[2] || '新建日程', date+' · 日历', { action:'new', title:day[2], date });
  }
  if (!privateMode || state.isScreenLocked) return rows;
  const key = q.replace(/^(发给|联系|拨打|打给|写信给|给)/,'').replace(/(写邮件|发邮件|打电话)$/,'').trim().toLowerCase() || q;
  for (const c of state.contacts.filter(p=>matchContact(p,key)).slice(0,3)) {
    const email = c.email?.includes('@');
    const number = /\d/.test(c.phone);
    const compose = () => add('mail', '写邮件给'+c.name, c.email, {action:'compose', to:c.email});
    if (email && /邮件|给/.test(q)) compose();
    add('contacts', c.name, c.company || c.tag || '联系人', {action:'show', id:c.id});
    if (number) add('phone', '拨号 · '+c.name, c.phone, {action:'dial',number:c.phone});
    if (email && !/邮件|给/.test(q)) compose();
  }
  if (/^\+?[\d ()-]{3,22}$/.test(q)) add('phone','打开拨号键盘', q, {action:'dial', number:q});
  for (const n of state.notes.filter(n=>!n.locked && !n.deletedAt &&
    (q==='备忘录' || [n.title,n.body,n.content].join(' ').toLowerCase().includes(key))).slice(0,4)) {
    add('notes',n.title || '无标题','备忘录',{action:'show',id:n.id});
  }
  for (const m of state.emails.filter(m=>!m.deletedAt && [m.subject,m.from,m.body].join(' ').toLowerCase().includes(key)).slice(0,3)) {
    add('mail',m.subject || '无主题','本机邮件',{action:'show',id:m.id});
  }
  return rows;
}
