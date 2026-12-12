// Compliance's index rail filter (apps/web/src/scripts/nav.ts) without the assessment statuses, now
// in the bar at the top of an Act's pages (ActBar.astro): the search box filters the Act's chapters
// and sections in the dropdown under it, which opens as the reader types or from its button, and
// closes on Esc or a click outside. Only the current chapter's sections are rendered into the page;
// the others load from /data/<act>.json when opened or searched. Roman letters and English are read as
// the topbar's box reads them ("bhar" → भार, भारत …; scripts/filter-hinglish.ts).
import { attachFilter, hintOf, normalizeText, score, shown, terms } from './filter-hinglish';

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
const rail = document.getElementById('actPanel');
const bar = rail?.closest<HTMLElement>('.act-bar');
const toggle = document.getElementById('actToggle');
if (head && rail && bar && toggle) setup(head, rail, bar, toggle);

function setup(head: HTMLElement, rail: HTMLElement, bar: HTMLElement, toggle: HTMLElement) {
  const act = head.dataset.act!;
  const base = head.dataset.base!;
  const filters = [...bar.querySelectorAll<HTMLInputElement>('[data-nav-filter]')];
  let query = '';
  const noResults = rail.querySelector<HTMLElement>('[data-nav-no-results]')!;
  const hint = rail.querySelector<HTMLElement>('[data-nav-reading]');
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
    // Normalized as the items are: Devanagari digits read as digits ("धारा ३" is धारा 3), दण्ड = दंड.
    const q = normalizeText(query.trim());
    const filtering = q !== '';
    const words = terms(query, false, act);
    // A section number: "17" finds धारा 17, not 117 or 170; "41a" and "41क", "376ab" and "376कख" find धारा 41क, 376कख; also
    // after धारा or "section", which are dropped ("धारा 3", "section 498a").
    const number = words.length === 1 && words[0]!.length === 1 ? words[0]![0]! : q;
    const exact = /^\d+([a-z]{1,2}|[\u0915-\u0920]{1,2})?$/.test(number);
    // "order 39 rule 1", "आदेश 39 नियम 2क", "O.39 R.2A", "o39 r1": that rule, by its "39/2क" (a rule's
    // data-find), a Latin letter read as the Devanagari one the rules are numbered with.
    const pair = /(?:^|\s)(?:order|आदेश|aadesh|adesh|o)[.\s]*(\d+[\u0915-\u0920a-l]?)[.,\s]+(?:rule|नियम|niyam|r)[.\s]*(\d+[\u0915-\u0920a-l]?)(?![\p{L}\d])/u.exec(q);
    const devanagari = (id: string) => id.replace(/[a-l]/g, (ch) => 'कखगघङचछजझञटठ'[ch.charCodeAt(0) - 97]!);
    const pairKey = pair ? `${devanagari(pair[1]!)}/${devanagari(pair[2]!)}` : '';
    if (filtering) {
      savedOpen ??= new Map(chapters.map((d) => [d, d.open]));
      await Promise.all(chapters.map(ensureLoaded));
    }
    // Every section's score first: if none has every word, those with the most are shown.
    const lis = chapters.map((d) => [...d.querySelectorAll<HTMLElement>('li[data-section]')]);
    // The whole query as typed, in a title, counts as every word ("हत्या के लिए"); not with a number, which
    // must match whole ("धारा 3" is not inside "धारा 30").
    const whole = /\d/.test(q) ? '' : q;
    const scores = lis.flat().map((li) => {
      if (exact) return li.dataset.section!.toLowerCase() === number || li.dataset.label === number ? 1 : 0;
      // A rule is also found by its full name or "21/58" (data-find).
      const text = normalizeText(`${li.dataset.find ?? ''} ${li.textContent ?? ''}`);
      return whole && text.includes(whole) ? words.length : score(text, words);
    });
    // The rule asked for by order and number, if the Act has it, before anything else that has the words.
    if (pairKey && !exact) {
      const flat = lis.flat();
      const hits = flat.map((li) => (li.dataset.find ?? '').split(/\s+/).includes(pairKey));
      if (hits.some(Boolean)) hits.forEach((hit, i) => (scores[i] = hit ? words.length : 0));
    }
    const { show, partial } = q ? shown(scores, exact ? 1 : words.length) : { show: scores.map(() => true), partial: false };
    const note = filtering && !exact ? hintOf(words, partial) : undefined;
    if (hint) {
      hint.hidden = !note;
      hint.textContent = note ?? '';
    }
    let visible = 0;
    let k = 0;
    chapters.forEach((d, c) => {
      let chapterVisible = 0;
      for (const li of lis[c]!) {
        li.hidden = !show[k++];
        if (!li.hidden) chapterVisible++;
      }
      d.hidden = filtering && chapterVisible === 0;
      if (filtering && chapterVisible > 0) d.open = true;
      visible += chapterVisible;
    });
    noResults.hidden = !filtering || visible > 0;
    if (!filtering && savedOpen) {
      for (const [d, open] of savedOpen) d.open = open;
      savedOpen = null;
    }
  }

  // The dropdown: shut when the page loads; on opening, the current section in view inside it,
  // without scrolling the page.
  function setOpen(open: boolean) {
    if (rail.hidden === !open) return;
    rail.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    bar.classList.toggle('is-open', open);
    const current = open && !query.trim() ? rail.querySelector<HTMLElement>('.nav-link.is-current') : null;
    if (current) {
      const offset = current.getBoundingClientRect().top - rail.getBoundingClientRect().top;
      rail.scrollTop += offset - rail.clientHeight / 2 + current.offsetHeight / 2;
    }
  }
  toggle.addEventListener('click', () => setOpen(rail.hidden));
  // A click outside the bar, or on one of its links, closes it.
  document.addEventListener('click', (e) => {
    if (!rail.hidden && !bar.contains(e.target as Node)) setOpen(false);
  });
  rail.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a.nav-link')) setOpen(false);
  });
  bar.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !rail.hidden) {
      setOpen(false);
      toggle.focus();
    }
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  for (const filter of filters) {
    const typed = () => {
      query = filter.value;
      for (const other of filters) if (other !== filter) other.value = query;
      if (query.trim()) setOpen(true);
      clearTimeout(timer);
      timer = setTimeout(() => void applyFilters(), 120);
    };
    // The box rewrote a word, or the readings arrived: filtered again, but opened only while the reader
    // is in the box (they may have closed it meanwhile).
    attachFilter(
      filter,
      () => {
        if (document.activeElement === filter) return typed();
        query = filter.value;
        for (const other of filters) if (other !== filter) other.value = query;
        void applyFilters();
      },
      true,
    );
    filter.addEventListener('input', typed);
    filter.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        query = '';
        for (const f of filters) f.value = '';
        void applyFilters();
        setOpen(false);
        filter.blur();
      } else if (e.key === 'Enter') {
        rail.querySelector<HTMLAnchorElement>('li[data-section]:not([hidden]) a.nav-link')?.click();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setOpen(true);
        rail.querySelector<HTMLAnchorElement>('li[data-section]:not([hidden]) a.nav-link')?.focus();
      }
    });
  }
}
