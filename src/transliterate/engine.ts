/**
 * Hindi typed in Roman letters, a word at a time: what a finished Roman word becomes in the box. Used
 * by both boxes (the topbar's search and the AI सहायक's question) through src/scripts/hinglish.ts, and
 * by the yardstick (engine.test.ts). Plain TypeScript, no DOM: `node --test` runs it.
 *
 * Its sources, in this order (docs/TRANSLITERATE.md):
 * 1. the site's own lists, which send nothing anywhere: the glossary's written words ("complaint" →
 *    शिकायत, "fir" → एफआईआर, "thane" → थाने), an Act's name ("ipc" → आईपीसी), the reference words
 *    ("dhara" → धारा), the everyday words when only one is spelled so ("beta" → बेटा), and the words
 *    that stay as typed ("section", an Act's English name);
 * 2. Google's engine (google.ts), with the sentence's earlier Roman words, up to four, as context:
 *    "mujh per" → मुझ पर, where "per" alone could be पेर;
 * 3. the site's own converter (local.ts), when Google doesn't answer in time or at all.
 *
 * Google's reading of the earlier words, in the new context, comes back too (`context`): the box takes
 * it for a word Google wrote, up to `REVISE` words back, that the reader hasn't touched ("nikal diya":
 * निकल → निकाल).
 */
import type { Remote } from './google.ts';

export interface Sources {
  /** The site's lists: the word's Hindi, null to leave it as typed, undefined when they don't say.
   * `afterHindi`: the word before it was written in Hindi. */
  own(word: string, afterHindi?: boolean): string | null | undefined;
  /** Google's engine, if it is to be asked. */
  remote?: Remote;
  /** The site's converter: the word's Hindi, or null to leave it as typed. */
  local(word: string): string | null;
  /** The site's converter's other candidates, the likeliest first. */
  localChoices?(word: string): string[];
  /** A Hindi word from Google, as the site spells it ("दहेज़" → दहेज, as the Acts print it). */
  spell?(hindi: string): string;
}

export type Source = 'list' | 'google' | 'local';

export interface Written {
  /** The Hindi for the word; null: leave it as typed. */
  hindi: string | null;
  source?: Source;
  /** Other ways to write it, for the reader to pick from (chips.ts); never `hindi` itself. */
  choices: string[];
  /** Google's reading of the earlier words sent with it (the context), read together with this one:
   * one for each, the nearest last. */
  context?: string[];
}

/** Earlier words sent with a word as its context. */
export const CONTEXT = 4;
/** How far back Google's second look may change a word it wrote: the word before, or the one before
 * that ("dost ne udhar liye paise": उधर → उधार once "paise" comes, past "liye", which a list wrote). */
export const REVISE = 2;
const MAX_CHOICES = 3;

const LATIN_WORD = /^[A-Za-z]+$/;

/** The chips' words: no repeat, not the word written, none ending in a halant ("सर्"). */
const unique = (words: (string | undefined)[], not: string | null) =>
  [...new Set(words.filter((w): w is string => !!w && w !== not && !w.endsWith('\u094D')))].slice(0, MAX_CHOICES);

/**
 * `words`: the Roman words of the sentence so far, as typed, the one to write last; only the last
 * `CONTEXT` + 1 are used, and only words of letters. `afterHindi`: the word before it was written in
 * Hindi ("police to aayi": तो, not "to").
 */
export async function transliterate(words: string[], sources: Sources, afterHindi = false): Promise<Written> {
  const word = words.at(-1) ?? '';
  if (!LATIN_WORD.test(word)) return { hindi: null, choices: [] };
  const own = sources.own(word, afterHindi);
  if (own === null) return { hindi: null, choices: [] };
  // A list's word, with the converter's other readings for the chips ("fir": एफआईआर, or फिर).
  if (own !== undefined) return { hindi: own, source: 'list', choices: unique(sources.localChoices?.(word) ?? [], own) };
  const spell = (reading: string[]) => (sources.spell ? reading.map((w) => sources.spell!(w)) : reading);

  if (sources.remote) {
    let context: string[] = [];
    for (let i = words.length - 2; i >= 0 && context.length < CONTEXT && LATIN_WORD.test(words[i]!); i--) context.unshift(words[i]!);
    const phrase = [...context, word];
    let readings = await sources.remote(phrase);
    let aligned = readings?.filter((r) => r.length === phrase.length).map(spell) ?? [];
    // Google read the words as more or fewer words ("jan leva" → जानलेवा): the word alone.
    if (context.length && !aligned.length) {
      context = [];
      readings = await sources.remote([word]);
      aligned = readings?.filter((r) => r.length === 1).map(spell) ?? [];
    }
    const top = aligned[0];
    if (top) {
      const hindi = top.at(-1)!;
      return {
        hindi,
        source: 'google',
        choices: unique([...aligned.map((r) => r.at(-1)), ...(sources.localChoices?.(word) ?? [])], hindi),
        context: context.length ? top.slice(0, -1) : undefined,
      };
    }
  }

  const hindi = sources.local(word);
  return { hindi, source: hindi ? 'local' : undefined, choices: hindi ? unique(sources.localChoices?.(word) ?? [], hindi) : [] };
}
