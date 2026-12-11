// Hindi typed in Roman letters, shared by the topbar's box (scripts/suggest.ts) and the AI सहायक's box
// (scripts/assistant.ts). A word in Roman letters turns Hindi when it ends ("dahej " → "दहेज "), unless
// the "अ/A" switch is off; Backspace right after brings the Roman word back, as Google's input tools do.
// A Hindi word with a slip is fixed the same way when it ends ("शिक्यायत " → "शिकायत ", Suggester's
// `correctWord`), and Backspace brings back what was typed.
// A word being composed (phone keyboards, IMEs) is left alone until it is done.
import type { Suggester } from '../lib/suggest-query';
import { loadWords } from './suggest-data';

type Field = HTMLInputElement | HTMLTextAreaElement;

// -----------------------------------------------------------------------------------------------
// The "अ/A" switch: one setting for every box on the page, kept for the next visit.

const KEY = 'suggest-hindi';
const switches = new Set<HTMLElement>();
let toHindi = read();

function read(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export const hindiOn = () => toHindi;

/** A button that turns the conversion on and off; every such button on the page shows the same. */
export function attachSwitch(button: HTMLElement, field: Field) {
  switches.add(button);
  button.setAttribute('aria-pressed', String(toHindi));
  button.addEventListener('click', () => {
    toHindi = !toHindi;
    try {
      localStorage.setItem(KEY, toHindi ? 'on' : 'off');
    } catch {
      /* private mode: for this page only */
    }
    for (const b of switches) b.setAttribute('aria-pressed', String(toHindi));
    field.focus();
  });
}

// -----------------------------------------------------------------------------------------------
// A field.

interface Converted {
  start: number;
  /** Where the Hindi word and its space end. */
  end: number;
  /** What was typed: the Roman word, or the Hindi word as spelled. */
  roman: string;
}

export interface Hinglish {
  /** The words typed before the suggestions arrived, once they have: each finished Roman word in Hindi. */
  convertTyped(): void;
  /** The field's text was replaced: what was converted is no longer where it was. */
  reset(): void;
}

/** `changed` runs after every edit the reader makes, and after a word is put back by Backspace. */
export function attachHinglish(field: Field, suggester: () => Suggester | undefined, changed: () => void): Hinglish {
  let last: Converted | undefined;
  /** A word put back in Roman letters by Backspace: it stays so. */
  let kept: { start: number; roman: string } | undefined;

  const convertBeforeCaret = () => {
    const s = suggester();
    if (!toHindi || !s || field.selectionStart !== field.selectionEnd) return;
    const caret = field.selectionStart ?? field.value.length;
    const before = field.value.slice(0, caret);
    // A word ends with a space, or with a line break in a box of several lines.
    const match = /(^|[^A-Za-z])([A-Za-z]+)([ \n])$/.exec(before);
    if (!match) {
      fixHindi(s, before, caret);
      return;
    }
    const roman = match[2]!;
    const end = match[3]!;
    const start = caret - roman.length - 1;
    if (kept && kept.start === start && kept.roman === roman) return;
    // Two Roman words that are one Hindi phrase ("gujara bhatta" → "गुजारा भत्ता").
    if (end === ' ' && last && last.end === start) {
      const phrase = s.convertPhrase([last.roman, roman]);
      if (phrase) {
        field.setRangeText(`${phrase} `, last.start, caret, 'end');
        last = { start: last.start, end: last.start + phrase.length + 1, roman: `${last.roman} ${roman}` };
        return;
      }
    }
    const hindi = s.convertWord(roman);
    if (!hindi || hindi === roman) return;
    field.setRangeText(`${hindi}${end}`, start, caret, 'end');
    last = end === ' ' ? { start, end: start + hindi.length + 1, roman } : undefined;
  };

  /** A Hindi word just ended: spelled right, if it was a slip. */
  const fixHindi = (s: Suggester, before: string, caret: number) => {
    const match = /(^|[^\u0900-\u0963\u0970-\u097F])([\u0900-\u0963\u0970-\u097F]+)([ \n])$/.exec(before);
    if (!match) return;
    const typed = match[2]!;
    const end = match[3]!;
    const start = caret - typed.length - 1;
    if (kept && kept.start === start && kept.roman === typed) return;
    if (!s.canCorrect) {
      // The words come with the first Hindi word; then what was typed so far is fixed too.
      loadWords(s).then(() => {
        convertTyped();
        changed();
      }, () => {});
      return;
    }
    const fixed = s.correctWord(typed);
    if (!fixed || fixed === typed) return;
    field.setRangeText(`${fixed}${end}`, start, caret, 'end');
    last = end === ' ' ? { start, end: start + fixed.length + 1, roman: typed } : undefined;
  };

  const convertTyped = () => {
    const s = suggester();
    if (!toHindi || !s || document.activeElement !== field) return;
    const caret = field.selectionStart ?? field.value.length;
    const before = field.value.slice(0, caret);
    const converted = before
      .replace(/(^|[^A-Za-z])([A-Za-z]+)(?=[ \n])/g, (whole, lead: string, roman: string) => `${lead}${s.convertWord(roman) ?? roman}`)
      .replace(/(^|[^\u0900-\u0963\u0970-\u097F])([\u0900-\u0963\u0970-\u097F]+)(?=[ \n])/g, (whole, lead: string, hindi: string) => `${lead}${s.correctWord(hindi) ?? hindi}`);
    if (converted === before) return;
    field.setRangeText(converted, 0, caret, 'end');
    last = kept = undefined;
  };

  field.addEventListener('beforeinput', (event) => {
    // Backspace right after a conversion: the Roman word, without its space.
    if (event.inputType === 'deleteContentBackward' && last && field.selectionStart === last.end && field.selectionEnd === last.end) {
      event.preventDefault();
      const { start, end, roman } = last;
      field.setRangeText(roman, start, end, 'end');
      kept = { start, roman: roman.split(' ').at(-1)! };
      last = undefined;
      changed();
      return;
    }
    // Any other deletion moves the text: what was converted is no longer where it was.
    if (event.inputType.startsWith('delete')) last = undefined;
  });
  field.addEventListener('input', (event) => {
    if (!(event as InputEvent).isComposing) convertBeforeCaret();
    changed();
  });
  field.addEventListener('compositionend', () => {
    convertBeforeCaret();
    changed();
  });

  return {
    convertTyped,
    reset: () => {
      last = kept = undefined;
    },
  };
}
