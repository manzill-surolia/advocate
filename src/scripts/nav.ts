// Compliance's index rail filter (apps/web/src/scripts/nav.ts) without the assessment statuses, now
// in the bar at the top of an Act's pages (ActBar.astro): a dropdown of the Act's chapters and sections,
// opened from its button, closed on Esc or a click outside. Only the current chapter's sections are
// rendered into the page; the others load from /data/<act>.json when opened. Its search box was removed
// (PR R, the user's ask, 2026-12-12): the topbar's box searches, the page's Act first.

import { closed, opened } from './back';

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
  const chapters = [...rail.querySelectorAll<HTMLDetailsElement>('details.nav-group')];
  let data: Promise<NavChapter[]> | null = null;

  // Phones (the user's word, 2026-12-18): ☰ is the list of every Act, so the title's ▾ opens this Act's
  // chapters and sections instead of the switcher's list of Acts, and the bar's own button goes
  // (advocate.css): the bar, with its panel, is moved right under the title. Desktop keeps both.
  const phone = matchMedia('(max-width: 980px)');
  const menu = document.querySelector<HTMLDetailsElement>('#content details.act-menu');
  const title = menu ? { menu, summary: menu.querySelector<HTMLElement>(':scope > summary')! } : null;
  if (title) {
    const home = bar.parentElement!;
    const next = bar.nextSibling;
    const label = title.summary.getAttribute('aria-label') ?? '';
    const place = () => {
      if (phone.matches) {
        if (title.menu.nextElementSibling !== bar) title.menu.after(bar);
        title.menu.open = false;
        title.summary.setAttribute('aria-controls', 'actPanel');
        title.summary.setAttribute('aria-expanded', String(!rail.hidden));
        title.summary.setAttribute('aria-label', `${label.replace(/: .*$/, '')}: ${toggle.textContent?.replace('▾', '').trim()}`);
      } else {
        if (bar.parentElement !== home || bar.nextSibling !== next) home.insertBefore(bar, next);
        title.summary.removeAttribute('aria-controls');
        title.summary.removeAttribute('aria-expanded');
        title.summary.setAttribute('aria-label', label);
      }
    };
    place();
    phone.addEventListener('change', () => {
      setOpen(false);
      place();
    });
    title.summary.addEventListener('click', (e) => {
      if (!phone.matches) return;
      // Not the details' own list of Acts, and not the page's "a click outside closes it".
      e.preventDefault();
      e.stopPropagation();
      setOpen(rail.hidden !== false);
    });
  }
  // The page's own group, open as the page loads (an Order's or an Appendix's own page), kept: the reader
  // may open and close others.
  const own = chapters.find((d) => d.open);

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

  // The dropdown: shut when the page loads; on opening, the current section in view inside it,
  // without scrolling the page.
  // Back on a phone closes it (back.ts).
  const shut = () => setOpen(false, true);
  function setOpen(open: boolean, fromBack = false) {
    if (rail.hidden === !open) return;
    rail.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    title?.summary.setAttribute('aria-expanded', String(open));
    title?.menu.classList.toggle('is-panel-open', open);
    bar.classList.toggle('is-open', open);
    if (open) opened(shut);
    else if (!fromBack) closed(shut);
    if (!open) return;
    const current = rail.querySelector<HTMLElement>('.nav-link.is-current');
    if (current) {
      const offset = current.getBoundingClientRect().top - rail.getBoundingClientRect().top;
      rail.scrollTop += offset - rail.clientHeight / 2 + current.offsetHeight / 2;
      return;
    }
    // An Order's or an Appendix's own page (the CPC): no section is current, but its group is open;
    // its heading at the top of the panel, marked (the gap hunt, 2026-12-17: it had opened 20 Orders up).
    if (own && chapters.length > 1) {
      own.open = true;
      const summary = own.querySelector<HTMLElement>(':scope > summary')!;
      summary.setAttribute('aria-current', 'true');
      rail.scrollTop += summary.getBoundingClientRect().top - rail.getBoundingClientRect().top;
    }
  }
  toggle.addEventListener('click', () => setOpen(rail.hidden !== false));
  // A click outside the bar, or on one of its links, closes it.
  document.addEventListener('click', (e) => {
    if (!rail.hidden && !bar.contains(e.target as Node)) setOpen(false);
  });
  rail.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a.nav-link')) setOpen(false);
  });
  // Keyboard focus leaving the bar (Tab past its last link) closes it too: it would cover the text.
  bar.addEventListener('focusout', (e) => {
    const to = (e as FocusEvent).relatedTarget as Node | null;
    if (!rail.hidden && to && !bar.contains(to)) setOpen(false);
  });
  bar.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !rail.hidden) {
      setOpen(false);
      (phone.matches && title ? title.summary : toggle).focus();
    }
  });
}
