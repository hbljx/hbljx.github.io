import { ref, computed, nextTick, provide, watch } from '../../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../../components/MacSymbol.js';
import { MacDialog, confirmAction } from '../../components/Dialogs.js';
import { notify } from '../../store/state.js';
import { useBoard } from './board.js';
import { useCreation, modes, examples } from './creation.js';
import { ChannelSettings } from './ChannelSettings.js';
import { StudioEditor, useStudioEditor } from './StudioEditor.js';
import { StudioCanvas } from './StudioCanvas.js';

const tabs = { chat: ['chat','对话'], canvas: ['canvas','无限画布'], prompts: ['book','提示词库'], assets: ['photos','素材库'] };
const builtin = examples.map(([title, mode, prompt]) => ({ title, mode, prompt, builtin: true }));
const modeIcons = { chat: 'chat', image: 'photos', video: 'play', team: 'sparkles' };

export default {
  name: 'StudioApp',
  components: { MacSymbol, MacDialog, ChannelSettings, StudioCanvas, StudioEditor },
  setup() {
    const busy = ref(false), showSettings = ref(false), tab = ref('chat');
    const fileInput = ref(null), thread = ref(null), query = ref(''), preview = ref(null);
    const board = useBoard(busy);
    const creation = useCreation(board, busy, showSettings, () => { tab.value = 'canvas'; });
    const editor = useStudioEditor(board, creation, tab);
    const { data, project, selected, files } = board;
    const { mode, prompt, profile, needsKey, error } = creation;
    const upload = () => fileInput.value.click();
    provide('studio', { board, creation, editor, busy, upload, preview });
    const library = computed(() => {
      const list = tab.value === 'assets' ? data.value.assets : [...data.value.prompts, ...builtin];
      return list.filter(item => (item.title + (item.prompt || '')).toLowerCase().includes(query.value.trim().toLowerCase()));
    });
    const hints = computed(() => ({
      chat: profile.value ? '问问 AI 助手…' : '试试“打开备忘录”…',
      image: selected.value?.kind === 'image' ? '想怎样编辑这张图片？' : '描述你想生成的图片…',
      video: '描述画面、动作和镜头…',
      team: '为策划、设计和创作总监写下共同目标…'
    })[mode.value]);
    watch(tab, () => { query.value = ''; board.linking.value = ''; });
    watch([thread, () => project.value.history.length], () => {
      if (thread.value) thread.value.scrollTop = thread.value.scrollHeight;
    }, { flush: 'post' });
    function switchProject(id) {
      board.switchProject(id);
      prompt.value = error.value = '';
      tab.value = 'canvas';
    }
    function downloadName(asset) {
      const type = files.get(asset.id)?.type.split('/')[1];
      return !type || asset.title.toLowerCase().endsWith('.' + type) ? asset.title : asset.title + '.' + type;
    }
    async function onUploadAsset(e) {
      const list = [...(e.dataTransfer?.files || e.target.files || [])];
      if (e.target === fileInput.value) e.target.value = '';
      if (!list.length || busy.value) return;
      busy.value = true;
      creation.progress.value = '正在导入…';
      try {
        board.remember();
        for (const file of list) {
          const kind = file.type.startsWith('video/') ? 'video' : 'image';
          const asset = await board.addAsset(kind, file.name, file);
          board.add({ kind, title: file.name, asset: asset.id });
        }
        tab.value = 'canvas';
        if (list.length > 1) { await nextTick(); board.fit(); }
      } catch (err) { notify('无法导入素材', err.message, 'warn'); }
      finally { busy.value = false; }
    }
    async function clearHistory() {
      if (await confirmAction({ title: '清除这张画布的对话？', message: '画布上的卡片将会保留。', destructive: true, confirmLabel: '清除' })) {
        project.value.history = [];
      }
    }
    function chooseMode(k) {
      mode.value = k;
      tab.value = k === 'chat' ? 'chat' : 'canvas';
      error.value = '';
    }
    async function submit() {
      if (needsKey.value) { showSettings.value = true; return; }
      if (mode.value === 'chat') tab.value = 'chat';
      if (mode.value === 'team' && profile.value && !await confirmAction({
        title: '开始协作？', message: '创意策划和视觉设计分别提出方案，再由创作总监整合。共调用 3 次对话模型。', confirmLabel: '开始'
      })) return;
      await creation.submit();
    }
    return {
      ...board, ...creation, ...editor, busy, showSettings, tab, fileInput, thread, query, library, preview,
      modes, tabs, modeIcons, builtin, hints, needsKey, chooseMode, submit, upload, onUploadAsset,
      switchProject, downloadName, clearHistory
    };
  },
  template: `
    <div v-if="loaded" class="app-split-layout studio-app" @dragover.prevent @drop.prevent="onUploadAsset">
      <input hidden multiple ref="fileInput" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime" @change="onUploadAsset" />
      <aside class="app-sidebar">
        <div class="sidebar-group-title">工作台</div>
        <button v-for="([icon,title], k) in tabs" :key="k" class="sidebar-nav-btn" :class="{active:tab===k}"
          :aria-pressed="tab===k" @click="tab=k">
          <MacSymbol :name="icon" :size="18" />{{ title }}
          <small v-if="k==='canvas' && nodes.length">{{ nodes.length }}</small>
        </button>
        <div class="studio-projects">
          <div class="sidebar-group-title">我的项目
            <button class="icon-btn" title="新建画布" :disabled="busy" @click="edit('project')"><MacSymbol name="plus" /></button>
          </div>
          <button v-for="p in data.projects" :key="p.id" class="sidebar-nav-btn" :aria-current="project.id===p.id" :disabled="busy" @click="switchProject(p.id)">
            <MacSymbol name="folder" /><span class="studio-truncate">{{ p.title }}</span>
          </button>
        </div>
        <button class="sidebar-nav-btn studio-options" :disabled="busy" @click="showSettings=true" title="模型与服务">
          <MacSymbol name="gear" :size="18" /><span>模型与服务<small>{{ needsKey ? '请重新输入密钥' : profile?.provider || '本地助手' }}</small></span>
        </button>
      </aside>

      <main class="app-main-pane studio-main">
        <header class="studio-toolbar">
          <label class="studio-project-name">
            <span class="studio-truncate">{{ project.title }}</span><MacSymbol name="up" :size="13" />
            <select aria-label="切换画布" :value="project.id" :disabled="busy" @change="switchProject($event.target.value)">
              <option v-for="p in data.projects" :key="p.id" :value="p.id">{{ p.title }}</option>
            </select>
          </label>
          <button class="icon-btn studio-mobile" title="新建画布" :disabled="busy" @click="edit('project')"><MacSymbol name="plus" /></button>
          <button class="icon-btn" title="重新命名画布" :disabled="busy" @click="edit('rename',project)"><MacSymbol name="compose" /></button>
          <div class="studio-toolbar-actions">
            <template v-if="tab === 'canvas'">
              <button class="icon-btn" title="添加文本" :disabled="busy" @click="edit('text')"><MacSymbol name="text" :size="19"/></button>
              <button class="icon-btn" title="添加智能助手" :disabled="busy" @click="edit('agent')"><MacSymbol name="sparkles" :size="18"/></button>
              <button class="icon-btn" title="导入参考素材" :disabled="busy" @click="upload"><MacSymbol name="photos" :size="18"/></button>
              <button class="icon-btn" title="删除画布" :disabled="busy" @click="removeProject"><MacSymbol name="trash"/></button>
            </template>
            <button v-else-if="tab==='chat' && project.history.length" class="icon-btn" title="清除对话" :disabled="busy" @click="clearHistory"><MacSymbol name="trash"/></button>
            <button v-else-if="tab==='prompts'" class="apple-btn secondary" :disabled="busy" @click="edit('prompt')"><MacSymbol name="plus"/>新建提示词</button>
            <button v-else-if="tab==='assets'" class="apple-btn secondary" :disabled="busy" @click="upload"><MacSymbol name="plus"/>导入素材</button>
            <button class="icon-btn studio-mobile" title="模型与服务" :disabled="busy" @click="showSettings=true"><MacSymbol name="gear" :size="19"/></button>
          </div>
        </header>

        <div v-if="tab==='chat'" class="studio-chat-view">
          <div v-if="!project.history.length" class="studio-welcome">
            <div class="studio-spark"><MacSymbol name="sparkles" :size="38" /></div>
            <h2>今天想创作什么？</h2>
            <button class="studio-link" :disabled="busy" @click="showSettings=true">
              {{ needsKey ? '输入密钥以继续使用 ' + profile.provider : profile ? profile.provider + ' · ' + (profile.chat || '设置对话模型') : '连接模型，开始创作' }}
              <MacSymbol name="forward" :size="12" />
            </button>
            <div class="studio-examples">
              <button v-for="entry in builtin.filter(e=>e.mode!=='chat')" :key="entry.title" :disabled="busy" @click="apply(entry)">
                <MacSymbol :name="modeIcons[entry.mode]" :size="20"/><span>{{ entry.title }}<small>{{ modes[entry.mode] }}</small></span>
              </button>
            </div>
          </div>
          <div v-else ref="thread" class="chat-history" role="log">
            <article v-for="(m,i) in project.history" :key="i" class="chat-message selectable-text" :class="{outgoing:m.role==='user'}">
              <small>{{ m.role==='user' ? '我' : m.local ? '本地助手' : 'AI 助手' }}</small>
              <div class="chat-bubble">{{ m.content }}</div>
              <button class="studio-link" :disabled="busy" @click="place({kind:'text',title:m.role==='user'?'我的构想':'对话内容',text:m.content})">添加到画布</button>
            </article>
          </div>
        </div>

        <StudioCanvas v-else-if="tab==='canvas'" />
        <template v-else>
          <input class="apple-input" type="search" v-model="query" :placeholder="tab==='prompts'?'搜索提示词':'搜索素材'" />
          <div v-if="!library.length" class="studio-welcome">
            <MacSymbol name="photos" :size="36" />
            <h3>{{ query ? '没有找到匹配项' : '还没有素材' }}</h3>
            <p v-if="!query">导入的参考图和生成的作品会保存在这里。</p>
          </div>
          <div v-else class="studio-assets-grid">
            <article v-for="item in library" :key="item.id || item.title + item.prompt" class="studio-asset-card">
              <template v-if="tab==='prompts'">
                <h3><MacSymbol :name="modeIcons[item.mode]"/>{{ item.title }}</h3>
                <p class="selectable-text">{{ item.prompt }}</p>
                <div class="studio-asset-bar">
                  <button class="studio-link" :disabled="busy" @click="apply(item)">使用提示词</button>
                  <template v-if="!item.builtin">
                    <button class="icon-btn" title="编辑提示词" @click="edit('editPrompt',item)"><MacSymbol name="compose"/></button>
                    <button class="icon-btn" title="删除提示词" @click="deletePrompt(item)"><MacSymbol name="trash"/></button>
                  </template>
                </div>
              </template>
              <template v-else>
                <button v-if="item.kind==='image'" title="预览图片" @click="preview=item"><img :src="sources[item.id]" :alt="item.title" /></button>
                <video v-else :src="sources[item.id]" controls playsinline preload="metadata"></video>
                <span class="studio-truncate" :title="item.title">{{ item.title }}</span>
                <div class="studio-asset-bar">
                  <button class="studio-link" :disabled="busy" @click="place({kind:item.kind,title:item.title,asset:item.id})">添加到画布</button>
                  <a class="icon-btn" title="下载素材" :href="sources[item.id]" :download="downloadName(item)" target="_blank" rel="noopener noreferrer"><MacSymbol name="download"/></a>
                  <button class="icon-btn" title="删除素材" :disabled="busy" @click="removeAsset(item)"><MacSymbol name="trash"/></button>
                </div>
                <small v-if="item.url">仅保留在线链接，请及时下载。</small>
              </template>
            </article>
          </div>
        </template>

        <footer v-if="['chat','canvas'].includes(tab) || busy || error" class="studio-composer">
          <div v-if="error" class="studio-error" role="alert">{{ error }} <button class="studio-link" @click="error=''">关闭</button></div>
          <div v-if="busy" role="status" class="studio-progress">{{ progress }}<button class="studio-link" @click="stop">停止</button></div>
          <template v-else-if="['chat','canvas'].includes(tab)">
            <div class="studio-tools">
              <div class="pill-tabs" role="group" aria-label="创作模式">
                <button v-for="(label,k) in modes" :key="k" :aria-pressed="mode===k" :class="{active:mode===k}" @click="chooseMode(k)">{{ label }}</button>
              </div>
              <div v-if="selected" class="studio-reference">
                <button class="studio-truncate" title="查看卡片" @click="preview=selected">{{ selected.title }}</button>
                <button title="取消引用" @click="choose(null)"><MacSymbol name="close" :size="14"/></button>
              </div>
              <select v-if="mode==='image'" class="apple-input" v-model="imageSize" aria-label="图片尺寸">
                <option value="1024x1024">正方形</option><option value="1536x1024">横向 3:2</option><option value="1024x1536">纵向 2:3</option>
              </select>
              <template v-if="mode==='video'">
                <select class="apple-input" v-model="videoSize" aria-label="视频画幅"><option value="1280x720">横屏</option><option value="720x1280">竖屏</option></select>
                <select class="apple-input" v-model="seconds" aria-label="视频时长"><option value="4">4 秒</option><option value="8">8 秒</option><option value="12">12 秒</option></select>
              </template>
            </div>
            <form class="studio-input" @submit.prevent="submit">
              <button type="button" class="icon-btn" title="导入图片或视频" @click="upload"><MacSymbol name="plus" :size="20"/></button>
              <textarea v-model="prompt" rows="2" aria-label="创作指令" :placeholder="hints"
                @keydown.enter.exact="!$event.isComposing && ($event.preventDefault(), submit())"></textarea>
              <button type="button" class="icon-btn" title="存入提示词库" :disabled="!prompt.trim()" @click="edit('prompt')"><MacSymbol name="bookmark" :size="18"/></button>
              <button type="submit" class="apple-btn" :disabled="!prompt.trim()" :title="mode==='chat'?'发送':mode==='team'?'开始协作':mode==='image'&&selected?.kind==='image'?'编辑图片':'生成'+modes[mode]"><MacSymbol name="send" :size="19" /></button>
            </form>
          </template>
        </footer>
      </main>

      <ChannelSettings v-if="showSettings" @close="showSettings=false" />
      <StudioEditor v-if="editor" :draft="editor" @cancel="editor=null" @save="commit" />
      <MacDialog v-if="preview" :title="preview.title" class="studio-preview" @dismiss="preview=null">
        <img v-if="preview.kind==='image'" :src="sources[preview.asset || preview.id]" :alt="preview.title" />
        <video v-else-if="preview.kind==='video'" :src="sources[preview.asset || preview.id]" controls playsinline></video>
        <p class="selectable-text" v-if="preview.text || preview.prompt">{{ preview.text || preview.prompt }}</p>
        <div class="dialog-actions">
          <button v-if="preview.kind==='agent' || preview.kind==='text'" class="apple-btn secondary"
            @click="prompt=preview.text || preview.prompt; preview=null">用作提示词</button>
          <button class="apple-btn" @click="preview=null">完成</button>
        </div>
      </MacDialog>
    </div>
    <div v-else class="system-empty" role="status">正在打开画布…</div>
  `
};
