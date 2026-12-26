import { computed, ref, onBeforeUnmount, nextTick } from '../../../vendor/vue.esm-browser.prod.js';
import { state, openApp } from '../../store/state.js';
import { confirmAction } from '../../components/Dialogs.js';
import { channel } from './channel.js';
import { profileFor } from './ChannelSettings.js';
import { defaultImageSettings } from './imageSettings.js';

export const modes = { chat: '对话', image: '图片', video: '视频', team: '协作' };
export const agents = {
  创意策划: '提出两种有区别的创意方向，写清受众、主题、场景和情绪。请用简洁中文。',
  视觉设计: '制定可落地的画面方案，描述光线、色彩、材质、构图和镜头。请用简洁中文。',
  创作总监: '结合策划和视觉方案，择优整合。只输出一份可直接用于生成的中文提示词，包含主体、场景、镜头和必要约束。'
};
export const examples = [
  ['静物摄影', 'image', '一台象牙白便携收音机，放在浅橡木桌面上。清晨的阳光透过百叶窗，磨砂金属旋钮泛着柔光。留出大片干净的浅色背景。'],
  ['参考图换景', 'image', '保持参考图中的主体、标识和材质不变。将环境换成雨后的石板街，调整地面倒影和光线方向，让主体自然融入环境。'],
  ['海岸长镜头', 'video', '镜头贴近海面，缓慢向前推进。薄雾散开，一座白色灯塔出现在远处的岬角。柔和的晨光，镜头平稳，单次连续拍摄。'],
  ['展览主视觉', 'team', '为“潮汐与时间”摄影展设计一张竖版海报。用海水、岩层和一束斜光表现时间流逝，预留标题位置。'],
  ['分镜脚本', 'chat', '把我选中的创意写成三个连续镜头。分别描述景别、运镜、主体动作和衔接方法。']
];

function localReply(text) {
  const app = { 打开设置: 'settings', 打开音乐: 'music', 打开计算器: 'calculator', 打开备忘录: 'notes', 打开天气: 'weather' }[text];
  if (typeof app === 'string') {
    openApp(app);
    return '已' + text + '。';
  }
  if (/^切换[浅深]色(主题|模式)?$/.test(text)) {
    state.settings.theme = text.includes('深') ? 'dark' : 'light';
    return '已切换外观。';
  }
  if (text.includes('代码')) return '.glass {\n  background: rgb(255 255 255 / 18%);\n  backdrop-filter: blur(24px) saturate(150%);\n  border-radius: 22px;\n}';
  if (/玩法|功能|怎么用/.test(text)) return '拖动画布可平移，滚轮或双指可缩放。选中卡片后点按“连线”，再选下一张卡片。用“协作”让三个助手一起构思，也可以选一张图片继续编辑。';
  return '当前使用本地助手。可以试试“打开备忘录”或“切换浅色模式”。要与模型对话，请先在“模型与服务”中连接渠道。';
}

