import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from '../../vendor/vue.esm-browser.prod.js';
import {
  state,
  APP_META,
  currentWeather,
  weatherSummary,
  openApp,
  openSyncModal,
  currentTrack,
  prevTrack,
  nextTrack,
  togglePlayMusic,
  isAutoApiWallpaper,
  refreshAutoWallpaper,
  notify
} from '../store/state.js';
import { PRESET_WALLPAPERS } from '../data/defaults.js';
import { calculate } from '../data/calculate.js';
import { saveTodo } from '../store/daily.js';
import { dateKey } from '../store/schedule.js';
import { copyText } from './SearchActions.js';
import { MacSymbol } from './MacSymbol.js';

const APP_KEYWORDS = [
  { appId: 'calendar', icon: 'calendar', tone: 'coral', names: ['日历', '日程', 'calendar'], desc: '日历、节假日与待办事项' },
  { appId: 'notes', icon: 'notes', tone: 'amber', names: ['备忘录', '笔记', '便签', 'notes'], desc: '记录灵感、文档与清单' },
  { appId: 'music', icon: 'music', tone: 'pink', names: ['音乐播放器', '唱片机', '歌单', 'music'], desc: '播放列表、在线找歌与桌面歌词' },
  { appId: 'weather', icon: 'cloud', tone: 'cyan', names: ['天气预报', '气象', 'weather'], desc: '实时气温、空气质量与多日预报' },
  { appId: 'clock', icon: 'clock', tone: 'amber', names: ['时钟', '世界时钟', '闹钟', '秒表', '专注'], desc: '世界时钟、闹钟、秒表与番茄专注' },
  { appId: 'countdown', icon: 'flag', tone: 'violet', names: ['时间倒计时', '本周倒计时', '本月倒计时', '今年倒计时'], desc: '查看本周、本月与全年时间进度' },
  { appId: 'events', icon: 'flag', tone: 'pink', names: ['目标日', '纪念日', '事件倒计时'], desc: '管理重要日期与倒计时卡片' },
  { appId: 'stocks', icon: 'chart', tone: 'cyan', names: ['股市', '股票', '行情', '指数', '纳斯达克', '标普', '上证'], desc: '实时全球指数与分时行情走势' },
  { appId: 'calculator', icon: 'grid', tone: 'amber', names: ['计算器', '换算', '单位换算'], desc: '科学四则运算与常用单位换算' },
  { appId: 'wallpaper', icon: 'photos', tone: 'iris', names: ['壁纸中心', '挑选壁纸', '动态壁纸'], desc: '切换自动风景、人物或上传本地壁纸' },
  { appId: 'settings', icon: 'gear', tone: 'blue', names: ['设置', '系统设置', '偏好设置', '显示与亮度'], desc: '调整液态玻璃材质、主题与系统选项' },
  { appId: 'files', icon: 'folder', tone: 'blue', names: ['访达', '文件', '磁盘', 'finder'], desc: '管理本机文件与收藏目录' },
  { appId: 'mail', icon: 'mail', tone: 'blue', names: ['邮箱', '邮件', '收件箱', '写邮件', 'mail'], desc: '查看收件箱或撰写新邮件' },
  { appId: 'photos', icon: 'photos', tone: 'pink', names: ['照片', '图片', '相册', '图库'], desc: '浏览收藏壁纸与相机胶卷' },
  { appId: 'camera', icon: 'camera', tone: 'amber', names: ['相机', '拍照'], desc: '打开镜头预览与拍摄照片' },
  { appId: 'recorder', icon: 'sound', tone: 'coral', names: ['录音机', '录音'], desc: '录制与回放本地语音片段' },
  { appId: 'contacts', icon: 'person', tone: 'blue', names: ['联系人', '通讯录'], desc: '管理电话、邮箱与生日提醒' },
  { appId: 'phone', icon: 'phone', tone: 'cyan', names: ['电话', '拨号', '公益热线'], desc: '拨号键盘、收藏号码与公益热线' },
  { appId: 'maps', icon: 'location', tone: 'cyan', names: ['地图', '导航地图', '地点'], desc: '浏览城市地图与地点标记' },
  { appId: 'store', icon: 'bookmark', tone: 'blue', names: ['商店', '应用商店', '网址库'], desc: '探索精选网站与桌面应用' },
  { appId: 'ai', icon: 'sparkles', tone: 'iris', names: ['ai 助手', 'ai工作台', 'ai 工作台', '无限画布', '智能助手'], desc: '多模型对话、生图与无限画布协作' },
  { appId: 'taskmgr', icon: 'chip', tone: 'violet', names: ['任务管理器', '进程', '窗口管理'], desc: '查看并管理当前运行的应用窗口' }
];

const DESKTOP_PLACEHOLDERS = [
  '问问 Apple Intelligence，或输入快捷指令…',
  '试试“播放音乐”“计时 5 分钟”或“128×35”…',
  '输入“切换深色模式”“换一张壁纸”或“厦门天气”…'
];

const MOBILE_PLACEHOLDERS = [
  '问问 AI 助手，或输入指令…',
  '试试“播放音乐”或“计时 5 分钟”…',
  '试试“切换深色”或“128×35”…'
];

