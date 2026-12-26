import { getSiteStyle, mountStyleSwitcher, registerFlatPreparer } from './style-switcher.js';
import { mountLiquidPortal } from './liquid-portal.js';

let flatReadyPromise = null;

function ensureFlatStylesheets() {
  if (document.documentElement.dataset.flatStylesReady === '1') {
    return Promise.resolve();
  }
  const template = document.querySelector('#flat-styles');
  if (!template) return Promise.resolve();
  const existing = [...document.head.querySelectorAll('link[rel="stylesheet"][href*="home."]')];
  if (existing.length) {
    document.documentElement.dataset.flatStylesReady = '1';
    return Promise.all(existing.map(link => link.sheet ? Promise.resolve() : new Promise(resolve => {
      link.addEventListener('load', resolve, { once: true });
      link.addEventListener('error', resolve, { once: true });
    })));
  }
  const holder = document.createElement('div');
  holder.innerHTML = template.textContent.replaceAll(' blocking="render"', '');
  const links = [...holder.querySelectorAll('link[rel="stylesheet"]')];
  const waits = links.map(link => new Promise(resolve => {
    link.addEventListener('load', resolve, { once: true });
    link.addEventListener('error', resolve, { once: true });
    document.head.append(link);
  }));
  document.documentElement.dataset.flatStylesReady = '1';
  return Promise.all(waits);
}

export function prepareFlatHome() {
  if (!flatReadyPromise) {
    flatReadyPromise = Promise.all([
      ensureFlatStylesheets(),
      import('./flat-home.js').then(mod => mod.ensureFlatHome()),
    ]).catch(err => {
      flatReadyPromise = null;
      throw err;
    });
  }
  return flatReadyPromise;
}

registerFlatPreparer(prepareFlatHome);
mountStyleSwitcher();
mountLiquidPortal();

if (getSiteStyle() !== 'liquid') {
  prepareFlatHome();
}
