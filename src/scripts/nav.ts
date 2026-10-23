// Compliance's index rail filter (apps/web/src/scripts/nav.ts) without the assessment statuses.
// Only the current chapter's sections are rendered into the page; the others load from
// /data/<act>.json when opened or searched.
import { revealNav } from './drawer.ts';

interface NavSection {
  n: string;
  /** Printed number: "41क" for id "41A". */
  l: string;
  t: string;
  /** Text uploaded: the section has its own page. */
  a: boolean;
  /** A form or a rule: its path and its label ("प्ररूप 2", "नियम 58"), instead of a section's. */
  h?: string;
  s?: string;
  /** More words that find it: a rule's full name and number ("आदेश 21 नियम 58 21/58"). */
  f?: string;
}
interface NavChapter {
  number: string;
  sections: NavSection[];
}

const head = document.querySelector<HTMLElement>('[data-nav-root]');
const rail = document.getElementById('railLeft');
if (head && rail) setup(head, rail);

function setup(head: HTMLElement, rail: HTMLElement) {
  const act = head.dataset.act!;
  const base = head.dataset.base!;
  // The topbar filter, and its copy in the drawer on phones; typing in either updates both.
  const filters = [...document.querySelectorAll<HTMLInputElement>('[data-nav-filter]')];
  let query = '';
  const noResults = rail.querySelector<HTMLElement>('[data-nav-no-results]')!;
  const chapters = [...rail.querySelectorAll<HTMLDetailsElement>('details.nav-group')];
  let savedOpen: Map<HTMLDetailsElement, boolean> | null = null;
  let data: Promise<NavChapter[]> | null = null;

  const load = () => (data ??= fetch(head.dataset.src!).then((r) => r.json() as Promise<NavChapter[]>));

  for (const d of chapters) {
    d.addEventListener('toggle', () => {
      if (d.open) void ensureLoaded(d);
    });
  }

  async function ensureLoaded(d: HTMLDetailsElement) {
    const list = d.querySelector<HTMLUListElement>('[data-chapter-list]')!;
    if (list.hasAttribute('data-loaded')) return;
    const chapter = (await load()).find((c) => c.number === d.dataset.chapter);
    if (!chapter || list.hasAttribute('data-loaded')) return;
    list.replaceChildren(...chapter.sections.map(navItem));
    list.setAttribute('data-loaded', '');
  }

  function navItem(s: NavSection) {
    const li = document.createElement('li');
    li.dataset.section = s.n;
    li.dataset.label = s.l;
    if (s.f) li.dataset.find = s.f;
    const a = document.createElement(s.a ? 'a' : 'span');
    a.className = s.a ? 'nav-link' : 'nav-link is-missing';
    if (a instanceof HTMLAnchorElement) a.href = `${base}${s.h ?? `/${act}/${s.n}/`}`;
    const serial = document.createElement('span');
    serial.className = 'nav-serial';
    serial.textContent = s.s ?? `धारा ${s.l}`;
    const title = document.createElement('span');
    title.className = 'nav-title';
    title.textContent = s.t;
    a.append(serial, title);
    li.append(a);
    return li;
  }

  async function applyFilters() {
    const q = query.trim().toLowerCase();
    const filtering = q !== '';
    if (filtering) {
      savedOpen ??= new Map(chapters.map((d) => [d, d.open]));
      await Promise.all(chapters.map(ensureLoaded));
    }
    let visible = 0;
    for (const d of chapters) {
      let chapterVisible = 0;
      d.querySelectorAll<HTMLElement>('li[data-section]').forEach((li) => {
        // A bare number matches the section number exactly ("17" finds धारा 17, not 117 or 170;
        // "41a" and "41क" both find धारा 41क).
        const exact = /^\d+([a-z]|[\u0915-\u0920])?$/.test(q);
        // A rule is also found by its full name or "21/58" (data-find).
        const text = `${li.dataset.find ?? ''} ${li.textContent ?? ''}`.toLowerCase();
        const show = !q || (exact ? li.dataset.section!.toLowerCase() === q || li.dataset.label === q : text.includes(q));
        li.hidden = !show;
        if (show) chapterVisible++;
      });
      d.hidden = filtering && chapterVisible === 0;
      if (filtering && chapterVisible > 0) d.open = true;
      visible += chapterVisible;
    }
    noResults.hidden = !filtering || visible > 0;
    if (!filtering && savedOpen) {
      for (const [d, open] of savedOpen) d.open = open;
      savedOpen = null;
    }
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  for (const filter of filters) {
    filter.addEventListener('input', () => {
      query = filter.value;
      for (const other of filters) if (other !== filter) other.value = query;
      revealNav();
      clearTimeout(timer);
      timer = setTimeout(() => void applyFilters(), 120);
    });
    filter.addEventListener('focus', revealNav);
    filter.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        query = '';
        for (const f of filters) f.value = '';
        void applyFilters();
        filter.blur();
      } else if (e.key === 'Enter') {
        rail.querySelector<HTMLAnchorElement>('li[data-section]:not([hidden]) a.nav-link')?.click();
      }
    });
  }

  // Keep the current section in view inside the rail without scrolling the page.
  const current = rail.querySelector<HTMLElement>('.nav-link.is-current');
  if (current) {
    const offset = current.getBoundingClientRect().top - rail.getBoundingClientRect().top;
    rail.scrollTop += offset - rail.clientHeight / 2 + current.offsetHeight / 2;
  }
}
