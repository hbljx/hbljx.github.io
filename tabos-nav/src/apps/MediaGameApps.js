/**
 * Built-in Media Apps:
 * CalculatorApp, RecorderApp, CameraApp, PhotosApp
 */
import { ref, toRef, computed, onMounted, onBeforeUnmount } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { activeWindow, state, notify } from '../store/state.js';
import { MacDialog } from '../components/Dialogs.js';
import { saveClip, makeWav } from '../store/audio-clips.js';
import { convert, units } from '../data/calculate.js';
import { copyText } from '../components/SearchActions.js';
import { storePut } from '../store/db.js';

export const CalculatorApp = {
  components: { MacSymbol },
  setup() {
    const display = toRef(state, 'calculatorDisplay');
    const expr = ref('');
    const mode=ref('计算'), unit=ref('长度'), amount=ref('1'), from=ref('米'), to=ref('千米');
    const history=computed(()=>state.settings.calcHistory || []);
    const result=computed(()=>convert(amount.value,unit.value,from.value,to.value));
    function changeUnit(name){
      unit.value=name;
      [from.value,to.value]=Object.keys(units[name]);
    }
    const pressedKey = ref('');
    const operations = {
      '+': (a, b) => a + b, '−': (a, b) => a - b,
      '×': (a, b) => a * b, '÷': (a, b) => a / b
    };
    let left = 0;
    let operator = '';
    let resetNext = true;

    function showResult(value) {
      display.value = Number.isFinite(value) ? String(Number(value.toPrecision(15))) : '错误';
      resetNext = true;
    }

    function press(key) {
      if (key === 'AC' || display.value === '错误') {
        display.value = '0';
        expr.value = '';
        operator = '';
        resetNext = true;
        if (key === 'AC') return;
      }
      if (key === '⌫') {
        if (resetNext) return;
        display.value = display.value.length > 1 ? display.value.slice(0, -1) : '0';
        return;
      }
      if (key === '%') {
        if (!operator) expr.value = '';
        showResult(Number(display.value) / 100);
        if (operator) resetNext = false;
        return;
      }
      if (key === '=' || Object.hasOwn(operations, key)) {
        if (operator && (!resetNext || key === '=')) {
          expr.value += display.value + ' =';
          showResult(operations[operator](left, Number(display.value)));
          if (display.value!=='错误') state.settings.calcHistory=[{expr:expr.value,value:display.value},...history.value].slice(0,50);
          operator = '';
        }
        if (key === '=' || display.value === '错误') return;
        left = Number(display.value);
        operator = key;
        expr.value = `${display.value} ${key} `;
        resetNext = true;
        return;
      }
      if (resetNext) {
        if (!operator) expr.value = '';
        display.value = '0';
        resetNext = false;
      }
      if (key === '.' && display.value.includes('.')) return;
      const next = (display.value + key).replace(/^0+(?=\d)/, '');
      if (next.replace('.', '').length <= 15) display.value = next;
    }

    const keys = [
      'AC', '%', '⌫', '÷',
      '7', '8', '9', '×',
      '4', '5', '6', '−',
      '1', '2', '3', '+',
      '00', '0', '.', '='
    ];

    const shortcuts = {
      '*': '×', '/': '÷', '-': '−', ',': '.', Enter: '=',
      Backspace: '⌫', Escape: 'AC', Delete: 'AC', Clear: 'AC'
    };
    let releaseTimer;
    function onKeydown(event) {
      if (mode.value!=='计算' || activeWindow.value?.appId !== 'calculator' || event.defaultPrevented || event.isComposing || event.keyCode === 229 ||
          event.altKey || event.metaKey || event.ctrlKey || state.isScreenLocked || state.activeTopMenu ||
          state.showControlCenter || state.contextMenu.visible || state.islandMode !== 'collapsed' ||
          document.querySelector('dialog[open]')) return;
      // The window receives focus on launch. Only its keypad should override native keys.
      const target = event.target;
      if (target !== document.body && !target.matches?.('.app-window[data-app="calculator"]') &&
          !target.closest?.('.calculator-app')) return;
      if (target.isContentEditable || target.matches?.('input, textarea, select')) return;
      const key = /^Numpad\d$/.test(event.code) ? event.code.slice(-1)
        : event.code === 'NumpadDecimal' ? '.' : shortcuts[event.key] || event.key;
      if (!keys.includes(key)) return;
      event.preventDefault();
      press(key);
      pressedKey.value = key;
      clearTimeout(releaseTimer);
      releaseTimer = setTimeout(() => { pressedKey.value = ''; }, 120);
    }
    // Handle division before the desktop's window-level "/" search shortcut.
    onMounted(() => document.addEventListener('keydown', onKeydown));
    onBeforeUnmount(() => {
      document.removeEventListener('keydown', onKeydown);
      clearTimeout(releaseTimer);
    });

    return { display, expr, keys, press, pressedKey, state, mode, history, unit, units, from, to, amount, result, changeUnit, copyText };
  },
  template: `
    <div class="calculator-app">
      <div class="pill-tabs li-calc-tabs"><button v-for="key in ['计算','历史','换算']" :key="key" :class="{active:key===mode}" :aria-pressed="key===mode" @click="mode=key">{{key}}</button></div>
      <div v-if="mode==='历史'" class="li-calc-pane">
        <p v-if="!history.length" class="li-hint">完成计算后，结果会保留在这里。</p>
        <button v-else class="text-action" @click="state.settings.calcHistory=[]">清空历史</button>
        <div class="li-row" v-for="(record,i) in history" :key="i">
          <button class="li-site-name" @click="press('AC');display=record.value;expr=record.expr;mode='计算'"><small>{{record.expr}}</small>{{record.value}}</button>
          <button class="text-action" @click="copyText(record.value)">复制</button>
        </div>
      </div>
      <div v-else-if="mode==='换算'" class="li-calc-pane">
        <select class="apple-input" aria-label="换算类型" :value="unit" @change="changeUnit($event.target.value)"><option v-for="(_,u) in units">{{u}}</option></select>
        <div class="li-row"><input v-model="amount" type="number" class="apple-input" aria-label="换算数值"/><select aria-label="原单位" class="apple-input" v-model="from"><option v-for="(_,u) in units[unit]">{{u}}</option></select></div>
        <button class="text-action" @click="changeUnit(unit);">恢复默认单位</button>
        <div class="li-row"><strong>{{result}}</strong><select class="apple-input" aria-label="目标单位" v-model="to"><option v-for="(_,u) in units[unit]">{{u}}</option></select></div>
        <button class="apple-btn" @click="copyText(result+' '+to)">复制结果</button>
      </div>
      <template v-else>
      <div class="calculator-readout">
        <button class="text-action" @click="copyText(display)">复制</button>
        <div :title="expr">{{ expr }}</div>
        <output :title="display" :style="{ '--digits': display.length }">{{ display }}</output>
      </div>
      <div class="calculator-keys">
        <button v-for="k in keys" :key="k" @click="press(k)"
          :aria-label="k === 'AC' ? '全部清除' : k === '⌫' ? '退格' : k"
          :class="{ operator: ['÷','×','−','+','='].includes(k), utility: ['AC','%','⌫'].includes(k), 'is-pressed': pressedKey === k }">
          <MacSymbol v-if="k === '⌫'" name="backspace" :size="24" />
          <template v-else>{{ k }}</template>
        </button>
      </div>
      </template>
    </div>
  `
};

