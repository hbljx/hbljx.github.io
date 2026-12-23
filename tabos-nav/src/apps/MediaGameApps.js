/**
 * Built-in Media & Game Apps:
 * CalculatorApp, RecorderApp, CameraApp, PhotosApp, TvApp, GameCenterApp (2048 & Snake Evolution)
 */
import { ref, reactive, onMounted, onBeforeUnmount } from '../../vendor/vue.esm-browser.prod.js';
import { state, notify } from '../store/state.js';
import { storePut } from '../store/db.js';

export const CalculatorApp = {
  setup() {
    const display = ref('0');
    const expr = ref('');
    let resetNext = false;

    function press(key) {
      if (key === 'AC') {
        display.value = '0';
        expr.value = '';
        resetNext = false;
        return;
      }
      if (key === '⌫') {
        display.value = display.value.length > 1 ? display.value.slice(0, -1) : '0';
        return;
      }
      if (key === '%') {
        display.value = String(parseFloat(display.value || '0') / 100);
        return;
      }
      if (['÷', '×', '−', '+'].includes(key)) {
        expr.value = `${display.value} ${key} `;
        resetNext = true;
        return;
      }
      if (key === '=') {
        if (!expr.value) return;
        const full = (expr.value + display.value)
          .replace(/×/g, '*')
          .replace(/÷/g, '/')
          .replace(/−/g, '-');
        try {
          const val = Function(`"use strict"; return (${full})`)();
          expr.value = expr.value + display.value + ' =';
          display.value = String(Number(val.toFixed(8)));
        } catch {
          display.value = '错误';
        }
        resetNext = true;
        return;
      }
      if (resetNext) {
        display.value = key === '.' ? '0.' : key;
        resetNext = false;
      } else {
        if (key === '.' && display.value.includes('.')) return;
        display.value = display.value === '0' && key !== '.' ? key : display.value + key;
      }
    }

    const keys = [
      'AC', '%', '⌫', '÷',
      '7', '8', '9', '×',
      '4', '5', '6', '−',
      '1', '2', '3', '+',
      '00', '0', '.', '='
    ];

    return { display, expr, keys, press };
  },
  template: `
    <div style="width:100%;height:100%;padding:18px;display:flex;flex-direction:column;justify-content:space-between;background:rgba(20,20,24,0.85);color:#fff;">
      <div style="text-align:right;padding:12px 8px;">
        <div style="font-size:14px;color:rgba(255,255,255,0.5);min-height:20px;">{{ expr }}</div>
        <div style="font-size:44px;font-weight:300;overflow:hidden;text-overflow:ellipsis;">{{ display }}</div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;">
        <button
          v-for="k in keys"
          :key="k"
          @click="press(k)"
          style="height:62px;border-radius:16px;font-size:21px;font-weight:600;transition:filter 0.12s;"
          :style="['÷','×','−','+','='].includes(k)
            ? 'background:#ff9f0a;color:#fff;'
            : ['AC','%','⌫'].includes(k)
              ? 'background:rgba(165,165,175,0.35);color:#fff;'
              : 'background:rgba(255,255,255,0.12);color:#fff;'"
        >{{ k }}</button>
      </div>
    </div>
  `
};

