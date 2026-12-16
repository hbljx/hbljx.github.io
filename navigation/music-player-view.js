export const DISC_PALETTES = {
  emerald: ['#98f58c', '#3db853'],
  gold: ['#ffd863', '#d48d22'],
  diamond: ['#72eefc', '#28a3c4'],
  amethyst: ['#d2a8ff', '#8652cc'],
  coral: ['#ff9482', '#cc4c40'],
};


export const MODES = [
  { id: 'sequence', label: '顺序播放' },
  { id: 'single', label: '单曲循环' },
  { id: 'shuffle', label: '随机播放' },
];

export const ICONS = {
  prev: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h2v10H2zm3 4h2V5h2V3h3v10H9v-2H7V9H5z"/></svg>',
  play: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2h3v2h2v2h2v1h2v2h-2v1H9v2H7v2H4z"/></svg>',
  pause: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2h4v12H3zm6 0h4v12H9z"/></svg>',
  next: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M12 3h2v10h-2zM4 3h3v2h2v2h2v2H9v2H7v2H4z"/></svg>',
  sequence: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3h8V1l3 3-3 3V5H4v3H2V4h1zm10 10H5v2l-3-3 3-3v2h7V8h2v4h-1z"/></svg>',
  single: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3h8V1l3 3-3 3V5H4v3H2V4h1zm10 10H5v2l-3-3 3-3v2h7V8h2v4h-1zM7 6h2v5H7V8H6V7h1z"/></svg>',
  shuffle: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h3l2 2-1 2-2-2H2zm9-2 3 3-3 3V6h-1L6 12H2v-2h3l4-6h2zm0 8v2h-1L9 11l1-2 1 1zm0 0 3 3-3 3v-6z"/></svg>',
  volOn: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h3l4-3v10L5 10H2zm9-2h2v2h-2zm2 2h1v4h-1zm-2 4h2v2h-2z"/></svg>',
  volMute: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h3l4-3v10L5 10H2zm9-1h2v2h2V5h1v2h-1v2h1v2h-1V9h-2v2h-2V9h1V7h-1z"/></svg>',
  up: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M7 4h2v2h2v2h2v3H3V8h2V6h2z"/></svg>',
  down: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5h10v3h-2v2H9v2H7v-2H5V8H3z"/></svg>',
  left: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M9 3h2v10H9V11H7V9H5V7h2V5h2z"/></svg>',
  vinylMini: '<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 1h6v1h2v2h2v6h-2v2h-2v2H5v-2H3v-2H1V4h2V2h2zm1 4v1H5v4h1v1h4v-1h1V6h-1V5zm1 2h2v2H7z"/></svg>',
};

function jukeboxBoxSvg() {
  return `<svg class="mc-jukebox-box-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#23120b" d="M12 1 22 6v12l-10 5L2 18V6z"/>
    <path fill="#b87d4f" d="M12 2.5 20.5 6.8 12 11 3.5 6.8z"/>
    <path fill="#24130c" d="m9 6.2 5.2 2.5 1.3-.8-5.2-2.5z"/>
    <path fill="#7c4b2d" d="M3.2 8.1 11.3 12v9.3l-8.1-4z"/>
    <path fill="#351d12" d="M4.6 10.2 10 12.8v6.4l-5.4-2.6z"/>
    <path fill="#9d6641" d="M5.6 11.7h1.4v1.4H5.6zm2.4 1.2h1.4v1.4H8zm-2.4 2.2h1.4v1.4H5.6zm2.4 1.2h1.4v1.4H8z"/>
    <path fill="#5b3520" d="M12.7 12 20.8 8.1v9.2l-8.1 4z"/>
    <path fill="#452717" d="m13.6 14.3 6.3-3v1.3l-6.3 3zm0 3.1 6.3-3v1.3l-6.3 3z"/>
  </svg>`;
}

function lyricTomeSvg() {
  return `<svg class="mc-wing-book-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#22120a" d="M4 2h15v2h2v16h-2v2H4v-2H2V4h2z"/>
    <path fill="#7c482b" d="M4 4h14v16H4z"/>
    <path fill="#5a321d" d="M4 4h3v16H4z"/>
    <path fill="#f2e3c2" d="M18 5h2v14h-2zM7 4h10v1H7z"/>
    <path fill="#e5b467" d="M7 6h1v12H7zm10 0h1v12h-1zM8 6h9v1H8zm0 11h9v1H8z"/>
    <path fill="#98f58c" d="M12 8h4v2h-3v4h-3v-2h2V8z"/>
    <path fill="#c7f776" d="M10 13h2v2h-2z"/>
  </svg>`;
}

