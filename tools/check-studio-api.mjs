// Run with node --test tools/check-studio-api.mjs. No accounts, network or timers required.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseURL, channel, newProfile } from '../tabos-nav/src/apps/studio/channel.js';
import {
  alignDimension, computeMediaSize, inferMediaRatio, inferMediaScale, resolveImageRequestParams
} from '../tabos-nav/src/apps/studio/imageSettings.js';

const base = 'https://studio.example/api/v1';
const cdn = 'https://media.example/';
const reference = new Blob(['ref'], { type: 'image/png' });
const refURL = 'data:image/png;base64,cmVm';
const prompt = '海上日出';
const image = { size: '1024x1024' };
const video = { size: '1280x720', seconds: '4' };
const reply = content => ({ choices: [{ message: { content } }] });
const asset = type => new Response('media', { headers: { 'Content-Type': type } });

// Every fetch has to consume an explicit fixture. Check headers on both the
// model requests and the untrusted media links returned by those models.
function fixture(t, provider, responses, key = 'test-only') {
  const controller = new AbortController();
  const calls = [];
  const profile = { ...newProfile(provider), base };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const [path, response] = responses.shift() || [];
    const api = path?.startsWith('/');
    assert.equal(String(url), api ? base + path : path);
    assert.equal(options.signal, controller.signal);
    const headers = new Headers(options.headers);
    assert.equal(headers.get('authorization'), api && key ? 'Bearer ' + key : null);
    if (api) {
      assert.equal(options.credentials, 'omit');
      assert.equal(options.redirect, 'error');
      assert.equal(options.method, options.body ? 'POST' : 'GET');
      assert.equal(headers.get('content-type'), typeof options.body === 'string' ? 'application/json' : null);
    } else if (!path.startsWith('data:')) {
      assert.equal(options.credentials, 'omit');
      assert.equal(options.referrerPolicy, 'no-referrer');
    }
    calls.push(typeof options.body === 'string' ? JSON.parse(options.body) : options.body);
    if (response instanceof Error) throw response;
    return response instanceof Response ? response : Response.json(response);
  });
  t.after(() => assert.equal(responses.length, 0, 'All expected requests should have been made'));
  // FileReader is browser-only. Convert the actual Blob bytes in the Node test.
  if (!globalThis.FileReader) {
    globalThis.FileReader = class {
      async readAsDataURL(blob) {
        this.result = 'data:' + blob.type + ';base64,' + Buffer.from(await blob.arrayBuffer()).toString('base64');
        this.onload();
      }
    };
    t.after(() => { delete globalThis.FileReader; });
  }
  return { api: channel(profile, key, controller.signal), controller, profile, calls };
}

function fastPoll(t) {
  t.mock.method(globalThis, 'setTimeout', callback => queueMicrotask(callback));
}

test('base URLs keep proxy paths, default to /v1 and permit HTTP only on loopback', () => {
  assert.equal(baseURL(' https://api.example// '), 'https://api.example/v1');
  assert.equal(baseURL(base + '/'), base);
  for (const host of ['localhost', '127.0.0.1', '[::1]']) {
    assert.equal(baseURL('http://' + host + ':8080'), 'http://' + host + ':8080/v1');
  }
  for (const url of ['http://remote.example', 'http://localhost.example', 'https://a:b@site.example',
    base + '?key=abc', base + '#fragment', 'file:///v1', 'javascript:alert(0)', '']) {
    assert.throws(() => baseURL(url), /HTTPS/);
  }
});

test('OpenAI lists models and submits multimodal chat without mutating previous messages', async t => {
  const { api, calls, profile } = fixture(t, 'OpenAI', [
    ['/models', { data: [{ id: 'one' }, {}, { id: 'two' }] }],
    ['/chat/completions', reply([{ text: ' 早晨' }, { text: '海边 ' }])]
  ]);
  assert.deepEqual(await api.models(), ['one', 'two']);
  const messages = [{ role: 'system', content: '背景' }, { role: 'user', content: prompt }];
  assert.equal(await api.chat(messages, undefined, reference), '早晨\n海边');
  assert.equal(messages[1].content, prompt);
  assert.deepEqual(calls[1], { model: profile.chat, stream: false, messages: [
    messages[0], { role: 'user', content: [
      { type: 'text', text: prompt }, { type: 'image_url', image_url: { url: refURL } }
    ] }
  ] });
});

