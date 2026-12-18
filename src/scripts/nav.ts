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
  // (advocate.css). A <summary> can't say whether another element is open (the review of PR AB: a screen
  // reader heard "collapsed" with the list open), so on phones the switcher is set aside and a real
  // button with the same words stands in the title's place (in the h1 on an Act's home page); the bar,
  // with its panel, goes right under it. Desktop keeps the switcher and the bar's button as they were.
  const phone = matchMedia('(max-width: 980px)');
  const menu = document.querySelector<HTMLDetailsElement>('#content details.act-menu');
  let title: { menu: HTMLDetailsElement; alt: HTMLElement; button: HTMLButtonElement } | null = null;
  if (menu) {
    const hero = menu.classList.contains('act-menu--hero');
    const name = (menu.querySelector('h1, .act-title')?.textContent ?? '').trim();
    const alt = document.createElement('div');
    alt.className = `act-menu ${hero ? 'act-menu--hero' : 'act-menu--bar'} act-alt`;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'act-alt-button';
    button.setAttribute('aria-controls', 'actPanel');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', `${name}: ${(toggle.textContent ?? '').replace('▾', '').trim()}`);
    const words = document.createElement('span');
    words.className = 'act-title';
    words.textContent = name;
    const caret = menu.querySelector('.caret')!.cloneNode(true);
    button.append(words, caret);
    if (hero) {
      const h1 = document.createElement('h1');
      h1.append(button);
      alt.append(h1);
    } else alt.append(button);
    title = { menu, alt, button };
    const home = bar.parentElement!;
    const next = bar.nextSibling;
    const place = () => {
      if (phone.matches) {
        menu.open = false;
        if (!alt.isConnected) menu.before(alt);
        menu.hidden = true;
        if (alt.nextElementSibling !== bar) alt.after(bar);
      } else {
        menu.hidden = false;
        alt.remove();
        if (bar.parentElement !== home || bar.nextSibling !== next) home.insertBefore(bar, next);
      }
    };
    place();
    phone.addEventListener('change', () => {
      const had = document.activeElement === toggle || document.activeElement === button;
      setOpen(false);
      place();
      if (had) (phone.matches ? button : toggle).focus();
    });
    button.addEventListener('click', (e) => {
      // Not the page's "a click outside the bar closes it".
      e.stopPropagation();
      setOpen(rail.hidden !== false);
    });
    button.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !rail.hidden) {
        e.preventDefault();
        setOpen(false);
      }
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
    title?.button.setAttribute('aria-expanded', String(open));
    title?.alt.classList.toggle('is-panel-open', open);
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
    if (!rail.hidden && to && !bar.contains(to) && to !== title?.button) setOpen(false);
  });
  // On a phone, Shift+Tab from the list back past its title button closes it too.
  title?.button.addEventListener('focusout', (e) => {
    const to = (e as FocusEvent).relatedTarget as Node | null;
    if (!rail.hidden && to && !bar.contains(to)) setOpen(false);
  });
  bar.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !rail.hidden) {
      setOpen(false);
      (title?.alt.isConnected ? title.button : toggle).focus();
    }
  });
}
