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
 * is, in, me, he, do, or, us, so, hi, par, per, main, sir, pet, use, no, mat), nor "fir" (FIR), nor "jab", "tab" (a
 * jab, a tab), nor
 * "ji", which Indian English uses ("Sir ji how can I …", "Sharma ji is not …"), nor words that are names
 * as well (abhi, diya, gaya, mila, mili, rahi: "Abhi was arrested yesterday", "I live in gaya"). One
 * typed with a capital after a clause's first word is a name, not Hindi. "mere" after an article or a
 * preposition is the English word ("for mere possession"). */
export const HINGLISH = new Set(
  (
    'hai hain hu hoon hun ho tha thi ne ko ka ki ke se mein mai mujhe mujhko mera meri mere tera teri tere ' +
    'uska uski uske unka unki unke apna apni apne hamara hamari hamare humara humari kya kyu kyun kyon ' +
    'kaise kab kahan kaun nahi nahin nhi aur bhi lekin magar agar kar karo kare karu karna karne ' +
    'kiya kiye diye liya liye gayi gaye raha rahe sakta sakti sakte chahiye chahta chahti ' +
    'chahte milega milegi wala wali wale phir bahut koi kuch sab yeh ye woh wo vo ' +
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
/** More words after which "mere" is English: "upon mere suspicion", "as mere formality". Not "in" (इन
 * मेरे) nor "to" alone (तो मेरे). */
const MERE_AFTER = new Set('upon under as like over against than about into beyond without be or'.split(' '));
/** Hindi words that are only particles: an English sentence may carry one ("my father ki property …"). */
const PARTICLES = new Set(
  'ka ki ke ko se mera meri mere tera teri tere uska uski uske unka unki unke apna apni apne hamara hamari hamare humara humari'.split(' '),
);
/** A question opening on "is", "are", "am", "has", "had" (इस, अरे, आम, हँस, हद in Hinglish) is English when
 * a determiner or a pronoun comes next: "Is it legal to record a call", "Is there any law …", "Are you a
 * lawyer", "Am I allowed …", "Has anyone filed …". Hinglish puts a noun there ("is case me", "is baat
 * ka", "are bhai"). */
const OPEN_Q = new Set('is are am has had'.split(' '));
/** The words that make each opening word English, by what English puts after it: not "are he", "are
 * it" (अरे है: "are he bhagwan …"), nor "had he" (हद है: "had he yaar"). */
const DET = 'the a an my your his her our their any anyone anybody someone somebody';
const AFTER_OPEN = new Map<string, Set<string>>([
  ['is', new Set(`${DET} it this that there he she`.split(' '))],
  ['are', new Set('the my your our their any these those there you we they'.split(' '))],
  ['am', new Set(['i'])],
  ['has', new Set(`${DET} it this that`.split(' '))],
  ['had', new Set(`${DET} it this that`.split(' '))],
]);
const opensWith = (first: string, second: string) => AFTER_OPEN.get(key(first))?.has(key(second)) ?? false;
/** Or a word saying what is allowed, true or an offence comes later ("Is section 498A still valid under
 * BNS?", "Is live in relationship legal in India", "Is dowry a crime in India?"), with no Hindi word and
 * no "me", "par" … before it, and an English word after it or a "?" on it. Hinglish puts the word before
 * "hai" ("is marriage legal hai kya", "is jagah safe hai", "are sir bail possible hai kya"), so the word
 * alone decides nothing. These words are still written in Hindi in a Hinglish sentence ("kya ye legal
 * hai" → "क्या ये लीगल है"): they decide only a sentence that opens on "is" or "are". */
const VERDICT = new Set(
  ('valid invalid legal illegal lawful unlawful allowed permitted permissible possible necessary required ' +
    'mandatory compulsory bailable cognizable cognisable compoundable applicable punishable enforceable ' +
    'admissible true false correct liable eligible entitled available enough safe crime criminal offence ' +
    'offense replaced removed changed covered repealed abolished optional').split(' '),
);
/** Words Hinglish puts after "is" (इस) and "are" (अरे): with one second, a verdict word decides nothing
 * ("is baar FIR possible?", "are bhai FIR mandatory?", "is saal 498A bailable?"). Not "case", "time":
 * "Is case law valid in India?", "Is time limit applicable?" are English. A list leaves gaps; such a
 * sentence then stays in Roman letters, not garbled. */
const HINDI_AFTER_OPEN = new Set(
  ('baar bar dafa daffa saal sal samay waqt vakt raat din mahine mahina hafte tarah jagah halat haalat mamle maamle ' +
    'mamla maamla baat bat ladke ladki aadmi admi aurat shaadi shadi ghar gaon thane thana bhai bhaiya bhaisahab ' +
    'yaar yar dost sir madam mam ji didi behen bahen beta papa mummy baba ram bhagwan wah haan').split(' '),
);
const NOT_BEFORE_VERDICT = new Set('me mei mein mai main m pe pai par pr per ko ka ki ke se'.split(' '));
/** English words that can follow a verdict word and are not Hindi in Roman ("legal in India", "valid
 * under BNS"). */
const AFTER_VERDICT = new Set('in under against since during between among'.split(' '));
/** Verdict words English follows with "to" ("Are police allowed to …"); not "possible", "legal",
 * "mandatory" …, which Hinglish follows with तो ("is baar FIR mandatory to hai?"). "Is it legal to …"
 * is English by its "it". */
const VERDICT_TO = new Set('allowed permitted required liable eligible entitled'.split(' '));
/** A question opening on "is" or "are" by its next word or a verdict word (`OPEN_Q`, `VERDICT`). Any of
 * its verdict words decides, with an English word after it, "or not" ("legal or not"), or nothing after
 * it and a "?" on it (`asked`); a verdict word after it leaves it to that one ("a criminal offence?").
 * `verdict`: whether a verdict word may decide (not after another clause: "Sir, is baar bail
 * possible?" is Hinglish). */
function openQuestion(letters: string[], verdict: boolean, asked: boolean): boolean {
  const [first, second] = letters;
  if (!first || !second || !OPEN_Q.has(key(first))) return false;
  if (opensWith(first, second)) return true;
  if (!verdict || !/^(is|are)$/.test(key(first)) || HINDI_AFTER_OPEN.has(key(second))) return false;
  // A word before the verdict word only English writes: an acronym ("FIR", "IPC"), a section number,
  // an article, a word of the list ("still"). "is baar bail possible?", "is shaadi valid?" have none.
  let signal = false;
  for (let v = 1; v < letters.length; v++) {
    const w = key(letters[v]!);
    if (NOT_BEFORE_VERDICT.has(w)) return false;
    if (!VERDICT.has(w)) {
      if (/^[A-Z]{2,}$/.test(letters[v]!) || w === 'num' || /^(a|an|the)$/.test(w) || (isEnglishWord(w) && !/^(and|or)$/.test(w))) signal = true;
      continue;
    }
    const next = letters[v + 1] === undefined ? undefined : key(letters[v + 1]!);
    if (next === undefined) return asked && signal;
    if (VERDICT.has(next)) continue;
    // "or not" decides; "or" (also और) and another verdict word leave it to that word ("mandatory or
    // optional?"; "legal or valid hai" stays Hinglish).
    if (next === 'or') {
      if (letters[v + 2] !== undefined && key(letters[v + 2]!) === 'not') return true;
      continue;
    }
    if (next === 'to') {
      if (VERDICT_TO.has(w)) return true;
      continue;
    }
    if (AFTER_VERDICT.has(next) || (signal && isEnglishWord(next))) return true;
    if (/^[A-Z]{2,}$/.test(letters[v]!) || isEnglishWord(w)) signal = true;
  }
  return false;
}
/** Where a clause ends: what comes after starts another (", ; :"). */
const CLAUSE_END = /[,;:]$/;

const roman = (w: string) => /^[A-Za-z'’]+$/.test(w);

/** A run of words (a clause, or clauses together), as typed: English by its form? Its first word is a
 * strong word of the list ("how …", "my …", "can …"), its second an auxiliary ("we have …"), a subject
 * and an auxiliary open it ("He will …", "Now he is …"), or two of its Roman words are on the list, one
 * of them strong ("but my husband …", "today … my son"; not "but already"). Not if it starts in
 * Devanagari. After Hindi words (`afterHindi`), it takes two strong words or a subject and an
 * auxiliary: "pati ne mara, my saas bhi …" and "kya koi solution hai for this" are Hinglish. */
function englishForm(letters: string[], afterHindi = false, asked = false, verdict = !afterHindi): boolean {
  const [first, second] = letters;
  if (!first || !roman(first)) return false;
  if (strong(first) && !afterHindi) return true;
  if (second && AUX.has(key(second))) return true;
  if (openQuestion(letters, verdict, asked)) return true;
  // After Hindi words, "he is" opening the words is Hinglish (है इस: "complaint di he is baare me"),
  // unless an English word comes first ("diye but he is not returning").
  const opens = (i: number) =>
    SUBJECT.has(key(letters[i - 1]!)) &&
    AFTER_SUBJECT.has(key(letters[i]!)) &&
    !(afterHindi && i === 1 && /^(he|it)$/.test(key(letters[0]!))) &&
    (i === 1 || isEnglishWord(letters[0]!) || BEFORE_SUBJECT.has(key(letters[0]!)));
  if ((letters.length > 1 && opens(1)) || (letters.length > 2 && opens(2))) return true;
  const strongs = letters.filter((w) => roman(w) && strong(w)).length;
  const weaks = letters.filter((w) => roman(w) && weak(w)).length;
  // After Hindi words: two strong words, or one with a weak one in three words or more ("kya karu what
  // to do now"; not "hai for this").
  if (afterHindi) return strongs >= 2 || (strongs >= 1 && strongs + weaks >= 2 && letters.length >= 3);
  return strongs >= 1 && strongs + weaks >= 2;
}

/** A Roman word that is Hindi here (`HINGLISH`), with the word before it: not one typed with a capital
 * after a clause's first word (a name), nor "Hai" opening one ("Hai sir, …": hi), nor "mere" after an
 * article, a preposition or an English word ("for mere possession", "can mere suspicion"), nor "se"
 * after "per" or "inter" (per se); "hai" opening one is "hi" ("hai sir, …"), and "mere" after "due to",
 * "owing to" … is English ("due to mere suspicion"). */
function hindiWord(w: string, before: string | undefined, before2?: string): boolean {
  if (!roman(w) || !HINGLISH.has(key(w))) return false;
  if (before !== undefined && /^[A-Z]/.test(w)) return false;
  if (before === undefined && key(w) === 'hai') return false;
  const b = before === undefined ? '' : key(before);
  const due = b === 'to' && /^(due|owing|according|subject|prior|equal|limited|restricted|reduced|amounts?|amounted|tantamount|apply|applies|applied|applicable|lead|leads|led|extend|extends)$/.test(key(before2 ?? ''));
  if (key(w) === 'mere' && (ARTICLES.has(b) || ENGLISH.has(b) || AFTER_SUBJECT.has(b) || MERE_AFTER.has(b) || due)) return false;
  if (key(w) === 'se' && (b === 'per' || b === 'inter')) return false;
  return true;
}

/** The words of a sentence so far, as typed, the last one included (marks on a word, or as words of
 * their own, as the box has them: "likhi," or "likhi", ","): where its English begins, or null if the
 * word being typed is not in English. The index is into `words`.
 * - With no Hindi word (`HINGLISH`), the sentence is English by its form (`englishForm`), or its last
 *   clause is ("Please help, my husband beats me").
 * - A Hindi word closes what came before it: the English is the words after the last one, from the
 *   first word of the list or subject among them, if they are English by the stricter form
 *   (`afterHindi`): "police ne FIR nahi likhi so what should I do", "mujhe divorce chahiye how can I
 *   file the case", "police ne meri complaint nahi likhi, what should I do". The clauses after a Hindi
 *   one are read together ("…, today, how can I …"), or the last alone.
 * A comma between digits ("50,000") ends no clause. */
export function englishFrom(words: string[]): number | null {
  type Clause = { start: number; letters: string[]; at: number[]; hindi: number };
  const clauses: Clause[] = [{ start: 0, letters: [], at: [], hindi: -1 }];
  words.forEach((w, i) => {
    const c = clauses.at(-1)!;
    const word = w.replace(/^[^\p{L}]+|[^\p{L}'’]+$/gu, '');
    // A word with a digit ("498A", "376ab") is a word of no list: "498A" is not the article "a".
    const letters = /\d/.test(w) && /\p{L}/u.test(word) ? 'num' : word;
    if (/\p{L}/u.test(word)) {
      if (hindiWord(letters, c.letters.at(-1), c.letters.at(-2))) c.hindi = c.letters.length;
      c.letters.push(letters);
      c.at.push(i);
    }
    const number = /\d$/.test(words[i - 1] ?? '') && /^\d/.test(words[i + 1] ?? '') && /^[,]$/.test(w);
    if (i < words.length - 1 && !number && CLAUSE_END.test(w) && !/\d,\d/.test(w)) clauses.push({ start: i + 1, letters: [], at: [], hindi: -1 });
  });
  // "Mere" opening a clause, its only Hindi word, before English ("Mere suspicion cannot be ground for
  // arrest"): the English word.
  for (const c of clauses) {
    const only = c.hindi === 0 && key(c.letters[0]!) === 'mere' && !c.letters.slice(1).some((w, k) => hindiWord(w, c.letters[k], c.letters[k - 1]));
    if (only && c.letters.length > 2 && englishForm(c.letters.slice(1), true)) c.hindi = -1;
  }
  // A sentence clearly English whose only Hindi words are particles ("my wife ke parents are threatening
  // me, what should I do"; "meri mother passed away last month how can I get her pension"): as typed,
  // all of it, as the live site had it. Two strong words of the list, twice as many of its words as
  // Hindi ones, and no Hindi verb, "ne", "hai" …: "police ne FIR nahi likhi so what should I do" keeps
  // its Hindi.
  const all = clauses.flatMap((c) => c.letters);
  const hindis = all.filter((w, k) => hindiWord(w, all[k - 1], all[k - 2]));
  if (hindis.length && hindis.every((w) => PARTICLES.has(key(w)))) {
    const strongs = all.filter((w) => roman(w) && strong(w)).length;
    const listed = strongs + all.filter((w) => roman(w) && weak(w)).length;
    if (roman(all[0]!) && strongs >= 2 && listed >= 2 * hindis.length) return 0;
  }
  const last = clauses.at(-1)!;
  if (last.hindi >= 0) {
    // The words after the last Hindi word, from the first that is English or a subject.
    let j = last.hindi + 1;
    const opensAt = (k: number) => opensWith(last.letters[k]!, last.letters[k + 1] ?? '');
    while (j < last.letters.length && !isEnglishWord(last.letters[j]!) && !SUBJECT.has(key(last.letters[j]!)) && !BEFORE_SUBJECT.has(key(last.letters[j]!)) && !opensAt(j)) j++;
    return j < last.letters.length && englishForm(last.letters.slice(j), true) ? last.at[j]! : null;
  }
  let s = clauses.length - 1;
  while (s > 0 && clauses[s - 1]!.hindi < 0) s--;
  const after = s > 0;
  const asked = /\?\s*$/.test(words.at(-1) ?? '');
  if (englishForm(clauses.slice(s).flatMap((c) => c.letters), after, asked)) return clauses[s]!.start;
  // The last clause alone, after one that isn't English ("Sir, my husband roz …"), by the stricter form.
  if (s < clauses.length - 1 && englishForm(last.letters, true)) return last.start;
  return null;
}

/** The words of a sentence so far: is the word being typed in English? (`englishFrom`) */
export const isEnglishSentence = (words: string[]): boolean => englishFrom(words) !== null;

/** Where a sentence ends: what is typed after one of these starts a new one. */
export const SENTENCE_END = /[.?!।\n]/;
