// Cover palette keys match the existing shared playlist.
export const DISC_PALETTES = {
  emerald: ['#8efa99', '#2fb967'],
  gold: ['#ffe270', '#e38d33'],
  diamond: ['#75efff', '#349cdb'],
  amethyst: ['#e0acff', '#a46de2'],
  coral: ['#ff9c89', '#ef5251'],
};

export const MODES = [
  { id: 'sequence', label: '顺序播放' },
  { id: 'single', label: '单曲循环' },
  { id: 'shuffle', label: '随机播放' },
];

// Straight steps on the same 16-unit grid keep small controls legible.
const icon = d => `<svg class="mc-icon" viewBox="0 0 16 16" aria-hidden="true"
  fill="currentColor" shape-rendering="crispEdges"><path fill-rule="evenodd" d="${d}"/></svg>`;

export const ICONS = {
  music: icon('M5 3h4V2h4V1h2v10h-1v1h-3v-1h-1V9h1V8h2V5H9v1H7v7H6v1H3v-1H2v-2h1v-1h2z'),
  search: icon('M4 1h6v1h2v2h1v6h-1v1h1v1h1v1h1v2h-2v-1h-1v-1h-1v-1h-1v1H4v-1H2v-2H1V4h1V2h2zM4 3v1H3v6h1v1h6v-1h1V4h-1V3z'),
  prev: icon('M2 3h2v10H2zM5 7h2V6h2V4h2V3h2v10h-2v-1H9v-2H7V9H5z'),
  play: icon('M4 2h2v1h2v2h2v1h2v1h2v2h-2v1h-2v1H8v2H6v1H4z'),
  pause: icon('M3 2h4v12H3zM9 2h4v12H9z'),
  sequence: icon('M1 4h2V3h7V1h1v1h1v1h1v2h-1v1h-1v1h-1V5H3v3H1zM15 12h-2v1H6v2H5v-1H4v-1H3v-2h1v-1h1V9h1v2h7V8h2z'),
  single: icon('M1 4h2V3h7V1h1v1h1v1h1v2h-1v1h-1v1h-1V5H3v3H1zM15 12h-2v1H6v2H5v-1H4v-1H3v-2h1v-1h1V9h1v2h7V8h2zM7 6h2v4H7V8H6V7h1z'),
  shuffle: icon('M1 3h4v1h1v1h1v2H5V6H4V5H1zM1 11h3v-1h1V9h1V8h1V6h1V5h1V4h1V3h2V1h1v1h1v1h1v2h-1v1h-1v1h-1V5h-1v1h-1v1H9v2H8v1H7v1H6v1H5v1H1zM9 9h2v2h1V9h1v1h1v1h1v2h-1v1h-1v1h-1v-2h-2v-1H9z'),
  volOn: icon('M1 6h3V5h1V4h1V3h2v10H6v-1H5v-1H4v-1H1zM10 6h2v4h-2zM12 3h2v2h1v6h-1v2h-2v-2h1V5h-1z'),
  volMute: icon('M1 6h3V5h1V4h1V3h2v10H6v-1H5v-1H4v-1H1zM10 5h2v2h1V5h2v2h-1v2h1v2h-2V9h-1v2h-2V9h1V7h-1z'),
  down: icon('M2 5h2v1h2v2h4V6h2V5h2v2h-1v1h-2v2H9v1H7v-1H5V8H3V7H2z'),
  right: icon('M5 2h2v2h2v2h2v4H9v2H7v2H5v-3h2V9h2V7H7V5H5z'),
  close: icon('M3 3h2v2h2v2h2V5h2V3h2v2h-1v1h-1v1h-1v2h1v1h1v1h1v2h-2v-2H9V9H7v2H5v2H3v-2h1v-1h1V9h1V7H5V6H4V5H3z'),
  timer: icon('M6 1h3v2H7v4h1v1h1v1h4V8h2v3h-1v1h-1v1h-2v1H5v-1H3v-2H2V9H1V6h1V4h1V3h1V2h2z'),
  queue: icon('M1 3h2v2H1zM5 3h10v2H5zM1 7h2v2H1zM5 7h10v2H5zM1 11h2v2H1zM5 11h10v2H5z'),
  heart: icon('M2 3h1V2h4v1h2V2h4v1h1v1h1v4h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H7v-1H6v-1H5v-1H4v-1H3V9H2V8H1V4h1z'),
  lyrics: icon('M1 2h14v10H7v1H6v1H5v1H3v-3H1zM3 4v6h10V4zM4 5h8v1H4zM4 8h6v1H4z'),
};
ICONS.next = ICONS.prev;
export const singleNote = ICONS.music;

