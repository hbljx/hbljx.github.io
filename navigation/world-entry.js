if (location.protocol !== 'file:') {
  document.documentElement.classList.add('world-booting');
  let hideLoading;
  try {
    const loading = await import('../engine/ui/loading.js');
    hideLoading = loading.hideLoading;
    loading.showLoading('正在加载世界资源', 0);
    await worldStyles;
    await import('../engine/main.js');
    await import('./world-ui.js');
  } catch (error) {
    hideLoading?.();
    document.getElementById('loading')?.remove();
    document.documentElement.classList.remove('world-booting');
    document.documentElement.classList.add('world-failed');
    document.body.classList.add('plain');
    window.__homeStartupError = { phase: 'modules', message: error.message || String(error) };
    let notice = document.getElementById('startupNotice');
    if (!notice) {
      notice = document.createElement('aside'); notice.id = 'startupNotice';
      document.getElementById('pages').before(notice);
    }
    notice.replaceChildren();
    const title = document.createElement('h2'), message = document.createElement('p'), retry = document.createElement('button');
    title.textContent = '3D 资源加载失败';
    message.textContent = '请检查网络后重试。' + window.__homeStartupError.message;
    retry.textContent = '重新加载'; retry.type = 'button'; retry.addEventListener('click', () => location.reload());
    notice.append(title, message, retry); notice.hidden = false;
  }
}