export function discSvg(discKey = 'emerald') {
  const [hi, lo] = DISC_PALETTES[discKey] || DISC_PALETTES.emerald;
  return `<svg class="mc-disc-svg" viewBox="0 0 16 16" aria-hidden="true">
    <path fill="#141a1f" d="M5 1h6v1h2v1h1v2h1v6h-1v2h-1v1h-2v1H5v-1H3v-1H2v-2H1V5h1V3h1V2h2z"/>
    <path fill="#27323b" d="M5 2h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2z"/>
    <path fill="#41525f" d="M5 3h3v1H5zM3 5h1v3H3zm9 3h1v3h-1zm-4 4h3v1H8z"/>
    <path fill="${lo}" d="M6 5h4v1h1v4h-1v1H6v-1H5V6h1z"/>
    <path fill="${hi}" d="M6 5h3v1H6zm-1 1h1v3H5zm2 0h3v3H7z"/>
    <path fill="#11161b" d="M7 7h2v2H7z"/>
  </svg>`;
}

export function gramophoneVinylSvg(discKey = 'emerald') {
  const [hi, lo] = DISC_PALETTES[discKey] || DISC_PALETTES.emerald;
  return `<svg viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#0c1115" d="M8 1h8v1h3v1h2v2h1v3h1v8h-1v3h-1v2h-2v1h-3v1H8v-1H5v-1H3v-2H2v-3H1V8h1V5h1V3h2V2h3z"/>
    <path fill="#1b232b" d="M8 2h8v1h3v2h2v3h1v8h-1v3h-2v2h-3v1H8v-1H5v-2H3v-3H2V8h1V5h2V3h3z"/>
    <path fill="#27333e" d="M8 4h8v1h2v2h1v2h1v6h-1v2h-1v2h-2v1H8v-1H6v-2H5v-2H4V9h1V7h1V5h2z"/>
    <path fill="#151c23" d="M9 6h6v1h2v2h1v6h-1v2h-2v1H9v-1H7v-2H6V9h1V7h2z"/>
    <path fill="#5a7184" d="M8 3h3v1H8zM5 5h2v1H5zM3 8h1v3H3zm17 5h1v3h-1zm-3 5h2v1h-2zm-4 2h3v1h-3z"/>
    <path fill="#7c96ab" d="M6 6h2v1H6zM4 9h1v2H4zm15 4h1v2h-1zm-3 4h2v1h-2z"/>
    <path fill="${lo}" d="M9 8h6v1h1v6h-1v1H9v-1H8V9h1z"/>
    <path fill="${hi}" d="M9 8h5v1H9zM8 9h2v4H8zm2 0h4v4h-4z"/>
    <path fill="#effff5" d="M9 9h2v1H9z"/>
    <path fill="#0b1014" d="M11 11h2v2h-2z"/>
  </svg>`;
}

function gramophoneTonearmSvg() {
  return `<svg class="mc-tonearm" viewBox="0 0 28 34" aria-hidden="true">
    <path fill="#2a160c" d="M17 1h9v9h-9z"/>
    <path fill="#c78a52" d="M18 2h7v7h-7z"/>
    <path fill="#ffe2b5" d="M19 3h3v2h-3z"/>
    <path fill="#4f2c19" d="M20 4h3v3h-3z"/>
    <path fill="#24130a" d="M19 9h4v4h-2v4h-2v4h-2v4h-2v3H9v-5h3v-3h2v-4h2v-4h2V9z"/>
    <path fill="#e5b178" d="M20 9h2v4h-2v4h-2v4h-2v3h-2V21h2v-4h2v-4h2z"/>
    <path fill="#8c542f" d="M10 23h5v4h-5z"/>
    <path fill="#c7f776" d="M9 26h3v3H9z"/>
  </svg>`;
}

