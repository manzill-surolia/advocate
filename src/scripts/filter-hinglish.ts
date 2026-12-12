// Hindi typed in Roman letters, and English, in the two filter boxes: the left rail's "40 कानूनों में
// खोजें…" (scripts/catalog.ts) and the Act bar's "531 धाराओं में खोजें…" (scripts/nav.ts), as the
// topbar's box reads them (the user's ask, 2026-12-12: "bhar" found nothing there).
// - A word being typed is read as the topbar's box reads it (Suggester.readings): "bhar" finds भार,
//   भारत, भारतीय; "dowry" दहेज; "murder" हत्या; words to drop ("ki", "section") are dropped.
// - In the Act bar, a finished Roman word turns Hindi in the box (scripts/hinglish.ts, the same अ/A
//   setting; Backspace brings it back). Not in the left rail, where Acts are typed by their
//   abbreviations ("ni act", "pocso"): there "ni " would become नई and find nothing.
// The suggestions' file (/suggest.json, shared with the topbar's box) is fetched on the first Roman
// letter typed, so a reader typing Hindi fetches nothing more.
import type { Suggester } from '../lib/suggest-query';
import { attachHinglish, hindiOn } from './hinglish';
import { loadSuggester } from './suggest-data';

let suggester: Suggester | undefined;
let loading: Promise<Suggester | undefined> | undefined;
const waiting = new Set<() => void>();

function load() {
  const src = document.getElementById('siteSearchWrap')?.dataset.src;
  if (!src) return;
  loading ??= loadSuggester(src).then(
    (s) => {
      suggester = s;
      for (const ready of waiting) ready();
      return s;
    },
    () => {
      loading = undefined;
      return undefined;
    },
  );
}

const LATIN = /[A-Za-z]/;
const WORD = /[\p{L}\p{M}\p{N}]+/gu;

/** A filter box reads Roman letters: `changed` runs when the readings arrive or, with `convert`, the
 * box rewrites a word, so the list is filtered again. */
export function attachFilter(input: HTMLInputElement, changed: () => void, convert: boolean): void {
  const hinglish = convert ? attachHinglish(input, () => suggester, changed) : undefined;
  waiting.add(() => {
    if (document.activeElement === input) hinglish?.convertTyped();
    if (input.value.trim()) changed();
  });
  input.addEventListener('input', () => {
    if (!suggester && LATIN.test(input.value)) load();
  });
}

/** What a query finds: per word, the strings any of which it matches (lower-cased): the word itself,
 * and a Roman word's Hindi words. A word to drop is left out; a Roman word of one or two letters is
 * not read ("ni" would be नि, inside every अधिनियम). */
export function terms(query: string): string[][] {
  const tokens = query.toLowerCase().match(WORD) ?? [];
  const partial = !/[\s,.;:]$/.test(query);
  const out: string[][] = [];
  tokens.forEach((token, i) => {
    const prefix = partial && i === tokens.length - 1;
    const read = suggester && hindiOn() && /^[a-z]{3,}$/.test(token) ? suggester.readings(token, prefix) : [];
    if (read === null) return;
    out.push([token, ...read]);
  });
  return out;
}

/** "खोजा: भारत", as the topbar's box shows it, when a word was read from Roman letters. */
export function readingOf(query: string): string | undefined {
  const words = terms(query);
  if (!words.some((alts) => alts.length > 1)) return undefined;
  return words.map((alts) => alts[1] ?? alts[0]).join(' ');
}

/** Every word found in `text` (lower-cased), each by any of its strings: a Roman word at the start of
 * a word ("ni" → "ni act", not "laundering"), anything else anywhere (Hindi words inflect). */
export const matches = (text: string, words: string[][]) =>
  words.every((alts) => alts.some((a) => (/^[a-z]+$/.test(a) ? new RegExp(`(^|[^a-z])${a}`).test(text) : text.includes(a))));
