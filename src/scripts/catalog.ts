// The left rail's filter (ActsNav.astro): hides the Acts whose names don't match, in the rail and, on
// /acts/, in the page's cards, and any group left empty. Roman letters and English are read as the
// topbar's box reads them ("dahej" → दहेज प्रतिषेध अधिनियम; scripts/filter-hinglish.ts).
import { revealNav } from './drawer.ts';
import { attachFilter, hintOf, normalizeText, score, shown, terms } from './filter-hinglish';

const filters = [...document.querySelectorAll<HTMLInputElement>('[data-catalog-filter]')];
const items = [...document.querySelectorAll<HTMLElement>('[data-catalog-find]')];
const groups = [...document.querySelectorAll<HTMLElement>('[data-catalog-group]')];
const empty = document.querySelector<HTMLElement>('[data-catalog-empty]');
const hint = document.querySelector<HTMLElement>('[data-catalog-reading]');

function apply(query: string) {
  const words = terms(query, true);
  const { show, partial } = shown(items.map((item) => score(normalizeText(`${item.dataset.catalogFind} ${item.textContent}`), words)), words.length);
  items.forEach((item, i) => (item.hidden = !show[i]));
  const note = query.trim() ? hintOf(words, partial) : undefined;
  if (hint) {
    hint.hidden = !note;
    hint.textContent = note ?? '';
  }
  for (const group of groups) {
    group.hidden = group.querySelector('[data-catalog-find]:not([hidden])') === null;
    if (group instanceof HTMLDetailsElement && words.length) group.open = true;
  }
  if (empty) empty.hidden = !words.length || items.some((item) => !item.hidden);
}

for (const filter of filters) {
  // The readings arrived (the box is not rewritten here: "ni act", see filter-hinglish.ts).
  attachFilter(filter, () => apply(filter.value), false);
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
