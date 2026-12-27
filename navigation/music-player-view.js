// Cover palette keys match the existing shared playlist.
export const DISC_PALETTES = {
  emerald: ['#ff7181', '#e62252'],
  gold: ['#fbb965', '#e45b47'],
  diamond: ['#66c8ed', '#3572d8'],
  amethyst: ['#b795f9', '#6a50ce'],
  coral: ['#63d2c9', '#178785'],
};

export const MODES = [
  { id: 'sequence', label: '顺序播放' },
  { id: 'single', label: '单曲循环' },
  { id: 'shuffle', label: '随机播放' },
];

const icon = (paths, solid = false) => `<svg class="mc-icon" viewBox="0 0 24 24" aria-hidden="true"
  fill="${solid ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${solid ? 0 : 1.9}"
  stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

export const ICONS = {
  music: icon('<path d="M20 3.2a1.2 1.2 0 0 0-1.47-1.17L7.7 4.25a1.42 1.42 0 0 0-1.14 1.4v10.08L4.3 16.2c-1.93.4-2.8 1.43-2.8 2.9 0 1.63 1.35 2.84 3.04 2.84 2.3 0 4.16-1.13 4.16-3.86V9.6l9.17-1.88v6.09l-2.26.46c-1.93.4-2.8 1.43-2.8 2.91 0 1.63 1.35 2.84 3.04 2.84 2.3 0 4.15-1.13 4.15-3.86Z"/>', true),
  search: icon('<circle cx="10.4" cy="10.4" r="7.2"/><path d="m16 16 5.2 5.2"/>'),
  prev: icon('<path d="M12 11V5.6a1.3 1.3 0 0 0-2.02-1.08L1.8 10.93a1.35 1.35 0 0 0 0 2.14l8.18 6.41A1.3 1.3 0 0 0 12 18.4V13l8.65 6.48a1.3 1.3 0 0 0 2.05-1.08V5.6a1.3 1.3 0 0 0-2.05-1.08Z"/>', true),
  play: icon('<path d="M5.4 4.36c0-1.8 1.61-2.6 3.14-1.69l12.31 7.7c1.38.86 1.38 2.4 0 3.26l-12.31 7.7c-1.53.91-3.14.11-3.14-1.69Z"/>', true),
  pause: icon('<rect x="4" y="3" width="6" height="18" rx="1.7"/><rect x="14" y="3" width="6" height="18" rx="1.7"/>', true),
  sequence: icon('<path d="m15 3 3 3-3 3M18 6H7a4 4 0 0 0-4 4v2m6 9-3-3 3-3m-3 3h11a4 4 0 0 0 4-4v-2"/>'),
  single: icon('<path d="m15 2 3 3-3 3M18 5H7a4 4 0 0 0-4 4v3m6 10-3-3 3-3m-3 3h11a4 4 0 0 0 4-4v-3m-11-1 2-1.5v5"/>'),
  shuffle: icon('<path d="M3 6h2c5.8 0 8.2 12 14 12h2m-3-3 3 3-3 3M3 18h2c2 0 3.6-1.5 5-3.3m4-5.4C15.4 7.5 17 6 19 6h2m-3-3 3 3-3 3"/>'),
  volOn: icon('<path d="M3 9h3l5-4v14l-5-4H3Z" fill="currentColor"/><path d="M15 9a4.5 4.5 0 0 1 0 6m3-9a8.5 8.5 0 0 1 0 12"/>'),
  volMute: icon('<path d="M3 9h3l5-4v14l-5-4H3Z" fill="currentColor"/><path d="m16 10 5 5m0-5-5 5"/>'),
  down: icon('<path d="m5 9 7 7 7-7"/>'),
  right: icon('<path d="m9 5 7 7-7 7"/>'),
  close: icon('<path d="m6 6 12 12M18 6 6 18"/>'),
  timer: icon('<path d="M20.8 14.4A9.1 9.1 0 0 1 9.6 3.2a9 9 0 1 0 11.2 11.2Z"/>'),
  queue: icon('<path d="M9 6h12M9 12h12M9 18h12M3 6h.8M3 12h.8M3 18h.8"/>'),
  heart: icon('<path d="M12 20.8C6 16.1 2 12.6 2 8.6a5.4 5.4 0 0 1 10-2.8 5.4 5.4 0 0 1 10 2.8c0 4-4 7.5-10 12.2Z"/>'),
  lyrics: icon('<path d="M6 4h12a3.5 3.5 0 0 1 3.5 3.5v6a3.5 3.5 0 0 1-3.5 3.5h-7l-5 3.5V17a3.5 3.5 0 0 1-3.5-3.5v-6A3.5 3.5 0 0 1 6 4Z"/><path d="M8 9h8m-8 4h5"/>'),
};
ICONS.next = ICONS.prev;

export const singleNote = ICONS.music;
export function coverMarkup(key) {
  const [light, dark] = DISC_PALETTES[key] || DISC_PALETTES.emerald;
  return `<span class="mc-art" aria-hidden="true" style="--cover-hi:${light};--cover-lo:${dark}">${ICONS.music}</span>`;
}

const spectrum = '<span class="mc-spectrum" aria-hidden="true">' + '<i></i>'.repeat(7) + '</span>';
const collapse = `<button type="button" class="mc-btn" data-action="to-disc" aria-label="收起播放器" title="收起播放器">${ICONS.close}</button>`;

function preview(mini) {
  return `<div class="mc-readout">
    <button type="button" class="mc-lyrics-bar" data-action="lyrics" aria-label="展开歌词面板" aria-controls="mc-lyrics-wing">
      ${ICONS.lyrics}
      <span class="mc-preview-viewport" aria-hidden="true"><span class="mc-reel"></span></span>
      ${mini ? '<canvas class="mc-mini-spectrum" aria-hidden="true"></canvas>' : ''}
      <span class="mc-open-hint">歌词 ${ICONS.right}</span>
    </button>
  </div>`;
}

function transport() {
  return `<button type="button" class="mc-btn" data-action="prev" aria-label="上一首" title="上一首 (P)">${ICONS.prev}</button>
    <button type="button" class="mc-btn mc-btn-play" data-action="toggle" title="播放或暂停 (K)">
      <span class="mc-play-icon"></span>
    </button>
    <button type="button" class="mc-btn" data-action="next" aria-label="下一首" title="下一首 (N)">${ICONS.next}</button>`;
}

export function playerMarkup() {
  return `
    <button type="button" class="mc-jukebox-turntable" data-action="to-mini">
      ${ICONS.music}
      <span class="mc-turntable-hint"><span class="mc-turntable-hint-song"></span></span>
    </button>

    <div class="mc-jukebox-mini" hidden>
      <div class="mc-mini-deck">
        <button type="button" class="mc-mini-lead" data-action="to-panel" aria-label="展开完整音乐歌单面板">
          <span class="mc-mini-disc"></span>
          <span class="mc-mini-meta"><strong class="mc-mini-title"></strong><small class="mc-mini-artist"></small></span>
        </button>
        <div class="mc-mini-controls">
          ${transport()}
          <button type="button" class="mc-btn" data-action="cycle-mode"></button>
          <button type="button" class="mc-btn" data-action="to-panel" aria-label="歌单">${ICONS.queue}</button>
          ${collapse}
        </div>
        <div class="mc-mini-progress" aria-hidden="true"></div>
      </div>
      ${preview(true)}
    </div>

    <button type="button" class="mc-backdrop" data-action="exit-focus" aria-label="退出沉浸模式" tabindex="-1" hidden></button>
    <div class="mc-jukebox-workspace" hidden>
      <section class="mc-jukebox-panel" aria-labelledby="mc-player-title">
        <header class="mc-panel-header">
          <h2 id="mc-player-title" class="mc-header-title">${ICONS.music}音乐</h2>
          <div class="mc-header-actions">
            <button type="button" class="mc-btn mc-timer" data-action="timer" aria-label="睡眠定时" title="睡眠定时">${ICONS.timer}<span></span></button>
            <button type="button" class="mc-btn" data-action="to-mini" title="迷你播放器" aria-label="收起为迷你播放条">${ICONS.down}</button>
            ${collapse}
          </div>
        </header>
        <div class="mc-panel-body">
          <div class="mc-now-playing">
            <button type="button" class="mc-disc-slot" data-action="info" aria-label="歌曲详情与快捷键" title="歌曲详情与快捷键">
              <span class="mc-now-disc"></span>
            </button>
            <div class="mc-track-meta">
              <div class="mc-meta-top">
                <button type="button" class="mc-title-link" data-action="info" title="歌曲详情与快捷键">
                  <strong class="mc-now-title"></strong><span class="mc-now-artist"></span>
                </button>
                ${spectrum}
                <button type="button" class="mc-like" data-action="like" aria-label="收藏当前歌曲">${ICONS.heart}</button>
              </div>
              <div class="mc-xp-bar">
                <div class="mc-xp-track"><div class="mc-xp-fill"></div></div>
                <input type="range" class="mc-xp-range" min="0" max="1000" value="0" aria-label="播放进度">
                <span class="mc-seek-tip" aria-hidden="true" hidden></span>
              </div>
              <div class="mc-time-row"><span class="mc-elapsed"></span><span class="mc-duration"></span></div>
            </div>
          </div>
          <div class="mc-transport-row">
            <button type="button" class="mc-btn mc-mode" data-action="cycle-mode"></button>
            <div class="mc-transport">${transport()}</div>
            <div class="mc-volume-box">
              <button type="button" class="mc-btn mc-mute-btn" data-action="mute"></button>
              <input type="range" class="mc-volume-range" aria-label="音量" min="0" max="100" step="1">
            </div>
          </div>
          ${preview(false)}
          <div class="mc-library-nav">
            <div class="mc-library-tabs" role="group" aria-label="浏览音乐">
              <button type="button" data-action="all">歌单 <small></small></button>
              <button type="button" data-action="favorites">收藏 <small></small></button>
              <button type="button" data-action="lyrics" aria-controls="mc-lyrics-wing">歌词</button>
            </div>
            <button type="button" class="mc-search-open" data-action="search" aria-haspopup="dialog" aria-label="在线找歌" title="在线找歌">${ICONS.search}找歌</button>
          </div>
          <div class="mc-library">
            <div class="mc-playlist-box" role="listbox" aria-label="音乐歌单列表"></div>
            <div class="mc-empty" hidden>轻点爱心，收藏喜欢的歌</div>
          </div>
        </div>
      </section>
      <section id="mc-lyrics-wing" class="mc-lyrics-wing" aria-label="歌词面板" hidden>
        <header class="mc-panel-header">
          <h3 class="mc-header-title">${ICONS.lyrics}歌词</h3>
          <button type="button" class="mc-btn" aria-label="收起歌词" data-action="close-lyrics">${ICONS.close}</button>
        </header>
        <div class="mc-wing-banner"><strong></strong><span class="mc-wing-clock"></span></div>
        <div class="mc-scroll-wrap">
          <div class="mc-wing-scroll" role="listbox" aria-label="完整滚动歌词列表"></div>
          <button type="button" class="mc-btn mc-follow" data-action="follow" hidden>回到当前歌词</button>
        </div>
        <div class="mc-wing-footer">
          <button type="button" data-action="words">逐字</button>
          <button type="button" data-action="tune">字号与校准</button>
          <span class="mc-wing-count" title="当前行与总行数"></span>
          <button type="button" data-action="focus" title="切换沉浸式大歌词">放大</button>
        </div>
      </section>
    </div>
    <div class="mc-buffer" hidden>
      <span class="mc-buffer-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
      <span class="mc-buffer-copy" role="status" aria-atomic="true"><strong></strong><span></span></span>
      <span class="mc-buffer-track" role="progressbar" aria-label="音乐缓冲进度"></span>
    </div>
    <div class="mc-notice" role="status" hidden>
      <span></span><button type="button" class="mc-btn" data-action="retry">重试</button>
      <button type="button" data-action="dismiss">关闭</button>
    </div>
    <dialog class="mc-sheet" aria-labelledby="mc-dialog-title">
      <header class="mc-panel-header">
        <h3 class="mc-header-title" id="mc-dialog-title"></h3>
        <button type="button" class="mc-btn" data-action="done" autofocus>完成</button>
      </header>
      <div class="mc-sheet-body">
        <section data-sheet="search" hidden>
          <form class="mc-search-form" role="search">
            <input type="search" aria-label="歌曲名或歌手" placeholder="歌曲名或歌手" autocomplete="off" spellcheck="false" maxlength="100" enterkeyhint="search">
            <button type="submit" class="mc-btn" disabled>搜索</button>
          </form>
          <div class="mc-search-status" role="status"></div>
          <div class="mc-search-results"></div>
        </section>
        <section data-sheet="timer" hidden>
          <p class="mc-sleep-status"></p>
          <div class="mc-presets">
            ${[15, 30, 45, 60].map(n => `<button type="button" class="mc-btn" data-minutes="${n}">${n} 分钟</button>`).join('')}
            <button type="button" class="mc-btn" data-minutes="-1">本曲结束</button>
            <button type="button" class="mc-btn" data-minutes="0">关闭定时</button>
          </div>
        </section>
        <section data-sheet="info" hidden>
          <strong class="mc-credit-title"></strong>
          <a class="mc-source" target="_blank" rel="noopener noreferrer" hidden>在 Audius 打开 ↗</a>
          <div class="mc-credits"></div>
          <p>键盘快捷键</p>
          <dl>
            <dt>K</dt><dd>播放或暂停</dd><dt>P / N</dt><dd>上一首 / 下一首</dd>
            <dt>J / L</dt><dd>后退 / 前进 5 秒</dd><dt>M</dt><dd>静音或恢复</dd>
            <dt>↑ / ↓</dt><dd>浏览歌曲或歌词，回车播放</dd><dt>Esc</dt><dd>逐层收起</dd>
          </dl>
        </section>
        <section data-sheet="tune" hidden>
          <div class="mc-adjust">
            <label for="mc-type-size">歌词字号</label><output class="mc-size-label" for="mc-type-size"></output>
            <input type="range" id="mc-type-size" min="14" max="26" step="1">
          </div>
          <div class="mc-size-sample"></div>
          <p>本曲歌词时间</p>
          <div class="mc-adjust-time">
            <button type="button" class="mc-btn" data-shift="-1">提前 0.1 秒</button>
            <button type="button" data-shift="0" title="重置校准"></button>
            <button type="button" class="mc-btn" data-shift="1">延后 0.1 秒</button>
          </div>
          <small>轻点中间数值可归零。仅对本曲生效。</small>
          <p class="mc-timing-note"></p>
        </section>
      </div>
    </dialog>`;
}
