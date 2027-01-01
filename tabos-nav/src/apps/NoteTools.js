import { ref } from '../../vendor/vue.esm-browser.prod.js';
import { MacDialog } from '../components/Dialogs.js';
import { storePut } from '../store/db.js';

function dataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
const localImage = /^data:image\/(?:png|jpeg|gif|webp|avif);base64,/i;
export async function noteImage(file) {
  const data = await dataURL(file);
  if (!localImage.test(data)) throw new Error('不支持的图片格式');
  const probe = new Image();
  probe.src = data;
  await probe.decode();
  return data;
}
export function exportMarkdown(note) {
  return note.content.replace(/(!\[[^\]\n]*\]\()note-image:([\w-]+)\)/g, (ref, prefix, id) => {
    const data = note.attachments?.[id];
    return localImage.test(data) ? prefix + data + ')' : ref;
  });
}

// Only replace the visible note after IndexedDB has committed the replacement.
const encoder = new TextEncoder();
async function noteKey(password, salt) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export const PrivateNote = {
  components: { MacDialog },
  props: { note: Object },
  emits: ['close'],
  setup(props, {emit}) {
    const password = ref('');
    const confirm = ref('');
    const unlocked = ref(null);
    const message = ref('');
    const busy = ref(false);
    const note = props.note;
    async function submit(remove = false) {
      if (busy.value) return;
      message.value = '';
      if (!crypto.subtle) { message.value = '请在 HTTPS 或本机预览环境中使用锁定功能。'; return; }
      if (!note.locked && password.value !== confirm.value) { message.value = '两次输入的密码不同'; return; }
      busy.value = true;
      try {
        const salt = note.locked ? new Uint8Array(note.locked.salt) : crypto.getRandomValues(new Uint8Array(16));
        const key = await noteKey(password.value, salt);
        if (note.locked && !unlocked.value) {
          const {iv, data} = note.locked;
          // Older text-only notes used number arrays. Store new ciphertext compactly.
          const bytes = typeof data === 'string' ? Uint8Array.from(atob(data), c => c.charCodeAt(0)) : new Uint8Array(data);
          const clear = await crypto.subtle.decrypt({ name:'AES-GCM', iv:new Uint8Array(iv) }, key, bytes);
          unlocked.value = JSON.parse(new TextDecoder().decode(clear));
          return;
        }
        const { title, content, attachments } = unlocked.value || note;
        const saved = { ...note, modified:Date.now(), updatedAt:new Date().toLocaleString('zh-CN') };
        if (remove) {
          Object.assign(saved, { title, content, attachments, locked:null });
        } else {
          const iv = crypto.getRandomValues(new Uint8Array(12));
          const encrypted = await crypto.subtle.encrypt({name:'AES-GCM', iv}, key, encoder.encode(JSON.stringify({ title, content, attachments })));
          const data = (await dataURL(new Blob([encrypted]))).split(',')[1];
          Object.assign(saved, {title:'已锁定的笔记', content:'', locked:{ salt:[...salt], iv:[...iv], data }});
          delete saved.attachments;
          delete saved.body;
        }
        if (!await storePut('notes',saved)) { message.value = '写入失败，请检查浏览器存储空间'; return; }
        Object.assign(note,saved);
        if (!remove) delete note.attachments;
        delete note.body;
        emit('close');
      } catch { message.value = note.locked ? '密码错误或笔记数据已损坏' : '锁定失败，原笔记仍保留'; }
      finally { busy.value = false; }
    }
    return {password, confirm, unlocked, busy, message, submit, localImage};
  },
  template: `
    <MacDialog class="note-private" :title="unlocked ? '私人笔记' : note.locked ? '解锁私人笔记' : '锁定私人笔记'" @dismiss="!busy && $emit('close')">
      <form @submit.prevent="submit()">
        <template v-if="unlocked">
          <input class="apple-input" aria-label="私人笔记标题" v-model="unlocked.title" />
          <textarea class="apple-input" aria-label="私人笔记内容" v-model="unlocked.content"></textarea>
          <div v-if="unlocked.attachments" class="note-private-images">
            <template v-for="(src,id) in unlocked.attachments" :key="id">
              <img v-if="unlocked.content.includes('note-image:'+id) && localImage.test(src)" :src="src" alt="本机图片" />
            </template>
          </div>
          <p class="dialog-message">编辑后请保存。取消将放弃本次修改。</p>
        </template>
        <template v-else>
          <input class="apple-input" autofocus type="password" v-model="password" required aria-label="笔记密码" placeholder="输入密码" :autocomplete="note.locked?'current-password':'new-password'" />
          <template v-if="!note.locked">
            <input class="apple-input" type="password" required autocomplete="new-password" v-model="confirm" aria-label="确认密码" placeholder="再次输入密码" />
            <p class="dialog-message">使用独立密码加密标题和正文。请牢记密码，忘记后无法找回。</p>
          </template>
        </template>
        <p v-if="message" role="alert">{{message}}</p>
        <div class="dialog-actions">
          <button class="apple-btn secondary" type="button" :disabled="busy" @click="$emit('close')">取消</button>
          <button v-if="unlocked" type="button" class="apple-btn secondary" :disabled="busy" @click="submit(true)">解除锁定</button>
          <button class="apple-btn" :disabled="busy">{{ unlocked ? '保存并锁定' : note.locked ? '解锁' : '锁定' }}</button>
        </div>
      </form>
    </MacDialog>
  `
};

