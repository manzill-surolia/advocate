// Behaviours from CCAF's app.js shared by every page: theme toggle, drawers, menus and keys.
import './drawer.ts';

const root = document.documentElement;

// The header scrolls away with the page (advocate.css, "a plain header"). What opens under it on a phone
// (the drawers, the open search box) starts at its bottom edge on screen: --head-bottom, the bar's
// height at the page's top, 0 once it has gone.
const head = document.querySelector<HTMLElement>('.topbar');
if (head) {
  let queued = false;
  const place = () => {
    queued = false;
    root.style.setProperty('--head-bottom', `${Math.max(0, Math.round(head.getBoundingClientRect().bottom))}px`);
  };
  const later = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(place);
  };
  addEventListener('scroll', later, { passive: true });
  addEventListener('resize', later);
  place();
}

// The header's switch, and on phones (no header, PR AA) the one at the foot of the page (PageFoot.astro).
for (const toggle of document.querySelectorAll('#themeToggle, [data-theme-toggle]')) {
  toggle.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try {
      localStorage.setItem('advocate-theme', next);
    } catch {
      /* private mode */
    }
  });
}

// <details data-dismissible> menus close on outside click and Escape.
const openMenus = () => document.querySelectorAll<HTMLDetailsElement>('details[data-dismissible][open]');
document.addEventListener('click', (e) => {
  openMenus().forEach((d) => {
    if (!d.contains(e.target as Node)) d.open = false;
  });
});

const typing = (el: Element | null) =>
  el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || (el as HTMLElement | null)?.isContentEditable;

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    openMenus().forEach((d) => {
      d.open = false;
      d.querySelector('summary')?.focus();
    });
    return;
  }
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || typing(document.activeElement)) return;
  if (e.key === '/') {
    // The topbar's box (on a phone, behind its button).
    const box = document.getElementById('siteSearch') as HTMLInputElement | null;
    if (box) {
      e.preventDefault();
      // The header's 🔍, or on phones (no header) the one by the page's title.
      const opener = [document.getElementById('searchToggle'), document.getElementById('pageSearch')].find(
        (b) => b && getComputedStyle(b).display !== 'none',
      );
      if (!box.offsetParent && opener?.getAttribute('aria-expanded') === 'false') opener.click();
      box.focus();
      box.select();
    }
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    // ←/→ step through sections, as CCAF's pager does.
    const link = document.querySelector<HTMLAnchorElement>(`.pager a[rel="${e.key === 'ArrowLeft' ? 'prev' : 'next'}"]`);
    if (link) location.href = link.href;
  }
});
