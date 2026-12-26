import { ref, computed, onBeforeUnmount, onMounted, watch, shallowReactive } from '../../../vendor/vue.esm-browser.prod.js';
import { openTabOSDB, kvGet, kvSet } from '../../store/db.js';
import { notify } from '../../store/state.js';
import { confirmAction } from '../../components/Dialogs.js';
import { defaultImageSettings } from './imageSettings.js';

const W = 224, H = 184;
const key = 'studio_v1';
const pendingKey = key + ':pending';
const uid = () => crypto.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2);
const blank = title => ({ id: uid(), title, nodes: [], history: [], view: { x: 0, y: 0, zoom: 1 } });
const copy = value => JSON.parse(JSON.stringify(value));

// Blobs are structured-cloned once. Undo, panning and edits only touch metadata.
async function storeFile(id, file) {
  const db = await openTabOSDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv', 'readwrite');
    const store = tx.objectStore('kv');
    if (file) store.put(file, 'studio-file:' + id);
    else store.delete('studio-file:' + id);
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
}

export function useBoard(busy) {
  const data = ref({ projects: [blank('我的画布')], active: '', assets: [], prompts: [], imageSettings: defaultImageSettings() });
  const loaded = ref(false);
  const project = computed(() => data.value.projects.find(p => p.id === data.value.active) || data.value.projects[0]);
  const view = computed(() => project.value.view);
  const nodes = computed(() => project.value.nodes);
  const byId = computed(() => new Map(nodes.value.map(n => [n.id, n])));
  const stage = ref(null);
  const selection = ref('');
  const selected = computed(() => byId.value.get(selection.value));
  const linking = ref('');
  const undo = ref([]), redo = ref([]);
  const files = new Map();
  const sources = shallowReactive({});
  let timer, drag, closed = false, warned = false;
  let revision = 0, committed = 0;
  function save() {
    clearTimeout(timer);
    timer = null;
    if (!loaded.value) return;
    const stamp = revision = Math.max(revision + 1, Date.now());
    kvSet(key, { ...data.value, revision: stamp }).then(ok => {
      if (ok) committed = Math.max(committed, stamp);
      if (!ok && !warned) {
        warned = true;
        notify('无法保存画布', '请检查浏览器存储空间。', 'warn');
      }
    });
  }
  // Navigation can cancel even an in-flight IndexedDB transaction. Keep just
  // the pending metadata for this tab until the browser can reopen the board.
  function suspend() {
    if (timer) save();
    if (committed === revision) return;
    try { sessionStorage.setItem(pendingKey, JSON.stringify({ ...data.value, revision })); } catch {}
  }
  // Commit edits immediately. Only coalesce the high-frequency gesture updates.
  let changingView = false;
  watch(data, (next, previous) => {
    if (next !== previous) return; // Initial load from storage.
    clearTimeout(timer);
    if (drag?.moved || changingView) timer = setTimeout(save, 150);
    else save();
  }, { deep: true });

  function cache(asset, file) {
    if (closed) return;
    if (file instanceof Blob) {
      files.set(asset.id, file);
      sources[asset.id] = URL.createObjectURL(file);
    } else if (asset.url) sources[asset.id] = asset.url;
  }
  onMounted(async () => {
    let saved = await kvGet(key);
    if (closed) return;
    committed = revision = saved?.revision || 0;
    try {
      const pending = JSON.parse(sessionStorage.getItem(pendingKey));
      if (pending?.revision > (saved?.revision || 0)) saved = pending;
      sessionStorage.removeItem(pendingKey);
    } catch {}
    if (saved?.projects?.length) {
      data.value = { ...saved, imageSettings: { ...defaultImageSettings(), ...saved.imageSettings } };
    }
    loaded.value = true;
    if (saved?.revision > committed) save();
    window.addEventListener('pagehide', suspend);
    for (const asset of [...data.value.assets]) {
      if (closed) break;
      cache(asset, asset.url ? null : await kvGet('studio-file:' + asset.id));
    }
  });
  onBeforeUnmount(() => {
    closed = true;
    window.removeEventListener('pagehide', suspend);
    suspend();
    for (const id of files.keys()) URL.revokeObjectURL(sources[id]);
  });

  function switchProject(id) {
    selection.value = linking.value = '';
    data.value.active = id;
    undo.value = [];
    redo.value = [];
  }
  function addProject(title) {
    const p = blank(title);
    data.value.projects.push(p);
    switchProject(p.id);
  }
  async function removeProject() {
    if (!await confirmAction({ title: '删除“' + project.value.title + '”？', destructive: true,
      message: '这张画布和其中的对话会被删除。素材仍保留在素材库中。', confirmLabel: '删除' })) return;
    data.value.projects = data.value.projects.filter(p => p !== project.value);
    if (!data.value.projects.length) addProject('我的画布');
    else switchProject(data.value.projects[0].id);
  }
  async function addAsset(kind, title, file) {
    const asset = { id: uid(), kind, title };
    if (file instanceof Blob) {
      if (!file.size || !(kind === 'image' ? /^image\/(png|jpeg|webp|gif|avif)$/ : /^video\/(mp4|webm|quicktime)$/).test(file.type)) {
        throw new Error('无法识别素材格式。请使用 PNG、JPEG、WebP、MP4 或 WebM。');
      }
      await storeFile(asset.id, file);
    } else asset.url = file;
    cache(asset, file);
    data.value.assets.unshift(asset);
    return asset;
  }
  async function removeAsset(asset) {
    if (data.value.projects.some(p => p.nodes.some(n => n.asset === asset.id))) {
      notify('素材正在使用', '请先从画布中移除此素材。');
      return;
    }
    if (!await confirmAction({ title: '从素材库删除？', message: asset.title, confirmLabel: '删除', destructive: true })) return;
    await storeFile(asset.id, null);
    if (files.delete(asset.id)) URL.revokeObjectURL(sources[asset.id]);
    delete sources[asset.id];
    data.value.assets = data.value.assets.filter(a => a.id !== asset.id);
    undo.value = [];
    redo.value = [];
  }

  function remember() {
    undo.value.push(copy(nodes.value));
    if (undo.value.length > 40) undo.value.shift();
    redo.value = [];
  }
  function travel(forward) {
    const from = forward ? redo : undo;
    if (busy.value || !from.value.length) return;
    (forward ? undo : redo).value.push(copy(nodes.value));
    project.value.nodes = from.value.pop();
    selection.value = linking.value = '';
  }
  function center(node) {
    if (!node) return;
    const v = view.value;
    v.x = -(node.x + W / 2) * v.zoom;
    v.y = -(node.y + H / 2) * v.zoom;
  }
  function overlaps(node, { x, y }, width = W, height = H) {
    return node.x + W + 16 > x && node.x < x + width + 16 &&
      node.y + H + 16 > y && node.y < y + height + 16;
  }
  function add(fields, parents = [], autoCenter = true) {
    const v = view.value, parent = byId.value.get(parents[0]);
    const node = {
      id: uid(), x: parent ? parent.x + W + 68 : -v.x / v.zoom - W / 2,
      y: parent ? parent.y : -v.y / v.zoom - H / 2,
      parents, ...fields
    };
    while (nodes.value.some(n => overlaps(n, node))) {
      if (!parent && autoCenter && stage.value?.clientWidth > 560) node.x += W + 68;
      else node.y += H + 36;
    }
    nodes.value.push(node);
    selection.value = node.id;
    if (autoCenter && stage.value && nodes.value.length > 1 && nodes.value.length <= 4) fit();
    else if (autoCenter) center(node);
    return selected.value;
  }
  function addBatch(cards, parents) {
    const v = view.value, parent = byId.value.get(parents[0]);
    const wide = stage.value?.clientWidth > stage.value?.clientHeight;
    const columns = wide && (cards.length === 3 || cards.length > 4) ? 3 : 2;
    const rows = Math.ceil(cards.length / columns);
    const dx = W + 36, dy = H + 36;
    const width = (columns - 1) * dx + W, height = (rows - 1) * dy + H;
    const origin = {
      x: parent ? parent.x + W + 68 : -v.x / v.zoom - width / 2,
      y: (parent ? parent.y + H / 2 : -v.y / v.zoom) - height / 2
    };
    // Move the whole grid past occupied cards to preserve its rows and columns.
    let obstacle;
    while ((obstacle = nodes.value.find(n => overlaps(n, origin, width, height)))) {
      origin.y = obstacle.y + dy;
    }
    const batch = cards.map((card, i) => add({
      ...card, x: origin.x + (i % columns) * dx, y: origin.y + Math.floor(i / columns) * dy
    }, [...parents], false));
    return parent ? [parent, ...batch] : batch;
  }
  function remove(node) {
    if (busy.value || !node) return;
    remember();
    project.value.nodes = nodes.value.filter(n => n.id !== node.id);
    for (const n of nodes.value) n.parents = n.parents.filter(id => id !== node.id);
    selection.value = linking.value = '';
  }

  function upstream(node, found = new Set()) {
    for (const id of node.parents) {
      if (found.has(id)) continue;
      found.add(id);
      upstream(byId.value.get(id), found);
    }
    return found;
  }
  function choose(n) {
    const from = linking.value;
    linking.value = '';
    if (from && n && from !== n.id && !busy.value) {
      if (upstream(byId.value.get(from)).has(n.id)) {
        notify('无法连接', '请选择下游节点，避免形成循环。');
        return;
      }
      remember();
      if (n.parents.includes(from)) n.parents = n.parents.filter(id => id !== from);
      else n.parents.push(from);
    }
    selection.value = n?.id || '';
    if (!from && n && view.value.zoom < .55) {
      view.value.zoom = 1;
      center(n);
    }
  }
  const lines = computed(() => nodes.value.flatMap(n => n.parents.map(id => {
    const start = byId.value.get(id);
    const x = start.x + W, y = start.y + H / 2, end = n.y + H / 2;
    const bend = Math.max(45, Math.abs(n.x - x) * .46);
    return { id: id + ':' + n.id, active: selection.value === id || selection.value === n.id,
      path: `M${x} ${y} C${x+bend} ${y} ${n.x-bend} ${end} ${n.x} ${end}` };
  })));
  function fit() {
    frame(nodes.value);
  }
  function frame(cards) {
    if (!stage.value) return;
    if (!cards.length) return Object.assign(view.value, { x: 0, y: 0, zoom: 1 });
    const x = Math.min(...cards.map(n => n.x)), y = Math.min(...cards.map(n => n.y));
    const width = Math.max(...cards.map(n => n.x)) + W - x;
    const height = Math.max(...cards.map(n => n.y)) + H - y;
    const zoom = Math.max(.12, Math.min(1, (stage.value.clientWidth - 38) / width, (stage.value.clientHeight - 72) / height));
    Object.assign(view.value, { zoom, x: -(x + width / 2) * zoom, y: -(y + height / 2) * zoom - 18 });
  }
  function scale(factor, point) {
    changingView = true;
    const v = view.value;
    const rect = stage.value.getBoundingClientRect();
    const dx = point ? point.clientX - rect.left - rect.width / 2 : 0;
    const dy = point ? point.clientY - rect.top - rect.height / 2 : 0;
    const zoom = Math.min(3, Math.max(.12, v.zoom * factor));
    v.x = dx - (dx - v.x) * zoom / v.zoom;
    v.y = dy - (dy - v.y) * zoom / v.zoom;
    v.zoom = zoom;
    queueMicrotask(() => { changingView = false; });
  }
  const touches = new Map();
  const distance = () => {
    const [a, b] = touches.values();
    return Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY));
  };
  function start(e, node) {
    if (e.button !== 0 || e.target.closest('button, input, video, a')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, e);
    if (touches.size > 1) { drag = null; return; }
    stage.value.focus({ preventScroll: true });
    drag = { node, x: e.clientX, y: e.clientY, moved: false };
  }
  function move(e) {
    if (!touches.has(e.pointerId)) return;
    if (touches.size > 1) {
      const old = distance();
      touches.set(e.pointerId, e);
      const [p, q] = touches.values();
      scale(distance() / old, { clientX: (p.clientX + q.clientX) / 2, clientY: (p.clientY + q.clientY) / 2 });
      return;
    }
    touches.set(e.pointerId, e);
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (drag.node && busy.value) return;
    if (!drag.moved && drag.node) { remember(); selection.value = drag.node.id; }
    drag.moved = true;
    const target = drag.node || view.value;
    target.x += dx / (drag.node ? view.value.zoom : 1);
    target.y += dy / (drag.node ? view.value.zoom : 1);
    drag.x = e.clientX;
    drag.y = e.clientY;
  }
  function end(e) {
    if (!touches.delete(e.pointerId)) return;
    if (drag && !drag.moved && e.type === 'pointerup') choose(drag.node);
    if (drag?.moved) save();
    drag = null;
  }
  return { data, project, switchProject, addProject, removeProject, addAsset, removeAsset, files, sources,
    loaded, nodes, selected, selection, linking, byId, stage, view, lines, add, addBatch, remove, choose, center, fit, frame,
    undo, redo, remember, travel, scale, start, move, end };
}