export function coverMarkup(key) {
  const [light, dark] = DISC_PALETTES[key] || DISC_PALETTES.emerald;
  return `<svg class="mc-art" viewBox="0 0 24 24" aria-hidden="true" shape-rendering="crispEdges">
    <path fill="#080e16" d="M8 1h8v1h3v1h2v2h1v3h1v8h-1v3h-1v2h-2v1h-3v1H8v-1H5v-1H3v-2H2v-3H1V8h1V5h1V3h2V2h3z"/>
    <path fill="#202c39" d="M8 2h8v1h3v2h2v3h1v8h-1v3h-2v2h-3v1H8v-1H5v-2H3v-3H2V8h1V5h2V3h3z"/>
    <path fill="#364353" d="M8 4h8v1h2v2h1v2h1v6h-1v2h-1v2h-2v1H8v-1H6v-2H5v-2H4V9h1V7h1V5h2z"/>
    <path fill="#101925" d="M9 6h6v1h2v2h1v6h-1v2h-2v1H9v-1H7v-2H6V9h1V7h2z"/>
    <path fill="#617487" d="M8 3h4v1H8zM5 5h2v1H5zM3 8h1v3H3zm17 5h1v3h-1zm-3 5h2v1h-2zm-5 2h4v1h-4z"/>
    <path fill="#96abba" d="M6 6h2v1H6zM4 9h1v2H4zm15 4h1v2h-1zm-3 4h2v1h-2z"/>
    <path fill="${dark}" d="M9 8h6v1h1v6h-1v1H9v-1H8V9h1z"/>
    <path fill="${light}" d="M9 8h5v1h1v4h-1v1h-4v-1H8V9h1z"/>
    <path fill="#fff" d="M9 9h2v1H9z"/>
    <path fill="#0b1014" d="M11 11h2v2h-2z"/>
  </svg>`;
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
      <span class="mc-dock-disc"></span>${ICONS.music}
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
          <h2 id="mc-player-title" class="mc-header-title">${ICONS.music}唱片机<small aria-hidden="true">JUKEBOX</small></h2>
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
      <a target="_blank" rel="noopener noreferrer" hidden>官网 ↗</a>
      <button type="button" data-action="dismiss">关闭</button>
    </div>
    <dialog class="mc-sheet" aria-labelledby="mc-dialog-title">
      <header class="mc-panel-header">
        <h3 class="mc-header-title" id="mc-dialog-title"></h3>
        <button type="button" class="mc-btn" data-action="done" autofocus>完成</button>
      </header>
      <div class="mc-sheet-body">
        <section data-sheet="search" hidden>
          <div class="mc-search-platforms" role="group" aria-label="音乐平台"></div>
          <details class="mc-search-key" hidden>
            <summary>设置 ChKSz 密钥</summary>
            <small>使用你自己的 API Key，仅保存在此浏览器。查询时会发送给 ChKSz。</small>
            <form autocomplete="off">
              <input type="password" aria-label="ChKSz API Key" autocomplete="off" spellcheck="false" placeholder="个人 API Key" required>
              <button type="submit" class="mc-btn">保存</button>
              <button type="button" class="mc-btn">清除</button>
            </form>
          </details>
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
          <a class="mc-source" target="_blank" rel="noopener noreferrer" hidden></a>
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
