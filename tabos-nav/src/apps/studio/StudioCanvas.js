import { inject } from '../../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../../components/MacSymbol.js';

export const StudioCanvas = {
  components: { MacSymbol },
  setup() {
    const { board, creation, editor, busy, upload, preview } = inject('studio');
    function shortcuts(e) {
      if (e.key === 'Escape') board.choose(null);
      if (e.target.closest('button,video,a')) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        board.remove(board.selected.value);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        board.travel(e.shiftKey);
      }
    }
    function link(n) {
      board.selection.value = n.id;
      board.linking.value = board.linking.value === n.id ? '' : n.id;
    }
    return { ...board, ...creation, ...editor, busy, upload, shortcuts, link, preview,
      glyphs: { image: 'photos', video: 'play', agent: 'sparkles', text: 'text' } };
  },
  template: `
    <div ref="stage" class="studio-stage" tabindex="0" aria-label="无限画布"
      @pointerdown="start($event, null)" @pointermove="move" @pointerup="end" @pointercancel="end"
      @keydown="shortcuts" @wheel.prevent="scale(Math.exp(-$event.deltaY * .0016), $event)"
      :style="{ backgroundPosition: 'calc(50% + ' + view.x + 'px) calc(50% + ' + view.y + 'px)',
        backgroundSize: Math.max(9, view.zoom * 21) + 'px ' + Math.max(9, view.zoom * 21) + 'px' }">
      <div class="studio-plane" :style="{ transform:'translate('+view.x+'px,'+view.y+'px) scale('+view.zoom+')' }">
        <svg class="studio-edges" aria-hidden="true">
          <path v-for="line in lines" :key="line.id" :d="line.path" :class="{ active: line.active }" />
        </svg>
        <article v-for="n in nodes" :key="n.id" tabindex="0" class="studio-node" :aria-label="n.title"
          :class="{ selected: selection===n.id, running: current.includes(n.id), linking: linking===n.id }"
          :style="{ transform:'translate('+n.x+'px,'+n.y+'px)' }"
          @pointerdown.stop="start($event,n)" @keydown.enter.space.self.prevent="choose(n)"
          @dblclick="!$event.target.closest('button,video') && (preview=n)">
          <header>
            <MacSymbol :name="glyphs[n.kind]" :size="14" />
            <strong :title="n.title">{{ n.title }}</strong>
            <button class="icon-btn" :disabled="busy" title="连线" :aria-pressed="linking===n.id" @click="link(n)"><MacSymbol name="connection" /></button>
            <button v-if="n.kind==='text' || n.prompt" class="icon-btn" title="编辑卡片" :disabled="busy" @click="edit('node',n)"><MacSymbol name="compose" :size="15" /></button>
            <button v-if="n.prompt" class="icon-btn" title="运行流程" :disabled="busy" @click="runFlow(n)"><MacSymbol name="play" :size="13" /></button>
            <button class="icon-btn" title="删除卡片" :disabled="busy" @click="remove(n)"><MacSymbol name="close" :size="14" /></button>
          </header>
          <img v-if="n.kind==='image' && sources[n.asset]" :src="sources[n.asset]" draggable="false" :alt="n.title" />
          <video v-else-if="n.kind==='video' && sources[n.asset]" :src="sources[n.asset]" controls playsinline preload="metadata"></video>
          <p v-else>{{ n.text || n.prompt || '正在载入素材…' }}</p>
          <span v-if="n.parents.length" class="input-port"></span><span class="output-port"></span>
        </article>
      </div>
      <div v-if="!nodes.length" class="studio-empty-hint">
        <MacSymbol name="canvas" :size="39" />
        <h3>从一张空白画布开始</h3>
        <p>添加文本或参考图，也可以先布置协作流程。</p>
        <div>
          <button class="apple-btn secondary" :disabled="busy" @click="edit('text')"><MacSymbol name="text"/>添加文本</button>
          <button class="apple-btn secondary" :disabled="busy" @click="upload"><MacSymbol name="photos"/>导入素材</button>
          <button class="apple-btn" :disabled="busy" @click="addWorkflow"><MacSymbol name="sparkles"/>协作模板</button>
        </div>
      </div>
      <div v-if="linking" class="studio-help" role="status">选取下一张卡片以连接，再次连接可断开。<button class="studio-link" @click="linking=''">取消</button></div>
      <div class="studio-glass studio-zoom">
        <button class="icon-btn" title="缩小" @click="scale(.8)"><MacSymbol name="minus"/></button>
        <button class="studio-percentage" title="实际大小" @click="scale(1 / view.zoom)">{{ Math.round(view.zoom * 100) }}%</button>
        <button class="icon-btn" title="放大" @click="scale(1.25)"><MacSymbol name="plus"/></button>
        <button class="icon-btn" title="适应视图" @click="fit"><MacSymbol name="expand" :size="15"/></button>
      </div>
      <div v-if="nodes.length" class="studio-glass studio-history">
        <button class="icon-btn" title="撤销" :disabled="busy || !undo.length" @click="travel(false)"><MacSymbol name="undo"/></button>
        <button class="icon-btn" title="重做" :disabled="busy || !redo.length" @click="travel(true)"><MacSymbol name="redo"/></button>
      </div>
    </div>
  `
};