export const RecorderApp = {
  setup() {
    const recTab = ref('all');
    const recording = ref(false);
    const secCount = ref(0);
    let mediaRecorder = null;
    let chunks = [];
    let timer = null;

    async function toggleRecord() {
      if (recording.value) {
        recording.value = false;
        clearInterval(timer);
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
          mediaRecorder.stop();
        } else {
          saveSimulatedClip();
        }
        return;
      }

      secCount.value = 0;
      recording.value = true;
      timer = setInterval(() => secCount.value++, 1000);

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        chunks = [];
        mediaRecorder = new MediaRecorder(stream);
        mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
        mediaRecorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(chunks, { type: 'audio/webm' });
          const url = URL.createObjectURL(blob);
          const item = {
            id: 'rec-' + Date.now(),
            title: `新录音 ${state.recordings.length + 1}`,
            duration: `${secCount.value} 秒`,
            date: new Date().toLocaleString('zh-CN'),
            audioUrl: url
          };
          state.recordings.unshift(item);
          await storePut('recordings', { ...item, audioUrl: '' });
          notify('录音已保存', item.title);
        };
        mediaRecorder.start();
      } catch {
        mediaRecorder = null;
      }
    }

    async function saveSimulatedClip() {
      const item = {
        id: 'rec-' + Date.now(),
        title: `语音备忘 ${state.recordings.length + 1}`,
        duration: `${Math.max(1, secCount.value)} 秒`,
        date: new Date().toLocaleString('zh-CN'),
        audioUrl: ''
      };
      state.recordings.unshift(item);
      await storePut('recordings', item);
      notify('已保存录音记录', '未检测到麦克风权限，已保存语音时间戳记录');
    }

    onBeforeUnmount(() => {
      if (timer) clearInterval(timer);
      if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
    });

    return { state, recTab, recording, secCount, toggleRecord };
  },
  template: `
    <div style="width:100%;height:100%;padding:18px;display:flex;flex-direction:column;justify-content:space-between;">
      <div>
        <div class="pill-tabs" style="width:100%;justify-content:center;margin-bottom:14px;">
          <button :class="{ active: recTab === 'all' }" @click="recTab = 'all'">全部录音</button>
          <button :class="{ active: recTab === 'call' }" @click="recTab = 'call'">通话录音</button>
          <button :class="{ active: recTab === 'normal' }" @click="recTab = 'normal'">普通录音</button>
        </div>

        <div class="glass-panel-card" style="text-align:center;padding:24px 16px;">
          <div style="font-size:36px;font-weight:300;font-variant-numeric:tabular-nums;margin-bottom:10px;">
            00:{{ String(secCount).padStart(2, '0') }}
          </div>
          <div style="height:42px;display:flex;align-items:center;justify-content:center;gap:4px;">
            <span
              v-for="n in 18"
              :key="n"
              style="width:3px;border-radius:3px;background:#ff453a;transition:height 0.18s;"
              :style="{ height: recording ? (10 + ((n * 17 + secCount * 13) % 30)) + 'px' : '6px' }"
            ></span>
          </div>
        </div>

        <div style="max-height:240px;overflow-y:auto;">
          <div v-if="!state.recordings.length" style="text-align:center;color:var(--text-muted);padding:20px;font-size:13px;">
            点击下方红色按钮开始录制语音备忘录
          </div>
          <div v-for="r in state.recordings" :key="r.id" class="glass-panel-card" style="padding:10px 14px;">
            <div style="display:flex;justify-content:space-between;font-weight:600;">
              <span>{{ r.title }}</span><span style="font-size:12px;color:var(--text-secondary);">{{ r.duration }}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">{{ r.date }}</div>
            <audio v-if="r.audioUrl" :src="r.audioUrl" controls style="width:100%;height:30px;margin-top:8px;"></audio>
          </div>
        </div>
      </div>

      <div style="text-align:center;padding-top:10px;">
        <button
          @click="toggleRecord"
          style="width:62px;height:62px;border-radius:50%;border:3px solid #fff;display:inline-flex;align-items:center;justify-content:center;background:rgba(255,255,255,0.1);"
        >
          <span :style="recording ? 'width:24px;height:24px;border-radius:5px;background:#ff3b30;' : 'width:46px;height:46px;border-radius:50%;background:#ff3b30;'"></span>
        </button>
      </div>
    </div>
  `
};

