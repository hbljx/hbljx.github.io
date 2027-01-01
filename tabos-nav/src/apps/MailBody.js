import { ref, onMounted, nextTick } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';

const imageType = /^image\/(jpeg|png|gif|webp)$/;

// Rebuild only the supported formatting. Never display arbitrary pasted or saved HTML.
function formatted(source, files, preview) {
  const result = document.createElement('div');
  function append(parent, node) {
    if (node.nodeType === Node.TEXT_NODE) return parent.append(node.data);
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.tagName === 'IMG') {
      const id = node.dataset.cid || node.getAttribute('src')?.replace(/^cid:/, '');
      const file = files.find(f => id && f.cid === id && imageType.test(f.type));
      if (!file) return;
      const img = document.createElement('img');
      img.src = preview ? 'data:' + file.type + ';base64,' + file.data : 'cid:' + file.cid;
      if (preview) img.dataset.cid = file.cid;
      img.alt = file.name;
      img.style.maxWidth = '100%';
      parent.append(img);
      return;
    }
    const name = node.tagName.toLowerCase();
    const el = document.createElement(['br', 'div', 'b', 'strong', 'i', 'em', 'p', 'u'].includes(name) ? name : 'span');
    if (node.style.color || node.color) el.style.color = node.style.color || node.color;
    if (node.style.fontWeight) el.style.fontWeight = node.style.fontWeight;
    if (node.style.fontStyle) el.style.fontStyle = node.style.fontStyle;
    node.childNodes.forEach(child => append(el, child));
    parent.append(el);
  }
  source.childNodes.forEach(child => append(result, child));
  return result;
}

export function previewMarkup(mail) {
  const temp = document.createElement('template');
  temp.innerHTML = mail.html || '';
  return formatted(temp.content, mail.files || [], true).innerHTML;
}

export const MailBody = {
  components: { MacSymbol },
  props: { draft: Object, disabled: Boolean },
  emits: ['error', 'reading'],
  setup(props, { emit, expose }) {
    const editor = ref(null);
    const plain = ref(null);
    const rich = ref(!!props.draft.html);
    const selecting = ref(false);
    let savedRange;
    onMounted(() => {
      if (rich.value) editor.value.innerHTML = previewMarkup(props.draft);
    });

    function saveRange() {
      const selection = window.getSelection();
      savedRange = selection.rangeCount && editor.value.contains(selection.anchorNode) ? selection.getRangeAt(0).cloneRange() : null;
    }

    async function activate() {
      const el = editor.value;
      if (!rich.value) {
        const { selectionStart, selectionEnd } = plain.value;
        rich.value = true;
        await nextTick();
        el.textContent = props.draft.body;
        if (el.firstChild) {
          savedRange = document.createRange();
          savedRange.setStart(el.firstChild, selectionStart);
          savedRange.setEnd(el.firstChild, selectionEnd);
        }
      }
      el.focus();
      if (savedRange && el.contains(savedRange.startContainer)) {
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(savedRange);
      }
    }

    function sync() {
      const node = formatted(editor.value, props.draft.files, false);
      node.style.whiteSpace = 'pre-wrap';
      props.draft.html = node.outerHTML;
      props.draft.body = editor.value.innerText;
      const images = new Set(Array.from(node.querySelectorAll('img'), img => img.getAttribute('src')));
      props.draft.files = props.draft.files.filter(f => !f.cid || images.has('cid:' + f.cid));
      saveRange();
    }

    async function format(action, value) {
      await activate();
      document.execCommand(action, false, value);
      sync();
    }

    function insertText(text) {
      if (rich.value) return format('insertText', text);
      const field = plain.value;
      field.setRangeText(text, field.selectionStart, field.selectionEnd, 'end');
      props.draft.body = field.value;
      field.focus();
    }
    expose({ insertText });

    async function attach(event, inline) {
      const picked = Array.from(event.target.files);
      event.target.value = '';
      if (!picked.length) return;
      const draft = props.draft;
      selecting.value = true;
      emit('reading', true);
      try {
        const total = [...draft.files, ...picked].reduce((sum, file) => sum + file.size, 0);
        if (total > 15 * 1024 * 1024) throw new Error('附件总大小不能超过 15 MB。');
        for (const file of picked) {
          if (inline && !imageType.test(file.type)) throw new Error('请使用 JPG、PNG、GIF 或 WebP 图片。');
          const data = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result.split(',')[1]);
            reader.onerror = () => reject(new Error('无法读取附件，请重新选择。'));
            reader.readAsDataURL(file);
          });
          if (!editor.value) return;
          const item = { name: file.name, type: file.type || 'application/octet-stream', size: file.size, data };
          if (inline) {
            await activate();
            item.cid = 'image-' + Date.now() + '-' + Math.random().toString(36).slice(2);
            const image = document.createElement('img');
            image.src = 'data:' + file.type + ';base64,' + data;
            image.dataset.cid = item.cid;
            image.alt = file.name;
            const selection = window.getSelection();
            const range = selection.getRangeAt(0);
            range.collapse(false);
            range.insertNode(image);
            range.setStartAfter(image);
            range.collapse(true);
          }
          draft.files.push(item);
          if (inline) sync();
        }
      } catch (e) { emit('error', e.message); }
      finally { selecting.value = false; emit('reading', false); }
    }

    function remove(file) {
      if (file.cid) editor.value.querySelectorAll('img').forEach(img => {
        if (img.dataset.cid === file.cid) img.remove();
      });
      props.draft.files.splice(props.draft.files.indexOf(file), 1);
      if (rich.value) sync();
    }

    return { plain, editor, rich, selecting, saveRange, format, sync, attach, remove };
  },
  template: `
    <fieldset class="mail-body" :disabled="disabled || selecting">
      <div class="mail-tools" role="toolbar" aria-label="编辑正文">
        <button type="button" title="粗体" aria-label="粗体" @mousedown.prevent @click="format('bold')"><b>B</b></button>
        <button type="button" title="斜体" aria-label="斜体" @mousedown.prevent @click="format('italic')"><i>I</i></button>
        <input aria-label="字体颜色" title="字体颜色" type="color" value="#1479ee" @change="format('foreColor', $event.target.value)" />
        <button type="button" title="插入图片" aria-label="插入图片" @click="$refs.image.click()">
          <MacSymbol name="photos" :size="19" />
        </button>
        <button type="button" class="mail-attach" @click="$refs.files.click()"><MacSymbol name="plus"/> 附件</button>
        <input hidden type="file" ref="files" multiple @change="attach($event, false)" />
        <input hidden type="file" ref="image" accept="image/jpeg,image/png,image/gif,image/webp" @change="attach($event, true)" />
        <slot></slot>
      </div>
      <textarea v-show="!rich" ref="plain" class="apple-input" aria-label="邮件正文" v-model="draft.body" placeholder="输入邮件正文…"></textarea>
      <div v-show="rich" ref="editor" class="mail-editor" role="textbox" aria-label="邮件正文" aria-multiline="true"
        :contenteditable="!disabled" @input="sync" @keyup="saveRange" @mouseup="saveRange" @blur="saveRange"
        @drop.prevent @paste.prevent="format('insertText', $event.clipboardData.getData('text/plain'))"></div>
      <div v-if="draft.files.length" class="mail-files">
        <button type="button" v-for="file in draft.files" :title="'移除 ' + file.name" @click="remove(file)">
          <span>{{ file.name }}</span><MacSymbol name="close" />
        </button>
      </div>
    </fieldset>
  `
};
