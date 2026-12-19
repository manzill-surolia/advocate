// Hindi typed in Roman letters, shared by the topbar's box (scripts/suggest.ts) and the AI सहायक's box
// (scripts/assistant.ts). A word in Roman letters turns Hindi when it ends, with a space, a new line or
// a mark ("dahej " → "दहेज ", "kya karu?" → "क्या करूं?"), unless
// the "अ/A" switch is off; Backspace right after brings the Roman word back, as Google's input tools do.
// Who writes the word, in order (src/transliterate/engine.ts, docs/TRANSLITERATE.md): the site's own
// lists, then Google's transliteration engine with the sentence's earlier words as context, then the
// site's own converter if Google doesn't answer in time. A row of chips under the box offers the word's
// other spellings (src/transliterate/chips.ts).
// A Hindi word with a slip is fixed when it ends ("शिक्यायत " → "शिकायत ", Suggester's `correctWord`),
// and Backspace brings back what was typed.
// A sentence typed in English stays as typed (src/transliterate/english.ts): once it shows itself
// English ("my brother …", "also when …"), what the box wrote in it goes back to what was typed.
// A word being composed (phone keyboards, IMEs) is left alone until it is done.
import type { Suggester } from '../lib/suggest-query';
import { chipRow, type ChipRow } from '../transliterate/chips';
import { CONTEXT, REVISE, transliterate, type Source } from '../transliterate/engine';
import { englishFrom, SENTENCE_END } from '../transliterate/english';
import { googleSource } from '../transliterate/google';
import { localSources } from '../transliterate/local';
import { loadWords } from './suggest-data';

type Field = HTMLInputElement | HTMLTextAreaElement;

// -----------------------------------------------------------------------------------------------
// The "अ/A" switch: one setting for every box on the page, kept for the next visit. Off, nothing is
// converted and nothing is sent to Google.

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

/** Google's engine, one for the page: its answers are kept for both boxes. */
const google = googleSource();

// -----------------------------------------------------------------------------------------------
// A field.

/** A word in the run of words being typed: written by the box, or left as typed. */
interface Word {
  start: number;
  /** What is in the box now. */
  text: string;
  /** What was typed: the Roman word (two, for a phrase), or the Hindi word as spelled. */
  typed: string;
  /** Who wrote it; none: left as typed. */
  source?: Source;
  /** The reader picked it from the chips: Google's second look leaves it. */
  picked?: boolean;
}

/** Everyday words the site's lists don't hold but a reader means as often as the word the box wrote, so
 * they stay as choices beside it: "sir" is सिर or सर, "par" पर or पैर. The lists aren't widened instead:
 * a word there also changes how Roman words are written. */
const CHIP_WORDS = new Set(['सर', 'पैर', 'बाल', 'हाथ', 'आंख', 'नाक', 'कान', 'पेट', 'गला', 'गर्दन', 'पीठ', 'कमर', 'छाती', 'मुंह', 'दांत', 'पेड़', 'बार', 'दिल', 'सिर']);
const LETTERS = /[A-Za-z]/;
/** Abbreviations a "." follows: they stay as typed ("Rs. 5000", "Mr. Sharma"). */
const ABBREVIATION = /^(mr|mrs|ms|dr|rs|smt|shri|sh|vs|etc|ltd|pvt|govt|no|sec|art)$/i;
/** A Roman word glued to one of these is part of something typed as it is, never Hinglish: "498A",
 * "www.google.com", "a@b.in", "3:30pm", "e-mail", "file_2"; not the dots of an ellipsis
 * ("nahi...kya"). */