export const CameraApp = {
  setup() {
    const videoRef = ref(null);
    const zoom = ref(1);
    const hasWebcam = ref(false);
    const flash = ref(false);
    let stream = null;

    onMounted(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (videoRef.value) {
          videoRef.value.srcObject = stream;
          hasWebcam.value = true;
        }
      } catch {
        hasWebcam.value = false;
      }
    });

    onBeforeUnmount(() => {
      if (stream) stream.getTracks().forEach((t) => t.stop());
    });

    async function takePhoto() {
      flash.value = true;
      setTimeout(() => { flash.value = false; }, 160);

      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const ctx = canvas.getContext('2d');
      if (hasWebcam.value && videoRef.value) {
        ctx.drawImage(videoRef.value, 0, 0, 640, 480);
      } else {
        const g = ctx.createLinearGradient(0, 0, 640, 480);
        g.addColorStop(0, '#1d4ed8');
        g.addColorStop(0.5, '#ec4899');
        g.addColorStop(1, '#f59e0b');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 640, 480);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText(`TabOS 艺术快门 · ${new Date().toLocaleTimeString('zh-CN')}`, 80, 250);
      }
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      const ph = {
        id: 'ph-' + Date.now(),
        title: `相机抓拍 ${new Date().toLocaleTimeString('zh-CN')}`,
        url: dataUrl,
        album: '相机胶卷',
        date: new Date().toLocaleDateString('zh-CN')
      };
      state.photos.unshift(ph);
      await storePut('photos', ph);
      notify('照片已存入图库', '可在桌面「图片」应用中查看或设为壁纸');
    }

    return { videoRef, zoom, hasWebcam, flash, takePhoto };
  },
  template: `
    <div style="width:100%;height:100%;background:#090a0f;color:#fff;display:flex;flex-direction:column;justify-content:space-between;padding:14px;position:relative;">
      <div v-if="flash" style="position:absolute;inset:0;background:#fff;z-index:20;"></div>

      <div style="flex:1;border-radius:18px;overflow:hidden;position:relative;background:linear-gradient(135deg,#1e293b,#334155);display:flex;align-items:center;justify-content:center;">
        <video
          ref="videoRef"
          autoplay
          playsinline
          muted
          v-show="hasWebcam"
          style="width:100%;height:100%;object-fit:cover;transition:transform 0.25s;"
          :style="{ transform: 'scale(' + zoom + ') scaleX(-1)' }"
        ></video>
        <div v-if="!hasWebcam" style="text-align:center;padding:20px;color:rgba(255,255,255,0.78);">
          <div style="font-size:44px;margin-bottom:8px;">📷</div>
          <div style="font-weight:600;">数字艺术取景框已就绪</div>
          <div style="font-size:12px;opacity:0.7;margin-top:4px;">点击下方快门即可生成纪念卡片并存入「图片」</div>
        </div>

        <div style="position:absolute;bottom:14px;display:flex;gap:8px;background:rgba(0,0,0,0.45);padding:4px 8px;border-radius:999px;">
          <button
            v-for="z in [1, 2, 3]"
            :key="z"
            @click="zoom = z"
            style="width:30px;height:30px;border-radius:50%;font-size:11.5px;font-weight:700;"
            :style="zoom === z ? 'background:#ffd60a;color:#000;' : 'color:#fff;'"
          >{{ z }}x</button>
        </div>
      </div>

      <div style="padding-top:14px;text-align:center;">
        <div style="font-size:12px;color:#ffd60a;font-weight:700;margin-bottom:10px;letter-spacing:2px;">照片</div>
        <button
          @click="takePhoto"
          style="width:64px;height:64px;border-radius:50%;border:4px solid #fff;padding:4px;background:transparent;"
        >
          <span style="display:block;width:100%;height:100%;border-radius:50%;background:#fff;"></span>
        </button>
      </div>
    </div>
  `
};

