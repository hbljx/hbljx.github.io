import { ref, computed, onBeforeUnmount } from '../../vendor/vue.esm-browser.prod.js';
import { state, savePages, saveTrash, notify, openAddModal } from './state.js';
import { confirmAction } from '../components/Dialogs.js';

const defaults = ['1rg9kkr', '38puz2', '1iulbtu', '129j19k', '1dx2srv', 'lnv6jj', '1sx4z1e', '1kbacf0']
  .map(id => 'pixel-site-' + id);
export const pinned = computed(() => state.settings.homeShortcuts || defaults);

export function toggleShortcut(item) {
  const ids = pinned.value;
  const pos = ids.indexOf(item.id);
  const added = pos < 0;
  state.settings.homeShortcuts = added ? [...ids, item.id] : ids.filter(id => id !== item.id);
  state.contextMenu.visible = false;
  if (document.querySelector('dialog[open]')) return;
  notify(added ? '已加到常用网站' : '已从常用网站移除', item.title, 'info', {
    label: '撤销',
    run() {
      // Only revert this item. Keep any later additions and changes to the order.
      const current = [...pinned.value];
      if (added) state.settings.homeShortcuts = current.filter(id => id !== item.id);
      else if (!current.includes(item.id) && entries().some(row => row.item.id === item.id)) {
        current.splice(pos, 0, item.id);
        state.settings.homeShortcuts = current;
      }
    }
  });
}

export function entries(pages = state.pages) {
  const rows = [];
  function visit(page, list, parent) {
    for (const item of list) {
      if (item.kind === 'folder') visit(page, item.children || [], item);
      if (item.kind === 'link' && item.url) rows.push({ page, list, parent, item });
    }
  }
  for (const page of pages) visit(page, page.items);
  return rows;
}
export function duplicate(url, except) {
  const key=value=>{try{return new URL(value).href}catch{return value}};
  if (except && key(except.url)===key(url)) return;
  return entries().find(({item}) => item.id !== except?.id && key(item.url) === key(url));
}
export async function acceptDuplicate(url, except) {
  const found = duplicate(url, except);
  return !found || confirmAction({title:'已经保存过这个网址', message:'「'+found.item.title+'」位于'+(found.parent?.title || found.page.name)+'，仍要保存吗？', confirmLabel:'仍然保存'});
}
export function editBookmark(item) {
  openAddModal('bookmark');
  Object.assign(state.addBookmarkModal, {edit:item, title:item.title, url:item.url});
}
export async function pickIcon(input) {
  const file = input.files[0];
  input.value = '';
  if (!file) return;
  if (file.size > 5*1024*1024 || !/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) throw new Error('请选择 5 MB 以内的 PNG、JPEG、GIF 或 WebP 图片');
  const img = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 144;
  const scale = 144 / Math.max(img.width, img.height);
  const width = img.width*scale, height = img.height*scale;
  canvas.getContext('2d').drawImage(img,(144-width)/2,(144-height)/2,width,height);
  img.close();
  return canvas.toDataURL('image/png');
}

