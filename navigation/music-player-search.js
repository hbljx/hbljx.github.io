import { searchAudius } from './music-audius.js';
import { platforms, hasMusicKey, saveMusicKey, searchSongs, resolveTrack, officialPage } from './music-chksz.js';
import { ICONS } from './music-player-view.js';

// Keep the last results while the listener switches between search and playback.
// Only a chosen track is passed to the jukebox and allowed to load audio.
export function setupMusicSearch(sheet, formatTime, select) {
  const panel = sheet.querySelector('[data-sheet="search"]');
  const sources = { audius: { title: 'Audius' }, ...platforms };
  const tabs = panel.querySelector('.mc-search-platforms');
  const settings = panel.querySelector('.mc-search-key');
  const keyInput = settings.querySelector('input');
  const form = panel.querySelector('.mc-search-form');
  const input = form.querySelector('input');
  const submit = form.querySelector('button');
  const status = panel.querySelector('[role="status"]');
  const results = panel.querySelector('.mc-search-results');
  let source = 'audius';
  let configured = false;
  let request;

  function showOfficial(message, item) {
    status.textContent = message + ' ';
    const link = document.createElement('a');
    link.href = officialPage(source, item?.id || input.value.trim(), Boolean(item));
    link.textContent = '前往' + sources[source].title + ' ↗';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    status.append(link);
  }

  function reset() {
    request?.abort();
    request = null;
    const query = input.value.trim();
    const needsKey = source !== 'audius' && !configured;
    const looksLikeKey = /chksz_[\w-]+/i.test(query);
    submit.disabled = !query || needsKey || looksLikeKey;
    results.replaceChildren();
    if (looksLikeKey) status.textContent = '请在密钥设置中填写 API Key。';
    else if (needsKey && query) showOfficial('请先设置个人密钥，或');
    else status.textContent = needsKey ? '请先设置个人密钥。' : '点选歌曲即可播放并加入本次歌单。';
  }

  function refreshSettings() {
    configured = hasMusicKey();
    settings.hidden = source === 'audius';
    settings.open = !settings.hidden && !configured;
    settings.querySelector('summary').textContent = configured ? '个人密钥已保存 · 更改或清除' : '设置 ChKSz 密钥';
    keyInput.value = '';
    reset();
  }

  for (const [key, provider] of Object.entries(sources)) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'mc-btn';
    tab.textContent = provider.title;
    tab.setAttribute('aria-pressed', String(key === source));
    tab.addEventListener('click', () => {
      if (key === source) return;
      tabs.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
      tab.setAttribute('aria-pressed', 'true');
      source = key;
      refreshSettings();
    });
    tabs.append(tab);
  }

  function updateKey(value) {
    try {
      saveMusicKey(value);
      refreshSettings();
      if (value) input.focus();
      else keyInput.focus();
    } catch (error) {
      status.textContent = error.message;
    }
  }
  settings.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    if (!keyInput.value.trim()) {
      status.textContent = '请输入个人 API Key。';
      return;
    }
    updateKey(keyInput.value.trim());
  });
  settings.querySelector('[type="button"]').addEventListener('click', () => updateKey(''));
  window.addEventListener('storage', () => {
    if (source !== 'audius' && configured !== hasMusicKey()) refreshSettings();
  });

  function playButton(item) {
    const title = item.title || item.name;
    const artist = item.artist || item.singer || sources[source].title;
    const button = document.createElement(item.restricted ? 'a' : 'button');
    button.className = 'mc-search-play';
    button.innerHTML = `${item.restricted ? ICONS.music : ICONS.play}<span class="mc-slot-name"><strong></strong><small></small></span>
      <span class="mc-slot-duration"></span>`;
    button.querySelector('strong').textContent = title;
    button.querySelector('small').textContent = artist;
    if (item.restricted) {
      button.href = officialPage(source, item.id, true);
      button.target = '_blank';
      button.rel = 'noopener noreferrer';
      button.querySelector('.mc-slot-duration').textContent = '官网 ↗';
      return button;
    }
    button.type = 'button';
    button.setAttribute('aria-label', `播放 ${title} · ${artist}`);
    button.querySelector('.mc-slot-duration').textContent = item.duration ? formatTime(item.duration) : '';
    button.addEventListener('click', () => {
      if (source === 'audius') {
        sheet.close();
        select(item);
      } else void run(item);
    });
    return button;
  }

  async function run(item) {
    const query = input.value.trim();
    if (submit.disabled || !query || request) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);
    request = controller;
    submit.disabled = true;
    if (!item) results.replaceChildren();
    status.textContent = item ? '正在连接' + sources[source].title + '…' : '正在搜索 ' + sources[source].title + '…';
    try {
      if (item) {
        const track = await resolveTrack(source, item, '320k', controller.signal);
        if (controller !== request || !sheet.open) return;
        status.textContent = '点选歌曲即可播放并加入本次歌单。';
        sheet.close();
        select(track);
        return;
      }
      const data = source === 'audius' ? await searchAudius(query, controller.signal)
        : await searchSongs(source, query, controller.signal);
      if (controller !== request) return;
      if (data.status) {
        status.textContent = data.status === 429 ? '搜索太频繁，请稍后再试。' : '曲库暂时不可用，请稍后再试。';
        return;
      }
      results.replaceChildren(...data.list.map(playButton));
      status.textContent = data.list.length ? `找到 ${data.list.length} 首歌曲。` : '没有找到歌曲，试试其他关键词。';
    } catch (error) {
      if (controller !== request) return;
      const message = controller.signal.aborted ? '请求超时，请重试。'
        : source === 'audius' ? '无法连接 Audius，请检查网络后重试。' : error.message;
      if (source === 'audius') status.textContent = message;
      else showOfficial(message, item);
    } finally {
      clearTimeout(timer);
      if (controller === request) {
        request = null;
        submit.disabled = false;
      }
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    void run();
  });

  panel.addEventListener('keydown', event => {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    const { key, target } = event;
    if (key === 'Escape') {
      // A search field normally consumes Escape to clear its value.
      event.preventDefault();
      event.stopPropagation();
      sheet.close();
      return;
    }
    let next;
    if (target === input && key === 'ArrowDown') next = results.firstElementChild;
    if (target.parentNode === results) {
      if (key === 'ArrowDown') next = target.nextElementSibling;
      if (key === 'ArrowUp') next = target.previousElementSibling || input;
      if (key === 'Home') next = results.firstElementChild;
      if (key === 'End') next = results.lastElementChild;
    }
    if (next) {
      event.preventDefault();
      next.focus();
    }
  });
  input.addEventListener('input', reset);
  sheet.addEventListener('close', () => {
    keyInput.value = '';
    if (request) reset();
  });
  reset();
}