export const PhotosApp = {
  setup() {
    const album = ref('all');
    const previewPhoto = ref(null);

    function onUploadImages(e) {
      const files = Array.from(e.target.files || []);
      for (const f of files) {
        const reader = new FileReader();
        reader.onload = async () => {
          const item = {
            id: 'ph-' + Date.now() + Math.random().toString(36).slice(2, 5),
            title: f.name,
            url: reader.result,
            album: '相机胶卷',
            date: new Date().toLocaleDateString('zh-CN')
          };
          state.photos.unshift(item);
          await storePut('photos', item);
        };
        reader.readAsDataURL(f);
      }
      notify('已导入图片', `${files.length} 张照片已加入图库`);
    }

    function setAsWallpaper(ph) {
      state.settings.customWallpaperUrl = ph.url;
      notify('壁纸已更新', `已将「${ph.title}」设为桌面壁纸`);
    }

    return { state, album, previewPhoto, onUploadImages, setAsWallpaper };
  },
  template: `
    <div class="app-split-layout">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">图库</div>
        <button class="sidebar-nav-btn" :class="{ active: album === 'all' }" @click="album = 'all'">🖼️ 所有照片 ({{ state.photos.length }})</button>
        <button class="sidebar-nav-btn" :class="{ active: album === '相机胶卷' }" @click="album = '相机胶卷'">📸 相机胶卷</button>
        <button class="sidebar-nav-btn" :class="{ active: album === '收藏' }" @click="album = '收藏'">❤️ 精选收藏</button>

        <div style="margin-top:auto;padding:8px;">
          <label class="apple-btn" style="display:block;text-align:center;cursor:pointer;">
            ＋ 导入本地图片
            <input type="file" accept="image/*" multiple style="display:none;" @change="onUploadImages" />
          </label>
        </div>
      </aside>

      <main class="app-main-pane">
        <div v-if="previewPhoto" class="glass-panel-card" style="text-align:center;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <span style="font-weight:700;">{{ previewPhoto.title }}</span>
            <div style="display:flex;gap:8px;">
              <button class="apple-btn" @click="setAsWallpaper(previewPhoto)">设为桌面壁纸</button>
              <button class="apple-btn secondary" @click="previewPhoto = null">返回网格</button>
            </div>
          </div>
          <img :src="previewPhoto.url" style="max-width:100%;max-height:440px;border-radius:14px;object-fit:contain;" />
        </div>

        <div v-else style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:12px;">
          <div
            v-for="ph in state.photos.filter(p => album === 'all' || p.album === album)"
            :key="ph.id"
            style="border-radius:13px;overflow:hidden;border:1px solid var(--border-subtle);background:var(--surface-card);cursor:pointer;"
            @click="previewPhoto = ph"
          >
            <img :src="ph.url" style="width:100%;height:124px;object-fit:cover;display:block;" />
            <div style="padding:8px 10px;font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">{{ ph.title }}</div>
          </div>
        </div>
      </main>
    </div>
  `
};

