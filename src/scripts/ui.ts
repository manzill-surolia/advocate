// Behaviours from CCAF's app.js shared by every page: theme toggle, drawers, menus and keys.
import './drawer.ts';

const root = document.documentElement;

document.getElementById('themeToggle')?.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try {
    localStorage.setItem('advocate-theme', next);
  } catch {
    /* private mode */
  }
});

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
      const opener = document.getElementById('searchToggle');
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
