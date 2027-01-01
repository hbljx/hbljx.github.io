import { state, savePages, notify } from './state.js';
import { kvSet, kvGet } from './db.js';
import { DEFAULT_PAGES } from '../data/defaults.js';
import { confirmAction } from '../components/Dialogs.js';

// Explicit allowlists keep passwords, AI services, contact details and mail off the backup path.
const layoutKeys=['classicHome','desktopMode','homeShortcuts','homeWidgets','personalWidgets','homePreset','dockBookmarks','subpageLayout','showDock','lockDesktop','autoFillGrid','iconBgEnabled'];
const appearanceKeys=['theme','fontStyle','windowStyle','liquidGlass','glassTint','glassDisabled','highContrast','colorMode','dockMagnification','reduceMotion','wallpaperId','wallpaperFavorites','dayWallpaper','nightWallpaper','dayNight','wallpaperBrightness','wallpaperBlur','clockStyle','hourCycle','windowOpacity','sidebarOpacity','windowBlur','sidebarBlur','dockBlur','searchBlur','folderBlur','glassSaturation','refractionStrength','glassHighlight','dockOpacity','desktopLyricsPosition'];
const tiles=['id','title','kind','w','h','appId','iconKey','widgetType','folderStyle','url','iconSource','siteIcon','iconUrl','sectionId','sectionTitle','sectionOrder','siteOrder','pageId','userEdited','keywords'];
const allowedApps = new Set(DEFAULT_PAGES.flatMap(p=>p.items).map(i=>i.appId).filter(Boolean));
const allowedWidgets = new Set(DEFAULT_PAGES.flatMap(p=>p.items).map(i=>i.widgetType).filter(Boolean));
const invalid=()=>{throw new Error('备份内容不完整或包含不支持的数据。')};
function pick(obj,keys) {
  return Object.fromEntries(keys.filter(k=>Object.hasOwn(obj,k)).map(k=>[k,obj[k]]));
}
const arrays = new Set(['homeShortcuts','homeWidgets','personalWidgets','dockBookmarks','wallpaperFavorites']);
const variants = {
  desktopLyricsPosition:['island','left','right','bottom','off'],
  desktopMode:['desktop','tabs','minimal'], homePreset:['简洁','日常','办公','完整','自定'],
  subpageLayout:['glass','wide'], theme:['auto','dark','light'], windowStyle:['mac26','mac27'],
  liquidGlass:['refractive','standard'], colorMode:['standard','vivid','soft','natural'],
  fontStyle:['system','rounded','serif','mono'], clockStyle:['system','rounded','serif','mono'], hourCycle:[12,24]
};
const limits = {
  glassTint:100, wallpaperBrightness:200, wallpaperBlur:100, windowOpacity:1, sidebarOpacity:1,
  windowBlur:100, sidebarBlur:100, dockBlur:100, searchBlur:100, folderBlur:100, glassSaturation:300,
  refractionStrength:100, glassHighlight:1, dockOpacity:1
};
function safeOptions(obj,keys) {
  if (!obj || Array.isArray(obj) || typeof obj!=='object') invalid();
  const data=pick(obj,keys);
  for (const [key,value] of Object.entries(data)) {
    if (arrays.has(key)) {
      if (!Array.isArray(value) || !value.every(s=>typeof s==='string' && s.length<256)) invalid();
      data[key] = [...new Set(value)];
    } else if (variants[key]) {
      if (!variants[key].includes(value)) invalid();
    } else if (Object.hasOwn(limits,key)) {
      if (!Number.isFinite(value) || value<0 || value>limits[key]) invalid();
    } else if (['wallpaperId','dayWallpaper','nightWallpaper'].includes(key)) {
      if (typeof value!=='string' || !/^[\w-]{1,100}$/.test(value)) invalid();
    } else if (typeof value!=='boolean') invalid();
  }
  return data;
}
function filterPages(input) {
  const seen=new Set();
  const part=(obj,nested=false)=>{
    const t=pick(obj,tiles);
    if (!t.id || typeof t.id!=='string' || typeof t.title!=='string' || seen.has(t.id) || !['app','link','widget','folder'].includes(t.kind)) invalid();
    seen.add(t.id);
    if (nested && t.kind!=='link') invalid();
    if (t.appId && !allowedApps.has(t.appId)) invalid();
    if (t.widgetType && !allowedWidgets.has(t.widgetType)) invalid();
    if (t.kind==='link') {
      const u=new URL(t.url);
      if (!['http:','https:'].includes(u.protocol)||u.username||u.password) invalid();
      t.url=u.href;
    } else if (t.url) invalid();
    if (t.kind==='folder') t.children=(obj.children||[]).map(child=>part(child,true));
    if (t.keywords && (!Array.isArray(t.keywords)||!t.keywords.every(k=>typeof k==='string'))) invalid();
    for(const [key,value] of Object.entries(t)){
      if (key==='keywords'||key==='children') continue;
      if (key==='w'||key==='h') {if(!Number.isInteger(value)||value<1||value>100) invalid();}
      else if (key==='userEdited') {if(typeof value!=='boolean') invalid();}
      else if (key.endsWith('Order')) {if(!Number.isFinite(value)) invalid();}
      else if (value!=null && typeof value!=='string') invalid();
    }
    return t;
  };
  if (!Array.isArray(input)||input.length!==state.pages.length) invalid();
  return state.pages.map(({id,name})=>{
    const page=input.find(p=>p.id===id);
    if (!page || !Array.isArray(page.items)) invalid();
    return { id,name,items:page.items.map(i=>part(i)) };
  });
}
export function backupData(options) {
  const snapshot={ format:'li-desktop-1', created:new Date().toISOString() };
  if (options.desktop) {
    snapshot.pages=filterPages(state.pages);
    snapshot.layout=safeOptions(state.settings,layoutKeys);
  }
  if (options.appearance) snapshot.appearance=safeOptions(state.settings,appearanceKeys);
  return JSON.stringify(snapshot);
}
export async function restoreBackup(text,options) {
  if (text.length>20*1024*1024) throw new Error('文件超过 20 MB。');
  const data=JSON.parse(text);
  if (data.format!=='li-desktop-1') invalid();
  const desktop=!!(options.desktop && data.pages && data.layout);
  const appearance=!!(options.appearance && data.appearance);
  if (!desktop&&!appearance) throw new Error('备份中没有所选模块。');
  const pages=desktop ? filterPages(data.pages) : null;
  const layout=desktop ? safeOptions(data.layout,layoutKeys) : {};
  const style=appearance ? safeOptions(data.appearance,appearanceKeys) : {};
  const label=[desktop?'桌面与书签':'',appearance?'外观':''].filter(Boolean).join('、');
  if (!await confirmAction({title:'恢复'+label+'？',message:'备份时间 '+new Date(data.created).toLocaleString('zh-CN')+'。所选内容将覆盖当前设置，恢复前会保存一份本机副本。',confirmLabel:'恢复'})) return false;
  const old=backupData({desktop,appearance});
  if (!await kvSet('desktop_rollback',old)) throw new Error('无法保存恢复前的副本，请检查可用存储。');
  if(desktop){
    state.pages=pages;
    state.currentPageId='home';
    state.activeFolder=null;
    for(const k of layoutKeys)if(!(k in layout))delete state.settings[k];
    await savePages();
  }
  if(appearance) state.settings.customWallpaperUrl='';
  Object.assign(state.settings,layout,style);
  if (!await kvSet('settings_v2',state.settings)) throw new Error('保存设置失败，请检查浏览器空间。');
  notify('恢复完成',label);
  return true;
}
export const getRollback=()=>kvGet('desktop_rollback','');