const RecordingPlayer = {
  components: { MacSymbol },
  props: { src: String, title: String, clip: Object },
  setup(props) {
    const start=ref(0), end=ref(''), busy=ref(false);
    const filename=computed(()=>props.title+(/wav/.test(props.clip.blob?.type)?'.wav':/mp4/.test(props.clip.blob?.type)?'.m4a':/ogg/.test(props.clip.blob?.type)?'.ogg':'.webm'));
    async function trim(){
      busy.value=true;
      let ctx;
      try {
        ctx=new AudioContext();
        const audio=await ctx.decodeAudioData(await props.clip.blob.arrayBuffer());
        const to=end.value==='' ? audio.duration : Math.min(audio.duration,Number(end.value));
        const from=Math.max(0,Number(start.value));
        const blob=makeWav(audio,from,to);
        const clip={id:'rec-'+Date.now(),title:props.title+' · 副本',date:new Date().toLocaleString('zh-CN'),duration:(to-from).toFixed(1)+' 秒'};
        await saveClip(clip,blob);
        state.recordings.unshift({...clip,blob,audioUrl:URL.createObjectURL(blob)});
        notify('已保存裁剪副本','原录音已保留');
      } catch { notify('无法裁剪','请检查音频格式、起止时间与存储空间','warn'); }
      finally { busy.value=false;ctx?.close(); }
    }
    const player = ref(null);
    const playing = ref(false);
    const showOptions = ref(false);
    const speed = ref(1);
    const volume = ref(1);
    const position = ref(0);
    const duration = ref(0);
    function sync() {
      const audio = player.value;
      playing.value = !audio.paused;
      position.value = audio.currentTime;
      duration.value = Number.isFinite(audio.duration) ? audio.duration : 0;
    }
    async function toggle() {
      if (playing.value) player.value.pause();
      else {
        try { await player.value.play(); }
        catch { notify('无法播放此录音'); }
      }
    }
    return { player, playing, position, duration, sync, toggle, showOptions, speed, volume, start,end,busy,trim,filename };
  },
  template: `
    <div class="media-progress recording-player">
      <audio ref="player" :src="src" :volume="volume" :playbackRate="speed" @play="sync" @pause="sync" @durationchange="sync" @timeupdate="sync"></audio>
      <button class="icon-btn" :aria-label="playing ? '暂停录音回放' : '播放录音'" @click="toggle">
        <MacSymbol :name="playing ? 'pause' : 'play'" />
      </button>
      <input type="range" v-slider aria-label="录音回放进度" min="0" step="0.1" :max="duration || 1"
        :disabled="!duration" :value="position" @input="player.currentTime = $event.target.valueAsNumber" />
      <span>{{ Math.floor(position / 60) }}:{{ String(Math.floor(position % 60)).padStart(2, '0') }}</span>
      <button class="icon-btn" title="回放选项" :aria-expanded="showOptions" @click="showOptions = !showOptions">
        <MacSymbol name="options" />
      </button>
      <a class="icon-btn" :href="src" :download="filename" title="下载录音" aria-label="下载录音"><MacSymbol name="download" /></a>
    </div>
    <div v-if="showOptions" class="recording-options">
      <div class="li-row" v-if="clip.blob"><input type="number" min="0" step=".1" v-model="start" class="apple-input" aria-label="开始秒数" placeholder="开始秒数"/><span>至</span><input type="number" min="0" step=".1" v-model="end" class="apple-input" aria-label="结束秒数" placeholder="结尾（秒）"/><button class="apple-btn secondary" @click="trim" :disabled="busy">{{busy?'处理中…':'裁剪副本'}}</button></div>
      <label class="media-progress">音量<input type="range" v-slider min="0" max="1" step="0.01" v-model.number="volume" /></label>
      <div class="pill-tabs" role="group" aria-label="回放速度">
        <button v-for="n in [0.5, 1, 1.5, 2]" :key="n" :class="{ active: speed === n }" :aria-pressed="speed === n" @click="speed = n">{{ n }}×</button>
      </div>
    </div>
  `
};

