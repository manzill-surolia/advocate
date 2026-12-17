// The phone's Back button closes what is open (a drawer, the search box, the Act's dropdown) before it
// leaves the page, as phone readers expect (the gap hunt of 2026-12-17: opened from a WhatsApp link, Back
// went straight out of the site with a drawer open). Opening pushes a history entry on the same URL;
// Back pops it and closes the newest overlay. Closed by the page itself (a tap, Esc, the scrim), the
// entry is taken back too, unless a link is being followed: going back then would cancel the link.

const open: Array<() => void> = [];
let skip = 0;
let following = false;

// A link being followed (capture: before any handler closes an overlay on the same click).
document.addEventListener(
  'click',
  (e) => {
    const link = (e.target as Element | null)?.closest?.('a[href]');
    if (!link || (link as HTMLAnchorElement).target === '_blank') return;
    following = true;
    setTimeout(() => (following = false));
  },
  true,
);

/** An overlay opened: `close` shuts it without calling back here. */
export function opened(close: () => void) {
  open.push(close);
  history.pushState({ advocateOverlay: open.length }, '');
}

/** An overlay closed by the page: drop its entry. */
export function closed(close: () => void) {
  const i = open.lastIndexOf(close);
  if (i < 0) return;
  open.splice(i, 1);
  if (!following && history.state?.advocateOverlay) {
    skip++;
    history.back();
  }
}

addEventListener('popstate', () => {
  if (skip) {
    skip--;
    return;
  }
  open.pop()?.();
});