function rivetsHtml() {
  return '<i class="mc-rivet mc-rivet-tl" aria-hidden="true"></i><i class="mc-rivet mc-rivet-tr" aria-hidden="true"></i><i class="mc-rivet mc-rivet-bl" aria-hidden="true"></i><i class="mc-rivet mc-rivet-br" aria-hidden="true"></i>';
}

export const singleNote = `<svg class="mc-pixel-svg" viewBox="0 0 16 16" aria-hidden="true">
    <path fill="#071216" d="M7 1h5v2h2v4h-3V5H9v7H8v2H4v-1H3v-3h1V9h3V1z"/>
    <path fill="currentColor" d="M8 2h3v1h2v2h-2V4H9v8H5v-2h3V2z"/>
    <path fill="#ffffffb8" d="M8 2h2v1H8zM5 10h1v1H5z"/>
  </svg>`;

function noteFountainHtml() {
  const doubleNote = `<svg viewBox="0 0 16 16" aria-hidden="true">
    <path fill="#071216" d="M5 2h10v9h-1v2h-3v-1h-1v-2h1V9h2V5H7v8H6v2H2v-1H1v-2h1v-1h3V2z"/>
    <path fill="currentColor" d="M6 3h8v2H7v8H3v-2h3V3zm8 2v6h-3V9h2V5h1z"/>
    <path fill="#ffffffb8" d="M6 3h5v1H6zM3 11h1v1H3z"/>
  </svg>`;
  const sparkleNote = `<svg viewBox="0 0 16 16" aria-hidden="true">
    <path fill="#071216" d="M6 2h8v2h1v6h-1v2h-3v-2h2V6H8v7H7v2H3v-2H2v-1h1v-1h3V2z"/>
    <path fill="currentColor" d="M7 3h6v2H8v8H4v-2h3V3zm6 2v5h-2V9h1V5h1zM2 3h1V2h1v1h1v1H4v1H3V4H2V3z"/>
    <path fill="#ffffffcc" d="M3 3h1v1H3zm4 0h4v1H7z"/>
  </svg>`;
  return [
    singleNote,
    doubleNote,
    sparkleNote,
    doubleNote,
    singleNote,
    sparkleNote,
  ].map(svg => `<i class="mc-note-particle">${svg}</i>`).join('');
}


const spectrum = '<span class="mc-spectrum" aria-hidden="true">' + '<i></i>'.repeat(12) + '</span>';
const grip = '<span class="mc-drag-grip" aria-hidden="true">' + '<i></i>'.repeat(6) + '</span>';
const collapse = `<button type="button" class="mc-btn mc-square" data-action="to-disc" aria-label="收起为黑胶唱片" title="收起为黑胶唱片">${ICONS.vinylMini}</button>`;

function preview(mini) {
  return `<div class="mc-readout">
    <button type="button" class="mc-lyrics-bar" data-action="lyrics" aria-label="展开歌词面板" aria-controls="mc-lyrics-wing">
      ${mini ? '' : lyricTomeSvg()}
      <span class="mc-preview-viewport" aria-hidden="true"><span class="mc-reel"></span></span>
      ${mini ? '<canvas class="mc-mini-spectrum" aria-hidden="true"></canvas>' : ''}
      <span class="mc-open-hint">词谱 ${ICONS.up}</span>
    </button>
  </div>`;
}

function transport(mini) {
  return `<button type="button" class="mc-btn" data-action="prev" aria-label="上一首" title="上一首 (P)">${ICONS.prev}</button>
    <button type="button" class="mc-btn mc-btn-play" data-action="toggle" title="播放或暂停 (K)">
      <span class="mc-play-icon"></span>${mini ? '' : '<span class="mc-play-label"></span>'}
    </button>
    <button type="button" class="mc-btn" data-action="next" aria-label="下一首" title="下一首 (N)">${ICONS.next}</button>`;
}

