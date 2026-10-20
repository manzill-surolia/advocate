// CCAF's drawer behaviour (site/assets/app.js): below 980px the left rail slides in over
// the page from the topbar button, with a scrim behind it.

const btn = document.getElementById('navToggle');
const rail = document.getElementById('railLeft');
const scrim = document.getElementById('scrim');

/** A drawer only exists while its topbar button is displayed (see ccaf.css). */
const active = () => Boolean(btn && getComputedStyle(btn).display !== 'none');
const isOpen = () => Boolean(rail?.classList.contains('is-open'));

export function setNavOpen(open: boolean) {
  if (!btn || !rail) return;
  rail.classList.toggle('is-open', open);
  btn.setAttribute('aria-expanded', String(open));
  scrim?.classList.toggle('is-open', open);
  document.body.classList.toggle('drawer-open', open);
}

/** The index is off-screen in drawer mode; show it so the filter visibly works. */
export function revealNav() {
  if (active() && !isOpen()) setNavOpen(true);
}

btn?.addEventListener('click', () => setNavOpen(!isOpen()));
scrim?.addEventListener('click', () => setNavOpen(false));
rail?.addEventListener('click', (e) => {
  if ((e.target as Element).closest('.nav-link')) setNavOpen(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isOpen()) setNavOpen(false);
});
// Widening the window turns the drawer back into a rail; drop the scrim with it.
window.addEventListener('resize', () => {
  if (isOpen() && !active()) setNavOpen(false);
});
