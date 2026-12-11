/**
 * English typed in a box is left as typed, not spelled out in Devanagari ("also when typing in english"
 * became "अल्सो व्हेन ट्यपिंग …", 2026-12-11). Used by the box (src/scripts/hinglish.ts) and the
 * yardstick (yardstick.ts). Plain data and two rules:
 * - a word of ENGLISH is never converted: it is English and never Hinglish;
 * - a sentence is English when it starts with one ("how", "my", "can"; not "but" or "also"), or two of
 *   its words are on the list: then the box puts back what it wrote in that sentence, as typed, and
 *   converts nothing more until the sentence ends (".", "?", "!", "।", a new line, or an empty box).
 *
 * The list keeps to words a reader writing Hindi in Roman letters doesn't use as Hindi words: English
 * function words, question words, pronouns, auxiliaries and a few verbs and nouns. Words that are
 * Hindi too, or that Hinglish borrows, stay off it, so "mere bhai ne mujhe hit kiya" is still written
 * in Hindi: the (थे), to (तो), is (इस), in, me (में), he (है), do (दो), or (और), are (अरे), has (हँस),
 * had (हद), her (हर), who (वो), am (आम), may (मे), say (से), let (लेट), main, par, per, sir, pet, bat, us,
 * use, so, no, hi; and what Hinglish borrows: police, case, complaint, court, help, please, hit, attack,
 * murder, bail, husband, wife, friend, family, land, property, try, work, just, only, night, year, english,
 * hindi.
 * Every sentence of the yardstick (sentences.tsv) must keep clear of it; english.tsv is the other
 * side: English sentences that must stay exactly as typed.
 */
export const ENGLISH = new Set(
  (
    // Function words and question words.
    'also and but because about after before into onto from with without within for of on at by if then than ' +
    'what when where which why how whose whom whether while until unless though although ' +
    // Pronouns and determiners.
    'not i my your our their its his him them they she we you myself yourself someone somebody anyone anybody ' +
    'something nothing everything everyone this that these those there here every each some any other another ' +
    // Auxiliaries and their forms.
    'was were been being have having does doing did done should would could can cannot must will shall might ' +
    "isn't aren't wasn't weren't don't doesn't didn't won't can't couldn't shouldn't wouldn't haven't hasn't hadn't i'm it's " +
    // Common verbs, in English forms only.
    'get gets got getting give gives gave given giving take takes took taken taking make makes made making ' +
    'want wants wanted need needs needed know knows knew known think thinks thought tell tells told says said ' +
    'ask asks asked asking going went gone come comes came coming see saw seen look looking find found ' +
    'become became happened happen happens wrote written typing ' +
    'translating translate registering refused refuses threatened threatening stolen stole beaten slapped ' +
    // Common words, rarely written in Hinglish.
    'very even still already again always never sometimes now today yesterday tomorrow ago ' +
    'brother sister mother father daughter neighbour neighbor neighbours neighbors people person children child ' +
    'head house'
  ).split(/\s+/),
);

/** Words of the list that may start a Hinglish sentence ("but police ne …", "also mujhe …"): as a
 * first word they count as one of two, not as the whole sentence. */
const NOT_FIRST = new Set(
  ('also and but because about after before into onto from with without within for of on at by if then than ' +
    'while until unless though although very even still already again always never sometimes now today ' +
    'yesterday tomorrow ago brother sister mother father daughter neighbour neighbor neighbours neighbors ' +
    'people person children child head house').split(' '),
);

/** A word that is English and never Hinglish. */
export const isEnglishWord = (word: string) => ENGLISH.has(word.toLowerCase());

/** The Roman words of a sentence so far, as typed, the last one included: an English sentence? Its
 * first word is a question word, a pronoun, an auxiliary or a verb of the list ("how …", "my …",
 * "can …"), or two of its words are on the list. */
export function isEnglishSentence(words: string[]): boolean {
  const roman = words.filter((w) => /^[A-Za-z']+$/.test(w));
  if (!roman.length) return false;
  const first = roman[0]!.toLowerCase();
  if (ENGLISH.has(first) && !NOT_FIRST.has(first)) return true;
  return roman.filter(isEnglishWord).length >= 2;
}

/** Where a sentence ends: what is typed after one of these starts a new one. */
export const SENTENCE_END = /[.?!।\n]/;
