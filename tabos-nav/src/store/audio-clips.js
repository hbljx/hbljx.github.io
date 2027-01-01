import { openTabOSDB } from './db.js';

// Audio is stored as an IndexedDB Blob. Object URLs never survive a reload.
export async function saveClip(row, blob) {
  const db=await openTabOSDB();
  const {id,title,date,duration,type}=row;
  await new Promise((resolve,reject)=>{
    const tx=db.transaction('recordings','readwrite');
    tx.objectStore('recordings').put({id,title,date,duration,type,blob});
    tx.oncomplete=resolve;
    tx.onabort=tx.onerror=()=>reject(tx.error);
  });
}
export function makeWav(buffer, from, to) {
  const rate=buffer.sampleRate;
  const first=Math.max(0,Math.floor(from*rate)), last=Math.min(buffer.length,Math.round(to*rate));
  const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
  const bytes=(last-first)*channels.length*2;
  if (!Number.isFinite(bytes)||bytes<2) throw new Error('裁剪范围无效');
  const out=new DataView(new ArrayBuffer(44+bytes));
  const tag=(p,t)=>{for(const c of t)out.setUint8(p++,c.charCodeAt(0))};
  const u32=(p,n)=>out.setUint32(p,n,true), u16=(p,n)=>out.setUint16(p,n,true);
  tag(0,'RIFF'); u32(4,bytes+36); tag(8,'WAVE'); tag(12,'fmt '); u32(16,16);
  u16(20,1); u16(22,channels.length); u32(24,rate); u32(28,rate*channels.length*2);
  u16(32,channels.length*2); u16(34,16); tag(36,'data'); u32(40,bytes);
  let ptr=44;
  for(let i=first;i<last;i++) for(const channel of channels){
    const sample=Math.max(-1,Math.min(1,channel[i]));
    out.setInt16(ptr,sample<0?sample*32768:sample*32767,true);
    ptr+=2;
  }
  return new Blob([out],{type:'audio/wav'});
}
