/**
 * English typed in a box is left as typed, not spelled out in Devanagari ("also when typing in english"
 * became "अल्सो व्हेन ट्यपिंग …", 2026-12-11). Used by the box (src/scripts/hinglish.ts) and the
 * yardstick (yardstick.ts). Plain data and two rules:
 * - a word of ENGLISH is never converted: it is English and never Hinglish;
 * - a sentence is English when its first word is one ("how", "my", "can"; not "but" or "also", nor a
 *   sentence that starts with a Hindi word), its second word is an auxiliary ("we have …"), a subject is
 *   followed by an auxiliary ("he will …", "now he is …"), or two of its words are on the list, one of
 *   them a word that could start it ("but my …"), and none of its words is Hindi (`HINGLISH`: "hai",
 *   "ne", "mera", "kya" …): then the box puts back what it wrote in that sentence, as typed, and
 *   converts nothing more until the sentence ends (".", "?", "!", "।", a new line, or an empty box), or
 *   until a Hindi word shows it is Hinglish after all ("my husband ne …"): then the box writes the words
 *   it left as typed, but those of the list.
 *
 * The list keeps to words a reader writing Hindi in Roman letters doesn't use as Hindi words: English
 * function words, question words, pronouns, auxiliaries and a few verbs. Words that are Hindi too, or
 * that Hinglish borrows, stay off it, so "mere bhai ne mujhe hit kiya" is still written in Hindi: the
 * (थे), to (तो), is (इस), in, me (में), he (है), do (दो), or (और), our (और), we (वे), are (अरे), has (हँस),
 * had (हद), her (हर), who (वो), am (आम), may (मे), say (से), let (लेट), main, par, per, sir, pet, bat, us,
 * use, so, no, hi; and what Hinglish borrows: police, case, complaint, court, help, please, hit, attack,
 * murder, bail, husband, wife, brother, sister, mother, father, daughter, child, children, neighbour,
 * people, person, head, house, friend, family, land, property, try, work, just, only, night, year,
 * english, hindi (the glossary writes some: "mere father ne" → "मेरे पिता ने").
 * Every sentence of the yardstick (sentences.tsv) must keep clear of it; english.tsv is the other
 * side: English sentences that must stay exactly as typed.
 */
export const ENGLISH = new Set(
  (
    // Function words and question words.
    'also and but because about after before into onto from with without within for of on at by if then than ' +
    'what when where which why how whose whom whether while until unless though although ' +
    // Pronouns and determiners.
    'not i my your their its his him them they she you myself yourself someone somebody anyone anybody ' +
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
    'very even still already again always never sometimes now today yesterday tomorrow ago'
  ).split(/\s+/),
);

/** Words of the list that Hinglish mixes in ("but police ne …", "also mujhe …", "already bata diya"):
 * never converted, but they don't make a sentence English as its first word, nor two of them together;
 * with a strong word they do ("but my husband …"). "will" too: an auxiliary ("He will kill me"), but
 * also a will, वसीयत. */
const NOT_FIRST = new Set(
  ('also and but because about after before into onto from with without within for of on at by if then than ' +
    'while until unless though although very even still already again always never sometimes now today ' +
    'yesterday tomorrow ago will').split(' '),
);

/** Roman words that are Hindi and never English: a sentence with one is Hinglish, whatever English it
 * mixes in ("mera husband … hai and … what to do", "meri will kaise banaye", "kya koi solution hai for
 * this"). Function words and the commonest verb forms; not those that are English words too (the, to,
 * is, in, me, he, do, or, us, so, hi, par, per, main, sir, pet, use, no, mat), nor "fir" (FIR), nor
 * "ji", which Indian English uses ("Sir ji how can I …", "Sharma ji is not …"). One typed with a capital
 * after the sentence's first word is a name, not Hindi ("My son Abhi was arrested", "I live in Gaya"). */
