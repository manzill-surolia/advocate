// CCAF's drawer behaviour (site/assets/app.js): below 980px the left rail, and below 1280px the
// right rail (the assistant), slide in over the page from their topbar buttons, with a scrim behind.

interface Drawer {
  btn: HTMLElement;
  rail: HTMLElement;
}

function drawer(btnId: string, railId: string): Drawer | null {
  const btn = document.getElementById(btnId);
  const rail = document.getElementById(railId);
  return btn && rail ? { btn, rail } : null;
}

const nav = drawer('navToggle', 'railLeft');
const aside = drawer('aiToggle', 'railRight');
const drawers = [nav, aside].filter((d): d is Drawer => d !== null);
const scrim = document.getElementById('scrim');

/** A drawer only exists while its topbar button is displayed (see ccaf.css). */
const active = (d: Drawer) => getComputedStyle(d.btn).display !== 'none';
const isOpen = (d: Drawer | null) => Boolean(d?.rail.classList.contains('is-open'));

function setOpen(d: Drawer | null, open: boolean) {
  if (!d) return;
  // One drawer at a time.
  if (open) for (const other of drawers) if (other !== d && isOpen(other)) setOpen(other, false);
  d.rail.classList.toggle('is-open', open);
  d.btn.setAttribute('aria-expanded', String(open));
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

for (const d of drawers) d.btn.addEventListener('click', () => setOpen(d, !isOpen(d)));
scrim?.addEventListener('click', () => drawers.forEach((d) => setOpen(d, false)));
nav?.rail.addEventListener('click', (e) => {
  if ((e.target as Element).closest('.nav-link')) setNavOpen(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') drawers.filter(isOpen).forEach((d) => setOpen(d, false));
});
// Widening the window turns a drawer back into a rail; drop the scrim with it.
window.addEventListener('resize', () => {
  for (const d of drawers) if (isOpen(d) && !active(d)) setOpen(d, false);
});
