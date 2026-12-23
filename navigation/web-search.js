import { bindSearch } from './search-providers.js';
import { mountSearchEnergy } from './search-energy.js';

export function mountWebSearch() {
  const form = document.querySelector('.site-search');
  const query = bindSearch(form);
  // Keep engine choices in sync, but wait for the first pixel view to mount effects.
  const mount = () => {
    if (document.documentElement.dataset.siteStyle !== 'craft') return;
    window.removeEventListener('li-style-change', mount);
    mountSearchEnergy(form, query);
  };
  if (document.documentElement.dataset.siteStyle !== 'craft') {
    window.addEventListener('li-style-change', mount);
  } else mount();
}
