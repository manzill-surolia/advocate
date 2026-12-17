// The topbar's box (src/components/SiteSearch.astro): suggestions as you type, from /suggest.json, read
// by src/lib/suggest-query.ts. A word typed in Roman letters turns Hindi when it ends ("dahej " →
// "दहेज "), unless the "अ/A" switch is off; Backspace right after brings the Roman word back
// (scripts/hinglish.ts, shared with the AI सहायक's box).
import type { Suggester, Suggestion } from '../lib/suggest-query';
import { attachHinglish, attachSwitch } from './hinglish';
import { loadSuggester } from './suggest-data';
import { closed as backClosed, opened as backOpened } from './back';
import { attachVoice } from './voice';

const wrap = document.getElementById('siteSearchWrap');
if (wrap) init(wrap);

function init(wrap: HTMLElement) {
  const input = document.getElementById('siteSearch') as HTMLInputElement;
  const panel = document.getElementById('suggestPanel')!;
  const list = document.getElementById('suggestList')!;
  const hint = document.getElementById('suggestHint')!;
  const empty = document.getElementById('suggestEmpty')!;
  const status = document.getElementById('suggestStatus')!;
  const scriptToggle = document.getElementById('scriptToggle')!;
  const opener = document.getElementById('searchToggle');
  // Phones have no header (PR AA): the 🔍 by the page's title (PageTools.astro) opens the box.
  const pageOpener = document.getElementById('pageSearch');
  const openers = [opener, pageOpener].filter((b): b is HTMLElement => b !== null);
  let openedBy: HTMLElement | null = null;
  const base = wrap.dataset.base ?? '';
  const pageAct = wrap.dataset.act || undefined;

  let suggester: Suggester | undefined;
  let loading: Promise<void> | undefined;
  const load = () =>
    (loading ??= loadSuggester(wrap.dataset.src!)
      .then((s) => {
        suggester = s;
        hinglish.convertTyped();
        if (input.value.trim()) update();
        // An Enter pressed while the list was on its way opens the top row now, if the box still says
        // what it said then.
        if (pendingEnter !== null && pendingEnter === input.value && shown.length) go(shown[0]);
        pendingEnter = null;
      })
      .catch(() => {
        loading = undefined;
        pendingEnter = null;
        // Say so, not "coming" for ever (offline, or the file failed).
        if (!panel.hidden && !suggester) {
          empty.textContent = 'सुझाव नहीं आ सके: इंटरनेट जांचें और फिर लिखें';
          status.textContent = empty.textContent;
        }
      }));

  // The "अ/A" switch, and a Roman word, once ended by a space, in Hindi (scripts/hinglish.ts).
  attachSwitch(scriptToggle, input);
  const hinglish = attachHinglish(input, () => suggester, () => schedule(), document.getElementById('suggestChips') ?? undefined);

  // ---------------------------------------------------------------------------------------------
  // The list.

  let shown: Suggestion[] = [];
  let active = -1;
  let timer = 0;
  const schedule = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(update, 80);
  };

  const open = (yes: boolean) => {
    panel.hidden = !yes;
    input.setAttribute('aria-expanded', String(yes));
    if (!yes) setActive(-1);
  };

  const setActive = (i: number) => {
    list.querySelector('[aria-selected="true"]')?.setAttribute('aria-selected', 'false');
    active = i;
    const row = i >= 0 ? list.children[i] : undefined;
    if (row) {
      row.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', row.id);
      row.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  };

  const go = (s: Suggestion | undefined) => {
    if (!s) return;
    // From the phone's open box, the new page takes its history entry's place (back.ts): else one Back
    // would land on the same page with the box shut (the review of PR AA).
    if ((history.state as { advocateOverlay?: number } | null)?.advocateOverlay) location.replace(`${base}${s.path}`);
    else location.href = `${base}${s.path}`;
  };

  /** The text the rows were found for. */
  let queried = '';
  /** The box's text when Enter was pressed before the list's file came. */
  let pendingEnter: string | null = null;
  function update() {
    const text = input.value;
    queried = text;
    if (!text.trim()) {
      shown = [];
      list.replaceChildren();
      status.textContent = '';
      open(false);
      return;
    }
    if (!suggester) {
      // On a slow phone the list takes a few seconds the first time: say so, not nothing (the gap hunt,
      // 2026-12-17: the box had looked dead for about 7 s).
      void load();
      shown = [];
      list.replaceChildren();
      hint.hidden = true;
      empty.textContent = 'सुझाव आ रहे हैं…';
      empty.hidden = false;
      status.textContent = 'सुझाव आ रहे हैं';
      open(true);
      return;
    }
    empty.textContent = 'कोई सुझाव नहीं';
    // What was typed, not the Hindi the box wrote ("pocso 4", "o 7 r 11", "anticipatory bail"); the
    // box's own text if that finds nothing.
    const typed = hinglish.typedText();
    let result = suggester.query(typed, pageAct, 8, true);
    if (typed !== text && !result.suggestions.length) result = suggester.query(text, pageAct, 8, true);
    shown = result.suggestions;
    // The reading ("खोजा: …") only when it found something: never a guess at an English word's sound.
    hint.hidden = !result.reading || !shown.length;
    hint.textContent = result.reading ? `खोजा: ${result.reading}` : '';
    list.replaceChildren(...shown.map(row));
    empty.hidden = shown.length > 0;
    status.textContent = shown.length ? `${shown.length} सुझाव` : 'कोई सुझाव नहीं';
    setActive(-1);
    open(true);
  }

  function row(s: Suggestion, i: number): HTMLLIElement {
    const li = document.createElement('li');
    li.id = `suggest-${i}`;
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', 'false');
    const title = document.createElement('span');
    title.className = 'suggest-title';
    if (s.mark) {
      // Whole syllables: a highlight ending before a vowel sign or after a halant drew the sign on a
      // dotted circle ("जमानत◌ीय"; the gap hunt, 2026-12-17).
      let [from, to] = s.mark;
      while (from > 0 && /\p{M}/u.test(s.title[from]!)) from--;
      while (to < s.title.length && (/\p{M}/u.test(s.title[to]!) || s.title[to - 1] === '\u094D')) to++;
      const mark = document.createElement('mark');
      mark.textContent = s.title.slice(from, to);
      title.append(s.title.slice(0, from), mark, s.title.slice(to));
    } else title.textContent = s.title;
    const sub = document.createElement('span');
    sub.className = 'suggest-sub';
    sub.textContent = s.sub;
    li.append(title, sub);
    // The box keeps the focus; the click opens the page.
    li.addEventListener('mousedown', (event) => event.preventDefault());
    li.addEventListener('click', () => go(s));
    return li;
  }

  input.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    const n = shown.length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!n) return;
      event.preventDefault();
      if (panel.hidden) open(true);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive(active < 0 ? (step > 0 ? 0 : n - 1) : (active + step + n) % n);
    } else if (event.key === 'Enter') {
      // Enter right after the last letter: the rows are for the text in the box, not the text of 80 ms
      // ago ("bns 103" had opened BNS 186; the gap hunt, 2026-12-17).
      if (active < 0 && suggester && input.value !== queried) {
        window.clearTimeout(timer);
        update();
      }
      if (!suggester && input.value.trim()) {
        // The list isn't here yet: the top row opens once it is.
        event.preventDefault();
        pendingEnter = input.value;
        void load();
        return;
      }
      if (!shown.length || panel.hidden) return;
      event.preventDefault();
      go(shown[active >= 0 ? active : 0]);
    } else if (event.key === 'Escape') {
      pendingEnter = null;
      // The first Esc closes the list, the next clears the box, the next closes it on a phone.
      event.preventDefault();
      event.stopPropagation();
      if (!panel.hidden) open(false);
      else if (input.value) {
        input.value = '';
        hinglish.reset();
        update();
      } else if (wrap.classList.contains('is-open')) closeOnPhone();
    } else if (event.key === 'Tab') open(false);
  });

  // On the front page, where most readers come to search (from a WhatsApp link), the file is fetched once
  // the page is idle, so the first word finds it there.
  if (location.pathname === `${base}/`) {
    const idle = (window as unknown as { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback;
    if (idle) idle(() => void load());
    else setTimeout(() => void load(), 2000);
  }
  // The file is fetched as the reader comes to the box, so it is there by the first word.
  for (const target of [wrap, ...openers]) {
    target?.addEventListener('pointerenter', () => void load(), { once: true });
    target?.addEventListener('touchstart', () => void load(), { once: true, passive: true });
  }
  input.addEventListener('focus', () => {
    void load();
    if (shown.length || (input.value.trim() && suggester)) update();
  });
  document.addEventListener('pointerdown', (event) => {
    if (!wrap.contains(event.target as Node) && !openers.some((b) => b.contains(event.target as Node))) open(false);
  });
  // The header scrolls away with the page (PR Y), and its box with it; the list, fixed under the header up
  // to 980 px, would stay on screen alone, so it closes once the box is gone (not the phone's open box,
  // which is fixed with its list).
  addEventListener(
    'scroll',
    () => {
      if (!panel.hidden && !wrap.classList.contains('is-open') && wrap.getBoundingClientRect().bottom <= 0) open(false);
    },
    { passive: true },
  );

  // ---------------------------------------------------------------------------------------------
  // The mic (scripts/voice.ts): the words heard fill the box, in Hindi already, and the list opens; once
  // the words are settled, the top row is marked for a moment and then opened, as Enter does (the user's
  // ask, 2026-12-17: "when spoken, it should auto enter and give output"). Typing, a key or a tap in that
  // moment keeps the reader on the page; with no row, the list says so and stays.

  let spoken = 0;
  const cancelSpoken = () => {
    if (!spoken) return;
    window.clearTimeout(spoken);
    spoken = 0;
    // The reader stopped it: the row is no longer about to open, and the status says so no more.
    setActive(-1);
    status.textContent = '';
  };
  // Only a clear match opens by itself (the review of PR V: a spoken sentence's top row is a word match):
  // - a reference: a section word or a code's name right beside a number ("IPC 420", "धारा 302", "बीएनएस
  //   103", "section 498A"), the top row being that number (and that code, when one is named), and no
  //   letter left as a word of its own after it ("धारा 498 ए" is IPC 498A heard in pieces: the list);
  // - or the whole of what was said is the top row's own title ("चोरी", "दहेज मृत्यु").
  // Anything else only opens the list: "5 साल की सजा", "चेक बाउंस 138", "पति", "मेरे पति मुझे मारते हैं".
  const plain = (t: string) => t.normalize('NFC').toLowerCase().replace(/[।.,?!]/g, ' ').replace(/\s+/g, ' ').trim();
  // Sections only: an Order and its rules ("आदेश 39 नियम 1") have paths of their own, and the site has no
  // Constitution ("article 21"), so those words only open the list.
  const SECTION_WORD = new RegExp('^(?:' + ['धारा', 'धाराएं', 'सेक्शन', 'section', 'sec', 'dhara'].map((w) => w.normalize('NFC')).join('|') + ')$');
  const CODES: Record<string, string> = {
    ipc: 'ipc', 'आईपीसी': 'ipc', crpc: 'crpc', 'सीआरपीसी': 'crpc', bns: 'bns', 'बीएनएस': 'bns',
    bnss: 'bnss', 'बीएनएसएस': 'bnss', bsa: 'bsa', 'बीएसए': 'bsa', iea: 'iea', 'आईईए': 'iea', cpc: 'cpc', 'सीपीसी': 'cpc',
  };
  // Read in one Unicode form, as `plain()` gives the words.
  const CODE_OF = new Map(Object.entries(CODES).map(([k, v]) => [k.normalize('NFC'), v]));
  const LETTER = /^(?:[a-z]|ए|बी|सी|डी|ई|एफ|जी|एच|क|ख|ग|घ)$/;
  const clear = (text: string, s: Suggestion) => {
    const words = plain(text).split(' ');
    const at = words.findIndex((w) => /^\d+[a-z]?$/.test(w));
    if (at >= 0) {
      if (words.length > 4 || LETTER.test(words[at + 1] ?? '')) return false;
      const before = words[at - 1] ?? '';
      // A code named ("आईपीसी 420", "बीएनएस धारा 103"); with a section word alone, the page's own Act ("धारा
      // 302" on a BNS page), and on a page of no Act nothing opens: BNS 302 and BNSS 302 are both there.
      const named = CODE_OF.get(before) ?? (SECTION_WORD.test(before) ? CODE_OF.get(words[at - 2] ?? '') : undefined);
      const code = named ?? (SECTION_WORD.test(before) ? pageAct : undefined);
      if (!code) return false;
      const parts = s.path.split('/').filter(Boolean);
      if (code && parts[0] !== code) return false;
      return (parts[parts.length - 1] ?? '').toLowerCase() === words[at];
    }
    return words.length <= 3 && plain(s.title) === words.join(' ');
  };
  input.addEventListener('input', cancelSpoken);
  addEventListener('pagehide', cancelSpoken);
  document.addEventListener('keydown', cancelSpoken, true);
  document.addEventListener('pointerdown', cancelSpoken, true);

  attachVoice(document.getElementById('searchMic') as HTMLButtonElement, {
    field: input,
    start() {
      cancelSpoken();
      void load();
    },
    heard(text, final) {
      cancelSpoken();
      input.value = text;
      hinglish.reset();
      if (!final) {
        schedule();
        return;
      }
      update();
      if (!text) return;
      void load().then(() => {
        if (input.value !== text) return;
        update();
        if (!shown.length) return;
        open(true);
        if (!clear(text, shown[0]!)) return;
        setActive(0);
        status.textContent = `खुल रहा है: ${shown[0]!.title}`;
        spoken = window.setTimeout(() => {
          spoken = 0;
          if (input.value === text) go(shown[0]);
        }, 800);
      });
    },
  });

  // ---------------------------------------------------------------------------------------------
  // Phones: the button opens the box under the topbar.

  // Back on a phone closes the open box (back.ts).
  const shutByBack = () => {
    wrap.classList.remove('is-open');
    for (const b of openers) b.setAttribute('aria-expanded', 'false');
    open(false);
    openedBy = null;
  };
  const closeOnPhone = () => {
    backClosed(shutByBack);
    wrap.classList.remove('is-open');
    for (const b of openers) b.setAttribute('aria-expanded', 'false');
    (openedBy ?? opener)?.focus();
    openedBy = null;
  };
  const toggle = (by: HTMLElement) => {
    // On the phone's `/` the box is already in the page (Landing.astro): take the reader to it.
    if (wrap.closest('.landing')) {
      wrap.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      input.focus({ preventScroll: true });
      return;
    }
    if (wrap.classList.contains('is-open')) closeOnPhone();
    else {
      wrap.classList.add('is-open');
      for (const b of openers) b.setAttribute('aria-expanded', 'true');
      openedBy = by;
      backOpened(shutByBack);
      input.focus();
    }
  };
  for (const b of openers) b.addEventListener('click', () => toggle(b));
  // Its own close button, shown while it is open on a phone (an installed app or iOS has no Back key).
  document.getElementById('searchClose')?.addEventListener('click', () => {
    if (wrap.classList.contains('is-open')) closeOnPhone();
  });
  // A tap outside it closes it too, not only its list.
  document.addEventListener('pointerdown', (event) => {
    const target = event.target as Node;
    if (wrap.classList.contains('is-open') && !wrap.contains(target) && !openers.some((b) => b.contains(target))) closeOnPhone();
  });
  // Widened past 980 px (a tablet turned), the box is the header's again: shut the phone's state.
  matchMedia('(max-width: 980px)').addEventListener('change', (e) => {
    if (!e.matches && wrap.classList.contains('is-open')) closeOnPhone();
  });
}