export const RecorderApp = {
  components: { RecordingPlayer },
  setup() {
    const recTab = ref('all');
    const recording = ref(false);
    const requesting = ref(false);
    const simulated = ref(false);
    const secCount = ref(0);
    let mediaRecorder = null;
    let closed = false;
    let timer = null;

    async function toggleRecord() {
      if (requesting.value) return;
      if (recording.value) {
        recording.value = false;
        clearInterval(timer);
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
          mediaRecorder.stop();
        } else if (simulated.value) {
          saveSimulatedClip();
        }
        return;
      }

      secCount.value = 0;
      requesting.value = true;
      simulated.value = false;
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (closed) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        const chunks = [];
        mediaRecorder = new MediaRecorder(stream);
        mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
        mediaRecorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          if (!chunks.length) return;
          const blob = new Blob(chunks, { type: chunks[0].type });
          const url = URL.createObjectURL(blob);
          const item = {
            id: 'rec-' + Date.now(),
            title: `新录音 ${state.recordings.length + 1}`,
            duration: `${secCount.value} 秒`,
            date: new Date().toLocaleString('zh-CN'),
            blob, audioUrl: url
          };
          state.recordings.unshift(item);
          try {await saveClip(item,blob);notify('录音已保存', item.title);}
          catch { notify('本机空间不足','请在关闭页面前下载录音','warn'); }
        };
        mediaRecorder.start();
      } catch {
        stream?.getTracks().forEach((track) => track.stop());
        mediaRecorder = null;
        simulated.value = true;
      } finally {
        requesting.value = false;
      }
      if (closed) return;
      recording.value = true;
      timer = setInterval(() => secCount.value++, 1000);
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
      closed = true;
      if (timer) clearInterval(timer);
      if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
    });

    async function rename(clip,input) {
      const title=input.value.trim();
      if (!title) {input.value=clip.title;return;}
      try { await saveClip({...clip,title},clip.blob);clip.title=title; }
      catch { input.value=clip.title;notify('重命名失败','','warn'); }
    }
    const clips = computed(() => state.recordings.filter(
      clip => recTab.value === 'all' || (clip.type || 'normal') === recTab.value
    ));
    return { clips, rename, recTab, recording, requesting, simulated, secCount, toggleRecord };
  },
  template: `
    <div class="recorder-app">
      <div>
        <div class="pill-tabs" role="group" aria-label="录音类型">
          <button :class="{ active: recTab === 'all' }" :aria-pressed="recTab === 'all'" @click="recTab = 'all'">全部录音</button>
          <button :class="{ active: recTab === 'call' }" :aria-pressed="recTab === 'call'" @click="recTab = 'call'">通话录音</button>
          <button :class="{ active: recTab === 'normal' }" :aria-pressed="recTab === 'normal'" @click="recTab = 'normal'">普通录音</button>
        </div>

        <div class="glass-panel-card" style="text-align:center;padding:24px 16px;">
          <div style="font-size:36px;font-weight:300;font-variant-numeric:tabular-nums;margin-bottom:10px;">
            {{ String(Math.floor(secCount / 60)).padStart(2, '0') }}:{{ String(secCount % 60).padStart(2, '0') }}
          </div>
          <div style="height:42px;display:flex;align-items:center;justify-content:center;gap:4px;">
            <span
              v-for="n in 18"
              :key="n"
              style="width:3px;border-radius:3px;background:var(--accent-red);transition:height 0.18s;"
              :style="{ height: recording ? (10 + ((n * 17 + secCount * 13) % 30)) + 'px' : '6px' }"
            ></span>
          </div>
          <div role="status" class="recorder-status">
            {{ requesting ? '正在请求麦克风权限…' : recording ? (simulated ? '麦克风不可用，仅记录时长' : '正在录音') : '' }}
          </div>
        </div>

        <div>
          <div v-if="!clips.length && !recording && !requesting" class="media-empty">
            {{ recTab === 'call' ? '暂无通话录音' : '点击下方红色按钮开始录制语音备忘录' }}
          </div>
          <div v-for="r in clips" :key="r.id" class="glass-panel-card" style="padding:10px 14px;">
            <div style="display:flex;justify-content:space-between;font-weight:600;">
              <input class="li-clip-title" aria-label="录音名称" :value="r.title" @change="rename(r,$event.target)" @keydown.enter="$event.target.blur()"/><span style="font-size:12px;color:var(--text-secondary);">{{ r.duration }}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">{{ r.date }}</div>
            <RecordingPlayer v-if="r.audioUrl" :src="r.audioUrl" :title="r.title" :clip="r" /><small class="li-hint" v-else>仅有时间记录，未保存音频。</small>
          </div>
        </div>
      </div>

      <div class="recorder-actions">
        <button class="media-shutter record" :aria-pressed="recording" :disabled="requesting"
          :aria-label="recording ? '停止录音' : '开始录音'" :title="recording ? '停止录音' : '开始录音'"
          @click="toggleRecord"></button>
      </div>
    </div>
  `
};