export const AppleIntelligencePanel = {
  components: { MacSymbol },
  emits: ['close', 'activity'],
  setup(_, { emit }) {
    const pillEl = ref(null);
    const inputEl = ref(null);
    const listEl = ref(null);
    const composing = ref(false);
    const focused = ref(false);
    const isWaking = ref(true);
    const isTyping = ref(false);
    const isBursting = ref(false);
    const isThinking = ref(false);
    const selectedIndex = ref(-1);
    const placeholderIdx = ref(0);
    const replyCard = ref(null);

    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    const assistantKey = mac ? '⇧⌘K' : 'Ctrl Shift K';

    let wakeTimer = null;
    let typingTimer = null;
    let burstTimer = null;
    let placeholderTimer = null;
    let closeTimer = null;
    let rafId = 0;
    let abortController = null;

    const query = computed({
      get: () => state.islandAssistantInput || '',
      set: val => { state.islandAssistantInput = val; }
    });
    const trimmed = computed(() => query.value.trim());

    const pendingTodos = computed(() => state.todos.filter(t => !t.done));

    const connectedChannel = computed(() => {
      const provider = state.settings.aiProvider;
      if (!provider) return null;
      const saved = state.settings.aiChannels?.[provider];
      const base = saved?.base;
      if (!base || !state.aiSessionKeys.has(base)) return null;
      return { provider, base, chat: saved.chat || '' };
    });

    const activePlaceholder = computed(() => {
      const pool = state.isMobile ? MOBILE_PLACEHOLDERS : DESKTOP_PLACEHOLDERS;
      return pool[placeholderIdx.value % pool.length];
    });

    function setReply(payload) {
      if (!payload) {
        replyCard.value = null;
        return;
      }
      state.islandAssistantReply = payload.text;
      replyCard.value = {
        id: Date.now(),
        icon: payload.icon || 'sparkles',
        tone: payload.tone || 'iris',
        title: payload.title || 'Apple Intelligence',
        text: payload.text,
        actionLabel: payload.actionLabel || '',
        onAction: payload.onAction || null,
        secondaryLabel: payload.secondaryLabel || '',
        onSecondary: payload.onSecondary || null
      };
    }

    // Initialize existing reply if present when reopening
    if (state.islandAssistantReply) {
      replyCard.value = {
        id: 0,
        icon: 'sparkles',
        tone: 'iris',
        title: '快捷助手',
        text: state.islandAssistantReply
      };
    }

    function triggerBurst() {
      isBursting.value = false;
      clearTimeout(burstTimer);
      requestAnimationFrame(() => {
        isBursting.value = true;
        emit('activity', true);
        burstTimer = setTimeout(() => {
          isBursting.value = false;
          if (!isThinking.value) emit('activity', false);
        }, 680);
      });
    }

    function launchAndCollapse(fn, replyText) {
      state.islandAssistantReply = replyText;
      state.islandAssistantInput = '';
      triggerBurst();
      clearTimeout(closeTimer);
      if (state.isMobile || state.settings.reduceMotion || state.appearance.reducedMotion) {
        fn();
        emit('close');
      } else {
        fn();
        closeTimer = setTimeout(() => emit('close'), 150);
      }
    }

    // Contextual idle suggestion pills
    const quickChips = computed(() => [
      {
        id: 'chip-music',
        icon: state.music.playing ? 'pause' : 'play',
        tone: 'pink',
        label: state.music.playing ? '暂停音乐' : '播放音乐',
        cmd: state.music.playing ? '暂停音乐' : '播放音乐'
      },
      {
        id: 'chip-timer',
        icon: 'clock',
        tone: 'amber',
        label: state.timer.running ? '结束计时' : '计时 5 分钟',
        cmd: state.timer.running ? '结束计时' : '计时 5 分钟'
      },
      {
        id: 'chip-wallpaper',
        icon: 'refresh',
        tone: 'cyan',
        label: '换一张壁纸',
        cmd: '换一张壁纸'
      },
      {
        id: 'chip-theme',
        icon: state.appearance?.dark ? 'sun' : 'night',
        tone: 'violet',
        label: state.appearance?.dark ? '切换浅色模式' : '切换深色模式',
        cmd: state.appearance?.dark ? '切换浅色模式' : '切换深色模式'
      },
      {
        id: 'chip-weather',
        icon: 'cloud',
        tone: 'blue',
        label: `${currentWeather.value.city}天气`,
        cmd: '查看天气'
      },
      {
        id: 'chip-calendar',
        icon: 'calendar',
        tone: 'coral',
        label: pendingTodos.value.length ? `待办 (${pendingTodos.value.length})` : '打开日历',
        cmd: '打开日历'
      },
      {
        id: 'chip-studio',
        icon: 'sparkles',
        tone: 'iris',
        label: 'AI 工作台',
        cmd: '打开 AI 助手'
      }
    ]);

    // Real-time intent recognition while typing
    const liveIntents = computed(() => {
      const q = trimmed.value;
      if (!q) return [];
      const lower = q.toLowerCase();
      const list = [];

      // 1. Live math calculation
      const formula = q.replace(/^(计算|算一下|等于多少)\s*/, '').replace(/[=＝?？]+$/, '').trim();
      if ((q.startsWith('计算') || q.startsWith('算') || /[+\-*/×÷()]/.test(formula)) && /\d/.test(formula)) {
        const result = calculate(formula);
        if (result !== null) {
          list.push({
            id: 'intent-calc',
            icon: 'code',
            tone: 'amber',
            title: `${formula} = ${result}`,
            subtitle: '数学计算 · 回车显示并可复制结果',
            complete: `${formula}`,
            badge: '计算',
            run: () => {
              query.value = '';
              triggerBurst();
              setReply({
                icon: 'code',
                tone: 'amber',
                title: '即时计算',
                text: `${formula} = ${result}`,
                actionLabel: '复制结果',
                onAction: () => copyText(result),
                secondaryLabel: '打开计算器',
                onSecondary: () => launchAndCollapse(() => openApp('calculator'), '已打开计算器。')
              });
            }
          });
        }
      }

      // 2. Timer commands
      if (state.timer.running && /(停止|取消|结束|关闭).*(计时|倒计时)|^(停止计时|结束计时)$/.test(q)) {
        list.push({
          id: 'intent-timer-stop',
          icon: 'clock',
          tone: 'amber',
          title: '结束当前倒计时',
          subtitle: '停止顶部灵动岛计时器',
          complete: '结束计时',
          badge: '计时器',
          run: () => {
            state.timer.running = false;
            state.timer.remainSec = 0;
            query.value = '';
            triggerBurst();
            setReply({ icon: 'clock', tone: 'amber', title: '计时已结束', text: '已停止当前倒计时。' });
          }
        });
      }
      const timerMatch = /(?:计时|倒计时|定时)?\s*(\d+)\s*(秒|分钟|分|小时)?/.exec(q);
      if (timerMatch && (/计时|定时|秒|分|小时/.test(q) || /^\d+$/.test(q))) {
        const raw = Number(timerMatch[1]);
        const unit = timerMatch[2] || '分钟';
        const sec = unit === '秒' ? raw : unit === '小时' ? raw * 3600 : raw * 60;
        if (sec >= 5 && sec <= 240 * 60) {
          const labelUnit = unit === '分' ? '分钟' : unit;
          list.push({
            id: 'intent-timer-start',
            icon: 'clock',
            tone: 'amber',
            title: `启动 ${raw} ${labelUnit}倒计时`,
            subtitle: '在顶部灵动岛实时显示剩余时间',
            complete: `计时 ${raw} ${labelUnit}`,
            badge: '灵动岛',
            run: () => {
              state.timer.totalSec = sec;
              state.timer.remainSec = sec;
              state.timer.running = true;
              launchAndCollapse(() => {}, `已开始 ${raw} ${labelUnit}倒计时。`);
            }
          });
        }
      } else if (/^(计时|计时器|倒计时|定时)$/.test(q)) {
        for (const mins of [5, 10]) {
          list.push({
            id: 'intent-timer-preset-' + mins,
            icon: 'clock',
            tone: 'amber',
            title: `启动 ${mins} 分钟倒计时`,
            subtitle: '在顶部灵动岛实时显示 · Tab 补全后可改时长',
            complete: `${q} ${mins} 分钟`,
            badge: '灵动岛',
            run: () => {
              state.timer.totalSec = mins * 60;
              state.timer.remainSec = mins * 60;
              state.timer.running = true;
              launchAndCollapse(() => {}, `已开始 ${mins} 分钟倒计时。`);
            }
          });
        }
      }

      // 3. Todo creation ("待办 买咖啡" / "新建待办 提交周报" / "提醒我 下午开会")
      const todoMatch = /^(?:新建待办|添加待办|待办|提醒我)[:：\s]+(.+)$/.exec(q);
      if (todoMatch && todoMatch[1].trim()) {
        const todoTitle = todoMatch[1].trim();
        list.push({
          id: 'intent-todo-add',
          icon: 'check',
          tone: 'cyan',
          title: `新建待办：“${todoTitle}”`,
          subtitle: '添加到今日日历待办清单',
          complete: `新建待办 ${todoTitle}`,
          badge: '待办',
          run: async () => {
            query.value = '';
            triggerBurst();
            const ok = await saveTodo({
              title: todoTitle,
              date: dateKey(state.now),
              time: '',
              remind: false,
              advance: 15,
              repeat: 'none',
              category: '日常'
            });
            setReply({
              icon: 'check',
              tone: 'cyan',
              title: ok ? '已添加待办事项' : '添加未完成',
              text: ok ? `已将「${todoTitle}」加入今日待办。` : '未能保存待办事项，请稍后重试。',
              actionLabel: '查看日历',
              onAction: () => launchAndCollapse(() => openApp('calendar'), '已打开日历与待办中心。')
            });
          }
        });
      }

      // 4. Music transport controls
      if (/播放|放歌|听歌|音乐/.test(q) && !/暂停|停止|打开/.test(q)) {
        const tr = currentTrack();
        list.push({
          id: 'intent-music-play',
          icon: 'play',
          tone: 'pink',
          title: tr ? `播放《${tr.title}》` : '播放唱片机音乐',
          subtitle: tr?.artist ? `${tr.artist} · 音乐控制` : '启动桌面音乐播放',
          complete: '播放音乐',
          badge: '音乐',
          run: () => executeMusicPlay()
        });
      }
      if (/暂停|停止播放|关音乐/.test(q)) {
        list.push({
          id: 'intent-music-pause',
          icon: 'pause',
          tone: 'pink',
          title: '暂停音乐播放',
          subtitle: '保持当前播放进度',
          complete: '暂停音乐',
          badge: '音乐',
          run: () => executeMusicPause()
        });
      }
      if (/下一首|切歌|换首歌/.test(q)) {
        list.push({
          id: 'intent-music-next',
          icon: 'next',
          tone: 'pink',
          title: '切换到下一首歌',
          subtitle: '播放队列中的下一曲目',
          complete: '下一首歌',
          badge: '音乐',
          run: () => {
            nextTrack();
            query.value = '';
            triggerBurst();
            const tr = currentTrack();
            setReply({
              icon: 'music',
              tone: 'pink',
              title: '已切换曲目',
              text: tr ? `正在播放《${tr.title}》${tr.artist ? ' · ' + tr.artist : ''}` : '已切至下一首。',
              actionLabel: '打开音乐',
              onAction: () => launchAndCollapse(() => openApp('music'), '已打开音乐播放器。')
            });
          }
        });
      }
      if (/上一首/.test(q)) {
        list.push({
          id: 'intent-music-prev',
          icon: 'previous',
          tone: 'pink',
          title: '返回上一首歌',
          subtitle: '播放上一曲目',
          complete: '上一首歌',
          badge: '音乐',
          run: () => {
            prevTrack();
            query.value = '';
            triggerBurst();
            const tr = currentTrack();
            setReply({
              icon: 'music',
              tone: 'pink',
              title: '已切换曲目',
              text: tr ? `正在播放《${tr.title}》${tr.artist ? ' · ' + tr.artist : ''}` : '已切至上一首。'
            });
          }
        });
      }

      // 5. Theme / Eye-care / Wallpaper / Lock
      if (/浅色|亮色|日间|白天模式/.test(q)) {
        list.push({
          id: 'intent-theme-light',
          icon: 'sun',
          tone: 'amber',
          title: '切换为浅色液态玻璃外观',
          subtitle: '明亮通透的浅色系统主题',
          complete: '切换浅色模式',
          badge: '外观',
          run: () => {
            state.settings.theme = 'light';
            query.value = '';
            triggerBurst();
            setReply({ icon: 'sun', tone: 'amber', title: '外观已更新', text: '已切换为浅色液态玻璃外观。' });
          }
        });
      }
      if (/深色|暗色|夜间|黑夜模式|暗黑/.test(q)) {
        list.push({
          id: 'intent-theme-dark',
          icon: 'night',
          tone: 'violet',
          title: '切换为深色液态玻璃外观',
          subtitle: '深邃高对比的暗色系统主题',
          complete: '切换深色模式',
          badge: '外观',
          run: () => {
            state.settings.theme = 'dark';
            query.value = '';
            triggerBurst();
            setReply({ icon: 'night', tone: 'violet', title: '外观已更新', text: '已切换为深色液态玻璃外观。' });
          }
        });
      }
      if (/夜览|护眼|暖光/.test(q)) {
        const nextVal = /关闭|取消/.test(q) ? false : /开启|打开/.test(q) ? true : !state.settings.eyeCare;
        list.push({
          id: 'intent-eyecare',
          icon: 'eye',
          tone: 'amber',
          title: `${nextVal ? '开启' : '关闭'}夜览护眼模式`,
          subtitle: nextVal ? '降低蓝光，切换柔和暖光色温' : '恢复标准屏幕色温',
          complete: `${nextVal ? '开启' : '关闭'}夜览模式`,
          badge: '显示',
          run: () => {
            state.settings.eyeCare = nextVal;
            query.value = '';
            triggerBurst();
            setReply({
              icon: 'eye',
              tone: 'amber',
              title: nextVal ? '夜览已开启' : '夜览已关闭',
              text: nextVal ? '已开启暖光护眼滤镜。' : '已恢复标准显示色温。'
            });
          }
        });
      }
      if (/壁纸|换一张|背景/.test(q)) {
        if (!/怎么|如何|帮助/.test(q)) {
          list.push({
            id: 'intent-wallpaper-next',
            icon: 'refresh',
            tone: 'cyan',
            title: isAutoApiWallpaper() ? `刷新「${isAutoApiWallpaper().title}」` : '切换到下一张桌面壁纸',
            subtitle: '立即更换当前桌面背景画面',
            complete: '换一张壁纸',
            badge: '壁纸',
            run: () => executeWallpaperSwitch(q)
          });
        }
        list.push({
          id: 'intent-wallpaper-help',
          icon: 'photos',
          tone: 'iris',
          title: '打开壁纸中心挑选或上传壁纸',
          subtitle: '支持自动风景、人物壁纸与本地图片',
          complete: '打开壁纸中心',
          badge: '应用',
          run: () => launchAndCollapse(() => openApp('wallpaper'), '已打开壁纸中心。')
        });
      }
      if (/天气|气温|温度|下雨/.test(q)) {
        list.push({
          id: 'intent-weather-read',
          icon: 'cloud',
          tone: 'cyan',
          title: `${currentWeather.value.city} · ${weatherSummary.value}`,
          subtitle: `${currentWeather.value.wind || '实时气象'} · 回车查看天气摘要`,
          complete: '查看天气',
          badge: '实时',
          run: () => executeWeatherReadout()
        });
      }
      if (/备份|云同步|导出|导入|gist/i.test(q)) {
        list.push({
          id: 'intent-sync',
          icon: 'cloud',
          tone: 'blue',
          title: '打开配置导入/导出与云端同步',
          subtitle: '支持 JSON 备份、GitHub Gist 与 WebDAV',
          complete: '打开云同步',
          badge: '同步',
          run: () => launchAndCollapse(() => openSyncModal(), '已打开云端同步面板。')
        });
      }
      if (/锁屏|锁定屏幕|锁定网页/.test(q)) {
        list.push({
          id: 'intent-lock',
          icon: 'lock',
          tone: 'violet',
          title: '立即锁定屏幕',
          subtitle: '进入全屏时钟锁屏界面',
          complete: '锁定屏幕',
          badge: '系统',
          run: () => launchAndCollapse(() => openApp('lockscreen'), '屏幕已锁定。')
        });
      }
      if (/废纸篓|回收站/.test(q)) {
        list.push({
          id: 'intent-trash',
          icon: 'trash',
          tone: 'coral',
          title: '打开废纸篓',
          subtitle: `当前有 ${state.trash.length} 个已移除项目`,
          complete: '打开废纸篓',
          badge: '访达',
          run: () => launchAndCollapse(() => openApp('files', { filesSection: 'trash', title: '废纸篓' }), '已打开废纸篓。')
        });
      }

      // 6. Match system applications
      const cleanAppQuery = lower.replace(/^(打开|启动|进入|去|查看)\s*/, '').trim();
      if (cleanAppQuery) {
        for (const entry of APP_KEYWORDS) {
          if (list.length >= 6) break;
          if (entry.names.some(n => n.includes(cleanAppQuery) || cleanAppQuery.includes(n))) {
            const title = APP_META[entry.appId]?.title || entry.names[0];
            list.push({
              id: 'intent-app-' + entry.appId,
              icon: entry.icon,
              tone: entry.tone,
              title: `打开「${title}」`,
              subtitle: entry.desc,
              complete: `打开${title}`,
              badge: '应用',
              run: () => launchAndCollapse(() => openApp(entry.appId), `已为你打开${title}。`)
            });
          }
        }
      }

      // 7. Always offer Apple Intelligence Q&A / Studio handoff
      const conn = connectedChannel.value;
      list.push({
        id: 'intent-ask-ai',
        icon: 'sparkles',
        tone: 'iris',
        title: conn ? `询问 Apple Intelligence：“${q.slice(0, 28)}${q.length > 28 ? '…' : ''}”`
          : `在 AI 助手中提问：“${q.slice(0, 28)}${q.length > 28 ? '…' : ''}”`,
        subtitle: conn ? `${conn.provider}${conn.chat ? ' · ' + conn.chat : ''} · 直接在此生成回答`
          : '打开 AI 工作台进行对话、生图或无限画布创作',
        complete: q,
        badge: 'AI',
        run: () => conn ? askConnectedModel(q) : openAiStudioWithNotice()
      });

      return list.slice(0, 6);
    });

    // Ghost Tab-completion suffix when top intent starts with query
    const ghostCompletion = computed(() => {
      const q = query.value;
      if (!q || composing.value || !liveIntents.value.length) return '';
      const active = liveIntents.value[Math.max(0, selectedIndex.value)] || liveIntents.value[0];
      if (!active?.complete) return '';
      if (active.complete.toLowerCase().startsWith(q.toLowerCase()) && active.complete.length > q.length) {
        return active.complete.slice(q.length);
      }
      return '';
    });

    watch(trimmed, () => {
      selectedIndex.value = trimmed.value ? 0 : -1;
      if (listEl.value) listEl.value.scrollTop = 0;
    });

    function executeMusicPlay() {
      const tr = currentTrack();
      query.value = '';
      triggerBurst();
      if (tr) {
        togglePlayMusic(true);
        setReply({
          icon: 'music',
          tone: 'pink',
          title: '正在播放',
          text: `《${tr.title}》${tr.artist ? ' · ' + tr.artist : ''}`,
          actionLabel: '暂停',
          onAction: () => executeMusicPause(),
          secondaryLabel: '下一首',
          onSecondary: () => {
            nextTrack();
            const next = currentTrack();
            if (next) setReply({
              icon: 'music',
              tone: 'pink',
              title: '正在播放',
              text: `《${next.title}》${next.artist ? ' · ' + next.artist : ''}`,
              actionLabel: '暂停',
              onAction: () => executeMusicPause(),
              secondaryLabel: '打开音乐',
              onSecondary: () => launchAndCollapse(() => openApp('music'), '已打开音乐播放器。')
            });
          }
        });
      } else {
        setReply({
          icon: 'music',
          tone: 'pink',
          title: '暂无曲目',
          text: '歌单中暂无可播放的歌曲。',
          actionLabel: '打开音乐',
          onAction: () => launchAndCollapse(() => openApp('music'), '已打开音乐播放器。')
        });
      }
    }

    function executeMusicPause() {
      togglePlayMusic(false);
      query.value = '';
      triggerBurst();
      setReply({
        icon: 'pause',
        tone: 'pink',
        title: '音乐已暂停',
        text: '已暂停音乐播放。',
        actionLabel: '继续播放',
        onAction: () => executeMusicPlay()
      });
    }

    function executeWallpaperSwitch(q = '') {
      query.value = '';
      triggerBurst();
      const autoWp = isAutoApiWallpaper();
      if ((q.includes('换一张') || q.includes('刷新') || !q) && autoWp) {
        refreshAutoWallpaper(null, { silent: false });
        setReply({
          icon: 'refresh',
          tone: 'cyan',
          title: '正在刷新壁纸',
          text: `正在为你加载新的「${autoWp.title}」…`,
          actionLabel: '壁纸中心',
          onAction: () => launchAndCollapse(() => openApp('wallpaper'), '已打开壁纸中心。')
        });
      } else {
        const curIdx = PRESET_WALLPAPERS.findIndex(w => w.id === state.settings.wallpaperId);
        const nextWp = PRESET_WALLPAPERS[(curIdx + 1) % PRESET_WALLPAPERS.length];
        state.settings.customWallpaperUrl = '';
        state.settings.wallpaperId = nextWp.id;
        setReply({
          icon: 'photos',
          tone: 'cyan',
          title: '壁纸已更换',
          text: `已为你切换壁纸至「${nextWp.title}」。`,
          actionLabel: '再换一张',
          onAction: () => executeWallpaperSwitch('换壁纸'),
          secondaryLabel: '壁纸中心',
          onSecondary: () => launchAndCollapse(() => openApp('wallpaper'), '已打开壁纸中心。')
        });
      }
    }

    function executeWeatherReadout() {
      query.value = '';
      triggerBurst();
      const w = currentWeather.value;
      const pendingCount = pendingTodos.value.length;
      setReply({
        icon: 'cloud',
        tone: 'cyan',
        title: `${w.city}实时天气`,
        text: `${weatherSummary.value}${w.wind ? ' · ' + w.wind : ''}${pendingCount ? `。今日还有 ${pendingCount} 项待办未完成。` : '。'}`,
        actionLabel: '天气详情',
        onAction: () => launchAndCollapse(() => openApp('weather'), '已打开天气预报。')
      });
    }

    function openAiStudioWithNotice() {
      const msg = '已打开 AI 助手。请在助手中输入问题。';
      notify('AI 助手', msg);
      launchAndCollapse(() => openApp('ai'), msg);
    }

    async function askConnectedModel(promptText) {
      const conn = connectedChannel.value;
      if (!conn) return openAiStudioWithNotice();
      abortController?.abort();
      const controller = new AbortController();
      abortController = controller;
      query.value = '';
      isThinking.value = true;
      emit('activity', true);
      replyCard.value = {
        id: Date.now(),
        icon: 'sparkles',
        tone: 'iris',
        title: `${conn.provider} · 正在思考`,
        text: '正在生成回答…',
        thinking: true
      };
      try {
        const [{ channel }, { profileFor }] = await Promise.all([
          import('../apps/studio/channel.js'),
          import('../apps/studio/ChannelSettings.js')
        ]);
        const profile = profileFor(conn.provider);
        const key = state.aiSessionKeys.get(profile.base);
        const api = channel(profile, key, controller.signal);
        const answer = await api.chat([
          { role: 'system', content: '你是 Li+ OS 桌面内置的 Apple Intelligence 风格快捷助手。请用简洁、自然、准确的中文回答，控制在 160 字以内。' },
          { role: 'user', content: promptText }
        ], profile.chat || undefined);
        if (controller.signal.aborted) return;
        triggerBurst();
        setReply({
          icon: 'sparkles',
          tone: 'iris',
          title: `${conn.provider} 回答`,
          text: answer,
          actionLabel: '复制回答',
          onAction: () => copyText(answer),
          secondaryLabel: 'AI 工作台 ↗',
          onSecondary: () => launchAndCollapse(() => openApp('ai'), '已打开 AI 助手。')
        });
      } catch (err) {
        if (controller.signal.aborted) {
          setReply({ icon: 'sparkles', tone: 'iris', title: '已停止', text: '已取消本次生成请求。' });
        } else {
          const msg = err instanceof TypeError ? '无法连接到模型服务，请检查接口地址或跨域设置。' : (err.message || '生成失败');
          setReply({
            icon: 'info',
            tone: 'coral',
            title: '连接提示',
            text: msg,
            actionLabel: '打开 AI 工作台',
            onAction: () => launchAndCollapse(() => openApp('ai'), '已打开 AI 助手。')
          });
        }
      } finally {
        if (abortController === controller) {
          isThinking.value = false;
          emit('activity', false);
          abortController = null;
        }
      }
    }

    function stopThinking() {
      abortController?.abort();
      isThinking.value = false;
      emit('activity', false);
    }

    function runDirectCommand(rawText) {
      const q = (rawText || '').trim();
      if (!q) return;

      if (q.includes('壁纸') && /怎么|如何|怎样|哪里|帮助/.test(q)) {
        query.value = '';
        triggerBurst();
        setReply({
          icon: 'photos',
          tone: 'iris',
          title: '更换桌面壁纸',
          text: '打开“壁纸中心”，点选风景、人物自动壁纸即可更换，也支持上传本地图片或右键桌面空白处快速换图。',
          actionLabel: '打开壁纸中心',
          onAction: () => launchAndCollapse(() => openApp('wallpaper'), '已打开壁纸中心。')
        });
        return;
      }

      if (/^(你好|嗨|hi|hello|你能做什么|帮助|功能|怎么用)$/i.test(q)) {
        query.value = '';
        triggerBurst();
        setReply({
          icon: 'sparkles',
          tone: 'iris',
          title: 'Apple Intelligence 快捷助手',
          text: '我可以帮你控制音乐播放、启动灵动岛倒计时、切换浅色/深色与夜览护眼、更换桌面壁纸、即时四则运算、快速新建待办，或直接打开任意系统应用。',
          actionLabel: 'AI 工作台 ↗',
          onAction: () => launchAndCollapse(() => openApp('ai'), '已打开 AI 助手。')
        });
        return;
      }

      if (q === '结束计时' || q === '停止计时') {
        state.timer.running = false;
        state.timer.remainSec = 0;
        query.value = '';
        triggerBurst();
        setReply({ icon: 'clock', tone: 'amber', title: '计时已停止', text: '已结束顶部灵动岛倒计时。' });
        return;
      }

      if (q.includes('暂停') || q.includes('停止播放')) return executeMusicPause();
      if (q.includes('下一首') || q.includes('切歌')) {
        nextTrack();
        query.value = '';
        triggerBurst();
        const tr = currentTrack();
        setReply({
          icon: 'music',
          tone: 'pink',
          title: '已切换下一首',
          text: tr ? `正在播放《${tr.title}》${tr.artist ? ' · ' + tr.artist : ''}` : '已切至下一首。'
        });
        return;
      }
      if (q.includes('播放') || q.includes('放歌') || q === '音乐') return executeMusicPlay();
      if (q === '查看天气' || (q.includes('天气') && !q.includes('打开'))) return executeWeatherReadout();

      if (q.includes('本周') || q.includes('本月') || q.includes('今年') || q.includes('时间倒计时')) {
        return launchAndCollapse(() => openApp('countdown'), '已为你打开本周、本月与今年倒计时。');
      }
      if (q.includes('计时') || q.includes('倒计时')) {
        const m = q.match(/(\d+)/);
        const mins = m ? Number(m[1]) : 5;
        if (mins < 1 || mins > 240) {
          query.value = '';
          setReply({ icon: 'clock', tone: 'coral', title: '时长超出范围', text: '计时器支持 1 到 240 分钟。' });
          return;
        }
        state.timer.totalSec = mins * 60;
        state.timer.remainSec = mins * 60;
        state.timer.running = true;
        return launchAndCollapse(() => {}, '已开始 ' + mins + ' 分钟倒计时。');
      }
      if (q.includes('换壁纸') || q.includes('换一张') || q.includes('壁纸')) {
        if (q.includes('打开') || q.includes('中心')) {
          return launchAndCollapse(() => openApp('wallpaper'), '已打开壁纸中心。');
        }
        return executeWallpaperSwitch(q);
      }
      if (q.includes('浅色') || q.includes('亮色')) {
        state.settings.theme = 'light';
        query.value = '';
        triggerBurst();
        setReply({ icon: 'sun', tone: 'amber', title: '外观已切换', text: '已切换为浅色液态玻璃外观。' });
        return;
      }
      if (q.includes('深色') || q.includes('暗色')) {
        state.settings.theme = 'dark';
        query.value = '';
        triggerBurst();
        setReply({ icon: 'night', tone: 'violet', title: '外观已切换', text: '已切换为深色液态玻璃外观。' });
        return;
      }
      if (q.includes('日历')) return launchAndCollapse(() => openApp('calendar'), '已为你打开日历与待办中心。');
      if (q.includes('设置')) return launchAndCollapse(() => openApp('settings'), '已打开系统设置。');
      if (q.includes('备忘录') || q.includes('笔记')) return launchAndCollapse(() => openApp('notes'), '已打开备忘录。');
      if (q.includes('股市') || q.includes('股票') || q.includes('纳斯达克') || q.includes('标普') || q.includes('上证')) {
        return launchAndCollapse(() => openApp('stocks'), '已为你打开股市面板与指数行情。');
      }
      if (q.includes('计算器')) return launchAndCollapse(() => openApp('calculator'), '已打开计算器。');

      // Check matched live intent first if available
      if (liveIntents.value.length > 0) {
        const idx = selectedIndex.value >= 0 && selectedIndex.value < liveIntents.value.length ? selectedIndex.value : 0;
        liveIntents.value[idx].run();
        return;
      }

      if (connectedChannel.value) {
        askConnectedModel(q);
      } else {
        openAiStudioWithNotice();
      }
    }

    function onSubmit() {
      if (composing.value) return;
      if (isThinking.value) return stopThinking();
      if (!trimmed.value) return;
      const idx = selectedIndex.value;
      if (idx >= 0 && idx < liveIntents.value.length) {
        liveIntents.value[idx].run();
      } else {
        runDirectCommand(trimmed.value);
      }
    }

    function runChip(chip) {
      inputEl.value?.focus({ preventScroll: true });
      runDirectCommand(chip.cmd);
    }

    function onInput() {
      isTyping.value = true;
      clearTimeout(typingTimer);
      typingTimer = setTimeout(() => { isTyping.value = false; }, 440);
    }

    function clearInput() {
      query.value = '';
      inputEl.value?.focus({ preventScroll: true });
    }

    function onKeydown(e) {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (isThinking.value) {
          stopThinking();
        } else if (query.value) {
          clearInput();
        } else {
          emit('close');
        }
        return;
      }
      if (e.key === 'Tab' && !e.shiftKey && trimmed.value && liveIntents.value.length) {
        const target = liveIntents.value[Math.max(0, selectedIndex.value)];
        if (target?.complete && target.complete !== query.value) {
          e.preventDefault();
          query.value = target.complete;
          onInput();
          return;
        }
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = liveIntents.value;
        if (!items.length) return;
        e.preventDefault();
        const step = e.key === 'ArrowDown' ? 1 : -1;
        const count = items.length;
        selectedIndex.value = selectedIndex.value < 0
          ? (step > 0 ? 0 : count - 1)
          : (selectedIndex.value + step + count) % count;
        nextTick(() => {
          listEl.value?.querySelectorAll('[role="option"]')[selectedIndex.value]?.scrollIntoView({ block: 'nearest' });
        });
      }
    }

    function onPointerMove(e) {
      if (e.pointerType === 'touch' || !pillEl.value || rafId) return;
      const clientX = e.clientX;
      const clientY = e.clientY;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const el = pillEl.value;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = ((clientX - rect.left) / rect.width * 100).toFixed(1) + '%';
        const y = ((clientY - rect.top) / rect.height * 100).toFixed(1) + '%';
        el.style.setProperty('--ai-px', x);
        el.style.setProperty('--ai-py', y);
      });
    }

    function onPointerLeave() {
      const el = pillEl.value;
      if (!el) return;
      el.style.removeProperty('--ai-px');
      el.style.removeProperty('--ai-py');
    }

    onMounted(() => {
      nextTick(() => inputEl.value?.focus({ preventScroll: true }));
      wakeTimer = setTimeout(() => { isWaking.value = false; }, 680);
      placeholderTimer = setInterval(() => {
        if (!query.value) placeholderIdx.value = (placeholderIdx.value + 1) % DESKTOP_PLACEHOLDERS.length;
      }, 4600);
    });

    onBeforeUnmount(() => {
      clearTimeout(wakeTimer);
      clearTimeout(typingTimer);
      clearTimeout(burstTimer);
      clearTimeout(closeTimer);
      clearInterval(placeholderTimer);
      if (rafId) cancelAnimationFrame(rafId);
      abortController?.abort();
    });

    return {
      state,
      pillEl,
      inputEl,
      listEl,
      query,
      trimmed,
      composing,
      focused,
      isWaking,
      isTyping,
      isBursting,
      isThinking,
      selectedIndex,
      activePlaceholder,
      assistantKey,
      connectedChannel,
      replyCard,
      quickChips,
      liveIntents,
      ghostCompletion,
      onInput,
      clearInput,
      onKeydown,
      onSubmit,
      runChip,
      stopThinking,
      onPointerMove,
      onPointerLeave
    };
  },
  template: `
    <section
      class="di-assistant ai-intelligence-stage"
      aria-label="Apple Intelligence 快捷助手"
      @contextmenu.stop
    >
      <!-- Apple Intelligence Colorful Flowing-Light Capsule Input -->
      <form
        ref="pillEl"
        class="ai-glow-pill"
        :class="{
          'is-focused': focused,
          'is-waking': isWaking,
          'is-typing': isTyping,
          'is-bursting': isBursting,
          'is-thinking': isThinking,
          'has-query': !!trimmed
        }"
        @submit.prevent="onSubmit"
        @pointermove="onPointerMove"
        @pointerleave="onPointerLeave"
        @click.self="inputEl?.focus()"
      >
        <span class="ai-pill-surface" aria-hidden="true"></span>

        <!-- Animated Apple Intelligence 6-Loop Emblem Orb -->
        <button
          type="button"
          class="ai-orb"
          :title="connectedChannel ? connectedChannel.provider + ' 已连接' : 'Apple Intelligence 快捷助手'"
          tabindex="-1"
          aria-hidden="true"
          @mousedown.prevent="inputEl?.focus()"
        >
          <span class="ai-orb-halo"></span>
          <svg class="ai-orb-svg" viewBox="0 0 40 40" width="24" height="24">
            <defs>
              <linearGradient id="ai-orb-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#38d6ff" />
                <stop offset="28%" stop-color="#5b7fff" />
                <stop offset="56%" stop-color="#c058ff" />
                <stop offset="80%" stop-color="#ff5492" />
                <stop offset="100%" stop-color="#ff9b42" />
              </linearGradient>
            </defs>
            <g transform="translate(20,20)" fill="none" stroke="url(#ai-orb-grad)" stroke-width="2.15" stroke-linejoin="round">
              <rect x="-5.4" y="-10.6" width="10.8" height="13" rx="5.4" transform="rotate(0)" />
              <rect x="-5.4" y="-10.6" width="10.8" height="13" rx="5.4" transform="rotate(60)" />
              <rect x="-5.4" y="-10.6" width="10.8" height="13" rx="5.4" transform="rotate(120)" />
              <rect x="-5.4" y="-10.6" width="10.8" height="13" rx="5.4" transform="rotate(180)" />
              <rect x="-5.4" y="-10.6" width="10.8" height="13" rx="5.4" transform="rotate(240)" />
              <rect x="-5.4" y="-10.6" width="10.8" height="13" rx="5.4" transform="rotate(300)" />
            </g>
          </svg>
        </button>

        <!-- Input & Inline Ghost Hint -->
        <div class="ai-input-field-wrap" @click="inputEl?.focus()">
          <div v-if="ghostCompletion" class="ai-input-ghost" aria-hidden="true">
            <span class="ai-ghost-typed">{{ query }}</span><span class="ai-ghost-rest">{{ ghostCompletion }}</span>
            <kbd class="ai-tab-pill">Tab</kbd>
          </div>
          <input
            ref="inputEl"
            v-model="query"
            type="text"
            class="apple-input ai-glow-input"
            :placeholder="isThinking ? 'Apple Intelligence 正在思考…' : activePlaceholder"
            aria-label="快捷指令"
            role="combobox"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            enterkeyhint="send"
            :aria-expanded="liveIntents.length > 0"
            :aria-controls="liveIntents.length ? 'ai-intent-listbox' : null"
            :aria-activedescendant="liveIntents.length && selectedIndex >= 0 ? 'ai-intent-' + selectedIndex : null"
            @input="onInput"
            @focus="focused = true"
            @blur="focused = false"
            @keydown="onKeydown"
            @compositionstart="composing = true"
            @compositionend="composing = false"
          />
        </div>

        <!-- Trailing Controls -->
        <div class="ai-pill-actions">
          <button
            v-if="query && !isThinking"
            type="button"
            class="ai-circle-btn ai-clear-btn"
            title="清空输入"
            aria-label="清空输入"
            @mousedown.prevent
            @click="clearInput"
          >
            <MacSymbol name="close" :size="13" />
          </button>

          <kbd v-if="!trimmed && !isThinking && !state.isMobile" class="ai-shortcut-kbd" aria-hidden="true">{{ assistantKey }}</kbd>

          <button
            v-if="isThinking"
            type="button"
            class="ai-send-btn is-stop"
            title="停止生成"
            aria-label="停止生成"
            @click="stopThinking"
          >
            <span class="ai-stop-square" aria-hidden="true"></span>
          </button>
          <button
            v-else-if="trimmed"
            type="submit"
            class="ai-send-btn is-ready"
            title="发送指令 (Enter)"
            aria-label="执行指令"
          >
            <MacSymbol name="send" :size="16" />
          </button>
          <button
            v-else
            type="button"
            class="ai-circle-btn ai-dismiss-btn"
            title="关闭快捷助手 (Esc)"
            aria-label="关闭"
            @click="$emit('close')"
          >
            <MacSymbol name="close" :size="15" />
          </button>
        </div>
      </form>

      <!-- Floating Liquid Glass Tray: Live Completions, AI Reply Card, or Smart Suggestion Pills -->
      <div class="ai-panel-tray">
        <!-- Live Intent Completions while typing -->
        <div
          v-if="trimmed && liveIntents.length"
          id="ai-intent-listbox"
          ref="listEl"
          class="ai-glass-card ai-intent-list"
          role="listbox"
          aria-label="智能指令建议"
          @mousedown.prevent
        >
          <div
            v-for="(item, idx) in liveIntents"
            :id="'ai-intent-' + idx"
            :key="item.id"
            role="option"
            class="ai-intent-row"
            :class="{ 'is-selected': idx === selectedIndex }"
            :aria-selected="idx === selectedIndex"
            @pointermove="$event.pointerType === 'mouse' && (selectedIndex = idx)"
            @click="item.run()"
          >
            <span class="ai-intent-icon" :data-tone="item.tone">
              <MacSymbol :name="item.icon" :size="17" />
            </span>
            <div class="ai-intent-copy">
              <div class="ai-intent-title">{{ item.title }}</div>
              <div class="ai-intent-sub">{{ item.subtitle }}</div>
            </div>
            <span v-if="item.badge" class="ai-intent-badge">{{ item.badge }}</span>
            <svg v-if="idx === selectedIndex" class="ai-return-mark" width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M17 4v5q0 3-3 3H3m4-4-4 4 4 4" />
            </svg>
          </div>
        </div>

        <!-- Apple Intelligence Response / Status Card -->
        <div
          v-if="!trimmed && replyCard"
          :key="replyCard.id"
          class="ai-glass-card ai-response-card"
          :class="{ 'is-thinking-card': replyCard.thinking }"
          role="status"
          aria-live="polite"
        >
          <span class="ai-response-emblem" :data-tone="replyCard.tone">
            <MacSymbol :name="replyCard.icon" :size="17" />
          </span>
          <div class="ai-response-body">
            <div class="ai-response-head">
              <strong class="ai-response-title">{{ replyCard.title }}</strong>
              <span v-if="replyCard.thinking" class="ai-thinking-dots" aria-hidden="true">
                <i></i><i></i><i></i>
              </span>
            </div>
            <p class="ai-response-text selectable-text" :class="{ 'ai-shimmer-copy': replyCard.thinking }">{{ replyCard.text }}</p>
            <div v-if="replyCard.actionLabel || replyCard.secondaryLabel" class="ai-response-actions">
              <button v-if="replyCard.actionLabel" type="button" class="ai-action-pill is-primary" @click="replyCard.onAction?.()">
                {{ replyCard.actionLabel }}
              </button>
              <button v-if="replyCard.secondaryLabel" type="button" class="ai-action-pill" @click="replyCard.onSecondary?.()">
                {{ replyCard.secondaryLabel }}
              </button>
            </div>
          </div>
          <button
            v-if="!replyCard.thinking"
            type="button"
            class="ai-circle-btn ai-card-dismiss"
            title="收起回复"
            aria-label="收起回复"
            @click="replyCard = null; state.islandAssistantReply = ''"
          >
            <MacSymbol name="close" :size="13" />
          </button>
        </div>

        <!-- Contextual Floating Apple Intelligence Suggestion Pills -->
        <div v-if="!trimmed" class="ai-suggestions-row" role="group" aria-label="推荐快捷指令">
          <button
            v-for="chip in quickChips"
            :key="chip.id"
            type="button"
            class="di-chip ai-chip-pill"
            :data-tone="chip.tone"
            @click="runChip(chip)"
          >
            <span class="ai-chip-icon"><MacSymbol :name="chip.icon" :size="13" /></span>
            <span>{{ chip.label }}</span>
          </button>
        </div>
      </div>
    </section>
  `
};