test('chatgpt2api creates base64 images and sends reference edits as multipart', async t => {
  const { api, calls, profile } = fixture(t, 'chatgpt2api', [
    ['/images/generations', { data: [{ b64_json: 'cmVm' }] }], [refURL, new Response(reference)],
    ['/images/edits', { data: [{ url: cdn + 'out.png' }] }], [cdn + 'out.png', asset('image/png')]
  ]);
  assert.equal(await (await api.media('image', prompt, image)).text(), 'ref');
  assert.deepEqual(calls[0], { model: profile.image, prompt, n: 1, ...image });
  assert.equal((await api.media('image', prompt, { ...image, reference })).type, 'image/png');
  const form = calls[2];
  assert.ok(form instanceof FormData);
  assert.equal(form.get('model'), profile.image);
  assert.equal(form.get('prompt'), prompt);
  assert.equal(form.get('size'), image.size);
  assert.equal(await form.get('image').text(), 'ref');
  await assert.rejects(api.media('video', prompt, video), /视频模型/);
});

test('OpenAI polls one encoded video ID, reports progress and downloads the protected file', async t => {
  fastPoll(t);
  const progress = [];
  const path = '/videos/job%2F1';
  const { api, calls } = fixture(t, 'OpenAI', [
    ['/videos', { id: 'job/1', status: 'queued', progress: 0 }],
    [path, { status: 'in_progress', progress: 56 }],
    [path, { status: 'completed' }], [path + '/content', asset('video/mp4')]
  ]);
  const file = await api.media('video', prompt, { ...video, reference, onProgress: n => progress.push(n) });
  assert.equal(file.type, 'video/mp4');
  assert.deepEqual(progress, [0, 56]);
  assert.ok(calls[0] instanceof FormData);
  assert.equal(calls[0].get('seconds'), '4');
  assert.equal(await calls[0].get('input_reference').text(), 'ref');
});

test('newapi unwraps nested jobs and keeps protected content distinct from public media', async t => {
  fastPoll(t);
  const { api } = fixture(t, 'newapi', [
    ['/videos', { data: [{ task_id: 'abc' }] }],
    ['/videos/abc', { data: [{ status: 'succeeded', content: { video_url: cdn + 'out.mp4' } }] }],
    [cdn + 'out.mp4', asset('video/mp4')],
    ['/videos', { data: { id: 'def', result_url: base + '/videos/def/content' } }],
    ['/videos/def/content', asset('video/mp4')]
  ]);
  for (let i = 0; i < 2; i++) assert.equal((await api.media('video', prompt, video)).type, 'video/mp4');
});

test('grok2api uses its edit model and checks the video approval flag', async t => {
  fastPoll(t);
  const { api, calls, profile } = fixture(t, 'grok2api', [
    ['/images/edits', { url: cdn + 'edited.jpg' }], [cdn + 'edited.jpg', asset('image/jpeg')],
    ['/videos/generations', { request_id: 'first' }],
    ['/videos/first', { status: 'done', video: { respect_moderation: true, url: cdn + 'clip.mp4' } }],
    [cdn + 'clip.mp4', asset('video/mp4')],
    ['/videos/generations', { status: 'done', video: { respect_moderation: false, url: cdn + 'blocked.mp4' } }],
    ['/videos/generations', { status: 'done', video: { url: cdn + 'unknown.mp4' } }]
  ]);
  await api.media('image', prompt, { ...image, reference });
  assert.equal(calls[0].get('model'), profile.edit);
  await api.media('video', prompt, { ...video, reference });
  assert.deepEqual(calls[2], {
    model: profile.video, prompt, duration: 4, aspect_ratio: '16:9', resolution: '720p', image: { url: refURL }
  });
  await assert.rejects(api.media('video', prompt, video), /未完成/);
  await assert.rejects(api.media('video', prompt, video), /未确认/);
});

