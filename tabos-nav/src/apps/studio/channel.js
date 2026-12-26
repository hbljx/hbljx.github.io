// Only the explicitly configured API receives a bearer token. Media links in a
// model response may point to another origin and are fetched without credentials.
import { IMAGE_QUALITY_OPTIONS, normalizeImageCount, resolveImageRequestParams } from './imageSettings.js';

export const presets = {
  OpenAI: { base: 'https://api.openai.com/v1', chat: 'gpt-4o-mini', image: 'gpt-image-1', video: 'sora-2' },
  chatgpt2api: { chat: 'auto', image: 'gpt-image-2' },
  grok2api: { chat: 'grok-4', image: 'grok-imagine-image', edit: 'grok-imagine-image-edit', video: 'grok-imagine-video', videoMode: 'grok' },
  flow2api: { image: 'Nano Banana 2.1', video: 'Veo 3.1 - Fast', imageMode: 'chat', videoMode: 'chat' },
  newapi: { chat: 'gpt-4o-mini', image: 'gpt-image-1', video: 'sora-2' },
  '自定义': {}
};

export function newProfile(provider) {
  return { provider, base: '', chat: '', image: '', edit: '', video: '', imageMode: 'images', videoMode: 'videos', ...presets[provider] };
}

export function baseURL(value) {
  let url;
  try { url = new URL(value.trim()); } catch {}
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url?.hostname);
  if (!url || url.username || url.password || url.search || url.hash ||
      !(url.protocol === 'https:' || (local && url.protocol === 'http:'))) {
    throw new Error('请输入 HTTPS 接口地址。本机可使用 http://localhost。');
  }
  return url.origin + (url.pathname.replace(/\/+$/, '') || '/v1');
}

export function dataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function waitForPoll(signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const stop = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop);
      resolve();
    }, 3500);
    signal.addEventListener('abort', stop, { once: true });
  });
}

