import { getSiteStyle } from './style-switcher.js';
import { finishLiquidBoot } from '../tabos-nav/src/boot.js';

const TABOS_ENTRY = 'tabos-nav/index.html';
let shell = null;
let frame = null;
let readyPromise = null;
let isLoaded = false;

function bindFrameReady() {
  if (readyPromise) return readyPromise;
  readyPromise = new Promise(resolve => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      isLoaded = true;
      resolve();
    };
    const handleReady = () => {
      finishLiquidBoot();
      requestAnimationFrame(done);
    };
    if (window.__liTabosBootReady) {
      handleReady();
      return;
    }
    window.__liOnTabosReady = handleReady;
    const onMessage = event => {
      if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
      if (event.data?.type === 'li-tabos-ready') {
        window.removeEventListener('message', onMessage);
        window.__liTabosBootReady = true;
        handleReady();
      }
    };
    window.addEventListener('message', onMessage);
    frame.addEventListener('load', () => {
      setTimeout(done, 120);
    }, { once: true });
    frame.addEventListener('error', done, { once: true });
    setTimeout(done, 900);
  });
  return readyPromise;
}

function ensureShell() {
  if (shell) return shell;
  const existing = document.getElementById('liquid-shell');
  if (existing) {
    shell = existing;
    frame = existing.querySelector('iframe.liquid-frame');
    if (frame) {
      bindFrameReady();
      return shell;
    }
  }
  shell = document.createElement('div');
  shell.id = 'liquid-shell';
  frame = document.createElement('iframe');
  frame.className = 'liquid-frame';
  frame.title = 'Mac OS · 液态玻璃导航';
  frame.setAttribute('allow', 'autoplay; clipboard-read; clipboard-write; fullscreen');
  bindFrameReady();
  frame.src = TABOS_ENTRY;
  shell.append(frame);
  const anchor = document.querySelector('#business-shell') || document.querySelector('#flat-home');
  if (anchor) anchor.after(shell);
  else document.body.append(shell);
  return shell;
}

export async function prepareLiquidPortal() {
  const root = document.documentElement;
  root.classList.add('liquid-warming');
  ensureShell();
  if (!isLoaded) {
    await readyPromise;
  } else {
    try {
      frame?.contentWindow?.postMessage({ type: 'li-tabos-resume' }, location.origin);
    } catch {}
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }
}

export function clearLiquidWarming() {
  document.documentElement.classList.remove('liquid-warming');
}

export function mountLiquidPortal() {
  function syncStyle() {
    const active = getSiteStyle() === 'liquid';
    if (active) {
      ensureShell();
      try {
        frame?.contentWindow?.postMessage({ type: 'li-tabos-resume' }, location.origin);
      } catch {}
    } else if (frame?.contentWindow) {
      try {
        frame.contentWindow.postMessage({ type: 'li-tabos-suspend' }, location.origin);
      } catch {}
    }
  }
  window.addEventListener('li-style-change', syncStyle);
  syncStyle();
}
