import { ref, nextTick } from '../../../vendor/vue.esm-browser.prod.js';
import { confirmAction, MacDialog } from '../../components/Dialogs.js';
import { modes } from './creation.js';

export function useStudioEditor(board, creation, tab) {
  const editor = ref(null);
  const { data, project, add, remember, addProject } = board;
  const { mode, prompt } = creation;
  const labels = {
    project: '新建画布', rename: '重新命名画布', prompt: '存入提示词库', editPrompt: '编辑提示词',
    text: '添加文本', agent: '添加智能助手', node: '编辑卡片'
  };
  function edit(type, item) {
    const library = type === 'prompt' || type === 'editPrompt';
    editor.value = {
      type, label: labels[type], library, item,
      title: item?.title || (type === 'text' ? '文本' : type === 'agent' ? '智能助手' : ''),
      content: item?.text && item.kind === 'text' ? item.text : item?.prompt || (type === 'prompt' ? prompt.value : ''),
      mode: item?.mode || mode.value, model: item?.model || '',
      instructions: type === 'agent' || item?.kind === 'agent',
      plain: ['project', 'rename'].includes(type)
    };
  }
  function commit() {
    const e = editor.value;
    const title = e.title.trim(), content = e.content.trim();
    if (!title || (!e.plain && !content)) return;
    if (e.library) {
      const entry = { title, mode: e.mode, prompt: content };
      if (e.item) Object.assign(e.item, entry);
      else data.value.prompts.unshift(entry);
      tab.value = 'prompts';
    } else if (e.plain) {
      if (e.type === 'project') {
        addProject(title);
        prompt.value = '';
        creation.error.value = '';
      }
      else project.value.title = title;
      tab.value = 'canvas';
    } else {
      remember();
      const kind = e.item?.kind || e.type;
      const fields = { title, kind, ...(kind === 'text' ? { text: content } : { prompt: content }) };
      if (kind === 'agent') fields.model = e.model.trim();
      if (e.item) Object.assign(e.item, fields);
      else add(fields);
      tab.value = 'canvas';
    }
    editor.value = null;
  }
  function place(fields) {
    remember();
    add(fields);
    tab.value = 'canvas';
  }
  function apply(entry) {
    mode.value = entry.mode;
    prompt.value = entry.prompt;
    tab.value = entry.mode === 'chat' ? 'chat' : 'canvas';
  }
  async function deletePrompt(entry) {
    if (await confirmAction({ title: '删除提示词？', message: entry.title, destructive: true, confirmLabel: '删除' })) {
      data.value.prompts = data.value.prompts.filter(p => p !== entry);
    }
  }
  async function addWorkflow() {
    remember();
    creation.team(prompt.value.trim() || '写下你的构想，编辑这张卡片后，从创作总监处运行流程。');
    tab.value = 'canvas';
    await nextTick();
    board.fit();
  }
  return { editor, edit, commit, place, apply, deletePrompt, addWorkflow };
}

export const StudioEditor = {
  components: { MacDialog },
  props: ['draft'],
  emits: ['cancel', 'save'],
  setup() { return { modes }; },
  template: `
    <MacDialog :title="draft.label" class="studio-settings" @dismiss="$emit('cancel')">
      <form class="studio-form" @submit.prevent="$emit('save')">
        <label>名称<input v-model="draft.title" class="apple-input" required maxlength="60" autofocus /></label>
        <label v-if="draft.library">创作方式<select v-model="draft.mode" class="apple-input">
          <option v-for="(label, key) in modes" :key="key" :value="key">{{ label }}</option>
        </select></label>
        <label v-if="draft.instructions">对话模型<input v-model="draft.model" class="apple-input" placeholder="使用当前模型" /></label>
        <textarea v-if="!draft.plain" class="apple-input" v-model="draft.content" rows="7" aria-label="内容"
          :placeholder="draft.instructions ? '描述角色、任务和预期结果…' : '输入内容…'" required></textarea>
        <p v-if="draft.instructions">连接其他卡片作为输入，再点按播放按钮运行。</p>
        <div class="dialog-actions">
          <button type="button" class="apple-btn secondary" @click="$emit('cancel')">取消</button>
          <button class="apple-btn" :disabled="!draft.title.trim() || (!draft.plain && !draft.content.trim())">完成</button>
        </div>
      </form>
    </MacDialog>`
};