export function channel(profile, key, signal) {
  const base = baseURL(profile.base);
  async function request(path, payload, binary = false) {
    const json = payload && !(payload instanceof FormData);
    const response = await fetch(base + path, {
      method: payload ? 'POST' : 'GET', signal, redirect: 'error', credentials: 'omit',
      headers: { ...(key && { Authorization: 'Bearer ' + key }), ...(json && { 'Content-Type': 'application/json' }) },
      body: json ? JSON.stringify(payload) : payload
    });
    if (binary && response.ok) return response.blob();
    const data = await response.json().catch(() => null);
    if (!response.ok || !data || data.error) {
      const reason = { 401: '密钥无效或已过期', 403: '没有访问权限', 404: '请检查接口路径和模型名称', 429: '用量已达上限或请求过于频繁' }[response.status];
      throw new Error(reason || (data?.error?.message || data?.message || '请检查模型和接口格式').toString().slice(0, 220));
    }
    return data;
  }

  async function chatMessage(messages, model, reference) {
    if (!model) throw new Error('请先设置对话模型。');
    if (reference) {
      const content = [{ type: 'text', text: messages.at(-1).content },
        { type: 'image_url', image_url: { url: await dataURL(reference) } }];
      messages = [...messages.slice(0, -1), { role: 'user', content }];
    }
    const data = await request('/chat/completions', { model, messages, stream: false });
    return data.choices?.[0]?.message;
  }

  function chatText(content) {
    const text = Array.isArray(content)
      ? content.map(part => part.text || part.image_url?.url || part.video_url?.url).filter(Boolean).join('\n')
      : content;
    if (typeof text !== 'string' || !text.trim()) throw new Error('模型没有返回内容。');
    return text.trim();
  }

  async function chat(messages, model = profile.chat, reference) {
    const message = await chatMessage(messages, model, reference);
    return chatText(message?.content);
  }

  function extractChatMediaLink(content) {
    return content.match(/(?:src=["']|]\()([^"'\s)]+)/i)?.[1] ||
      content.match(/(?:https?:\/\/|data:(?:image|video)\/)[^"'\s)<>]+/i)?.[0];
  }

  async function images(prompt, { size = '1024x1024', imageScale, quality, background, count = 1, reference } = {}) {
    const model = reference && profile.edit || profile.image;
    if (!model) throw new Error('请先设置图片模型。');
    const n = normalizeImageCount(count);
    const validQuality = IMAGE_QUALITY_OPTIONS.find(item => item.value === quality && item.value !== 'auto');
    const transparent = background === 'transparent';
    const { size: pixelSize, ratio, resolution, resolvedSize } = resolveImageRequestParams(size, imageScale);

    if (profile.imageMode === 'chat') {
      const specs = [];
      if (ratio) specs.push('画幅 ' + ratio);
      if (pixelSize) specs.push('尺寸 ' + pixelSize);
      if (imageScale && resolution) specs.push('分辨率 ' + resolution);
      if (validQuality) specs.push('质量 ' + validQuality.label);
      if (transparent) specs.push('透明背景');
      const description = specs.length ? `${prompt}\n${specs.join('，')}` : prompt;
      return Promise.all(Array.from({ length: n }, async () => {
        const message = await chatMessage([{ role: 'user', content: description }], model, reference);
        const url = message?.images?.[0]?.image_url?.url || extractChatMediaLink(chatText(message?.content));
        return resolveMedia(url, 'image');
      }));
    }

    let data;
    if (!reference) {
      const payload = { model, prompt, n, size: resolvedSize };
      if (validQuality) payload.quality = validQuality.value;
      if (transparent) payload.background = 'transparent';
      data = await request('/images/generations', payload);
    } else {
      const form = new FormData();
      form.append('model', model);
      form.append('prompt', prompt);
      form.append('size', resolvedSize);
      if (n > 1) form.append('n', String(n));
      if (validQuality) form.append('quality', validQuality.value);
      if (transparent) form.append('background', 'transparent');
      form.append('image', reference, 'reference.' + (reference.type.split('/')[1] || 'png'));
      data = await request('/images/edits', form);
    }
    const entries = Array.isArray(data.data) ? data.data
      : Array.isArray(data.images) ? data.images
      : Array.isArray(data.results) ? data.results
      : [data];
    if (!entries.length) throw new Error('没有收到可用的图片。');
    return Promise.all(entries.slice(0, n).map(entry => resolveMedia(entry, 'image')));
  }

  async function media(kind, prompt, options = {}) {
    if (kind === 'image') return (await images(prompt, { ...options, count: 1 }))[0];
    const { size, seconds, reference, onProgress } = options;
    const video = kind === 'video';
    const model = profile.video;
    if (!model) throw new Error('请先设置视频模型。');
    const mode = profile.videoMode;
    if (mode === 'chat') {
      const [w, h] = size.split('x').map(Number);
      const ratio = w === h ? '1:1' : w > h ? '16:9' : '9:16';
      const description = prompt + '\n画幅 ' + ratio + '，时长 ' + seconds + ' 秒';
      const content = await chat([{ role: 'user', content: description }], model, reference);
      return resolveMedia(extractChatMediaLink(content), kind);
    }

    const form = new FormData();
    for (const [field, value] of Object.entries({ model, prompt, size })) form.append(field, value);
    if (reference) form.append('input_reference', reference, 'reference.' + reference.type.split('/')[1]);
    form.append('seconds', String(seconds));
    const result = mode === 'grok'
      ? await request('/videos/generations', {
          model, prompt, duration: Number(seconds), aspect_ratio: size === '1280x720' ? '16:9' : '9:16',
          resolution: '720p', ...(reference && { image: { url: await dataURL(reference) } })
        })
      : await request('/videos', form);
    let task = result.data?.[0] || result.data || result;
    const id = task.id || task.request_id || task.task_id;
    const path = '/videos/' + encodeURIComponent(id);
    for (;;) {
      if (['failed', 'cancelled', 'canceled', 'expired', 'error'].includes(task.status) ||
          task.video?.respect_moderation === false || task.error) throw new Error('视频生成未完成，请在服务商处查看任务。');
      const waiting = (mode === 'grok' && !task.status) || ['queued', 'in_progress', 'pending', 'running'].includes(task.status);
      if (mode === 'grok' && !waiting && (task.status !== 'done' || task.video?.respect_moderation !== true)) {
        throw new Error('渠道未确认视频可用。');
      }
      const url = task.video?.url || task.video_url || task.url || task.content_url || task.output?.url ||
        task.result_url || task.content?.video_url || task.content?.url;
      if (url && !waiting) {
        if (id && new URL(url, base).href === base + path + '/content') return request(path + '/content', null, true);
        return resolveMedia(url, kind);
      }
      if (!id || ['.', '..'].includes(String(id))) throw new Error('没有收到视频或任务编号。');
      if (['completed', 'succeeded', 'done'].includes(task.status)) return request(path + '/content', null, true);
      onProgress?.(task.progress);
      await waitForPoll(signal);
      const update = await request(path);
      task = update.data?.[0] || update.data || update;
    }
  }

  async function resolveMedia(source, kind) {
    const value = source?.b64_json ? 'data:image/png;base64,' + source.b64_json : source?.url || source;
    if (typeof value !== 'string' || !value) throw new Error('没有收到可用的' + (kind === 'image' ? '图片' : '视频') + '。');
    const url = new URL(value, base + '/');
    if (url.protocol === 'data:' && /^data:(image\/(png|webp|jpeg|gif)|video\/(mp4|webm));base64,/i.test(value)) {
      return (await fetch(value, { signal })).blob();
    }
    if (url.username || url.password || !(url.protocol === 'https:' ||
      url.protocol === 'http:' && url.origin === new URL(base).origin)) throw new Error('不支持此素材地址。');
    try {
      const res = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!res.ok) throw new Error('素材下载失败，请检查服务商的链接权限。');
      return await res.blob();
    } catch (err) {
      // A CDN may allow native <img>/<video> previews but disallow CORS reads.
      if (err instanceof TypeError && !signal.aborted) return url.href;
      throw err;
    }
  }

  return {
    chat, media, images,
    async models() {
      const list = (await request('/models')).data;
      if (!Array.isArray(list)) throw new Error('服务未提供模型列表，请手动填写。');
      return list.map(item => item.id).filter(Boolean);
    }
  };
}
