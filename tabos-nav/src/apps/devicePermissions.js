const permissions = [
  ['geolocation', '定位'],
  ['notifications', '通知'],
  ['camera', '摄像头'],
  ['microphone', '麦克风'],
  ['clipboard-read', '读取剪贴板'],
  ['clipboard-write', '写入剪贴板'],
  ['display-capture', '屏幕共享'],
  ['screen-wake-lock', '保持屏幕常亮'],
  ['window-management', '多屏窗口管理'],
  ['local-fonts', '本地字体'],
  ['background-sync', '后台同步'],
  ['accelerometer', '加速度计'],
  ['gyroscope', '陀螺仪'],
  ['magnetometer', '磁力计'],
  ['midi', 'MIDI 设备']
];

const stateLabels = {
  granted: '已允许',
  denied: '已拒绝',
  prompt: '使用时询问',
  default: '使用时询问',
  unsupported: '不支持查询'
};

// Querying a permission never invokes the protected operation or opens its prompt.
async function queryPermission([name, label]) {
  try {
    return [label, await navigator.permissions.query({ name })];
  } catch (error) {
    if (name === 'notifications' && globalThis.Notification?.permission) {
      return [label, { state: Notification.permission }];
    }
    return [label, { state: error?.name === 'TypeError' ? 'unsupported' : 'unknown' }];
  }
}

export function watchDevicePermissions(onUpdate) {
  let closed = false;
  const unsubscribe = [];
  if (!navigator.permissions?.query) {
    const rows = [['权限状态', '不支持查询']];
    if (globalThis.Notification?.permission) rows.push(['通知', stateLabels[Notification.permission]]);
    onUpdate(rows);
  } else {
    Promise.all(permissions.map(queryPermission)).then(results => {
      if (closed) return;
      function update(event) {
        if (!closed) onUpdate(results.map(([label, status]) => [label, stateLabels[status.state] || '无法查询']), event?.target.name);
      }
      for (const [, status] of results) {
        if (!status.addEventListener) continue;
        status.addEventListener('change', update);
        unsubscribe.push(() => status.removeEventListener('change', update));
      }
      update();
    });
  }
  return () => {
    closed = true;
    unsubscribe.forEach(remove => remove());
  };
}

export async function readMediaDevices() {
  try {
    if (!navigator.mediaDevices?.enumerateDevices) return [['媒体设备', '不支持查询']];
    const devices = await navigator.mediaDevices.enumerateDevices();
    // Browsers may hide devices and names, or list default audio routes separately.
    return [['videoinput', '摄像头'], ['audioinput', '麦克风'], ['audiooutput', '音频输出']].map(([kind, label]) => {
      const entries = devices.filter(device => device.kind === kind);
      if (!entries.length) return [label, '未列出'];
      const names = entries.map(device => device.label).filter(Boolean);
      const hidden = entries.length - names.length;
      if (hidden) names.push(names.length ? `另有 ${hidden} 项名称未公开` : '名称未公开');
      return [label, `可见 ${entries.length} 项 · ${names.join('、')}`];
    });
  } catch (error) {
    return [['媒体设备', error?.name === 'NotAllowedError' ? '访问受限' : '无法查询']];
  }
}