test('flow2api reads Markdown images and HTML video links via chat completions', async t => {
  const { api, calls, profile } = fixture(t, 'flow2api', [
    ['/chat/completions', reply('![图片](' + cdn + 'picture.webp)')], [cdn + 'picture.webp', asset('image/webp')],
    ['/chat/completions', reply('<video controls src="' + cdn + 'clip.mp4"></video>')],
    [cdn + 'clip.mp4', asset('video/mp4')]
  ], '');
  assert.equal((await api.media('image', prompt, image)).type, 'image/webp');
  assert.equal(calls[0].model, profile.image);
  assert.match(calls[0].messages[0].content, /1:1/);
  assert.equal((await api.media('video', prompt, { ...video, size: '720x1280' })).type, 'video/mp4');
  assert.equal(calls[2].model, profile.video);
  assert.match(calls[2].messages[0].content, /9:16.*4 秒/);
});

test('blocked schemes, transport errors and empty responses are never treated as successful results', async t => {
  const { api } = fixture(t, 'OpenAI', [
    ['/models', Response.json({ error: { message: 'private' } }, { status: 401 })],
    ['/chat/completions', reply(' ')],
    ['/images/generations', { url: 'javascript:void(0)' }],
    ['/images/generations', { url: 'https://name:pass@media.example/a' }],
    ['/images/generations', { url: cdn + 'missing' }], [cdn + 'missing', new Response(null, { status: 404 })],
    ['/videos', { id: '..' }], ['/videos', { id: 'failed-job', status: 'failed' }]
  ]);
  await assert.rejects(api.models(), /密钥无效/);
  await assert.rejects(api.chat([]), /没有返回内容/);
  await assert.rejects(api.media('image', prompt, image), /不支持/);
  await assert.rejects(api.media('image', prompt, image), /不支持/);
  await assert.rejects(api.media('image', prompt, image), /素材下载失败/);
  await assert.rejects(api.media('video', prompt, video), /任务编号/);
  await assert.rejects(api.media('video', prompt, video), /未完成/);
});

test('aborting during the poll delay stops all further requests', async t => {
  const { api, controller, calls } = fixture(t, 'OpenAI', [['/videos', { id: 'job', status: 'queued' }]]);
  const onProgress = () => queueMicrotask(() => controller.abort());
  await assert.rejects(api.media('video', prompt, { ...video, onProgress }), { name: 'AbortError' });
  assert.equal(calls.length, 1);
});

test('every image ratio round-trips through all three resolution presets and automatic sizing', () => {
  for (const ratio of ['1:1', '2:3', '3:2', '4:3', '3:4', '16:9', '9:16', '21:9', '9:21']) {
    for (const scale of ['1k', '2k', '4k']) {
      const size = computeMediaSize(scale, ratio);
      const [w, h] = size.split('x').map(Number);
      assert(w > 0 && h > 0 && w % 16 === 0 && h % 16 === 0);
      assert.equal(inferMediaScale(size), scale);
      assert.equal(inferMediaRatio(size), ratio);
      assert.equal(resolveImageRequestParams(size, scale).resolvedSize, size);
      assert.equal(resolveImageRequestParams('auto', scale).resolvedSize, scale.toUpperCase());
    }
    assert.equal(resolveImageRequestParams(ratio, 'auto').resolvedSize, ratio);
  }
  assert.equal(inferMediaRatio('1010x900'), '101:90');
  assert.equal(inferMediaRatio('2100x900'), '21:9');
  assert.equal(resolveImageRequestParams('1010x900', 'auto').resolvedSize, '1010x900');
});

