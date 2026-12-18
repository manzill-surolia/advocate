import { closed, opened } from './back';

// CCAF's drawer behaviour (site/assets/app.js): below 980px the left rail, and below 1280px the
// right rail (the assistant), slide in over the page, with a scrim behind. Each opens from its
// topbar button and, on phones, where there is no header (PR AA), from the AI button by the page's
// title (PageTools.astro, #pageAi); the left rail from the filters (revealNav).

interface Drawer {
  btns: HTMLElement[];
  rail: HTMLElement;
  /** Up to which width the rail is a drawer (ccaf.css). */
  media: MediaQueryList;
}

function drawer(btnIds: string[], railId: string, maxWidth: number): Drawer | null {
  const btns = btnIds.map((id) => document.getElementById(id)).filter((b): b is HTMLElement => b !== null);
  const rail = document.getElementById(railId);
  return rail ? { btns, rail, media: matchMedia(`(max-width: ${maxWidth}px)`) } : null;
}

const nav = drawer(['navToggle', 'pageNav'], 'railLeft', 980);
const aside = drawer(['aiToggle', 'pageAi'], 'railRight', 1280);
const drawers = [nav, aside].filter((d): d is Drawer => d !== null);
const scrim = document.getElementById('scrim');

const active = (d: Drawer) => d.media.matches;
const isOpen = (d: Drawer | null) => Boolean(d?.rail.classList.contains('is-open'));

// Back on a phone closes the drawer (back.ts): each drawer's own close, which doesn't touch history.
const shut = new Map<Drawer, () => void>();

function setOpen(d: Drawer | null, open: boolean, fromBack = false) {
  if (!d || isOpen(d) === open) return;
  // One drawer at a time.
  if (open) for (const other of drawers) if (other !== d && isOpen(other)) setOpen(other, false);
  if (!shut.has(d)) shut.set(d, () => setOpen(d, false, true));
  if (open) opened(shut.get(d)!);
  else if (!fromBack) closed(shut.get(d)!);
  d.rail.classList.toggle('is-open', open);
  for (const btn of d.btns) btn.setAttribute('aria-expanded', String(open));
  const any = drawers.some(isOpen);
  scrim?.classList.toggle('is-open', any);
  document.body.classList.toggle('drawer-open', any);
}

export function setNavOpen(open: boolean) {
  setOpen(nav, open);
}

/** The index is off-screen in drawer mode; show it so the filter visibly works. */
export function revealNav() {
  if (nav && active(nav) && !isOpen(nav)) setNavOpen(true);
}

/** On the phone's `/` the AI सहायक's panel is in the page (Landing.astro), not in its drawer: the AI
 * button takes the reader to it. */
function panelInPage(d: Drawer) {
  const panel = document.getElementById('assistant');
  return Boolean(panel && !d.rail.contains(panel));
}

const focusPanel = (panel: HTMLElement) => {
  panel.tabIndex = -1;
  panel.focus({ preventScroll: true });
};

for (const d of drawers) {
  for (const btn of d.btns) {
    btn.addEventListener('click', () => {
      if (d === aside && panelInPage(d)) {
        const panel = document.getElementById('assistant')!;
        panel.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        focusPanel(panel);
        return;
      }
      const open = !isOpen(d);
      setOpen(d, open);
      // Into the drawer, for a screen reader or a keyboard: its panel, not the box (no keyboard popping up).
      if (open && d === aside) {
        const panel = document.getElementById('assistant');
        if (panel) focusPanel(panel);
      }
      // Into the list of every Act: its × (a button: no keyboard popping up on a phone).
      if (open && d === nav) document.getElementById('navClose')?.focus({ preventScroll: true });
      if (!open) btn.focus();
    });
  }
}
scrim?.addEventListener('click', () => drawers.forEach((d) => setOpen(d, false)));
nav?.rail.addEventListener('click', (e) => {
  if ((e.target as Element).closest('.nav-link')) setNavOpen(false);
});
/** The button that opens a drawer and is on screen: the header's, or on phones the one by the title. */
const shownBtn = (d: Drawer) => d.btns.find((b) => b.offsetParent !== null) ?? d.btns[0];
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  for (const d of drawers.filter(isOpen)) {
    setOpen(d, false);
    shownBtn(d)?.focus();
  }
});
// The AI सहायक's own close button (AssistantPanel.astro), shown while it is a drawer: on a phone the
// drawer is the screen's width, with no scrim to tap.
// The list of every Act's close button, shown while it is a drawer (the ☰ by the page's title).
document.getElementById('navClose')?.addEventListener('click', () => {
  if (!nav) return;
  setOpen(nav, false);
  shownBtn(nav)?.focus();
});
document.getElementById('aiClose')?.addEventListener('click', () => {
  if (!aside) return;
  setOpen(aside, false);
  shownBtn(aside)?.focus();
});
// Widening the window turns a drawer back into a rail; drop the scrim with it. (A phone's keyboard
// resizes the window too, which must not close the drawer it is typing in: only the width counts.)
for (const d of drawers) d.media.addEventListener('change', () => {
  if (isOpen(d) && !active(d)) setOpen(d, false);
});