export const HINGLISH = new Set(
  (
    'hai hain hu hoon hun ho tha thi ne ko ka ki ke se mein mai mujhe mujhko mera meri mere tera teri tere ' +
    'uska uski uske unka unki unke apna apni apne hamara hamari hamare humara humari kya kyu kyun kyon ' +
    'kaise kab kahan kaun nahi nahin nhi aur bhi lekin magar agar kar karo kare karu karun karna karne ' +
    'kiya kiye diya diye liya liye gaya gayi gaye raha rahi rahe sakta sakti sakte chahiye chahta chahti ' +
    'chahte mila mili milega milegi wala wali wale abhi phir bahut koi kuch sab yeh ye woh wo vo jab tab ' +
    'toh haan'
  ).split(' '),
);

/** The word as the list writes it: lower case, a curly apostrophe straight (iOS types "don’t"). */
const key = (word: string) => word.toLowerCase().replace(/’/g, "'");

/** A word that is English and never Hinglish. */
export const isEnglishWord = (word: string) => ENGLISH.has(key(word));

/** A word of the list that can make a sentence English: a question word, a pronoun, an auxiliary or a
 * verb ("how", "my", "can", "registering"), not a connector Hinglish mixes in ("also", "but"). */
const strong = (word: string) => ENGLISH.has(key(word)) && !NOT_FIRST.has(key(word));
/** A word of the list Hinglish mixes in ("but", "also", "today", "will"). */
const weak = (word: string) => NOT_FIRST.has(key(word));

/** Auxiliaries of the list: one as a sentence's second word makes it English ("we have …"), whatever
 * its first word; Hinglish puts "hai", "tha", "sakta" there, not these. Not "will": a will (वसीयत) comes
 * second in Hinglish too ("Papa will likh kar gaye the"), so it counts only after a subject (`SUBJECT`). */
const AUX = new Set(
  ('was were been have having does did should would could can cannot must shall might ' +
    "isn't aren't wasn't weren't don't doesn't didn't won't can't couldn't shouldn't wouldn't haven't hasn't hadn't").split(' '),
);

/** A subject pronoun followed by an auxiliary, anywhere in the sentence, makes it English: "He will kill
 * me", "Now he will kill me", "He is beating me", "we are …". "he", "we", "it", "is", "are", "has",
 * "had" are off the list as Hindi words (है, वे, इस, अरे, हँस, हद), but Hinglish doesn't put them
 * together so, and a sentence with a Hindi word of `HINGLISH` is Hinglish anyway. */
const SUBJECT = new Set('i you he she we they it there'.split(' '));
const AFTER_SUBJECT = new Set([...AUX, 'will', 'is', 'are', 'am', 'has', 'had']);

/** The words of a sentence so far, as typed, the last one included: an English sentence? Not if it
 * starts in Devanagari, nor if one of its words is Hindi (`HINGLISH`: "hai", "ne", "mera", "kya" …).
 * Else if its first word is a strong word of the list ("how …", "my …", "can …"), its second word an
 * auxiliary ("we have …"), a subject is followed by an auxiliary ("He will …", "Now he is …"), or two of
 * its Roman words are on the list, one of them strong ("but my husband …", "today … my son"; not "but
 * already"). */
export function isEnglishSentence(words: string[]): boolean {
  const letters = words.filter((w) => /\p{L}/u.test(w));
  const [first, second] = letters;
  const roman = (w: string) => /^[A-Za-z'’]+$/.test(w);
  if (!first || !roman(first)) return false;
  if (letters.some((w, i) => roman(w) && HINGLISH.has(key(w)) && (i === 0 || !/^[A-Z]/.test(w)))) return false;
  if (strong(first)) return true;
  if (second && AUX.has(key(second))) return true;
  if (letters.some((w, i) => i > 0 && SUBJECT.has(key(letters[i - 1]!)) && AFTER_SUBJECT.has(key(w)))) return true;
  const strongs = words.filter((w) => roman(w) && strong(w)).length;
  return strongs >= 1 && strongs + words.filter((w) => roman(w) && weak(w)).length >= 2;
}

/** Where a sentence ends: what is typed after one of these starts a new one. */
export const SENTENCE_END = /[.?!।\n]/;