export function useCreation(board, busy, showSettings, showCanvas) {
  const mode = ref('chat');
  const prompt = ref('');
  const imageSettings = computed(() => {
    if (!board.data.value.imageSettings) board.data.value.imageSettings = defaultImageSettings();
    return board.data.value.imageSettings;
  });
  const imageSize = computed({
    get: () => imageSettings.value.size,
    set: value => { imageSettings.value.size = value; }
  });
  const videoSize = ref('1280x720');
  const seconds = ref('4');
  const error = ref('');
  const progress = ref('');
  const current = ref([]);
  const profile = computed(() => state.settings.aiProvider ? profileFor(state.settings.aiProvider) : null);
  const needsKey = computed(() => profile.value?.base && !state.aiSessionKeys.has(profile.value.base));
  const { project, byId, files, selected, add, remember, addAsset, fit } = board;
  let controller;
  function stop() { controller?.abort(); }
  onBeforeUnmount(stop);

  async function perform(fn) {
    if (busy.value) return;
    if (!profile.value || needsKey.value) { showSettings.value = true; return; }
    const config = profile.value;
    controller = new AbortController();
    const { signal } = controller;
    let timeout = false;
    const timer = setTimeout(() => { timeout = true; stop(); }, 15 * 60 * 1000);
    error.value = '';
    busy.value = true;
    progress.value = '正在创作…';
    try {
      const api = channel(config, state.aiSessionKeys.get(config.base), signal);
      await fn(api, signal);
    } catch (e) {
      const msg = signal.aborted ? timeout ? '等待超时，请在服务商处查看进度。' : '已停止等待。服务商可能仍在处理请求。'
        : e instanceof TypeError ? '无法连接，请检查网络、服务地址和跨域设置。' : e.message;
      error.value = msg;
      controller.abort();
    } finally {
      clearTimeout(timer);
      current.value = [];
      busy.value = false;
    }
  }

  // Only connected inputs travel to the channel. Text cards pass through their own inputs.
  function inputs(parents) {
    const connected = new Set();
    function include(id) {
      const node = byId.value.get(id);
      if (connected.has(node)) return;
      if (node.kind === 'text') node.parents.forEach(include);
      connected.add(node);
    }
    parents.forEach(include);
    const links = [...connected];
    if (links.some(n => n.kind === 'video')) throw new Error('视频可在画布中预览。请选择文字或图片作为输入。');
    const images = links.filter(n => n.kind === 'image');
    if (images.length > 1) throw new Error('一次可使用一张参考图。');
    const reference = files.get(images[0]?.asset);
    if (images.length && !reference) throw new Error('请先下载这张图片，再从本机导入作为参考。');
    return { reference, context: links.filter(n => n.kind !== 'image').map(n => n.text).filter(Boolean).join('\n\n') };
  }
  async function runOne(api, signal, node) {
    const { context, reference } = inputs(node.parents);
    const instruction = [context, node.prompt].filter(Boolean).join('\n\n');
    if (!instruction) throw new Error('请先填写创作要求。');
    current.value.push(node.id);
    try {
      if (node.kind === 'agent') {
        const result = await api.chat([
          { role: 'system', content: '你的角色是“' + node.title + '”。根据提供的资料和要求完成创作。' },
          { role: 'user', content: instruction }
        ], node.model || undefined, reference);
        signal.throwIfAborted();
        node.text = result;
      } else {
        const file = await api.media(node.kind, instruction, {
          reference,
          size: node.size,
          imageScale: node.imageScale,
          quality: node.quality,
          background: node.background,
          seconds: node.seconds,
          onProgress(value) { progress.value = '正在生成视频' + (Number.isFinite(value) ? ' · ' + value + '%' : '…'); }
        });
        signal.throwIfAborted();
        const asset = await addAsset(node.kind, node.prompt.slice(0, 36), file);
        node.asset = asset.id;
      }
    } finally {
      current.value = current.value.filter(id => id !== node.id);
    }
  }

  function team(text, parent) {
    const brief = add({ kind: 'text', title: '创作要求', text }, parent ? [parent.id] : [], false);
    const roles = Object.keys(agents);
    const branches = roles.slice(0, 2).map((title, i) => add({
      kind: 'agent', title, prompt: agents[title], x: brief.x + 292, y: brief.y + (i ? 112 : -112)
    }, [brief.id], false));
    return add({ kind: 'agent', title: roles[2], prompt: agents[roles[2]], x: brief.x + 584, y: brief.y },
      branches.map(n => n.id), false);
  }

  // Each dependency runs once, even when several branches share an input.
  function plan(target) {
    const order = new Set();
    function visit(node) {
      if (order.has(node)) return;
      node.parents.forEach(id => visit(byId.value.get(id)));
      order.add(node);
    }
    visit(target);
    return [...order].filter(node => node.kind !== 'text' && node.prompt);
  }
  async function execute(api, signal, target, steps = plan(target)) {
    const completed = new Set();
    while (steps.length > completed.size) {
      const parallel = steps.filter(n => !completed.has(n) && n.parents.every(id => {
        const parent = byId.value.get(id);
        return !steps.includes(parent) || completed.has(parent);
      }));
      if (!parallel.length) throw new Error('请检查画布上的连线。');
      progress.value = parallel.map(n => n.title).join('、') + '正在创作…';
      await Promise.all(parallel.map(async n => {
        await runOne(api, signal, n);
        completed.add(n);
      }));
    }
  }
  async function runFlow(target) {
    if (!profile.value || needsKey.value) { showSettings.value = true; return; }
    const count = plan(target).length;
    if (!count || !await confirmAction({ title: '运行此流程？',
      message: '将依次更新上游结果和当前卡片，调用 ' + count + ' 次模型。原有图片和视频仍保留在素材库。', confirmLabel: '运行' })) return;
    remember();
    await perform((api, signal) => execute(api, signal, target));
  }

  async function submit() {
    const text = prompt.value.trim();
    if (!text || busy.value) return;
    const kind = mode.value;
    const parent = selected.value;
    const history = project.value.history;
    const parents = parent ? [parent.id] : [];
    error.value = '';
    if (kind === 'chat' && !profile.value) {
      history.push({ role: 'user', content: text, local: true }, { role: 'assistant', content: localReply(text), local: true });
      prompt.value = '';
      return;
    }
    await perform(async (api, signal) => {
      const { context, reference } = inputs(parents);
      if (kind === 'chat') {
        const content = [context, text].filter(Boolean).join('\n\n');
        const messages = history.filter(m => m.base === profile.value.base).slice(-20).map(({ role, content }) => ({ role, content }));
        const reply = await api.chat([...messages, { role: 'user', content }], undefined, reference);
        signal.throwIfAborted();
        const base = profile.value.base;
        history.push({ role: 'user', content: text, base }, { role: 'assistant', content: reply, base });
      } else if (kind === 'team') {
        if (reference) throw new Error('协作需要文字创意。可以先通过对话描述图片。');
        if (!profile.value.chat) throw new Error('请先设置对话模型。');
        remember();
        const start = board.nodes.value.length;
        const target = team(text, parent);
        showCanvas();
        await nextTick();
        fit();
        // Starting a new team uses existing results without re-billing upstream work.
        await execute(api, signal, target, board.nodes.value.slice(start).filter(n => n.kind === 'agent'));
      } else if (kind === 'image') {
        const cfg = imageSettings.value;
        const count = Math.max(1, Math.min(6, Math.floor(Math.abs(Number(cfg.count)) || 1)));
        progress.value = count > 1 ? `正在生成 ${count} 张图片…` : '正在生成图片…';
        const instruction = [context, text].filter(Boolean).join('\n\n');
        const results = await api.images(instruction, {
          reference,
          size: cfg.size,
          imageScale: cfg.imageScale,
          quality: cfg.quality,
          background: cfg.background,
          count
        });
        signal.throwIfAborted();
        const baseTitle = reference ? '参考图编辑' : '生成图片';
        const createdAssets = [];
        for (let i = 0; i < results.length; i++) {
          const assetTitle = results.length > 1 ? `${text.slice(0, 32)} (${i + 1})` : text.slice(0, 36);
          createdAssets.push(await addAsset('image', assetTitle, results[i]));
        }
        remember();
        createdAssets.forEach((asset, i) => {
          add({
            kind: 'image',
            title: createdAssets.length > 1 ? `${baseTitle} ${i + 1}` : baseTitle,
            parents: [...parents],
            prompt: text,
            size: cfg.size,
            imageScale: cfg.imageScale,
            quality: cfg.quality,
            background: cfg.background,
            asset: asset.id
          }, [...parents], i === createdAssets.length - 1);
        });
        showCanvas();
        if (createdAssets.length > 1) {
          await nextTick();
          fit();
        }
      } else {
        progress.value = '正在生成视频…';
        const n = { kind, title: '生成视频', parents,
          prompt: text, seconds: seconds.value, size: videoSize.value };
        await runOne(api, signal, n);
        remember();
        add(n, parents);
        showCanvas();
      }
      prompt.value = '';
    });
  }
  return { mode, prompt, imageSettings, imageSize, videoSize, seconds, error, progress, current, profile, needsKey, submit, stop, runFlow, plan, team };
}
