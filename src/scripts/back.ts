// The phone's Back button closes what is open (a drawer, the search box, the Act's dropdown) before it
// leaves the page, as phone readers expect (the gap hunt of 2026-12-17: opened from a WhatsApp link, Back
// went straight out of the site with a drawer open).
// - While anything is open there is one history entry on the same URL, pushed when the first overlay
//   opens. Back pops it and closes whatever is open.
// - Closed by the page itself (a tap, Esc, the scrim), the entry is taken back a moment later, once
//   nothing is open any more: so an overlay opened as another closes (the AI button tapped with the
//   dropdown open) keeps the entry.
// - A link followed takes nothing back (going back then would cancel the link); the entry it leaves is
//   dropped when the reader comes back to the page (the review of PR AA: else Back needed an extra press).

const open: Array<() => void> = [];
let skip = 0;
let following = false;
let pending = 0;

const ours = () => Boolean((history.state as { advocateOverlay?: number } | null)?.advocateOverlay);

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
  window.clearTimeout(pending);
  open.push(close);
  if (!ours()) history.pushState({ advocateOverlay: 1 }, '');
}

/** An overlay closed by the page: once nothing is open, its entry goes. */
export function closed(close: () => void) {
  const i = open.lastIndexOf(close);
  if (i < 0) return;
  open.splice(i, 1);
  if (open.length || following) return;
  window.clearTimeout(pending);
  pending = window.setTimeout(() => {
    if (open.length || !ours()) return;
    skip++;
    history.back();
  });
}

// A page being left (a link, a script's navigation, the reader's own): no entry to take back, or the
// "back" would cancel the new page's load (the live UAT of PR AA: a page opened right after a close).
addEventListener('pagehide', () => window.clearTimeout(pending));
addEventListener('beforeunload', () => window.clearTimeout(pending));

addEventListener('popstate', () => {
  if (skip) {
    skip--;
    return;
  }
  // Back: everything open closes.
  for (const close of open.splice(0).reverse()) close();
});

// Back on this page after a link was followed from an open overlay: nothing is open, but its entry is
// still the current one: drop it, so the next Back leaves the page.
const stale = () => {
  if (ours() && !open.length) {
    skip++;
    history.back();
  }
};
stale();
addEventListener('pageshow', (e) => {
  if ((e as PageTransitionEvent).persisted) stale();
});