export const CameraApp = {
  components: { MacSymbol },
  setup() {
    const videoRef = ref(null);
    const zoom = ref(1);
    const hasWebcam = ref(false);
    const flash = ref(false);
    let stream = null;

    onMounted(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (!videoRef.value) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        videoRef.value.srcObject = stream;
        hasWebcam.value = true;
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
        const video = videoRef.value;
        const ratio = Math.min(video.videoWidth / 640, video.videoHeight / 480) / zoom.value;
        const width = 640 * ratio;
        const height = 480 * ratio;
        ctx.drawImage(video, (video.videoWidth - width) / 2, (video.videoHeight - height) / 2, width, height, 0, 0, 640, 480);
      } else {
        const g = ctx.createLinearGradient(0, 0, 640, 480);
        g.addColorStop(0, '#1d4ed8');
        g.addColorStop(0.5, '#ec4899');
        g.addColorStop(1, '#f59e0b');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 640, 480);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText(`Li+ 艺术快门 · ${new Date().toLocaleTimeString('zh-CN')}`, 68, 250);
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
    <div class="camera-app">
      <div v-if="flash" style="position:absolute;inset:0;background:#fff;z-index:20;"></div>

      <div class="camera-viewfinder">
        <video
          ref="videoRef"
          autoplay
          playsinline
          muted
          v-show="hasWebcam"
          style="width:100%;height:100%;object-fit:cover;transition:transform 0.25s;"
          :style="{ transform: 'scale(' + zoom + ') scaleX(-1)' }"
        ></video>
        <div v-if="!hasWebcam" class="media-empty">
          <MacSymbol name="camera" :size="44" />
          <div style="font-weight:600;">数字艺术取景框已就绪</div>
          <div style="font-size:12px;opacity:0.7;margin-top:4px;">点击下方快门即可生成纪念卡片并存入「图片」</div>
        </div>

        <div v-if="hasWebcam" class="camera-zoom" role="group" aria-label="变焦">
          <button v-for="z in [1, 2, 3]" :key="z" @click="zoom = z" :aria-pressed="zoom === z">{{ z }}×</button>
        </div>
      </div>
      <div class="camera-actions">
        <button class="media-shutter" aria-label="拍照" title="拍照" @click="takePhoto"></button>
      </div>
    </div>
  `
};

export const PhotosApp = {
  components: { MacSymbol, MacDialog },
  setup() {
    const album = ref('all');
    const previewPhoto = ref(null);
    const albums=computed(()=>[...new Set(state.photos.map(p=>p.album))].filter(n=>n&&!['收藏','相机胶卷'].includes(n)));
    const slide=ref(false);
    let slideTimer;
    function next(step) {
      const list=visiblePhotos.value;
      previewPhoto.value=list[(list.indexOf(previewPhoto.value)+step+list.length)%list.length];
    }
    function setSlide(enabled){
      clearInterval(slideTimer);
      slide.value=enabled;
      if (enabled) slideTimer=setInterval(()=>{if(!document.hidden && activeWindow.value?.appId==='photos')next(1)},3500);
    }
    onBeforeUnmount(()=>clearInterval(slideTimer));
    async function updatePhoto(change) {
      const p=previewPhoto.value;
      const edit={...p,...change};
      if (await storePut('photos',edit)) Object.assign(p,change);
      else notify('照片更新失败','请检查可用空间。','warn');
      if (!visiblePhotos.value.includes(p)) setSlide(false);
    }
    const albumDraft=ref(null);
    function changeAlbum(){
      setSlide(false);
      albumDraft.value=previewPhoto.value.album==='收藏'?'相机胶卷':previewPhoto.value.album;
    }
    async function movePhoto(){
      const text=albumDraft.value?.trim();
      if(!text || ['all','收藏'].includes(text)) return;
      await updatePhoto({album:text,favorite:favorite(previewPhoto.value)});
      albumDraft.value=null;
    }
    function favorite(p) {return p.favorite ?? p.album==='收藏';}

    function onUploadImages(e) {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      setSlide(false);
      album.value = 'all';
      previewPhoto.value = null;
      e.target.value = '';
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

    function useLocalPreview(ph) {
      if (ph.fallbackUrl) ph.url = ph.fallbackUrl;
    }

    function setAsWallpaper(ph) {
      state.settings.dayNight=false;
      state.settings.customWallpaperUrl = ph.url;
      notify('壁纸已更新', `已将「${ph.title}」设为桌面壁纸`);
    }

    const visiblePhotos = computed(() => state.photos.filter(p => album.value==='收藏' ? favorite(p) : album.value === 'all' || p.album === album.value));
    function selectAlbum(value) {
      setSlide(false);
      album.value = value;
      previewPhoto.value = null;
    }
    return { state, album, albums, slide, next, favorite, setSlide, changeAlbum, albumDraft, movePhoto, updatePhoto, previewPhoto, useLocalPreview, visiblePhotos, selectAlbum, onUploadImages, setAsWallpaper };
  },
  template: `
    <div class="app-split-layout photos-app">
      <aside class="app-sidebar">
        <div class="sidebar-group-title">图库</div>
        <button class="sidebar-nav-btn" :class="{ active: album === 'all' }" :aria-current="album === 'all'" @click="selectAlbum('all')">
          <MacSymbol name="photos" /> 所有照片 ({{ state.photos.length }})
        </button>
        <button class="sidebar-nav-btn" :class="{ active: album === '相机胶卷' }" :aria-current="album === '相机胶卷'" @click="selectAlbum('相机胶卷')">
          <MacSymbol name="camera" /> 相机胶卷
        </button>
        <button class="sidebar-nav-btn" :class="{ active: album === '收藏' }" :aria-current="album === '收藏'" @click="selectAlbum('收藏')">
          <MacSymbol name="heart" /> 精选收藏
        </button>
        <button v-for="a in albums" :key="a" class="sidebar-nav-btn" :class="{active:album===a}" @click="selectAlbum(a)"><MacSymbol name="folder"/>{{a}}</button>
        <button class="apple-btn media-import" @click="$refs.photoPicker.click()">
          <MacSymbol name="plus" /> 导入本地图片
        </button>
        <input hidden ref="photoPicker" type="file" accept="image/*" multiple @change="onUploadImages" />
      </aside>

      <main class="app-main-pane">
        <div v-if="previewPhoto" class="photo-preview">
          <div class="photo-toolbar">
            <button class="icon-btn" aria-label="返回网格" title="返回网格" @click="setSlide(false);previewPhoto = null"><MacSymbol name="back" /></button>
            <span class="media-title" :title="previewPhoto.title">{{ previewPhoto.title }}</span>
            <button class="apple-btn" @click="setAsWallpaper(previewPhoto)">设为桌面壁纸</button>
          </div>
          <div class="li-row li-photo-controls">
            <button class="text-action" :aria-pressed="favorite(previewPhoto)" @click="updatePhoto({favorite:!favorite(previewPhoto)})">{{favorite(previewPhoto)?'取消收藏':'收藏'}}</button>
            <button class="text-action" @click="changeAlbum">移至相簿…</button>
            <button class="text-action" :disabled="visiblePhotos.length<2" @click="next(-1)">上一张</button>
            <button class="text-action" :disabled="visiblePhotos.length<2" @click="setSlide(!slide)">{{slide?'暂停':'幻灯片'}}</button>
            <button class="text-action" :disabled="visiblePhotos.length<2" @click="next(1)">下一张</button>
          </div>
          <img :src="previewPhoto.url" :alt="previewPhoto.title" @error="useLocalPreview(previewPhoto)" />
        </div>
        <div v-else-if="visiblePhotos.length" class="photo-grid">
          <button v-for="ph in visiblePhotos" :key="ph.id" @click="previewPhoto = ph" :title="ph.title">
            <img :src="ph.url" loading="lazy" alt="" @error="useLocalPreview(ph)" />
            <span class="media-title">{{ ph.title }}</span>
          </button>
        </div>
        <div v-else class="media-empty">
          <MacSymbol name="photos" :size="40" />
          <div>此相簿中没有照片</div>
        </div>
        <MacDialog v-if="albumDraft!==null" title="移至相簿" @dismiss="albumDraft=null">
          <form @submit.prevent="movePhoto">
            <input class="apple-input li-album-name" autofocus maxlength="48" placeholder="新相簿名称" aria-label="相簿名称" v-model.trim="albumDraft"/>
            <div class="li-album-list"><button type="button" class="sidebar-nav-btn" v-for="name in ['相机胶卷',...albums]" :key="name" @click="albumDraft=name"><MacSymbol name="folder" :size="18"/>{{name}}<MacSymbol v-if="name===albumDraft" name="check" :size="16"/></button></div>
            <div class="dialog-actions">
              <button type="button" class="apple-btn secondary" @click="albumDraft=null">取消</button>
              <button class="apple-btn" :disabled="!albumDraft || ['all','收藏'].includes(albumDraft)">移动</button>
            </div>
          </form>
        </MacDialog>
      </main>
    </div>
  `
};
