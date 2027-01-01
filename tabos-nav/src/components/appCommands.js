import { state, openApp, togglePlayMusic, prevTrack, nextTrack } from '../store/state.js';
import { refreshStocks } from '../store/stocks.js';
import { launch } from '../store/intent.js';
import { showHome } from './HeroClockSearch.js';

// The desktop, home widgets and Dock share app shortcuts and playback state.
export function appCommands(appId) {
  switch (appId) {
    case 'stocks':
      return [
        ['刷新行情', () => refreshStocks({ manual: true })],
        ['纳斯达克 100', () => openApp('stocks', { symbolId: 'ndx' })],
        ['标普 500', () => openApp('stocks', { symbolId: 'spx' })],
        ['上证指数', () => openApp('stocks', { symbolId: 'sse' })]
      ];
    case 'music':
      return [
        [state.music.playing ? '暂停' : '播放', () => togglePlayMusic()],
        ['上一首', () => prevTrack()],
        ['下一首', () => nextTrack()]
      ];
    case 'mail': return [['写邮件', () => launch('mail', { action: 'compose' })]];
    case 'calendar': return [['新建日程', () => launch('calendar', { action: 'new' })]];
    case 'notes': return [['新建备忘录', () => launch('notes', { action: 'new' })]];
    case 'contacts': return [['新建联系人', () => launch('contacts', { action: 'new' })]];
    case 'phone':
      return [
        ['拨号键盘', () => launch('phone', { action: 'dial' })],
        ['最近拨号', () => launch('phone', { action: 'recent' })],
        ['通讯录', () => launch('phone', { action: 'contacts' })]
      ];
    case 'clock': return [['开始 25 分钟计时', () => launch('clock', { action: 'timer', seconds: 1500 })]];
    case 'files': return [['废纸篓', () => openApp('files', { filesSection: 'trash', title: '废纸篓' })]];
    case 'browser':
      return [
        ['常用网站', () => showHome(false)],
        ['打开访达', () => openApp('files')]
      ];
    case 'settings':
      return [
        ['桌面布局', () => openApp('settings', { settingsTab: 'desktop' })],
        ['账号与备份', () => openApp('settings', { settingsTab: 'backup' })]
      ];
    default: return [];
  }
}