export const TvApp = {
  setup() {
    const channels = [
      { title: 'Big Buck Bunny (1080P 动画短片)', url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4' },
      { title: 'Sintel (奇幻史诗 CG 电影)', url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4' },
      { title: 'For Bigger Blazes (超清风光试片)', url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4' }
    ];
    const currentUrl = ref(channels[0].url);
    const customInput = ref('');

    function onLocalVideo(e) {
      const f = e.target.files?.[0];
      if (!f) return;
      currentUrl.value = URL.createObjectURL(f);
    }

    function openExternal(url) {
      window.open(url, '_blank', 'noopener');
    }

    return { channels, currentUrl, customInput, onLocalVideo, openExternal };
  },
  template: `
    <div class="app-split-layout">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">Apple TV 放映厅</div>
        <button
          v-for="ch in channels"
          :key="ch.url"
          class="sidebar-nav-btn"
          :class="{ active: currentUrl === ch.url }"
          @click="currentUrl = ch.url"
        >🎬 {{ ch.title }}</button>

        <div class="sidebar-group-title" style="margin-top:10px;">流媒体站点直达</div>
        <button class="sidebar-nav-btn" @click="openExternal('https://tv.25pan.com')">📺 原站影视 TV ↗</button>
        <button class="sidebar-nav-btn" @click="openExternal('https://www.bilibili.com')">🅱️ 哔哩哔哩 ↗</button>

        <div style="margin-top:auto;padding:8px;">
          <label class="apple-btn" style="display:block;text-align:center;cursor:pointer;">
            播放本地视频
            <input type="file" accept="video/*" style="display:none;" @change="onLocalVideo" />
          </label>
        </div>
      </aside>

      <main class="app-main-pane" style="display:flex;flex-direction:column;gap:12px;">
        <form @submit.prevent="customInput.trim() && (currentUrl = customInput.trim())" style="display:flex;gap:8px;">
          <input v-model="customInput" class="apple-input" style="flex:1;" placeholder="粘贴任意 MP4 / WebM 视频直链回车播放…" />
          <button type="submit" class="apple-btn">加载片源</button>
        </form>
        <div style="flex:1;border-radius:16px;overflow:hidden;background:#000;display:flex;align-items:center;justify-content:center;">
          <video :src="currentUrl" controls autoplay style="width:100%;height:100%;max-height:490px;"></video>
        </div>
      </main>
    </div>
  `
};

export const GameCenterApp = {
  setup() {
    const mode = ref(state.activeGameKey === '2048' ? '2048' : 'snake');

    /* --- Mini-Game 1: 召唤神龙 / 贪吃蛇进化 --- */
    const canvasRef = ref(null);
    const snakeScore = ref(0);
    const stageLabel = ref('蝌蚪');
    let loopId = null;
    let snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
    let dir = { x: 1, y: 0 };
    let food = { x: 15, y: 10 };

    function updateStage(sc) {
      const stages = ['蝌蚪', '小青蛙', '小乌龟', '红锦鲤', '电鳗', '大鲨鱼', '🐲 金色神龙'];
      stageLabel.value = stages[Math.min(stages.length - 1, Math.floor(sc / 30))];
    }

    function resetSnake() {
      snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
      dir = { x: 1, y: 0 };
      snakeScore.value = 0;
      updateStage(0);
    }

    function stepSnake() {
      const cv = canvasRef.value;
      if (!cv || mode.value !== 'snake') return;
      const ctx = cv.getContext('2d');
      const cols = 22;
      const rows = 18;
      const head = { x: (snake[0].x + dir.x + cols) % cols, y: (snake[0].y + dir.y + rows) % rows };

      if (snake.some((s) => s.x === head.x && s.y === head.y)) {
        resetSnake();
      } else {
        snake.unshift(head);
        if (head.x === food.x && head.y === food.y) {
          snakeScore.value += 10;
          updateStage(snakeScore.value);
          food = { x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * rows) };
        } else {
          snake.pop();
        }
      }

      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(0, 0, cv.width, cv.height);
      const cw = cv.width / cols;
      const ch = cv.height / rows;

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(food.x * cw + cw / 2, food.y * ch + ch / 2, cw * 0.4, 0, Math.PI * 2);
      ctx.fill();

      snake.forEach((seg, idx) => {
        ctx.fillStyle = idx === 0 ? '#f59e0b' : '#38bdf8';
        ctx.beginPath();
        ctx.roundRect(seg.x * cw + 1, seg.y * ch + 1, cw - 2, ch - 2, 5);
        ctx.fill();
      });
    }

    /* --- Mini-Game 2: 2048 --- */
    const board = reactive([
      [2, 0, 0, 2],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0]
    ]);
    const score2048 = ref(0);

    function spawnTile() {
      const empties = [];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (!board[r][c]) empties.push([r, c]);
      if (!empties.length) return;
      const [r, c] = empties[Math.floor(Math.random() * empties.length)];
      board[r][c] = Math.random() < 0.9 ? 2 : 4;
    }

    function slideLine(row) {
      const arr = row.filter(Boolean);
      for (let i = 0; i < arr.length - 1; i++) {
        if (arr[i] === arr[i + 1]) {
          arr[i] *= 2;
          score2048.value += arr[i];
          arr.splice(i + 1, 1);
        }
      }
      while (arr.length < 4) arr.push(0);
      return arr;
    }

    function move2048(direction) {
      const prev = JSON.stringify(board);
      if (direction === 'left' || direction === 'right') {
        for (let r = 0; r < 4; r++) {
          const line = direction === 'right' ? [...board[r]].reverse() : [...board[r]];
          const res = slideLine(line);
          board[r] = direction === 'right' ? res.reverse() : res;
        }
      } else {
        for (let c = 0; c < 4; c++) {
          const col = [board[0][c], board[1][c], board[2][c], board[3][c]];
          if (direction === 'down') col.reverse();
          const res = slideLine(col);
          if (direction === 'down') res.reverse();
          for (let r = 0; r < 4; r++) board[r][c] = res[r];
        }
      }
      if (JSON.stringify(board) !== prev) spawnTile();
    }

    function onKey(e) {
      if (mode.value === 'snake') {
        if (e.key === 'ArrowUp' && dir.y !== 1) dir = { x: 0, y: -1 };
        if (e.key === 'ArrowDown' && dir.y !== -1) dir = { x: 0, y: 1 };
        if (e.key === 'ArrowLeft' && dir.x !== 1) dir = { x: -1, y: 0 };
        if (e.key === 'ArrowRight' && dir.x !== -1) dir = { x: 1, y: 0 };
      } else {
        if (e.key === 'ArrowLeft') move2048('left');
        if (e.key === 'ArrowRight') move2048('right');
        if (e.key === 'ArrowUp') move2048('up');
        if (e.key === 'ArrowDown') move2048('down');
      }
    }

    function setSnakeDir(dx, dy) {
      if (dx !== -dir.x || dy !== -dir.y) dir = { x: dx, y: dy };
    }

    onMounted(() => {
      window.addEventListener('keydown', onKey);
      loopId = setInterval(stepSnake, 135);
    });
    onBeforeUnmount(() => {
      window.removeEventListener('keydown', onKey);
      clearInterval(loopId);
    });

    return { mode, canvasRef, snakeScore, stageLabel, resetSnake, setSnakeDir, board, score2048, move2048 };
  },
  template: `
    <div class="app-main-pane" style="display:flex;flex-direction:column;align-items:center;gap:14px;">
      <div class="pill-tabs">
        <button :class="{ active: mode === 'snake' }" @click="mode = 'snake'">🐉 召唤神龙 · 进化版</button>
        <button :class="{ active: mode === '2048' }" @click="mode = '2048'">🧩 2048 合成挑战</button>
      </div>

      <template v-if="mode === 'snake'">
        <div style="display:flex;gap:18px;font-size:14px;font-weight:700;">
          <span>当前形态：{{ stageLabel }}</span>
          <span>积分：{{ snakeScore }}</span>
        </div>
        <canvas ref="canvasRef" width="484" height="360" style="border-radius:16px;border:2px solid rgba(255,255,255,0.22);max-width:100%;"></canvas>
        <div style="display:flex;gap:8px;">
          <button class="apple-btn secondary" @click="setSnakeDir(-1,0)">◀ 左</button>
          <button class="apple-btn secondary" @click="setSnakeDir(0,-1)">▲ 上</button>
          <button class="apple-btn secondary" @click="setSnakeDir(0,1)">▼ 下</button>
          <button class="apple-btn secondary" @click="setSnakeDir(1,0)">右 ▶</button>
          <button class="apple-btn" @click="resetSnake">重新开始</button>
        </div>
      </template>

      <template v-else>
        <div style="font-size:15px;font-weight:700;">当前得分：{{ score2048 }} (支持键盘方向键)</div>
        <div style="display:grid;grid-template-columns:repeat(4,74px);gap:8px;padding:12px;border-radius:16px;background:rgba(0,0,0,0.3);">
          <template v-for="(row, r) in board" :key="r">
            <div
              v-for="(val, c) in row"
              :key="r + '-' + c"
              style="height:74px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:800;"
              :style="{ background: val ? 'rgba(245,158,11,' + Math.min(0.95, 0.25 + Math.log2(val)*0.08) + ')' : 'rgba(255,255,255,0.08)' }"
            >{{ val || '' }}</div>
          </template>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="apple-btn secondary" @click="move2048('left')">◀</button>
          <button class="apple-btn secondary" @click="move2048('up')">▲</button>
          <button class="apple-btn secondary" @click="move2048('down')">▼</button>
          <button class="apple-btn secondary" @click="move2048('right')">▶</button>
        </div>
      </template>
    </div>
  `
};
