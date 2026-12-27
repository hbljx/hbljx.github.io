import { searchAudius } from './music-audius.js';
import { ICONS } from './music-player-view.js';

// Keep the last results while the listener switches between search and playback.
// Only a chosen track is passed to the jukebox and allowed to load audio.
export function setupMusicSearch(sheet, formatTime, select) {
  const panel = sheet.querySelector('[data-sheet="search"]');
  const form = panel.querySelector('form');
  const input = form.querySelector('input');
  const submit = form.querySelector('button');
  const status = panel.querySelector('[role="status"]');
  const results = panel.querySelector('.mc-search-results');
  let request;

  function reset() {
    request?.abort();
    request = null;
    submit.disabled = !input.value.trim();
    results.replaceChildren();
    status.textContent = '点选歌曲即可播放并加入本次歌单。';
  }

  function playButton(track) {
    const button = document.createElement('button');
    button.className = 'mc-search-play';
    button.type = 'button';
    button.setAttribute('aria-label', `播放 ${track.title} · ${track.artist}`);
    button.innerHTML = `${ICONS.play}<span class="mc-slot-name"><strong></strong><small></small></span>
      <span class="mc-slot-duration"></span>`;
    button.querySelector('strong').textContent = track.title;
    button.querySelector('small').textContent = track.artist;
    button.querySelector('.mc-slot-duration').textContent = track.duration ? formatTime(track.duration) : '';
    button.addEventListener('click', () => {
      sheet.close();
      select(track);
    });
    return button;
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const query = input.value.trim();
    if (!query || request) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);
    request = controller;
    submit.disabled = true;
    results.replaceChildren();
    status.textContent = '正在搜索 Audius…';
    try {
      const data = await searchAudius(query, controller.signal);
      if (controller !== request) return;
      if (data.status) {
        status.textContent = data.status === 429 ? '搜索太频繁，请稍后再试。' : '曲库暂时不可用，请稍后再试。';
        return;
      }
      results.replaceChildren(...data.list.map(playButton));
      status.textContent = data.list.length ? `找到 ${data.list.length} 首歌曲，点选即可播放。`
        : '没有找到可播放的歌曲，试试其他关键词。';
    } catch {
      if (controller === request) status.textContent = controller.signal.aborted
        ? '搜索超时，请重试。' : '无法连接 Audius，请检查网络后重试。';
    } finally {
      clearTimeout(timer);
      if (controller === request) {
        request = null;
        submit.disabled = false;
      }
    }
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
    if (key === 'ArrowDown') next = target === input ? results.firstElementChild : target.nextElementSibling;
    if (target.parentNode === results) {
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
  sheet.addEventListener('close', () => { if (request) reset(); });
  reset();
}
