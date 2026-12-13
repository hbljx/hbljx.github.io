import { bindSearch } from './search-providers.js';
import { mountSearchEnergy } from './search-energy.js';

export function mountWebSearch() {
  const form = document.querySelector('.site-search');
  const query = bindSearch(form);
  mountSearchEnergy(form, query);
}
