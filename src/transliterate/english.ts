/**
 * English typed in a box is left as typed, not spelled out in Devanagari ("also when typing in english"
 * became "अल्सो व्हेन ट्यपिंग …", 2026-12-11). Used by the box (src/scripts/hinglish.ts) and the
 * yardstick (yardstick.ts). Plain data and two rules:
 * - a word of ENGLISH is never converted: it is English and never Hinglish;
 * - a sentence is English when its first word is one ("how", "my", "can"; not "but" or "also", nor a
 *   sentence that starts with a Hindi word), its second word is an auxiliary ("we have …"), a subject
 *   opens it with an auxiliary ("he will …", "now he is …"), or two of its words are on the list, one of
 *   them a word that could start it ("but my …"), and none of its words is Hindi (`HINGLISH`: "hai",
 *   "ne", "mera", "kya" …): then the box puts back what it wrote in that sentence, as typed, and
 *   converts nothing more until the sentence ends (".", "?", "!", "।", a new line, or an empty box), or
 *   until a Hindi word shows it is Hinglish after all ("my husband ne …": from that word on; the words
 *   before it stay as typed, as an English word garbled is worse than a Hindi one left in Roman);
 * - a clause (after ",", ";", ":") with a Hindi word ends what an English one before it decided, and
 *   one after it starts afresh: "police ne meri complaint nahi likhi, what should I do" keeps its Hindi
 *   and its English (`englishFrom`).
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
 * "ji", which Indian English uses ("Sir ji how can I …", "Sharma ji is not …"), nor words that are names
 * as well (abhi, diya, gaya, mila, mili, rahi: "Abhi was arrested yesterday", "I live in gaya"). One
 * typed with a capital after a clause's first word is a name, not Hindi. "mere" after an article or a
 * preposition is the English word ("for mere possession"). */
export const HINGLISH = new Set(
  (
    'hai hain hu hoon hun ho tha thi ne ko ka ki ke se mein mai mujhe mujhko mera meri mere tera teri tere ' +
    'uska uski uske unka unki unke apna apni apne hamara hamari hamare humara humari kya kyu kyun kyon ' +
    'kaise kab kahan kaun nahi nahin nhi aur bhi lekin magar agar kar karo kare karu karun karna karne ' +
    'kiya kiye diye liya liye gayi gaye raha rahe sakta sakti sakte chahiye chahta chahti ' +
    'chahte milega milegi wala wali wale phir bahut koi kuch sab yeh ye woh wo vo jab tab ' +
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

/** A subject pronoun and an auxiliary opening a sentence make it English: "He will kill me", "it is my
 * land", "we are …", and after one English word or "so", "sir", "please": "Now he will kill me", "So he
 * will kill me". "he", "we", "it", "is", "are", "has", "had" are off the list as Hindi words (है, वे,
 * इस, अरे, हँस, हद), and later in a sentence Hinglish puts them together ("maine complaint di he is baare
 * me batao": है इस). */
const SUBJECT = new Set('i you he she we they it there'.split(' '));
const AFTER_SUBJECT = new Set([...AUX, 'will', 'is', 'are', 'am', 'has', 'had']);
const BEFORE_SUBJECT = new Set('so sir please ok okay'.split(' '));
/** Words after which "mere" is the English word: "a mere slap", "for mere possession". */
const ARTICLES = new Set('a an the for of by at with from on'.split(' '));
/** Where a clause ends: what comes after starts another (", ; :"). */
const CLAUSE_END = /[,;:]$/;

const roman = (w: string) => /^[A-Za-z'’]+$/.test(w);

/** A run of words (a clause, or clauses together), as typed: English by its form? Its first word is a
 * strong word of the list ("how …", "my …", "can …"), its second an auxiliary ("we have …"), a subject
 * and an auxiliary open it ("He will …", "Now he is …"), or two of its Roman words are on the list, one
 * of them strong ("but my husband …", "today … my son"; not "but already"). Not if it starts in
 * Devanagari. */
function englishForm(letters: string[]): boolean {
  const [first, second] = letters;
  if (!first || !roman(first)) return false;
  if (strong(first)) return true;
  if (second && AUX.has(key(second))) return true;
  const opens = (i: number) =>
    SUBJECT.has(key(letters[i - 1]!)) &&
    AFTER_SUBJECT.has(key(letters[i]!)) &&
    (i === 1 || isEnglishWord(letters[0]!) || BEFORE_SUBJECT.has(key(letters[0]!)));
  if ((letters.length > 1 && opens(1)) || (letters.length > 2 && opens(2))) return true;
  const strongs = letters.filter((w) => roman(w) && strong(w)).length;
  return strongs >= 1 && strongs + letters.filter((w) => roman(w) && weak(w)).length >= 2;
}

/** The words of a sentence so far, as typed, the last one included (marks on a word, or as words of
 * their own, as the box has them: "likhi," or "likhi", ","): where its English begins, or null if the
 * word being typed is not in English. A clause with a Hindi word (`HINGLISH`) is not English, and
 * closes what came before: the English is the clauses after the last such one, if they are English
 * together ("Today, police arrested my son"), or the last clause, if it is English alone ("police ne
 * meri complaint nahi likhi, what should I do"; "Please help, my husband beats me"). The index is into
 * `words`. */
export function englishFrom(words: string[]): number | null {
  const clauses: { start: number; letters: string[] }[] = [{ start: 0, letters: [] }];
  words.forEach((w, i) => {
    const word = w.replace(/^[^\p{L}]+|[^\p{L}'’]+$/gu, '');
    if (/\p{L}/u.test(word)) clauses.at(-1)!.letters.push(word);
    if (i < words.length - 1 && CLAUSE_END.test(w)) clauses.push({ start: i + 1, letters: [] });
  });
  const hindi = ({ letters }: { letters: string[] }) =>
    letters.some(
      (w, k) =>
        roman(w) &&
        HINGLISH.has(key(w)) &&
        (k === 0 || !/^[A-Z]/.test(w)) &&
        !(key(w) === 'mere' && k > 0 && ARTICLES.has(key(letters[k - 1]!))),
    );
  const last = clauses.at(-1)!;
  if (hindi(last)) return null;
  let s = clauses.length - 1;
  while (s > 0 && !hindi(clauses[s - 1]!)) s--;
  if (englishForm(clauses.slice(s).flatMap((c) => c.letters))) return clauses[s]!.start;
  if (s < clauses.length - 1 && englishForm(last.letters)) return last.start;
  return null;
}

/** The words of a sentence so far: is the word being typed in English? (`englishFrom`) */
export const isEnglishSentence = (words: string[]): boolean => englishFrom(words) !== null;

/** Where a sentence ends: what is typed after one of these starts a new one. */
export const SENTENCE_END = /[.?!।\n]/;
