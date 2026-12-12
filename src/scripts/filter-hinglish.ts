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

/** The words the Act bar leaves as typed: "order 21 rule 58" is read as आदेश 21 नियम 58, but the
 * converter would write "rule" as रुले. */
const KEEP = /^(order|rule)$/i;

/** A filter box reads Roman letters: `changed` runs when the readings arrive or, with `convert`, the
 * box rewrites a word, so the list is filtered again (it may come after the reader has left the box). */
export function attachFilter(input: HTMLInputElement, changed: () => void, convert: boolean): void {
  const hinglish = convert ? attachHinglish(input, () => suggester, changed, undefined, (word) => KEEP.test(word)) : undefined;
  waiting.add(() => {
    if (document.activeElement === input) hinglish?.convertTyped();
    if (input.value.trim()) changed();
  });
  input.addEventListener('input', () => {
    if (!suggester && LATIN.test(input.value)) load();
  });
}

/** What a query finds: per word, the strings any of which it matches (lower-cased): the word itself,
 * and a Roman word's Hindi words (Suggester.readings). A word to drop ("ki", "of", की, धारा) is left
 * out; a Roman word of one or two letters is not read ("ni" would be नि, inside every अधिनियम). */
export function terms(query: string): string[][] {
  const tokens = query.toLowerCase().match(WORD) ?? [];
  const partial = !/[\s,.;:]$/.test(query);
  const out: string[][] = [];
  tokens.forEach((token, i) => {
    const prefix = partial && i === tokens.length - 1;
    const read = suggester ? suggester.readings(token, prefix) : [];
    if (read === null) return;
    out.push(hindiOn() && !/^[a-z]{1,2}$/.test(token) ? [token, ...read] : [token]);
  });
  return out;
}

/** "खोजा: भारत", as the topbar's box shows it, when a word was read from Roman letters. */
export function readingOf(query: string): string | undefined {
  const words = terms(query);
  if (!words.some((alts) => alts.length > 1)) return undefined;
  return words.map((alts) => alts[1] ?? alts[0]).join(' ');
}

/** How many of the words `text` (lower-cased) has, each by any of its strings: a Roman word at the
 * start of a word ("ni" → "ni act", not "laundering"), anything else anywhere (Hindi words inflect). */
const atStart = new Map<string, RegExp>();
const found = (text: string, a: string) => {
  if (!/^[a-z]+$/.test(a)) return text.includes(a);
  let re = atStart.get(a);
  if (!re) atStart.set(a, (re = new RegExp(`(^|[^a-z])${a}`)));
  return re.test(text);
};
export const score = (text: string, words: string[][]) => words.filter((alts) => alts.some((a) => found(text, a))).length;

/** Which items to show: those with every word or, if none has them all, those with the most (a word
 * no title has, "kanoon" in "dahej ka kanoon", "saza" in "chori ki saza", doesn't empty the list).
 * `scores[i]` is item i's score; all are shown when there are no words. */
export function shown(scores: number[], words: number): boolean[] {
  if (!words) return scores.map(() => true);
  const best = Math.max(0, ...scores);
  return scores.map((n) => best > 0 && n === best);
}