export function useBookmarks() {
  const target = ref(null), selected = ref([]), query = ref(''), destination = ref(''), statuses = ref({}), checking = ref(false);
  let cancelled = false, controller;
  function cancelChecks() {
    cancelled = true;
    controller?.abort();
  }
  onBeforeUnmount(cancelChecks);
  const all = computed(()=>entries());
  const folders = computed(()=>state.pages.flatMap(page=>page.items.filter(i=>i.kind==='folder').map(folder=>({page,folder}))));
  const rows = computed(()=>all.value.filter(({item,parent,page})=> {
    const term = query.value.toLowerCase().trim();
    return (!target.value || target.value==='all' || parent?.id===target.value) &&
      (!term || [item.title,item.url,parent?.title,page.name].join(' ').toLowerCase().includes(term));
  }));
  const chosen = computed(()=>rows.value.filter(r=>selected.value.includes(r.item.id)));
  function manage(folder, selectAll=false) {
    state.contextMenu.visible = false;
    state.activeFolder = null;
    target.value = folder?.id || 'all';
    query.value = destination.value = '';
    selected.value = selectAll ? rows.value.map(r=>r.item.id) : [];
  }
  function toggleAll() { selected.value = chosen.value.length===rows.value.length ? [] : rows.value.map(r=>r.item.id); }
  function close() { cancelChecks(); target.value = null; }
  function openGroup() {
    const urls = [...new Set(chosen.value.map(r=>r.item.url))];
    let blocked = 0;
    for (const address of urls) {
      if (!/^https?:\/\//i.test(address)) continue;
      const tab = window.open('about:blank','_blank');
      if (!tab) { blocked++; continue; }
      tab.opener = null;
      tab.location.replace(address);
    }
    if (blocked) notify('部分页面未打开', '浏览器拦截了 '+blocked+' 个标签页，请允许此站点弹出窗口。','warn');
    close();
  }
  async function change(remove) {
    const dest = state.pages.find(p=>p.id===destination.value);
    const folder = folders.value.find(r=>r.folder.id===destination.value)?.folder;
    if (folder) folder.children ||= [];
    const list = folder?.children || dest?.items;
    if (!remove && !list) return;
    const picks = chosen.value.filter(r=>r.list!==list);
    if (!picks.length) return;
    if (remove && !await confirmAction({title:'移入废纸篓？',message:'将移除 '+picks.length+' 个网站，可以从访达还原。',confirmLabel:'移入废纸篓',destructive:true})) return;
    const undo = snapshotDesktop();
    const stamp = Date.now();
    for (const {item,page,parent,list:source} of picks.reverse()) {
      const index = source.indexOf(item);
      if (index < 0) continue;
      source.splice(index,1);
      if (remove) state.trash.unshift({...item, originPageId:page.id, originFolderId:parent?.id, originIndex:index, trashedAt:stamp,deletedAt:new Date(stamp).toLocaleString('zh-CN')});
      else { item.userEdited = true; list.unshift(item); }
    }
    selected.value = [];
    await Promise.all([savePages(),saveTrash()]);
    close();
    finishUndo(undo,remove?'已移入废纸篓':'已移动书签');
  }
  async function check() {
    const queue = chosen.value.map(({item})=>item);
    if (checking.value || !queue.length || !await confirmAction({title:'检查所选网址？',message:'浏览器将逐个向 '+queue.length+' 个网站请求响应头，不携带账号。部分网站会阻止检查，结果仅供参考。',confirmLabel:'开始检查'})) return;
    checking.value = true;
    cancelled = false;
    async function worker() {
      while (queue.length && !cancelled) {
        const {url,id} = queue.shift();
        if (!/^https?:\/\//i.test(url)) continue;
        const task = new AbortController();
        const cancel=()=>task.abort();
        controller.signal.addEventListener('abort',cancel,{once:true});
        const timeout=setTimeout(cancel,7000);
        statuses.value[id]='检查中…';
        const params={method:'HEAD', signal:task.signal, credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store'};
        try {
          const res = await fetch(url,params).catch(()=>fetch(url,{...params,mode:'no-cors'}));
          statuses.value[id]=res.type==='opaque'?'已响应 · 状态不可见':res.ok?'可访问':'HTTP '+res.status;
        } catch { statuses.value[id]=cancelled?'已取消':'超时或访问受限'; }
        finally { clearTimeout(timeout);controller.signal.removeEventListener('abort',cancel); }
      }
    }
    controller = new AbortController();
    try { await Promise.all([worker(),worker(),worker()]); } finally { checking.value=false; }
  }
  return { target, selected, query, destination, statuses, checking, folders, rows, chosen, manage, toggleAll, close, openGroup, change, check, cancelChecks,editBookmark };
}

// A stale undo must never discard newer changes made in another window.
export const undoLabel=ref('');
let last;
function signature() { return JSON.stringify([state.pages,state.trash]); }
export const snapshotDesktop=()=>signature();
export function finishUndo(before,label) {
  last={ before, after:signature() };
  undoLabel.value=label;
  const step=last;
  notify(label,'','info',{label:'撤销',run:()=>{ if (step===last) undoDesktop(); }});
}
export async function undoDesktop() {
  state.contextMenu.visible=false;
  if (!last) return;
  const step=last;
  last=null;
  undoLabel.value='';
  if (signature()!==step.after) return notify('桌面已发生其他变化','为保留新操作，已取消撤销。');
  [state.pages,state.trash]=JSON.parse(step.before);
  await Promise.all([savePages(),saveTrash()]);
  notify('已撤销');
}
