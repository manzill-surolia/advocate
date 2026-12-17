// The topbar moves away as the reader scrolls down and comes back on a scroll up, as a phone browser's
// address bar does (the user's ask, 2026-12-17: "when I scroll down, it sticks, while it shouldn't").
// `body.bar-hidden` slides it up (advocate.css, "the topbar moves away"); the rails' sticky top follows
// through --bar-top. It stays while a drawer, the phone's search or the suggestions are open, or while
// focus is in it, and near the top of the page.

const bar = document.querySelector<HTMLElement>('.topbar');
if (bar) {
  const body = document.body;
  let last = Math.max(0, scrollY);
  let down = 0;
  let up = 0;
  let queued = false;

  // Focus keeps it only where the reader is working in it: the search box, or a control reached by
  // keyboard. A button left focused by a tap or a click (the theme, ☰ after closing) doesn't pin it.
  const focusKeeps = () => {
    const active = document.activeElement;
    if (!active || !bar.contains(active)) return false;
    return Boolean(active.closest('#siteSearchWrap')) || active.matches(':focus-visible');
  };
  const keep = () =>
    body.classList.contains('drawer-open') ||
    focusKeeps() ||
    Boolean(bar.querySelector('.site-search.is-open')) ||
    Boolean(bar.querySelector('.suggest-panel:not([hidden])'));

  const set = (hidden: boolean) => {
    if (body.classList.contains('bar-hidden') !== hidden) body.classList.toggle('bar-hidden', hidden);
  };

  const update = () => {
    queued = false;
    const y = Math.max(0, scrollY);
    if (y > last) {
      down += y - last;
      up = 0;
    } else if (y < last) {
      up += last - y;
      down = 0;
    }
    last = y;
    if (y <= bar.offsetHeight || keep()) set(false);
    else if (down > 12) set(true);
    else if (up > 24) set(false);
  };

  addEventListener(
    'scroll',
    () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    },
    { passive: true },
  );
  // A keyboard reader tabbing into it, a drawer or the search opening: the bar comes back at once.
  bar.addEventListener('focusin', () => set(false));
  new MutationObserver(() => {
    if (keep()) set(false);
  }).observe(body, { attributes: true, attributeFilter: ['class'] });
}