// Build the preview from a small set of Markdown elements. Ignore embedded HTML
// attributes; only explicit web links and Markdown tasks are interactive.
const tags = new Set('P BR STRONG EM BLOCKQUOTE PRE CODE A UL LI OL DEL HR TABLE THEAD TH TR TD TBODY H1 H2 H3 H4 H5 H6 INPUT IMG'.split(' '));
export function renderNote(parser, raw, attachments) {
  const template = document.createElement('template');
  template.innerHTML = parser.parse(raw);
  const root = template.content;
  for (const element of root.querySelectorAll('*')) {
    if (!tags.has(element.tagName) || element.namespaceURI !== 'http://www.w3.org/1999/xhtml') {
      element.replaceWith(document.createTextNode(element.textContent));
      continue;
    }
    const { href, src, alt, checked, type, className } = element;
    const imageId = /^note-image:([\w-]+)$/.exec(element.getAttribute('src'))?.[1];
    for (const attr of [...element.attributes]) element.removeAttribute(attr.name);
    if (element.tagName === 'A' && /^https?:\/\//i.test(href)) {
      element.href = href;
      element.target = '_blank';
      element.rel = 'noopener noreferrer';
    }
    if (element.tagName === 'IMG') {
      element.alt = alt;
      if (imageId && localImage.test(attachments?.[imageId])) element.src = attachments[imageId];
      else if (/^https?:\/\//i.test(src)) { element.referrerPolicy = 'no-referrer'; element.src = src; }
    }
    if (element.tagName === 'INPUT') {
      if (type !== 'checkbox') { element.remove(); continue; }
      element.type = 'checkbox';
      if (checked) element.setAttribute('checked','');
      element.setAttribute('aria-label',element.parentElement?.textContent.trim() || '待办');
    }
    if (element.tagName === 'CODE' && className === 'language-chart') {
      const rows = element.textContent.split('\n').map(line => /^(.+?)[：:,，]\s*(\d+(?:\.\d+)?)\s*$/.exec(line)).filter(Boolean);
      if (!rows.length) continue;
      const max = Math.max(1,...rows.map(row=>Number(row[2])));
      const chart = document.createElement('figure');
      chart.className = 'note-chart';
      for (const [,label,value] of rows) {
        const row = document.createElement('div');
        const bar = document.createElement('i');
        bar.style.width = (Number(value) / max * 100) + '%';
        row.append(label,bar,value);
        chart.append(row);
      }
      element.parentElement.replaceWith(chart);
    }
  }
  return template.innerHTML;
}