test('image settings presets, 16-multiple alignment, quality, transparent background and multi-image generation', async t => {
  assert.equal(computeMediaSize('2k', '16:9'), '2048x1152');
  assert.equal(computeMediaSize('4k', '9:21'), '1648x3840');
  assert.equal(computeMediaSize('auto', '21:9'), '21:9');
  assert.equal(computeMediaSize('1k', 'auto'), 'auto');
  assert.equal(inferMediaScale('2048x1152'), '2k');
  assert.equal(inferMediaRatio('1648x3840'), '9:21');
  assert.equal(alignDimension(1001, true), 1008);
  assert.equal(alignDimension(1001, false), 1001);
  assert.deepEqual(resolveImageRequestParams('16:9', 'auto'), {
    size: undefined, ratio: '16:9', resolution: undefined, resolvedSize: '16:9'
  });
  assert.deepEqual(resolveImageRequestParams('auto', '4k'), {
    size: undefined, ratio: undefined, resolution: '4K', resolvedSize: '4K'
  });

  const { api, calls, profile } = fixture(t, 'OpenAI', [
    ['/images/generations', { data: [{ b64_json: 'cmVm' }, { b64_json: 'cmVm' }, { b64_json: 'cmVm' }] }],
    [refURL, new Response(reference)],
    [refURL, new Response(reference)],
    [refURL, new Response(reference)]
  ]);
  const batch = await api.images(prompt, {
    size: '2048x1152', imageScale: '2k', quality: 'xhigh', background: 'transparent', count: 3
  });
  assert.equal(batch.length, 3);
  assert.deepEqual(calls[0], {
    model: profile.image, prompt, n: 3, size: '2048x1152', quality: 'xhigh', background: 'transparent'
  });
});

test('image edits send all six requested variations once and preserve a partial response', async t => {
  const { api, calls, profile } = fixture(t, 'grok2api', [
    ['/images/edits', { images: [{ url: cdn + 'first.png' }, { url: cdn + 'second.png' }] }],
    [cdn + 'first.png', asset('image/png')], [cdn + 'second.png', asset('image/png')]
  ]);
  const batch = await api.images(prompt, {
    reference, count: '6', size: '9:21', imageScale: '4k', quality: 'max', background: 'transparent'
  });
  assert.equal(batch.length, 2);
  const form = calls[0];
  assert.equal(form.get('n'), '6');
  assert.equal(form.get('model'), profile.edit);
  assert.equal(form.get('size'), '1648x3840');
  assert.equal(form.get('quality'), 'max');
  assert.equal(form.get('background'), 'transparent');
  assert.equal(await form.get('image').text(), 'ref');
});

test('chat image requests keep custom pixels and accept structured images alongside text', async t => {
  const { api, calls, profile } = fixture(t, 'flow2api', [
    ['/chat/completions', { choices: [{ message: {
      content: '生成完成', images: [{ image_url: { url: cdn + 'result.png' } }]
    } }] }],
    [cdn + 'result.png', asset('image/png')]
  ]);
  const [file] = await api.images(prompt, {
    reference, size: '1200x800', imageScale: 'auto', quality: 'high', background: 'transparent'
  });
  assert.equal(file.type, 'image/png');
  assert.equal(calls[0].model, profile.image);
  const [specs, input] = calls[0].messages[0].content;
  assert.match(specs.text, /画幅 3:2.*尺寸 1200x800.*质量 高.*透明背景/);
  assert.equal(input.image_url.url, refURL);
});

test('automatic settings leave optional fields out and counts stay between one and six', async t => {
  const { api, calls, profile } = fixture(t, 'newapi', [
    ['/images/generations', { url: cdn + 'single.png' }], [cdn + 'single.png', asset('image/png')],
    ['/images/generations', { data: Array(7).fill({ b64_json: 'cmVm' }) }],
    ...Array.from({ length: 6 }, () => [refURL, new Response(reference)])
  ]);
  const options = { imageScale: 'auto', size: 'auto', quality: 'auto' };
  assert.equal((await api.images(prompt, { ...options, count: 0 })).length, 1);
  assert.deepEqual(calls[0], { model: profile.image, prompt, n: 1, size: 'auto' });
  assert.equal((await api.images(prompt, { ...options, count: 7 })).length, 6);
  assert.equal(calls[2].n, 6);
});
