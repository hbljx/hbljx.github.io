import { ref } from '../../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../../components/MacSymbol.js';
import { notify } from '../../store/state.js';
import { useBoard } from './board.js';
import { useCreation, modes, examples } from './creation.js';
import { ChannelSettings } from './ChannelSettings.js';

export default {
  name: 'StudioApp',
  components: { MacSymbol, ChannelSettings },
  setup() {
    const busy = ref(false);
    const showSettings = ref(false);
    const tab = ref('chat'); // 'chat' | 'canvas' | 'assets'
    const newProjectName = ref('');
    const fileInput = ref(null);

    const board = useBoard(busy);
    const creation = useCreation(board, busy, showSettings, () => { tab.value = 'canvas'; });

    function createCanvas() {
      const title = newProjectName.value.trim() || `画布 ${board.data.value.projects.length + 1}`;
      board.addProject(title);
      newProjectName.value = '';
    }

    function applyExample([, exMode, exText]) {
      creation.mode.value = exMode;
      creation.prompt.value = exText;
    }

    async function onUploadAsset(e) {
      const file = e.target.files?.[0];
      if (!file) return;
      e.target.value = '';
      const kind = file.type.startsWith('video/') ? 'video' : 'image';
      try {
        const asset = await board.addAsset(kind, file.name, file);
        board.remember();
        board.add({ kind, title: file.name.slice(0, 28), asset: asset.id });
        tab.value = 'canvas';
        notify('已导入素材', file.name);
      } catch (err) {
        notify('导入失败', err.message, 'warn');
      }
    }

    function onWheelStage(e) {
      e.preventDefault();
      board.scale(e.deltaY < 0 ? 1.1 : 0.9, e);
    }

    return {
      busy,
      showSettings,
      tab,
      newProjectName,
      fileInput,
      modes,
      examples,
      ...board,
      ...creation,
      createCanvas,
      applyExample,
      onUploadAsset,
      onWheelStage
    };
  },
  template: `
    <div class="app-split-layout studio-app">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">工作台</div>
        <button class="sidebar-nav-btn" :class="{ active: tab === 'chat' }" @click="tab = 'chat'">
          <MacSymbol name="chat" /> 对话与灵感
        </button>
        <button class="sidebar-nav-btn" :class="{ active: tab === 'canvas' }" @click="tab = 'canvas'">
          <MacSymbol name="sparkles" /> 创作画布 ({{ nodes.length }})
        </button>
        <button class="sidebar-nav-btn" :class="{ active: tab === 'assets' }" @click="tab = 'assets'">
          <MacSymbol name="photos" /> 素材库 ({{ data.assets.length }})
        </button>

        <div class="sidebar-group-title">项目列表</div>
        <button
          v-for="p in data.projects"
          :key="p.id"
          class="sidebar-nav-btn"
          :class="{ active: project.id === p.id }"
          @click="switchProject(p.id)"
        >
          <MacSymbol name="folder" /> {{ p.title }}
        </button>

        <form class="studio-new-proj" @submit.prevent="createCanvas">
          <input v-model="newProjectName" class="apple-input" placeholder="新建项目…" aria-label="新建项目名称" />
          <button type="submit" class="icon-btn" title="新建画布"><MacSymbol name="plus" /></button>
        </form>

        <div style="margin-top:auto;display:grid;gap:6px;padding-top:10px;">
          <button class="apple-btn secondary" @click="fileInput.click()">
            <MacSymbol name="plus" :size="14" /> 导入参考素材
          </button>
          <button class="apple-btn" @click="showSettings = true">
            <MacSymbol name="options" :size="14" /> {{ profile ? profile.provider : '模型与服务' }}
          </button>
          <input ref="fileInput" type="file" accept="image/*,video/*" hidden @change="onUploadAsset" />
        </div>
      </aside>

      <main class="app-main-pane studio-main">
        <header class="studio-toolbar">
          <div class="pill-tabs" role="group" aria-label="创作模式">
            <button
              v-for="(label, k) in modes"
              :key="k"
              :class="{ active: mode === k }"
              :aria-pressed="mode === k"
              @click="mode = k"
            >{{ label }}</button>
          </div>
          <div class="studio-toolbar-actions">
            <template v-if="tab === 'canvas'">
              <button class="icon-btn" title="撤销" :disabled="busy || !undo.length" @click="travel(false)"><MacSymbol name="back" /></button>
              <button class="icon-btn" title="重做" :disabled="busy || !redo.length" @click="travel(true)"><MacSymbol name="forward" /></button>
              <button class="apple-btn secondary" @click="fit">适应视图</button>
              <button v-if="data.projects.length > 1" class="icon-btn" title="删除画布" @click="removeProject"><MacSymbol name="trash" /></button>
            </template>
          </div>
        </header>

        <div v-if="tab === 'chat'" class="studio-chat-view">
          <div v-if="!project.history.length" class="studio-welcome">
            <h3>AI 创作与快捷助手</h3>
            <p>支持本地快捷对话，也可点击左下角「模型与服务」接入兼容 OpenAI 的对话、绘图与视频模型。</p>
            <div class="studio-examples">
              <button v-for="ex in examples" :key="ex[0]" type="button" class="apple-btn secondary" @click="applyExample(ex)">
                {{ ex[0] }}
              </button>
            </div>
          </div>
          <div v-else class="chat-history">
            <article
              v-for="(m, idx) in project.history"
              :key="idx"
              class="chat-message selectable-text"
              :class="{ outgoing: m.role === 'user' }"
            >
              <small>{{ m.role === 'user' ? '我' : 'AI 助手' }}</small>
              <div class="chat-bubble" style="white-space:pre-wrap;">{{ m.content }}</div>
            </article>
          </div>
        </div>

        <div
          v-else-if="tab === 'canvas'"
          ref="stage"
          class="studio-stage"
          tabindex="0"
          @pointerdown="start($event, null)"
          @pointermove="move"
          @pointerup="end"
          @pointercancel="end"
          @wheel="onWheelStage"
        >
          <div
            class="studio-plane"
            :style="{ transform: 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.zoom + ')' }"
          >
            <svg class="studio-edges" aria-hidden="true">
              <path v-for="line in lines" :key="line.id" :d="line.path" :class="{ active: line.active }" />
            </svg>
            <article
              v-for="node in nodes"
              :key="node.id"
              class="studio-node glass-panel-card"
              :class="{ selected: selection === node.id, running: current.includes(node.id) }"
              :style="{ transform: 'translate(' + node.x + 'px,' + node.y + 'px)' }"
              @pointerdown.stop="start($event, node)"
            >
              <header>
                <strong>{{ node.title }}</strong>
                <div>
                  <button type="button" class="icon-btn" title="连线" @click.stop="linking = linking === node.id ? '' : node.id">
                    <MacSymbol name="forward" :size="13" />
                  </button>
                  <button v-if="node.prompt" type="button" class="icon-btn" title="运行流程" :disabled="busy" @click.stop="runFlow(node)">
                    <MacSymbol name="play" :size="13" />
                  </button>
                  <button type="button" class="icon-btn" title="删除卡片" :disabled="busy" @click.stop="remove(node)">
                    <MacSymbol name="close" :size="13" />
                  </button>
                </div>
              </header>
              <img v-if="node.kind === 'image' && sources[node.asset]" :src="sources[node.asset]" alt="" />
              <video v-else-if="node.kind === 'video' && sources[node.asset]" :src="sources[node.asset]" controls playsinline></video>
              <p v-else class="selectable-text">{{ node.text || node.prompt }}</p>
            </article>
          </div>
          <div v-if="!nodes.length" class="studio-empty-hint">选择「图片 / 视频 / 协作」提交提示词，或导入参考素材开始排布画布</div>
        </div>

        <div v-else class="studio-assets-grid">
          <p v-if="!data.assets.length" class="system-empty">暂无已生成或导入的素材</p>
          <div v-for="asset in data.assets" :key="asset.id" class="glass-panel-card studio-asset-card">
            <img v-if="asset.kind === 'image' && sources[asset.id]" :src="sources[asset.id]" alt="" />
            <video v-else-if="asset.kind === 'video' && sources[asset.id]" :src="sources[asset.id]" controls></video>
            <div class="studio-asset-bar">
              <span>{{ asset.title }}</span>
              <button class="icon-btn" title="删除素材" @click="removeAsset(asset)"><MacSymbol name="trash" :size="14" /></button>
            </div>
          </div>
        </div>

        <footer class="studio-composer">
          <div v-if="error" class="studio-error" role="alert">{{ error }}</div>
          <div v-if="busy" class="studio-progress" role="status">
            <span>{{ progress }}</span>
            <button type="button" class="apple-btn secondary" @click="stop">停止</button>
          </div>
          <div v-if="mode === 'image' || mode === 'video'" class="studio-media-opts">
            <select v-if="mode === 'image'" v-model="imageSize" class="apple-input" aria-label="图片尺寸">
              <option value="1024x1024">1:1 (1024×1024)</option>
              <option value="1536x1024">横构图 (1536×1024)</option>
              <option value="1024x1536">竖构图 (1024×1536)</option>
            </select>
            <template v-else>
              <select v-model="videoSize" class="apple-input" aria-label="视频画幅">
                <option value="1280x720">横屏 (1280×720)</option>
                <option value="720x1280">竖屏 (720×1280)</option>
              </select>
              <select v-model="seconds" class="apple-input" aria-label="视频时长">
                <option value="4">4 秒</option>
                <option value="8">8 秒</option>
              </select>
            </template>
          </div>
          <form class="system-inline-form" @submit.prevent="submit">
            <input
              v-model="prompt"
              class="apple-input"
              :disabled="busy"
              aria-label="创作指令"
              placeholder="输入对话或创作描述（如：打开备忘录 / 切换深色模式）…"
            />
            <button type="submit" class="apple-btn" :disabled="busy || !prompt.trim()">发送</button>
          </form>
        </footer>
      </main>

      <ChannelSettings v-if="showSettings" @close="showSettings = false" />
    </div>
  `
};