const GLUED = /[0-9.:@/_-]/;
/** An apostrophe, straight or curly (iOS types ’): "don't", "ma’am". */
const APOSTROPHE = /[A-Za-z]['’]$/;
const DEVANAGARI = /[\u0900-\u0963\u0970-\u097F]/;

export interface Hinglish {
  /** The words typed before the suggestions arrived, once they have: each finished Roman word in Hindi
   * (from `at`, for a paste). */
  convertTyped(at?: number): void;
  /** The field's text was replaced: what was converted is no longer where it was. */
  reset(): void;
  /** Text put in the box as it should stay (the AI सहायक's ready question, "पुलिस FIR …"): while the box
   * still starts with it, a later pass over the typed words begins after it. Cleared by reset(). */
  keep(text: string): void;
  /** Before the text is used (the AI सहायक's question is sent): the last word too, and every word
   * still waiting for Google; never more than about two seconds. */
  settle(): Promise<void>;
  /** The field's text with each word the box wrote put back as it was typed ("पोक्सो 4" → "pocso 4"):
   * what the search reads, as the suggestions understand Roman words themselves and Act names, the CPC's
   * "o 7 r 11" and English phrases are lost once written in Hindi (the gap hunt, 2026-12-17). */
  typedText(): string;
}

/** `changed` runs after every edit the reader makes, after a word is written, and after a word is put
 * back by Backspace. `chips`: where the "did you mean" row goes. */
export function attachHinglish(field: Field, suggester: () => Suggester | undefined, changed: () => void, chips?: HTMLElement): Hinglish {
  /** The run of words being typed, each right after the one before; the last few. */
  let run: Word[] = [];
  /** Every word the box wrote or left since the text was last replaced, for an English sentence to
   * put back. */
  let all: Word[] = [];
  /** A word put back in Roman letters by Backspace, or picked as typed: it stays so. */
  let kept: { start: number; typed: string } | undefined;
  let queue: Promise<unknown> = Promise.resolve();
  /** Words that ended and wait their turn to be written (`later`): where each starts. */
  const waiting = new Set<{ start: number }>();

  const at = (start: number, text: string) => field.value.slice(start, start + text.length) === text;
  const present = (w: Word) => at(w.start, w.text);

  /** Every change the box makes to the text: the caret stays where the reader has it, and the words
   * after the change, written or waiting, move with it. Returns how much longer the text got. */
  const edit = (from: number, to: number, text: string) => {
    const delta = text.length - (to - from);
    const caretAtEnd = field.selectionStart === to && field.selectionEnd === to;
    field.setRangeText(text, from, to, 'preserve');
    // 'preserve' puts a caret at the changed text's end back at its start: it goes after the new text.
    if (caretAtEnd) field.setSelectionRange(from + text.length, from + text.length);
    for (const w of new Set<{ start: number }>([...run, ...all, ...waiting])) if (w.start >= to && w.start > from) w.start += delta;
    return delta;
  };

  /** Puts `text` in a word's place. Returns how much longer the text got. */
  const replace = (word: Word, text: string) => {
    const delta = edit(word.start, word.start + word.text.length, text);
    word.text = text;
    return delta;
  };

  const row: ChipRow | undefined = chips
    ? chipRow(chips, (text) => {
        const word = run.at(-1);
        if (!word || !present(word)) return;
        replace(word, text);
        word.picked = true;
        if (text === word.typed) {
          word.source = undefined;
          kept = { start: word.start, typed: word.typed };
        }
        field.focus();
        changed();
      })
    : undefined;

  const remember = (word: Word) => {
    run.push(word);
    run = run.slice(-(CONTEXT + 1));
    all.push(word);
    if (all.length > 400) all = all.slice(-200);
  };

  /** Where the sentence that `pos` is in starts. */
  const sentenceStart = (pos: number) => {
    let i = pos - 1;
    while (i >= 0 && !SENTENCE_END.test(field.value[i]!)) i--;
    return i + 1;
  };

  /** The sentence's words from `from` to `to`, as typed (a word the box wrote, as it was typed), each
   * with where it starts. */
  const typedWords = (from: number, to: number): { text: string; start: number }[] => {
    const out: { text: string; start: number }[] = [];
    // Words and marks apart ("लिखी" and ","): a mark can end a clause.
    let past = from;
    for (const m of field.value.slice(from, to).matchAll(/[A-Za-z'’]+|[\p{L}\p{M}\p{N}]+|[^\s\p{L}\p{M}\p{N}'’]+/gu)) {
      const start = from + m.index!;
      if (start < past) continue;
      const word = all.find((w) => w.start === start && present(w));
      for (const text of word ? word.typed.split(' ') : [m[0]]) out.push({ text, start });
      past = start + (word ? word.text.length : m[0].length);
    }
    return out;
  };

  /** A Roman word that ends at `start` + its length (followed by `end`, or by nothing for the last word
   * of a question), written. Returns where the word ends now. */
  const writeWord = async (start: number, typed: string, end: string): Promise<number> => {
    const s = suggester();
    const still = () =>
      at(start, typed) && (end ? field.value[start + typed.length] === end : !LETTERS.test(field.value[start + typed.length] ?? ''));
    const prev = field.value[start - 1] ?? '';
    const glued = GLUED.test(prev) && !(prev === '.' && field.value[start - 2] === '.');
    if (!toHindi || !s || !still() || LETTERS.test(prev) || glued) return start + typed.length;
    // The run goes on only if its last word is still there, just before this one.
    const last = run.at(-1);
    if (!last || !present(last) || last.start + last.text.length + 1 !== start) run = [];
    const before = run.at(-1);

    // An English sentence: what the box wrote in it, from where its English begins (a clause after a
    // Hindi one: "police ne … likhi, what should I do"), goes back to what was typed, and the word stays.
    // A word after an apostrophe ("don't", "ma'am", "D'Souza") is the end of a word typed in English:
    // it stays as typed, and the sentence only if it is English.
    const words = typedWords(sentenceStart(start), start);
    const apostrophe = APOSTROPHE.test(field.value.slice(0, start));
    if (apostrophe && words.length) words[words.length - 1]!.text += typed;
    else words.push({ text: typed, start });
    // A "?" ending the word: a question ("Is FIR mandatory?", english.ts).
    if (end === '?') words[words.length - 1]!.text += '?';
    const from = englishFrom(words.map((w) => w.text));
    const english = from !== null;
    if (apostrophe || english) {
      if (english) {
        const back = words[from]!.start;
        for (const w of all) {
          if (w.start >= back && w.start < start && w.text !== w.typed && present(w)) {
            start += replace(w, w.typed);
            w.source = undefined;
          }
        }
      }
      remember({ start, text: typed, typed });
      row?.hide();
      changed();
      return start + typed.length;
    }

    // "act" after an Act's short name ("ni act", "arms act", "dv act"): the name goes back as typed, and
    // "act" stays (the gap hunt, 2026-12-17: "ni act" had read "नई act", "new act").
    if (/^acts?$/i.test(typed)) {
      if (before && before.text !== before.typed && LETTERS.test(before.typed) && !before.typed.includes(' ') && present(before) && s.isActWord(before.typed)) {
        start += replace(before, before.typed);
        before.source = undefined;
      }
      remember({ start, text: typed, typed });
      row?.hide();
      changed();
      return start + typed.length;
    }
    // One letter stays as typed: "o 7 r 11" is the CPC's Order and rule, not "ो 7 र 11".
    if (typed.length === 1) {
      remember({ start, text: typed, typed });
      row?.hide();
      changed();
      return start + typed.length;
    }

    // Two Roman words that are one Hindi phrase ("gujara bhatta" → "गुजारा भत्ता").
    if (before && end !== '\n' && LETTERS.test(before.typed) && !before.typed.includes(' ') && field.value[start - 1] === ' ') {
      const phrase = s.convertPhrase([before.typed, typed]);
      if (phrase) {
        edit(before.start, start + typed.length, phrase);
        Object.assign(before, { text: phrase, typed: `${before.typed} ${typed}`, source: 'list' });
        row?.hide();
        changed();
        return before.start + phrase.length;
      }
    }
    if (kept && kept.start === start && kept.typed === typed) {
      remember({ start, text: typed, typed });
      return start + typed.length;
    }

    // The earlier Roman words, as context, each with the word of the run it belongs to.
    const owners: Word[] = [];
    const context: string[] = [];
    for (const w of run) {
      if (!LETTERS.test(w.typed)) continue;
      for (const part of w.typed.split(' ')) {
        owners.push(w);
        context.push(part);
      }
    }
    const afterHindi = DEVANAGARI.test(field.value.slice(0, start).trimEnd().slice(-1));
    const written = await transliterate([...context, typed], localSources(s, google), afterHindi);
    if (!toHindi || !still()) return start + typed.length;

    // Google's second look at the words before it, where Google wrote them and they are untouched.
    const seen = written.context ?? [];
    for (let back = 1; back <= Math.min(REVISE, seen.length); back++) {
      const w = owners[owners.length - back];
      const better = seen[seen.length - back];
      if (w && w.source === 'google' && !w.picked && !w.typed.includes(' ') && better && better !== w.text && present(w)) {
        start += replace(w, better);
      }
    }

    const word: Word = { start, text: typed, typed, source: written.source };
    // Never a "word" that begins with a vowel sign or another mark ("ांतिकिपटोरी" for "anticipatory"):
    // such a reading is no word at all, and the Roman word stays.
    if (written.hindi && written.hindi !== typed && !/^[\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962\u0963]/.test(written.hindi)) {
      edit(start, start + typed.length, written.hindi);
      word.text = written.hindi;
      // Only real words as the other choices (and the word as typed, always): a known word with no known
      // alternative gets no row (Backspace still brings the Roman word back).
      const real = written.choices.filter((c) => c !== word.text && (s.knowsWord(c) || CHIP_WORDS.has(c)));
      if (s.knowsWord(word.text) || CHIP_WORDS.has(word.text)) {
        if (real.length) row?.show(word.text, [word.text, ...real], typed);
        else row?.hide();
      } else row?.show(word.text, real.length ? [word.text, ...real] : written.choices, typed);
    } else row?.hide();
    remember(word);
    changed();
    return start + word.text.length;
  };

  /** A Hindi word just ended: spelled right, if it was a slip. */
  const fixHindi = (s: Suggester, start: number, typed: string) => {
    if (kept && kept.start === start && kept.typed === typed) return;
    if (!s.canCorrect) {
      // The words come with the first Hindi word; then what was typed so far is fixed too.
      loadWords(s).then(() => {
        convertTyped();
        changed();
      }, () => {});
      return;
    }
    const fixed = s.correctWord(typed);
    if (!fixed || fixed === typed || !at(start, typed)) return;
    edit(start, start + typed.length, fixed);
    remember({ start, text: fixed, typed, source: 'list' });
    row?.hide();
  };

  /** Runs one step after the ones before it, so the words are written in the order they were typed. */
  const enqueue = (step: () => unknown) => {
    queue = queue.then(step).catch(() => {});
    return queue;
  };

  /** A word that ended at `start`, written in its turn, wherever the words before it have moved it. */
  const later = (start: number, step: (start: number) => unknown) => {
    const place = { start };
    waiting.add(place);
    return enqueue(() => {
      waiting.delete(place);
      return step(place.start);
    });
  };

  const onWordEnd = () => {
    const s = suggester();
    if (!toHindi || !s || field.selectionStart !== field.selectionEnd) return;
    const caret = field.selectionStart ?? field.value.length;
    const before = field.value.slice(0, caret);
    // A word ends with a space or a line break in a box of several lines, or with a mark after a word
    // that stands alone ("likhi,", "karu?", "karu.."); "." and ":" only once a space follows
    // ("karu. "), so a link, an e-mail or "I.P.C." stays as typed.
    // A word after an ellipsis stands alone too ("nahi...kya?"); an abbreviation before one doesn't end
    // ("etc...").
    const roman = /(^|[^A-Za-z])([A-Za-z]+)([ \n])$/.exec(before) ?? /(^|[\s"'(“‘…]|\.\.)([A-Za-z]+)([,?!;।…]|\.\.)$/.exec(before);
    if (roman && !(/^(\.\.|…)$/.test(roman[3]!) && ABBREVIATION.test(roman[2]!))) {
      const typed = roman[2]!;
      const mark = roman[3]!;
      void later(caret - typed.length - mark.length, (start) => writeWord(start, typed, mark[0]!));
      return;
    }
    const dotted = /(^|[\s"'(“‘])([A-Za-z]+)([.:])[ \n]$/.exec(before);
    if (dotted && !(dotted[3] === '.' && ABBREVIATION.test(dotted[2]!))) {
      const typed = dotted[2]!;
      void later(caret - typed.length - 2, (start) => writeWord(start, typed, dotted[3]!));
      return;
    }
    const hindi = /(^|[^\u0900-\u0963\u0970-\u097F])([\u0900-\u0963\u0970-\u097F]+)[ \n,.?!;:]$/.exec(before);
    if (hindi) {
      const typed = hindi[2]!;
      void later(caret - typed.length - 1, (start) => fixHindi(s, start, typed));
    }
  };

  /** Every finished word before the caret, from `at` (0: the whole box; a paste: where it went in,
   * moved like a waiting word by the words written before it). */
  /** Text the box was given to keep as written (keep()). */
  let keptText = '';
  const convertTyped = (at = 0) => {
    const s = suggester();
    if (!toHindi || !s || document.activeElement !== field) return;
    if (keptText && field.value.startsWith(keptText)) at = Math.max(at, keptText.length);
    const place = { start: at };
    waiting.add(place);
    void enqueue(async () => {
      waiting.delete(place);
      // Each word's place is found after the one before it is written. `from` is where the word
      // before ends: the pattern starts at the space after it (a word must follow a non-letter).
      let from = Math.max(0, place.start - 1);
      for (;;) {
        const caret = field.selectionStart ?? field.value.length;
        const pattern = /(^|[^A-Za-z\u0900-\u0963\u0970-\u097F])([A-Za-z]+|[\u0900-\u0963\u0970-\u097F]+)(?=[ \n]|[,?!;।…]|\.\.|[.:](?:[ \n]|$))/g;
        pattern.lastIndex = from;
        const match = pattern.exec(field.value.slice(0, caret));
        if (!match) break;
        const start = match.index + match[1]!.length;
        const typed = match[2]!;
        // A Roman word that ends at a mark is a word only if it stands alone, as onWordEnd reads it.
        const end = field.value[start + typed.length] ?? '';
        // After an ellipsis, a word stands alone too ("nahi...kya?"); an abbreviation stays, before "." or
        // an ellipsis ("etc.", "etc...").
        const alone = /^$|[\s"'(“‘…]/.test(match[1]!) || (match[1] === '.' && field.value[start - 2] === '.');
        if (LETTERS.test(typed) && !/[ \n]/.test(end) && (!alone || ((end === '.' || end === '…') && ABBREVIATION.test(typed)))) {
          from = start + typed.length;
          continue;
        }
        if (LETTERS.test(typed)) from = await writeWord(start, typed, field.value[start + typed.length]!);
        else {
          const fixed = s.canCorrect ? s.correctWord(typed) : null;
          if (fixed && fixed !== typed) edit(start, start + typed.length, fixed);
          from = start + (fixed ?? typed).length;
        }
      }
    });
  };

  /** Where a paste goes in: only what was pasted is written, not words the reader kept as typed. */
  let pasteAt = 0;
  field.addEventListener('beforeinput', (event) => {
    if ((event as InputEvent).inputType === 'insertFromPaste') pasteAt = field.selectionStart ?? 0;
    // Backspace right after a word was written: the Roman word, without its space.
    const last = run.at(-1);
    const caret = field.selectionStart;
    if (
      event.inputType === 'deleteContentBackward' &&
      last?.source &&
      last.text !== last.typed &&
      caret === field.selectionEnd &&
      caret === last.start + last.text.length + 1 &&
      present(last)
    ) {
      event.preventDefault();
      edit(last.start, caret, last.typed);
      const lastTyped = last.typed.split(' ').at(-1)!;
      kept = { start: last.start + last.typed.length - lastTyped.length, typed: lastTyped };
      run.pop();
      row?.hide();
      changed();
    }
  });
  field.addEventListener('input', (event) => {
    if (!field.value.trim()) all = [];
    // A pasted sentence: each of its finished words, as if typed.
    if ((event as InputEvent).inputType === 'insertFromPaste') convertTyped(pasteAt);
    else if (!(event as InputEvent).isComposing) onWordEnd();
    // The chips belong to the last word written: they go once it is edited.
    const last = run.at(-1);
    if (row?.shown && (!last || !present(last))) row.hide();
    changed();
  });
  field.addEventListener('compositionend', () => {
    onWordEnd();
    changed();
  });
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && row?.shown) row.hide();
  });

  return {
    convertTyped,
    typedText: () => {
      let text = field.value;
      const done = new Set<number>();
      // The newest record of each place, from the end of the text back, so earlier places don't move.
      const s = suggester();
      const words = [...all].reverse().filter((w) => {
        if (done.has(w.start)) return false;
        done.add(w.start);
        // Not a word the reader picked from the chips, and only the words the search reads better as
        // typed (an Act's name, a letter, an English phrase's word); the rest as the box wrote them.
        return w.text !== w.typed && !w.picked && LETTERS.test(w.typed) && !w.typed.includes(' ') && present(w) && Boolean(s?.readsRomanBetter(w.typed));
      });
      for (const w of words.sort((a, b) => b.start - a.start)) text = text.slice(0, w.start) + w.typed + text.slice(w.start + w.text.length);
      return text;
    },
    keep: (text) => {
      keptText = text;
    },
    reset: () => {
      run = [];
      all = [];
      kept = undefined;
      keptText = '';
      row?.hide();
    },
    settle: () => {
      // The last word, if it is Roman and the caret is right after it, or after its mark ("karu?").
      const caret = field.selectionStart ?? field.value.length;
      const match = /(^|[^A-Za-z])([A-Za-z]+)([,.?!;:।…]*)$/.exec(field.value.slice(0, caret));
      // Not an abbreviation ("etc.", "Rs."), as when typed on.
      if (match && toHindi && suggester() && field.selectionStart === field.selectionEnd && !(/^(\.+|…)$/.test(match[3]!) && ABBREVIATION.test(match[2]!))) {
        const typed = match[2]!;
        const mark = match[3]!;
        void later(caret - mark.length - typed.length, (start) => writeWord(start, typed, mark.slice(0, 1)));
      }
      return Promise.race([queue.then(() => {}), new Promise<void>((resolve) => setTimeout(resolve, 2600))]);
    },
  };
}
