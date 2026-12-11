/**
 * The site's own sources for the engine (engine.ts), from /suggest.json (src/lib/suggest-query.ts):
 * - `own`: the lists that decide a word before Google is asked: an English word never Hinglish stays as
 *   typed (english.ts), then `Suggester.ownWord`;
 * - `local`: the converter that writes a word when Google doesn't answer (`Suggester.convertWord`: a
 *   word the Acts or the everyday list use, found by its loose spelling, else plain rules,
 *   src/lib/roman.ts);
 * - `localChoices`: that converter's other candidates, for the chips;
 * - `spell`: Google's word as the site spells it (`Suggester.siteSpelling`: a nukta the Acts don't
 *   print dropped, "दहेज़" → दहेज, but ज़मीन as the everyday list writes it).
 */
import type { Suggester } from '../lib/suggest-query.ts';
import type { Remote } from './google.ts';
import type { Sources } from './engine.ts';
import { isEnglishWord } from './english.ts';

export function localSources(suggester: Suggester, remote?: Remote): Sources {
  return {
    own: (word, afterHindi) => (isEnglishWord(word) ? null : suggester.ownWord(word, afterHindi)),
    remote,
    local: (word) => suggester.convertWord(word),
    localChoices: (word) => suggester.hinglish(word, false),
    spell: (hindi) => suggester.siteSpelling(hindi),
  };
}
