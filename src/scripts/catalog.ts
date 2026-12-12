// The left rail's filter (ActsNav.astro): hides the Acts whose names don't match, in the rail and, on
// /acts/, in the page's cards, and any group left empty.
import { revealNav } from './drawer.ts';

const filters = [...document.querySelectorAll<HTMLInputElement>('[data-catalog-filter]')];
const items = [...document.querySelectorAll<HTMLElement>('[data-catalog-find]')];
const groups = [...document.querySelectorAll<HTMLElement>('[data-catalog-group]')];
const empty = document.querySelector<HTMLElement>('[data-catalog-empty]');

function apply(query: string) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  for (const item of items) item.hidden = !words.every((w) => `${item.dataset.catalogFind} ${item.textContent}`.toLowerCase().includes(w));
  for (const group of groups) {
    group.hidden = group.querySelector('[data-catalog-find]:not([hidden])') === null;
    if (group instanceof HTMLDetailsElement && words.length) group.open = true;
  }
  if (empty) empty.hidden = !words.length || items.some((item) => !item.hidden);
}

for (const filter of filters) {
  filter.addEventListener('input', () => {
    for (const other of filters) if (other !== filter) other.value = filter.value;
    revealNav();
    apply(filter.value);
  });
  filter.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      for (const f of filters) f.value = '';
      apply('');
      filter.blur();
    } else if (e.key === 'Enter') {
      document.querySelector<HTMLAnchorElement>('#railLeft [data-catalog-find]:not([hidden]) a.nav-link')?.click();
    }
  });
}
