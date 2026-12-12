// Hindi typed in Roman letters, and English, in the two filter boxes: the left rail's "40 कानूनों में
// खोजें…" (scripts/catalog.ts) and the Act bar's "531 धाराओं में खोजें…" (scripts/nav.ts), as the
// topbar's box reads them (the user's ask, 2026-12-12: "bhar" found nothing there).
// - A word being typed is read as the topbar's box reads it (Suggester.readings): "bhar" finds भार,
//   भारत, भारतीय; "dowry" दहेज; "murder" हत्या; words to drop ("ki", "section") are dropped.
// - In the Act bar, a finished Roman word turns Hindi in the box (scripts/hinglish.ts, the same अ/A
//   setting; Backspace brings it back). Not in the left rail, where Acts are typed by their
//   abbreviations ("ni act", "pocso"): there "ni " would become नई and find nothing.
// The suggestions' file (/suggest.json, shared with the topbar's box, which fetches it as the pointer
// comes near) is fetched on the first letter typed: a Hindi word the statute says otherwise reads
// through it too ("बलात्कार" → बलात्संग).
import { normalize } from '../../mcp/src/words';
import { DROP_IN_FILTER, type Suggester } from '../lib/suggest-query';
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

const WORD = /[\p{L}\p{M}\p{N}]+/gu;

/** The words the Act bar leaves as typed: "order 21 rule 58", "o 39 r 1" are read as आदेश 21 नियम 58,
 * but the converter would write "rule" as रुले, "o" as ओ. */
const KEEP = /^(order|rule|o|r)$/i;

const ERA = /^(new|old|naya|naye|nai|purana|purane|purani)$/;

/** A filter box reads Roman letters: `changed` runs when the readings arrive or, with `convert`, the
 * box rewrites a word, so the list is filtered again (it may come after the reader has left the box). */
export function attachFilter(input: HTMLInputElement, changed: () => void, convert: boolean): void {
  const hinglish = convert ? attachHinglish(input, () => suggester, changed, undefined, (word) => KEEP.test(word)) : undefined;
  waiting.add(() => {
    if (document.activeElement === input) hinglish?.convertTyped();
    if (input.value.trim()) changed();
  });
  input.addEventListener('input', () => {
    // A letter, Roman or Hindi: a bare number ("302") never needs the index.
    if (!suggester && /\p{L}/u.test(input.value)) load();
  });
}

/** What a query finds: per word, the strings any of which it matches (normalized as the index is:
 * दण्ड = दंड, सज़ा = सजा): the word itself, and a Roman word's Hindi words (Suggester.readings; `names`:
 * the left rail, whose items are Acts; `ownAct`: the Act bar's Act, whose name is left out).
 * A word to drop ("ki", "of", की, धारा, कानून) is left out, before the index has loaded too; a Roman
 * word of one or two letters is not read ("ni" would be नि, inside every अधिनियम). */
export function terms(query: string, names = false, ownAct?: string): string[][] {
  const tokens = normalize(query).match(WORD) ?? [];
  const partial = !/[\s,.;:]$/.test(query);
  const out: string[][] = [];
  // The page's own Act named in its bar ("ipc 302" on the IPC's pages): every section has it. Alone
  // ("arms" on the Arms Act's pages), it is read as any other word.
  const own = (token: string) => !!ownAct && suggester?.actNamed(token) === ownAct;
  const others = tokens.some((t) => !DROP_IN_FILTER.has(t) && !own(t));
  tokens.forEach((token, i) => {
    const prefix = partial && i === tokens.length - 1;
    if (DROP_IN_FILTER.has(token)) return;
    if (others && own(token)) return;
    // The left rail's era words ("new", "old", "naya", "purana"; all-acts.ts' find text) as typed: the
    // index drops "new" and "old" as stop words, and reads "naya" as न्याय too (किशोर न्याय).
    if (names && ERA.test(token)) return void out.push([token]);
    const read = suggester ? suggester.readings(token, prefix, names) : [];
    if (read === null) return;
    out.push(hindiOn() && !/^[a-z]{1,2}$/.test(token) ? [token, ...read.map(normalize)] : [token]);
  });
  return out;
}

/** What the box shows under it: "खोजा: भारत" when a word was read from Roman letters (as the topbar's
 * box shows it), and a note when no item had every word and the closest are listed. */
export function hintOf(words: string[][], partial: boolean): string | undefined {
  const reading = words.some((alts) => alts.length > 1) ? `खोजा: ${words.map((alts) => alts[1] ?? alts[0]).join(' ')}` : '';
  const note = partial ? 'सभी शब्द नहीं मिले; सबसे नज़दीकी:' : '';
  return [reading, note].filter(Boolean).join(' · ') || undefined;
}

const atStart = new Map<string, RegExp>();
/** A Roman word at the start of a word ("ni" → "ni act", not "laundering"); a number as a whole
 * number ("1" not inside "21", "39" not inside "139"); a phrase by each of its words ("विवाह विच्छेद"
 * in "विवाह-विच्छेद", "संज्ञेय सूचना" in "संज्ञेय मामलों में सूचना"); anything else anywhere (Hindi
 * words inflect). `text` is normalized (normalizeText). */
const found = (text: string, a: string): boolean => {
  if (a.includes(' ')) return a.split(' ').every((part) => found(text, part));
  const roman = /^[a-z]+$/.test(a);
  if (!roman && !/^\d+$/.test(a)) return text.includes(a);
  let re = atStart.get(a);
  if (!re) atStart.set(a, (re = roman ? new RegExp(`(^|[^a-z])${a}`) : new RegExp(`(^|\\D)${a}(\\D|$)`)));
  return re.test(text);
};

/** An item's text as the words are compared with it. */
export const normalizeText = (text: string) => normalize(text);

/** How many of the words `text` (normalizeText) has, each by any of its strings. */
export const score = (text: string, words: string[][]) => words.filter((alts) => alts.some((a) => found(text, a))).length;

/** Which items to show: those with every word or, if none has them all, those with the most (a word
 * no title has, "saza" in "chori ki saza", doesn't empty the list; `partial` says so, for the note).
 * `scores[i]` is item i's score; all are shown when there are no words. */
export function shown(scores: number[], words: number): { show: boolean[]; partial: boolean } {
  if (!words) return { show: scores.map(() => true), partial: false };
  const best = Math.max(0, ...scores);
  return { show: scores.map((n) => best > 0 && n === best), partial: best > 0 && best < words };
}
