import { watch } from '../../vendor/vue.esm-browser.prod.js';
import { indexAt } from '../../../navigation/music-lyrics.js';
import { loadLyrics } from '../data/music.js';
import { advance, editQueue, setOrder, toggleShuffle } from './music-queue.js';
import { restoreMusic, saveAudioFile, deleteAudioFile, localTrack } from './music-storage.js';
import { applyEqualizer, hasEqualizer, releaseEqualizer, canEqualize } from './music-sound.js';

export function musicState() {
  return {
    tracks: [], order: [], original: [], cursor: 0, shuffle: false, repeat: 'off', autoplay: false,
    playing: false, streamStatus: '', currentTime: 0, likedIds: [], historyIds: [], playlists: [],
    showDesktopLyrics: false, mini: false, rate: 1, fadeSeconds: 0, sleepUntil: 0,
    eq: { enabled: false, low: 0, mid: 0, high: 0 }
  };
}

// One transport for the music window, desktop widget, mini player and media keys.
export function createMusicPlayer(state, notify) {
  const m = state.music;
  const currentTrack = () => m.tracks.find(t => t.id === m.order[m.cursor]);
  function currentLyricLine() {
    const lines = currentTrack()?.lyrics;
    return lines?.length ? lines[indexAt(lines, m.currentTime)]?.text || '' : '暂无歌词';
  }

  let audio, fading, fadeTimer, sleepTimer;
  let generation = 0, blend = 1, lastVolume = 80;
  function applyVolume() {
    const volume = state.settings.soundVolume / 100;
    if (audio) audio.volume = volume * blend;
    if (fading) fading.volume = volume * (1 - blend);
  }
  function toggleMute() {
    if (state.settings.soundVolume) {
      lastVolume = state.settings.soundVolume;
      state.settings.soundVolume = 0;
    } else state.settings.soundVolume = lastVolume;
  }
  function dispose(element) {
    element.pause();
    releaseEqualizer(element);
    element.removeAttribute('src');
    element.load();
  }
  function finishFade() {
    if (!fading) return;
    clearInterval(fadeTimer);
    dispose(fading);
    fading = null;
    blend = 1;
    applyVolume();
  }
  function startFade() {
    const tail = fading;
    const seconds = (tail.duration - tail.currentTime) / tail.playbackRate;
    if (!(seconds > 0)) return finishFade();
    const start = performance.now();
    fadeTimer = setInterval(() => {
      blend = Math.min(1, (performance.now() - start) / (seconds * 1000));
      if (blend >= 1 || tail.ended) finishFade();
      else applyVolume();
    }, 30);
  }

  function setSleepTimer(minutes) {
    clearTimeout(sleepTimer);
    m.sleepUntil = minutes > 0 ? Date.now() + minutes * 60000 : minutes;
    if (minutes > 0) sleepTimer = setTimeout(() => {
      m.sleepUntil = 0;
      togglePlayMusic(false);
      notify('定时播放结束');
    }, minutes * 60000);
  }

  function failed(track) {
    finishFade();
    m.playing = false;
    m.streamStatus = '无法播放，请重试或换一首';
    notify('无法播放', track.title, 'warn');
  }

  function createAudio() {
    const el = new Audio();
    const active = () => el === audio && el.currentSrc === currentTrack()?.audioUrl;
    el.addEventListener('loadedmetadata', () => {
      if (active() && Number.isFinite(el.duration)) currentTrack().duration = el.duration;
    });
    el.addEventListener('timeupdate', () => {
      if (!active()) return;
      m.currentTime = el.currentTime;
      if (!m.fadeSeconds || fading || m.sleepUntil === -1 || m.repeat === 'one' ||
          !m.playing || el.paused || el.seeking || !Number.isFinite(el.duration)) return;
      const remaining = el.duration - el.currentTime;
      if (remaining > .15 && remaining <= Math.min(el.duration / 2, m.fadeSeconds * el.playbackRate)) {
        advanceTrack(true, true);
      }
    });
    el.addEventListener('pause', () => {
      if (active() && el.paused && !el.ended) m.playing = false;
    });
    el.addEventListener('waiting', () => {
      if (active() && currentTrack()?.isOnline && !el.paused) m.streamStatus = '正在缓冲…';
    });
    el.addEventListener('playing', () => {
      if (active()) m.streamStatus = '';
    });
    el.addEventListener('error', () => {
      if (el === audio && el.error && el.src === currentTrack()?.audioUrl && m.playing) failed(currentTrack());
    });
    el.addEventListener('ended', () => {
      if (active() && m.playing && el.ended) advanceTrack(true);
    });
    return el;
  }

  function play(automatic = false, crossfade = false) {
    const track = currentTrack();
    if (!track) return notify('暂无可播放歌曲', '请稍后再试，或导入本地歌曲');
    finishFade();
    const request = ++generation;
    if (crossfade) {
      fading = audio;
      audio = null;
      blend = 0;
    } else if (audio && hasEqualizer(audio) && !canEqualize(track.audioUrl)) {
      dispose(audio);
      audio = null;
    }
    const el = audio ||= createAudio();
    m.streamStatus = '';
    if (el.src !== track.audioUrl || el.error) {
      if (track.isOnline) m.streamStatus = '正在连接…';
      el.src = track.audioUrl;
    }
    applyVolume();
    el.playbackRate = m.rate;
    applyEqualizer(el, m.eq);
    el.currentTime = m.currentTime;
    m.playing = true;
    el.play().then(() => {
      if (request !== generation || !m.playing) return;
      if (fading) startFade();
      if (!automatic) m.showDesktopLyrics = true;
      if (m.historyIds[0] !== track.id) {
        m.historyIds = [track.id, ...m.historyIds.filter(id => id !== track.id)].slice(0, 100);
      }
      updateMediaSession(track);
    }).catch(error => {
      if (request === generation && m.playing && error.name !== 'AbortError') failed(track);
    });
  }

  function togglePlayMusic(forceState) {
    const shouldPlay = typeof forceState === 'boolean' ? forceState : !m.playing;
    if (shouldPlay) return play();
    generation++;
    finishFade();
    audio?.pause();
    m.streamStatus = '';
    m.playing = false;
  }
  function playList(tracks, startIndex = 0, shuffle = m.shuffle) {
    if (!tracks[startIndex]) return;
    setOrder(m, tracks.map(t => t.id), startIndex, shuffle);
    m.currentTime = 0;
    play();
  }
  function selectTrack(index) {
    playList(m.tracks, index);
  }
  function playOnlineTrack(track) {
    if (currentTrack()?.id === track.id) return togglePlayMusic();
    if (!m.tracks.some(t => t.id === track.id)) m.tracks.push(track);
    // A result plays immediately, followed by the other library songs.
    playList([track, ...m.tracks.filter(t => t.id !== track.id)]);
  }
  function queueTrack(track, first = false) {
    if (!m.tracks.some(t => t.id === track.id)) m.tracks.push(track);
    if (!m.order.length) return setOrder(m, [track.id], 0, m.shuffle);
    editQueue(m, null, first ? 0 : m.order.length, track.id);
  }
  function playQueueIndex(index) {
    if (!m.order[index]) return;
    m.cursor = index;
    m.currentTime = 0;
    play();
  }
  function advanceTrack(automatic = false, crossfade = false) {
    if (!m.order.length) return;
    const sleep = automatic && m.sleepUntil === -1;
    if (sleep || !advance(m, automatic)) {
      if (crossfade) return;
      if (sleep) setSleepTimer(0);
      togglePlayMusic(false);
      m.currentTime = 0;
      return;
    }
    m.currentTime = 0;
    play(automatic, crossfade);
  }
  const nextTrack = () => advanceTrack();
  const prevTrack = () => playQueueIndex(m.cursor ? m.cursor - 1 : m.order.length - 1);
  function seekMusic(sec) {
    finishFade();
    m.currentTime = Math.max(0, Math.min(currentTrack()?.duration || Infinity, sec));
    if (audio && audio.src === currentTrack()?.audioUrl) audio.currentTime = m.currentTime;
  }
  function toggleLikeId(id) {
    const index = m.likedIds.indexOf(id);
    if (index === -1) m.likedIds.push(id);
    else m.likedIds.splice(index, 1);
  }
  function cycleRepeat() {
    m.repeat = { off: 'all', all: 'one', one: 'off' }[m.repeat];
  }

  function importMusic(files, song) {
    const added = files.map(file => localTrack({
      id: 'tr-local-' + Date.now() + '-' + Math.random().toString(36).slice(2),
      file, title: song?.name || file.name.replace(/\.[^.]+$/, ''), artist: song?.singer || '本地音频',
      album: song?.album || '本地音乐库', catalogId: song?.catalogId, duration: 0
    }));
    m.tracks.unshift(...added);
    playList(m.tracks.filter(t => t.isLocal));
    notify('已导入 ' + added.length + ' 首歌曲', '如需保留，可在歌曲菜单中选择“保存到此浏览器”');
  }
  async function saveLocalTrack(track) {
    if (!track.isLocal || track.saved) return;
    try {
      await saveAudioFile(track);
      track.saved = true;
      notify('已保存到此浏览器', track.title);
    } catch {
      notify('保存失败', '请检查浏览器存储空间。', 'warn');
    }
  }
  async function removeLocalTrack(track) {
    if (!track.isLocal) return;
    try {
      if (track.saved) await deleteAudioFile(track.id);
    } catch {
      return notify('移除失败', '请稍后再试。', 'warn');
    }
    const id = track.id;
    const without = ids => ids.filter(value => value !== id);
    if (currentTrack()?.id === id) {
      togglePlayMusic(false);
      if (audio) dispose(audio);
      audio = null;
      m.currentTime = 0;
    } else if (fading?.src === track.audioUrl) finishFade();
    m.tracks = m.tracks.filter(t => t.id !== id);
    m.cursor = without(m.order.slice(0, m.cursor)).length;
    m.order = without(m.order);
    m.original = without(m.original);
    if (!m.order.length) setOrder(m, m.tracks.map(t => t.id), 0, m.shuffle);
    if (m.cursor >= m.order.length) m.cursor = 0;
    m.likedIds = without(m.likedIds);
    m.historyIds = without(m.historyIds);
    for (const list of m.playlists) list.ids = without(list.ids);
    URL.revokeObjectURL(track.audioUrl);
    notify('已移出资料库', track.title);
  }

  function updateMediaSession(track) {
    if (!navigator.mediaSession) return;
    const session = navigator.mediaSession;
    const { title, artist, album } = track;
    if (window.MediaMetadata) session.metadata = new MediaMetadata({ title, artist, album });
    const handlers = {
      play: () => togglePlayMusic(true), pause: () => togglePlayMusic(false),
      previoustrack: prevTrack, nexttrack: nextTrack,
      seekto: event => seekMusic(event.seekTime),
      seekbackward: event => seekMusic(m.currentTime - (event.seekOffset || 10)),
      seekforward: event => seekMusic(m.currentTime + (event.seekOffset || 10))
    };
    for (const [name, handler] of Object.entries(handlers)) {
      try { session.setActionHandler(name, handler); } catch { /* Unsupported media key. */ }
    }
  }

  function initMusic() {
    watch([currentTrack, () => m.playing, () => m.showDesktopLyrics], ([track, playing, lyrics]) => {
      if (track && (playing || lyrics)) loadLyrics(track);
    });
    watch(() => state.settings.soundVolume, applyVolume);
    watch(() => m.rate, value => { if (audio) audio.playbackRate = value; });
    watch(() => m.eq, () => { if (audio) applyEqualizer(audio, m.eq); }, { deep: true });
    return restoreMusic(m, notify);
  }
  return {
    initMusic, currentTrack, currentLyricLine, togglePlayMusic, selectTrack, playList,
    playOnlineTrack, queueTrack, playQueueIndex, nextTrack, prevTrack, seekMusic, toggleLikeId,
    toggleShuffleMusic: () => toggleShuffle(m), cycleRepeat, setSleepTimer, toggleMute,
    importMusic, saveLocalTrack, removeLocalTrack
  };
}