export function playerMarkup() {
  return `
    <button type="button" class="mc-jukebox-turntable" data-action="to-mini">
      ${rivetsHtml()}
      <span class="mc-turntable-notes" aria-hidden="true">${noteFountainHtml()}</span>
      <span class="mc-turntable-well"><span class="mc-vinyl-platter"></span></span>
      ${gramophoneTonearmSvg()}
      <span class="mc-turntable-hint"><span class="mc-turntable-hint-song"></span><span class="mc-turntable-hint-act"> · 点击展开</span></span>
    </button>

    <div class="mc-jukebox-mini" hidden>
      ${rivetsHtml()}
      <div class="mc-mini-deck">
        <button type="button" class="mc-mini-lead" data-action="to-panel" aria-label="展开完整音乐歌单面板">
          <span class="mc-mini-disc"></span>
          <span class="mc-mini-meta"><strong class="mc-mini-title"></strong><small class="mc-mini-artist"></small></span>
        </button>
        <div class="mc-mini-controls">
          ${transport(true)}
          <button type="button" class="mc-btn" data-action="cycle-mode"></button>
          <button type="button" class="mc-btn mc-wood" data-action="to-panel" aria-label="歌单">${ICONS.up}<span>歌单</span></button>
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
          ${rivetsHtml()}
          <div class="mc-header-brand">
            ${grip}${jukeboxBoxSvg()}
            <h2 id="mc-player-title" class="mc-header-title"></h2>
          </div>
          <div class="mc-header-actions">
            <button type="button" class="mc-btn mc-wood mc-timer" data-action="timer" aria-label="睡眠定时" title="睡眠定时">定时</button>
            <button type="button" class="mc-btn mc-wood" data-action="to-mini" aria-label="收起为迷你播放条">${ICONS.down}<span>迷你</span></button>
            ${collapse}
          </div>
        </header>

        <div class="mc-panel-body">
          <div class="mc-now-playing">
            <button type="button" class="mc-disc-slot" data-action="info" aria-label="歌曲详情与快捷键" title="歌曲详情与快捷键">
              <span class="mc-now-disc"></span>${gramophoneTonearmSvg()}
            </button>
            <div class="mc-track-meta">
              <div class="mc-meta-top">
                <button type="button" class="mc-title-link" data-action="info" title="歌曲详情与快捷键">
                  <strong class="mc-now-title"></strong><span class="mc-now-artist"></span>
                </button>
                ${spectrum}
                <button type="button" class="mc-like" data-action="like" aria-label="收藏当前歌曲">
                  <img src="assets/bookmark-icons/heart.webp" width="23" height="23" alt="">
                </button>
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
            ${transport(false)}
            <div class="mc-volume-box">
              <button type="button" class="mc-mute-btn" data-action="mute"></button>
              <label class="mc-volume-slider">
                <span class="mc-vol-bars" aria-hidden="true">${'<i></i>'.repeat(10)}</span>
                <input type="range" class="mc-volume-range" aria-label="音量" min="0" max="100" step="1">
              </label>
            </div>
          </div>

          ${preview(false)}
          <div class="mc-library-nav">
            <div class="mc-library-tabs" role="group" aria-label="浏览音乐">
              <button type="button" data-action="all">歌单 <small></small></button>
              <button type="button" data-action="favorites">收藏 <small></small></button>
              <button type="button" data-action="lyrics" aria-controls="mc-lyrics-wing">歌词</button>
            </div>
            <button type="button" class="mc-mode" data-action="cycle-mode"></button>
          </div>
          <div class="mc-library">
            <div class="mc-playlist-box" role="listbox" aria-label="音乐歌单列表"></div>
            <div class="mc-empty" hidden>点击歌名旁的爱心，收藏喜欢的歌</div>
          </div>
        </div>
      </section>
      <section id="mc-lyrics-wing" class="mc-lyrics-wing" aria-label="歌词面板" hidden>
        <header class="mc-panel-header">
          ${rivetsHtml()}
          <div class="mc-header-brand">${grip}${lyricTomeSvg()}<h3 class="mc-header-title">像素词谱 <small>LYRICS</small></h3></div>
          <button type="button" class="mc-btn mc-wood" data-action="close-lyrics">${ICONS.left} 收起</button>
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
        <button type="button" class="mc-btn mc-wood" data-action="done" autofocus>完成</button>
      </header>
      <div class="mc-sheet-body">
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
          <div class="mc-credits"></div>
          <p>播放器内快捷键</p>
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
          <small>点击中间数值归零。校准仅作用于这首歌。</small>
          <p class="mc-timing-note"></p>
        </section>
      </div>
    </dialog>`;
}
