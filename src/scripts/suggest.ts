// The topbar's box (src/components/SiteSearch.astro): suggestions as you type, from /suggest.json, read
// by src/lib/suggest-query.ts. A word typed in Roman letters turns Hindi when it ends ("dahej " →
// "दहेज "), unless the "अ/A" switch is off; Backspace right after brings the Roman word back.
import { Suggester, type Suggestion, type SuggestData } from '../lib/suggest-query';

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
  const base = wrap.dataset.base ?? '';
  const pageAct = wrap.dataset.act || undefined;

  let suggester: Suggester | undefined;
  let loading: Promise<void> | undefined;
  const load = () =>
    (loading ??= fetch(wrap.dataset.src!)
      .then((response) => response.json() as Promise<SuggestData>)
      .then((data) => {
        suggester = new Suggester(data);
        convertTyped();
        if (input.value.trim()) update();
      })
      .catch(() => {
        loading = undefined;
      }));

  // ---------------------------------------------------------------------------------------------
  // The "अ/A" switch: Roman words into Hindi, on unless the reader turned it off.

  const KEY = 'suggest-hindi';
  let toHindi = localStorage.getItem(KEY) !== 'off';
  const showSwitch = () => scriptToggle.setAttribute('aria-pressed', String(toHindi));
  showSwitch();
  scriptToggle.addEventListener('click', () => {
    toHindi = !toHindi;
    localStorage.setItem(KEY, toHindi ? 'on' : 'off');
    showSwitch();
    input.focus();
  });

  // ---------------------------------------------------------------------------------------------
  // A Roman word, once ended by a space, in Hindi.

  interface Converted {
    start: number;
    /** Where the Hindi word and its space end. */
    end: number;
    roman: string;
  }
  let last: Converted | undefined;
  /** A word put back in Roman letters by Backspace: it stays so. */
  let kept: { start: number; roman: string } | undefined;

  const convertBeforeCaret = () => {
    if (!toHindi || !suggester || input.selectionStart !== input.selectionEnd) return;
    const caret = input.selectionStart ?? input.value.length;
    const before = input.value.slice(0, caret);
    const match = /(^|[^A-Za-z])([A-Za-z]+) $/.exec(before);
    if (!match) return;
    const roman = match[2]!;
    const start = caret - roman.length - 1;
    if (kept && kept.start === start && kept.roman === roman) return;
    // Two Roman words that are one Hindi phrase ("gujara bhatta" → "गुजारा भत्ता").
    if (last && last.end === start) {
      const phrase = suggester.convertPhrase([last.roman, roman]);
      if (phrase) {
        input.setRangeText(`${phrase} `, last.start, caret, 'end');
        last = { start: last.start, end: last.start + phrase.length + 1, roman: `${last.roman} ${roman}` };
        return;
      }
    }
    const hindi = suggester.convertWord(roman);
    if (!hindi || hindi === roman) return;
    input.setRangeText(`${hindi} `, start, caret, 'end');
    last = { start, end: start + hindi.length + 1, roman };
  };

  /** The words typed before the suggestions arrived, once they have: each finished Roman word in Hindi. */
  const convertTyped = () => {
    if (!toHindi || !suggester || document.activeElement !== input) return;
    const caret = input.selectionStart ?? input.value.length;
    const before = input.value.slice(0, caret);
    const converted = before.replace(/(^|[^A-Za-z])([A-Za-z]+)(?= )/g, (whole, lead: string, roman: string) => `${lead}${suggester!.convertWord(roman) ?? roman}`);
    if (converted === before) return;
    input.setRangeText(converted, 0, caret, 'end');
    last = kept = undefined;
  };

  input.addEventListener('beforeinput', (event) => {
    // Backspace right after a conversion: the Roman word, without its space, as Google's input tools do.
    if (event.inputType === 'deleteContentBackward' && last && input.selectionStart === last.end && input.selectionEnd === last.end) {
      event.preventDefault();
      const { start, end, roman } = last;
      input.setRangeText(roman, start, end, 'end');
      kept = { start, roman: roman.split(' ').at(-1)! };
      last = undefined;
      schedule();
      return;
    }
    // Any other deletion moves the text: what was converted is no longer where it was.
    if (event.inputType.startsWith('delete')) last = undefined;
  });

  input.addEventListener('input', (event) => {
    const e = event as InputEvent;
    // A word being composed (phone keyboards, IMEs) is left alone until it is done.
    if (!e.isComposing) convertBeforeCaret();
    schedule();
  });
  input.addEventListener('compositionend', () => {
    convertBeforeCaret();
    schedule();
  });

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
    if (s) location.href = `${base}${s.path}`;
  };

  function update() {
    const text = input.value;
    if (!text.trim()) {
      shown = [];
      list.replaceChildren();
      status.textContent = '';
      open(false);
      return;
    }
    if (!suggester) {
      void load();
      return;
    }
    const result = suggester.query(text, pageAct);
    shown = result.suggestions;
    hint.hidden = !result.reading;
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
      const [from, to] = s.mark;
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
      if (!n || panel.hidden) return;
      event.preventDefault();
      go(shown[active >= 0 ? active : 0]);
    } else if (event.key === 'Escape') {
      // The first Esc closes the list, the next clears the box, the next closes it on a phone.
      event.preventDefault();
      event.stopPropagation();
      if (!panel.hidden) open(false);
      else if (input.value) {
        input.value = '';
        last = kept = undefined;
        update();
      } else if (wrap.classList.contains('is-open')) closeOnPhone();
    } else if (event.key === 'Tab') open(false);
  });

  // The file is fetched as the reader comes to the box, so it is there by the first word.
  for (const target of [wrap, opener]) {
    target?.addEventListener('pointerenter', () => void load(), { once: true });
    target?.addEventListener('touchstart', () => void load(), { once: true, passive: true });
  }
  input.addEventListener('focus', () => {
    void load();
    if (shown.length || (input.value.trim() && suggester)) update();
  });
  document.addEventListener('pointerdown', (event) => {
    if (!wrap.contains(event.target as Node) && event.target !== opener) open(false);
  });

  // ---------------------------------------------------------------------------------------------
  // Phones: the button opens the box under the topbar.

  const closeOnPhone = () => {
    wrap.classList.remove('is-open');
    opener?.setAttribute('aria-expanded', 'false');
    opener?.focus();
  };
  opener?.addEventListener('click', () => {
    if (wrap.classList.contains('is-open')) closeOnPhone();
    else {
      wrap.classList.add('is-open');
      opener.setAttribute('aria-expanded', 'true');
      input.focus();
    }
  });
}
