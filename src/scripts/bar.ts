// The topbar moves away as the reader scrolls down and comes back on a scroll up, as a phone browser's
// address bar does (the user's ask, 2026-12-17: "when I scroll down, it sticks, while it shouldn't"), for
// the page and for the rails, which scroll on their own (the list of Acts on the left, the AI सहायक's pane
// on the right: "in left scroll, header sticks still"). `body.bar-hidden` slides it up (advocate.css, "the
// topbar moves away"); the rails' sticky top follows through --bar-top. It stays while a drawer, the
// phone's search, the suggestions or the search's mic is open, or while the reader works in it by keyboard,
// and near the top of the page.

const bar = document.querySelector<HTMLElement>('.topbar');
if (bar) {
  const body = document.body;

  // Focus keeps it only where the reader is working in it: the search box, or a control reached by Tab. A
  // button left focused by a tap or a click (the theme, ☰ after closing) doesn't pin it, even once a key
  // (an arrow, Page Down) scrolls the page: Chromium then calls that button :focus-visible.
  let tabbed = false;
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Tab') tabbed = true;
    },
    true,
  );
  document.addEventListener('pointerdown', () => (tabbed = false), true);
  const focusKeeps = () => {
    const active = document.activeElement;
    if (!active || !bar.contains(active)) return false;
    return Boolean(active.closest('#siteSearchWrap')) || tabbed;
  };
  const listening = () => {
    const mic = document.getElementById('searchMic');
    return Boolean(mic && bar.contains(mic) && mic.classList.contains('is-listening'));
  };
  const keep = () =>
    body.classList.contains('drawer-open') ||
    focusKeeps() ||
    listening() ||
    Boolean(bar.querySelector('.site-search.is-open')) ||
    Boolean(bar.querySelector('.suggest-panel:not([hidden])'));

  const set = (hidden: boolean) => {
    if (body.classList.contains('bar-hidden') !== hidden) body.classList.toggle('bar-hidden', hidden);
  };

  /** One scroller's direction: down by more than 12 px hides the bar, up by more than 24 px brings it.
   * `top` says when it is near its own top, where the bar always shows (the page only: a rail scrolled
   * back to its top leaves the bar as the page has it). */
  const track = (position: () => number, nearTop: () => boolean) => {
    let last = Math.max(0, position());
    let down = 0;
    let up = 0;
    let queued = false;
    const update = () => {
      queued = false;
      const y = Math.max(0, position());
      if (y > last) {
        down += y - last;
        up = 0;
      } else if (y < last) {
        up += last - y;
        down = 0;
      }
      last = y;
      if (nearTop() || keep()) set(false);
      else if (down > 12) set(true);
      else if (up > 24) set(false);
    };
    return () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    };
  };

  addEventListener(
    'scroll',
    track(
      () => scrollY,
      () => scrollY <= bar.offsetHeight,
    ),
    { passive: true },
  );
  // The rails (the list of Acts, the AI सहायक's pane) by the reader's own wheel, not by their scroll
  // position: a rail's position also moves when the bar's hiding makes it taller (the browser pulls it
  // back) and when the AI सहायक brings an answer into view, and neither is the reader scrolling (the
  // review of PR W: the bar flickered on the Acts whose entry sits at the list's end). On a phone the rails
  // are drawers, which keep the bar anyway.
  let wheelDown = 0;
  let wheelUp = 0;
  const onRailWheel = (event: WheelEvent) => {
    const rail = event.currentTarget as HTMLElement;
    // Nothing to scroll that way: the page will scroll, and its own tracker reads that.
    if (event.deltaY > 0 ? rail.scrollTop + rail.clientHeight >= rail.scrollHeight - 1 : rail.scrollTop <= 0) return;
    if (event.deltaY > 0) {
      wheelDown += event.deltaY;
      wheelUp = 0;
    } else {
      wheelUp -= event.deltaY;
      wheelDown = 0;
    }
    if (keep()) return set(false);
    if (wheelDown > 12) {
      // At the page's top the bar is in the page's flow: hiding it there would leave its band empty, so the
      // page moves up by the bar's height with it, as when the page itself is scrolled.
      const h = bar.offsetHeight;
      // (One pixel past it: the page's own tracker shows the bar within the bar's height of the top.)
      if (scrollY <= h) {
        if (document.documentElement.scrollHeight - innerHeight <= h) return;
        window.scrollTo({ top: h + 1, behavior: 'instant' });
      }
      set(true);
    } else if (wheelUp > 24) set(false);
  };
  for (const rail of document.querySelectorAll<HTMLElement>('.rail')) {
    rail.addEventListener('wheel', onRailWheel, { passive: true });
  }
  // A keyboard reader tabbing into it, a drawer or the search opening: the bar comes back at once.
  bar.addEventListener('focusin', () => {
    if (tabbed) set(false);
  });
  new MutationObserver(() => {
    if (keep()) set(false);
  }).observe(body, { attributes: true, attributeFilter: ['class'] });
  const mic = document.getElementById('searchMic');
  if (mic) {
    new MutationObserver(() => {
      if (listening()) set(false);
    }).observe(mic, { attributes: true, attributeFilter: ['class'] });
  }
}