// WebDAV accounts belong to the user's provider. Keep the session in memory and never follow redirects with credentials.
export function webDav(address,user,password) {
  const url=new URL(address.trim());
  if (url.protocol!=='https:' || url.username || url.password || url.search || url.hash || !user || /[:\r\n]/.test(user) || !password) throw new Error('请填写 HTTPS 文件夹地址、用户名和应用密码。');
  url.pathname=url.pathname.replace(/\/?$/,'/')+'Li-Desktop.json';
  const authorization='Basic '+btoa(String.fromCharCode(...new TextEncoder().encode(user+':'+password)));
  let version=null;
  async function request(method,body) {
    const headers={Authorization:authorization};
    if (method==='PUT') {
      if (!version) throw new Error('请先读取云端版本。');
      headers['Content-Type']='application/json';
      headers[version==='new'?'If-None-Match':'If-Match']=version==='new'?'*':version;
    }
    const res=await fetch(url,{method,body,headers,referrerPolicy:'no-referrer',credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(18000)});
    if(method==='GET' && res.status===404){version='new';return '';}
    if(res.status===412) throw new Error('云端版本已变化，请重新登录并检查后再同步。');
    if(!res.ok) throw new Error('云盘返回 HTTP '+res.status+'，请检查目录和账号权限。');
    version=res.headers.get('ETag');
    if(method==='GET') {
      const text=await res.text();
      if(text.length>20971520 || JSON.parse(text).format!=='li-desktop-1') invalid();
      return text;
    }
  }
  return { name:user+' · '+url.hostname, read:()=>request('GET'), write:text=>request('PUT',text),
    get writable(){return version==='new'||!!version?.startsWith('"')} };
}
