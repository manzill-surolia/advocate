/**
 * The suggestions' query: what the topbar's box shows for what is typed, from /suggest.json
 * (src/lib/suggest.ts). Used by the browser (src/scripts/suggest.ts) and by the tests
 * (src/lib/suggest.test.ts); plain TypeScript, so `node --test` runs it.
 *
 * A query is read word by word:
 * 1. an Act's name or alias ("आईपीसी", "ipc", "ni act", "दहेज प्रतिषेध अधिनियम") narrows to that Act;
 * 2. a number is a reference ("ipc 302", "302 ipc", "धारा 302", "आदेश 39 नियम 1", "o39 r1"): that page
 *    first, then its pair;
 * 3. a Hindi word is looked up as a prefix in the words' trie, so "दहे" finds दहेज; a Hindi word the
 *    statute doesn't use ("बलात्कार", "अग्रिम जमानत") also finds the one it does (content/terms/english.csv);
 * 4. a word in Roman letters is, in this order: a word to drop ("to", "section", "kab"), an English word
 *    or phrase ("murder" → हत्या), Hindi in Roman letters ("dahej" → दहेज, src/lib/roman.ts), or an
 *    English word of an Act's name ("dowry");
 * 5. the entries that the most words find are ranked: those whose title starts with the first word,
 *    shorter titles, Acts before terms before sections, rules and forms, the new laws first.
 */
import { normalize, words } from '../../mcp/src/words.ts';
import { coarseKey, fineKey, hindiToRoman, lengthKey, romanToHindi } from './roman.ts';
import { isEnglishSentence, isEnglishWord } from '../transliterate/english.ts';

export const KIND = { act: 0, term: 1, section: 2, order: 3, rule: 4, form: 5, phrase: 6 } as const;

/** A trie: one character a level; `$` holds what ends there (in the words' trie, entry ids, each
 * as its distance from the one before). */
export interface Trie {
  [key: string]: Trie | unknown[] | undefined;
}

export interface ActRow {
  id: string;
  /** Its short name: "बीएनएस", "दहेज प्रतिषेध अधिनियम". */
  s: string;
  name: string;
  era: 'new' | 'old' | 'unchanged' | 'special';
  path: string;
  /** Every name it goes by, as words joined by a space. */
  keys: string[];
}

/** p: the printed number ("41क", "आदेश 21 नियम 58"); h: a term's clause id; r: a term whose
 * definition sends the reader to another Act's; c: the paired sections' entries; m: the new section an
 * old one is shown with; o: the old section shown with a new one. */
export interface Extra {
  p?: string;
  h?: string;
  r?: number;
  c?: number[];
  m?: number;
  o?: number;
}

/** [kind, act, id, title, extra]. */
export type Entry = [number, number, string, string, Extra?];

/** [typed in Roman letters, the statute's Hindi (one or more ways, each one or more words), how a Hindi
 * word is written]. No Hindi: a word to drop. */
export type EnglishRow = [string, string[][]] | [string, string[][], string];

export interface SuggestData {
  v: number;
  counts: Record<string, number>;
  era: Record<string, number>;
  acts: ActRow[];
  e: Entry[];
  w: Trie;
  r: Trie;
  en: EnglishRow[];
  stop: string[];
  /** English words of the Acts' names: left in Roman letters in the box. */
  latin: string[];
  /** Everyday Hindi words no title uses (content/terms/hindi-words.txt), for the autocorrect: a word,
   * then the slips to fix to it, if any ("नहीं नही"). */
  k?: string[];
}

export interface Suggestion {
  entry: number;
  kind: number;
  title: string;
  sub: string;
  path: string;
  /** Where the typed word is in the title, to mark it. */
  mark?: [number, number];
}

export interface Result {
  suggestions: Suggestion[];
  /** The query as it was read, in Hindi, when some of it was typed in Roman letters. */
  reading?: string;
}

const KIND_WEIGHT = [0, 1, 2, 2, 3, 4, 1];
const LETTERS = 'कखगघङचछजझञटठ';
const hindiId = (id: string) => id.replace(/[A-L]/g, (ch) => LETTERS[ch.charCodeAt(0) - 65]!);
const latinId = (id: string) =>
  id.replace(/[कखगघङचछजझञटठ]/g, (ch) => String.fromCharCode(97 + LETTERS.indexOf(ch))).toLowerCase();
/** The sections a bare number most often means, by the Act's id, when no Act is named and none is on
 * the page: the old codes' well-known numbers, which readers still cite, and the cheque section. Keys as
 * `byRef` writes them (lower-case). Numbers famous in two codes are left out. */
const FAMOUS: Record<string, string[]> = Object.fromEntries([
  ...['34', '120b', '302', '304', '304b', '306', '307', '323', '324', '326', '354', '363', '376', '379', '380', '384', '406', '409', '411', '420', '467', '468', '471', '498a', '499', '500', '504', '506', '509'].map((n) => [n, ['ipc']]),
  ...['41', '125', '144', '154', '156', '161', '164', '167', '173', '197', '313', '320', '357', '437', '438', '439', '482'].map((n) => [n, ['crpc']]),
  ['138', ['nia']],
]);

/** The letters after a section's number, as the sections are numbered (its keys are lower-case: "41a", "376ab"), in order. */
const LETTERED = ['a', 'aa', 'ab', 'b', 'ba', 'c', 'd', 'da', 'db', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'];
const NUMBER = /^\d+(?:[a-l]{1,3}|[कखगघङचछजझञटठ]{1,3})?$/;
const LATIN = /^[a-z]+$/;
const DEVANAGARI = /[ऀ-ॿ]/;
/** Hindi words in Roman letters that say what a number is; the English ones ("section") are
 * dropped words in content/terms/english.csv and stay English in the box. */
const REFERENCE_WORDS: Record<string, string> = {
  dhara: 'धारा', dharaa: 'धारा', aadesh: 'आदेश', adesh: 'आदेश', niyam: 'नियम', prarup: 'प्ररूप', prarub: 'प्ररूप',
};
/** English words the box leaves as typed that are Hindi words too, typed among Hindi ones: "police to
 * aayi", "is dhara me", "in logon ne", "aaye the". */
const HINDI_TOO = new Set(['to', 'is', 'in', 'the']);
const ORDER_WORDS = new Set(['आदेश', 'order', 'aadesh', 'adesh', 'o']);
/** "order" and "o" as the box may write them once the word ends (Google's ऑर्डर, आर्डर, ओर्डर; the
 * site's converter's ओरदेर; ओ): an Order only with a rule after it ("ओरदेर 39 रुले 1"), as ओ and
 * आर्डर are Hindi words too ("मजिस्ट्रेट का आर्डर 302" keeps its धारा 302). */
const ORDER_WORDS_WRITTEN = new Set(['ओ', 'ऑर्डर', 'आर्डर', 'ओर्डर', 'ओर्डेर', 'ओरदेर']);
/** Words a filter box drops (readings(), scripts/filter-hinglish.ts, which drops them before the
 * index has loaded too): धारा is on every section's label, the words for "law" on every Act's name or
 * category ("dahej ka kanoon" is the Dowry Act), and the grammar words of Hindi, which are inside
 * every title ("तलाक का कानून"). Not the index's everyday nouns (बच्चा, बेटी): titles have them. */
export const DROP_IN_FILTER = new Set([
  'dhara', 'dharaa', 'धारा', 'धाराएं', 'kanoon', 'kanun', 'kaanoon', 'qanoon', 'qanun', 'कानून', 'क़ानून', 'adhiniyam', 'अधिनियम',
  'की', 'का', 'के', 'कि', 'को', 'में', 'मे', 'से', 'और', 'या', 'पर', 'ने', 'है', 'हैं', 'था', 'थी', 'थे', 'तो', 'भी', 'ही', 'लिए',
  'क्या', 'कैसे', 'कब', 'कौन', 'कौनसी', 'कौन-सी', 'मेरा', 'मेरी', 'मेरे', 'मुझे',
]);
/** … and as the box may write them: रूल, रुल, रुले, रूले, र (read only after an Order and its number). */
const RULE_WORDS = new Set(['नियम', 'rule', 'niyam', 'r', 'रूल', 'रुल', 'रुले', 'रूले', 'र']);
/** Words of a title that only says it defines something: “दहेज” की परिभाषा. */
const DEFINITION_WORDS = new Set(['परिभाषा', 'परिभाषाएं', 'अर्थ']);
/** How much a Roman word's Hindi candidate counts, by how close its spelling is: the same spelling,
 * the same loose key, a longer word it begins, anything else under the key. */
const TIER_WEIGHT = [8, 4, 2, 1];

/** A Hindi word, without digits or the danda. */
const DEVANAGARI_WORD = /^[\u0900-\u0963\u0970-\u097F]+$/;
const VOWEL_SIGNS = new Set([...'ािीुूृेैोौ']);
/** The shortest word, in letters and signs once folded, that a letter added, dropped or changed is
 * fixed in: शिकायत, अदालत, पुलिस; not shorter words, where one letter makes another word. */
const MIN_NEAR = 5;

/**
 * A word as the autocorrect compares it: no nukta, halant, anusvara or chandrabindu, short vowels
 * for long ones, so the usual slips meet the word ("नही" and नहीं, "गिरफतारी" and गिरफ्तारी). The same
 * as the AI सहायक's (ask/src/topics.ts `fold`).
 */
export function fold(word: string): string {
  return word
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u200c\u200d\u093c\u0902\u0901\u094d]/g, '')
    .replace(/ी/g, 'ि')
    .replace(/ू/g, 'ु')
    .replace(/ई/g, 'इ')
    .replace(/ऊ/g, 'उ');
}

/** One letter added, dropped or changed, and not at the word's end: an ending added or changed is
 * another form of the same word (शिकायत, शिकायतें; लड़का, लड़के). */
function oneEdit(a: string[], b: string[]): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (long.length - short.length > 1) return false;
  if (short.every((ch, i) => long[i] === ch)) return false;
  let i = 0;
  while (i < short.length && short[i] === long[i]) i++;
  if (short.length === long.length) {
    if (i === short.length - 1 && VOWEL_SIGNS.has(short[i]!) && VOWEL_SIGNS.has(long[i]!)) return false;
    return short.slice(i + 1).every((ch, k) => long[i + 1 + k] === ch);
  }
  return short.slice(i).every((ch, k) => long[i + 1 + k] === ch);
}

/** A word typed with its number ("o39", "r1", "ipc302", "302ipc"), cut in two; "41a" stays a number. */
function splitToken(token: string): string[] {
  const lead = /^([a-z]+)(\d+[a-z]{0,3})$/.exec(token);
  if (lead) return [lead[1]!, lead[2]!];
  const trail = /^(\d+)([a-z]{4,}|(?![a-l]{1,3}$)[a-z]{1,3})$/.exec(token);
  if (trail) return [trail[1]!, trail[2]!];
  return [token];
}

/** One word of the query: the ways it may be said, each one or more words an entry must all have. */
type Unit = string[][];

interface Candidate {
  word: string;
  tier: number;
  score: number;
}

export class Suggester {
  readonly data: SuggestData;
  private readonly stop: Set<string>;
  private readonly latin: Set<string>;
  private readonly aliases: { words: string[]; act: number }[] = [];
  private readonly latinAlias = new Map<string, number>();
  private readonly byRef = new Map<string, number>();
  private readonly english = new Map<string, { hindi: string[][]; written?: string }>();
  private readonly englishKeys: string[];
  /** A Hindi word or phrase the statute doesn't use, by its words ("अग्रिम जमानत"), and the statute's. */
  private readonly written = new Map<string, string[][]>();
  /** The words of the English phrases ("breach", "trust"). */
  private readonly phraseWords = new Set<string>();
  private readonly subtree = new WeakMap<Trie, number[]>();
  private readonly spelling = new Map<string, string>();

  constructor(data: SuggestData) {
    this.data = data;
    this.stop = new Set(data.stop);
    this.latin = new Set(data.latin ?? []);
    data.acts.forEach((act, a) => {
      for (const key of act.keys) {
        const ws = key.split(/\s+/).filter(Boolean);
        if (ws.length) this.aliases.push({ words: ws, act: a });
        if (ws.length === 1 && LATIN.test(ws[0]!) && act.era !== 'special') this.latinAlias.set(ws[0]!, a);
      }
    });
    this.aliases.sort((x, y) => y.words.length - x.words.length);
    data.e.forEach(([kind, a, n], i) => {
      if (kind === KIND.section) this.byRef.set(`${a}:${latinId(n)}`, i);
      else if (kind === KIND.order) this.byRef.set(`${a}:o${latinId(n)}`, i);
      else if (kind === KIND.rule) this.byRef.set(`${a}:r${latinId(n)}`, i);
    });
    for (const [english, hindi, written] of data.en) {
      this.english.set(english, { hindi, written });
      if (!written && english.includes(' ')) for (const word of english.split(' ')) this.phraseWords.add(word);
      if (written && hindi.length) {
        const key = words(written).join(' ');
        this.written.set(key, dedupe([...(this.written.get(key) ?? []), ...hindi]));
      }
    }
    this.englishKeys = data.en.filter(([, hindi]) => hindi.length).map(([english]) => english);
  }

  // -------------------------------------------------------------------------------------------
  // The tries.

  private node(trie: Trie, key: string): Trie | undefined {
    let node: Trie | undefined = trie;
    for (const ch of key) {
      node = node[ch] as Trie | undefined;
      if (!node) return undefined;
    }
    return node;
  }

  /** The entries of every word under a node of the words' trie. */
  private under(node: Trie): number[] {
    let ids = this.subtree.get(node);
    if (!ids) {
      // The ids are stored as their distances from the one before (src/lib/suggest.ts).
      let id = 0;
      const set = new Set<number>(((node.$ as number[] | undefined) ?? []).map((d) => (id += d)));
      for (const [ch, child] of Object.entries(node)) {
        if (ch !== '$' && child) for (const id of this.under(child as Trie)) set.add(id);
      }
      ids = [...set];
      this.subtree.set(node, ids);
    }
    return ids;
  }

  /** The entries a word finds, as a prefix ("दहे" → every entry with a word starting दहे). */
  private find(word: string): Set<number> {
    const node = this.node(this.data.w, normalize(word));
    return new Set(node ? this.under(node) : []);
  }

  private fineOf(word: string): string {
    let fine = this.spelling.get(word);
    if (fine === undefined) this.spelling.set(word, (fine = fineKey(hindiToRoman(word))));
    return fine;
  }

  /** The Hindi words a Roman word may be, the likeliest first: how close the spelling is, weighed with
   * how often the word occurs. `prefix` while the word is still being typed: longer words count too. */
  private candidates(token: string, prefix: boolean): Candidate[] {
    const fine = fineKey(token);
    const coarse = coarseKey(token);
    if (!coarse) return [];
    const node = this.node(this.data.r, coarse);
    if (!node) return [];
    const out: Candidate[] = [];
    const visit = (n: Trie, exact: boolean) => {
      for (const [word, count] of (n.$ as [string, number][] | undefined) ?? []) {
        const f = this.fineOf(word);
        const tier = f === fine ? 0 : exact ? 1 : f.startsWith(fine) ? 2 : 3;
        out.push({ word, tier, score: count * TIER_WEIGHT[tier]! });
      }
      if (prefix && out.length < 3000) {
        for (const [ch, child] of Object.entries(n)) if (ch !== '$' && child) visit(child as Trie, false);
      }
    };
    visit(node, true);
    const best = Math.min(...out.map((c) => c.tier));
    // A long vowel typed as such ("maar", "deewar") picks, among the same spellings, the word that has it:
    // मार before मर. A short one says nothing: "mar diya" is मार दिया as often as not.
    const long = /aa|ee|oo/.test(token) ? lengthKey(token) : undefined;
    const exact = (c: Candidate) => c.tier === 0 && long !== undefined && lengthKey(hindiToRoman(c.word)) === long;
    // The same spelling first ("nyay" → न्याय before नया); then the same key and the longer words, by
    // score; then the rest, only if nothing else is there.
    const group = (c: Candidate) => (exact(c) ? 0 : c.tier === 0 ? 1 : c.tier < 3 ? 2 : 3);
    return out
      .filter((c) => c.tier < 3 || best === 3)
      .sort((x, y) => group(x) - group(y) || y.score - x.score || [...x.word].length - [...y.word].length);
  }

  /** Hindi words a Roman word may be, at most three. */
  hinglish(token: string, prefix: boolean): string[] {
    return this.candidates(token, prefix)
      .slice(0, 3)
      .map((c) => c.word);
  }

  // -------------------------------------------------------------------------------------------
  // The box: a Roman word, once typed, in Hindi.

  /** What a finished Roman word becomes in the box: its Hindi word, or null to leave it as typed
   * (English, an Act's English name, or not a Roman word at all). */
  convertWord(word: string): string | null {
    const w = word.toLowerCase();
    if (!LATIN.test(w)) return null;
    const alias = this.latinAlias.get(w);
    if (alias !== undefined) return this.data.acts[alias]!.s;
    if (REFERENCE_WORDS[w]) return REFERENCE_WORDS[w]!;
    const english = this.english.get(w);
    if (english) return english.written ?? null;
    if (this.stop.has(w)) return null;
    // A word of an English phrase ("breach", "trust" of "breach of trust") stays English.
    if (this.phraseWords.has(w)) return null;
    const top = this.candidates(w, false)[0];
    if (top?.tier === 0) return top.word;
    if (this.latin.has(w) || this.node(this.data.w, w)?.$ || this.data.acts.some((act) => act.id === w)) return null;
    return top?.word ?? (romanToHindi(w) || null);
  }

  /** What the site's own lists say a finished Roman word is, before anyone else is asked
   * (src/transliterate/engine.ts): its Hindi, null to leave it as typed, or undefined when they don't
   * say. They say it for an Act's name ("ipc" → आईपीसी), a reference word ("dhara"), a glossary row
   * ("complaint" → शिकायत, "beta" → बेटा, "thane" → थाने; "section" and "murder" stay English), a word
   * of an English phrase, and an English word of an Act's name with no Hindi word spelled so. A few
   * English words are Hindi words too (`HINDI_TOO`: "to" तो, "is" इस, "the" थे): after a word written
   * in Hindi (`afterHindi`) they are left to the others. */
  ownWord(word: string, afterHindi = false): string | null | undefined {
    const w = word.toLowerCase();
    if (!LATIN.test(w)) return null;
    const alias = this.latinAlias.get(w);
    if (alias !== undefined) return this.data.acts[alias]!.s;
    if (REFERENCE_WORDS[w]) return REFERENCE_WORDS[w]!;
    if (afterHindi && HINDI_TOO.has(w)) return undefined;
    const english = this.english.get(w);
    if (english) return english.written ?? null;
    if (this.stop.has(w) || this.phraseWords.has(w)) return null;
    if (this.latin.has(w) || this.node(this.data.w, w)?.$ || this.data.acts.some((act) => act.id === w)) {
      return this.candidates(w, false)[0]?.tier === 0 ? undefined : null;
    }
    return undefined;
  }

  /** A Hindi phrase typed in Roman letters ("gujara bhatta"), as the box shows it ("गुजारा भत्ता"):
   * the last two or three Roman words, as typed. */
  convertPhrase(romans: string[]): string | null {
    const key = romans.map((w) => w.toLowerCase()).join(' ');
    return this.english.get(key)?.written ?? null;
  }

  // -------------------------------------------------------------------------------------------
  // The box: a Hindi word, once typed, spelled right.

  /** Every word the index and the everyday list know, by its folded spelling (`fold`): the ways it
   * is written. Built the first time a word is checked. */
  private knownByFold?: Map<string, string[]>;
  private knownNormal?: Set<string>;
  /** Every word the Acts' text uses (/hindi-words.txt): left as typed. Until it is added, no word is
   * fixed. */
  private vocabulary?: Set<string>;

  /** /hindi-words.txt's words, one a line. */
  addWords(text: string) {
    this.vocabulary = new Set(text.split('\n').filter(Boolean).map((word) => normalize(word)));
  }

  /** Whether the autocorrect has its words. */
  get canCorrect(): boolean {
    return this.vocabulary !== undefined;
  }
  private foldsByLength?: Map<number, string[]>;

  private known() {
    if (this.knownByFold) return;
    const byFold = new Map<string, string[]>();
    const normal = new Set<string>();
    // Slips the index itself prints ("नही", "मे"): not known, so typed they are fixed.
    const slips = new Map<string, string>();
    for (const line of this.data.k ?? []) {
      const [word, ...wrong] = line.split(' ');
      for (const slip of wrong) slips.set(normalize(slip), word!);
    }
    const add = (word: string) => {
      if (!DEVANAGARI_WORD.test(word)) return;
      const n = normalize(word);
      if (normal.has(n) || slips.has(n)) return;
      normal.add(n);
      const f = fold(word);
      byFold.set(f, [...(byFold.get(f) ?? []), word]);
    };
    // Everyday words and the glossary's written forms first: as people write them (ज़मीन, शिकायत).
    for (const line of this.data.k ?? []) add(line.split(' ')[0]!);
    for (const [, , written] of this.data.en) for (const word of (written ?? '').split(/\s+/)) add(word);
    const walk = (trie: Trie, prefix: string, roman: boolean) => {
      for (const [ch, child] of Object.entries(trie)) {
        if (ch !== '$') walk(child as Trie, prefix + ch, roman);
        else if (roman) for (const [word] of child as [string, number][]) add(word);
        else add(prefix);
      }
    };
    walk(this.data.r, '', true);
    walk(this.data.w, '', false);
    const byLength = new Map<number, string[]>();
    for (const f of byFold.keys()) {
      const n = [...f].length;
      byLength.set(n, [...(byLength.get(n) ?? []), f]);
    }
    for (const [slip, word] of slips) if (!byFold.has(fold(slip))) byFold.set(fold(slip), [word]);
    this.knownByFold = byFold;
    this.knownNormal = normal;
    this.foldsByLength = byLength;
  }

  /** Whether a Roman word the box wrote in Hindi is read better as typed: an Act's name or short name
   * ("pocso", "ni" of "ni act", "arms"), a letter ("o 7 r 11"), or a word of an English phrase of the
   * glossary ("anticipatory" of "anticipatory bail", "cheque bounce", "mob lynching"). Only these go back
   * to Roman for the search (hinglish.ts `typedText`): the box's Hindi reads everyday Hinglish better
   * ("ghar me chori" → घर में चोरी; the review of PR AA). */
  readsRomanBetter(word: string): boolean {
    const w = word.toLowerCase();
    if (!/^[a-z]+$/.test(w)) return false;
    if (w.length === 1 || ORDER_WORDS.has(w) || RULE_WORDS.has(w)) return true;
    if (this.latinAlias.has(w) || this.aliases.some((alias) => alias.words.includes(w))) return true;
    this.phraseKeyWords ??= new Set(this.englishKeys.filter((key) => key.includes(' ')).flatMap((key) => key.split(' ')).filter((x) => x.length > 2 && !this.stop.has(x)));
    return this.phraseKeyWords.has(w);
  }
  private phraseKeyWords?: Set<string>;

  /** Whether a Roman word is an Act's name or short name ("ni", "dv", "arms", "pocso"): before "act" the
   * box keeps it as typed (hinglish.ts). */
  isActWord(word: string): boolean {
    const w = word.toLowerCase();
    return this.latinAlias.has(w) || this.aliases.some((alias) => alias.words.includes(w) && alias.words.length > 1);
  }

  /** Whether a Hindi word is one the site knows: in the Acts' index, the everyday list or the glossary.
   * The "did you mean" chips offer only such words (hinglish.ts; the gap hunt, 2026-12-17: "hatya" had
   * offered ह्त्या · हत्य · हतया beside हत्या). */
  knowsWord(word: string): boolean {
    this.known();
    const n = normalize(word);
    return this.knownNormal!.has(n) || Boolean(this.vocabulary?.has(n));
  }

  /** A Hindi word written by another engine (Google's), as the site spells it: a nukta that no known
   * spelling of the word has is dropped ("दहेज़" → दहेज, as the Acts print it), and one the everyday list
   * or the glossary writes is kept (ज़मीन). A word the site doesn't know stays as it is. */
  siteSpelling(word: string): string {
    if (!word.includes('\u093C')) return word;
    this.known();
    const spellings = this.knownByFold!.get(fold(word)) ?? [];
    if (spellings.includes(word)) return word;
    const plain = word.replace(/\u093C/g, '');
    return spellings.includes(plain) ? plain : word;
  }

  /** What a finished Hindi word becomes in the box: the one known word it was meant to be, or null to
   * leave it as typed. A word the Acts or the everyday list use, a name ("रमेश"), or a word that could be
   * several stays as it is:
   * - the same letters but for a nukta, a halant, a nasal sign or a vowel's length ("नही" → नहीं,
   *   "गिरफतारी" → गिरफ्तारी, "मे" → में), when only one known word is spelled so;
   * - in a longer word (`MIN_NEAR`), one letter added, dropped or changed ("शिक्यायत" → शिकायत),
   *   when only one known word is so near; a word that only adds or changes an ending ("शिकायतें",
   *   "लड़को") is another form of the word, not a slip, and is left alone. */
  correctWord(word: string): string | null {
    if (!this.vocabulary || !DEVANAGARI_WORD.test(word) || [...word].length < 2) return null;
    this.known();
    const n = normalize(word);
    if (this.knownNormal!.has(n) || this.vocabulary.has(n)) return null;
    const f = fold(word);
    const same = this.knownByFold!.get(f);
    // A slip listed with its word: fixed even when its letters are not the word's.
    if (same) return same.length === 1 ? same[0]! : null;
    const chars = [...f];
    if (chars.length < MIN_NEAR) return null;
    const near: string[] = [];
    for (const n of [chars.length - 1, chars.length, chars.length + 1]) {
      for (const other of this.foldsByLength!.get(n) ?? []) {
        if (oneEdit(chars, [...other])) near.push(...this.knownByFold!.get(other)!);
        if (near.length > 1) return null;
      }
    }
    return near[0] ?? null;
  }

  // -------------------------------------------------------------------------------------------
  // A query.

  /** What a Roman word (not a dropped or reference word) may be, as the query reads it: the Hindi words
   * of its glossary row or its Hindi spellings, and the word itself if the index has it in Roman letters
   * (an Act's English name); null: a word to drop. `prefix`: the word is still being typed. */
  private romanUnit(token: string, prefix: boolean): { unit: Unit; reading?: string } | null {
    const unit: Unit = [];
    let reading: string | undefined;
    const english = this.english.get(token);
    if (english) {
      unit.push(...english.hindi);
      reading = english.written ?? english.hindi[0]?.join(' ');
    }
    // A short word with a row of its own is that word, not the start of a longer one: "fir" is the FIR,
    // not "firearm" (the gap hunt, 2026-12-17: "FIR" had put the Arms Act's firearms first).
    if (prefix && token.length >= 3 && !(english?.hindi.length && token.length <= 3)) {
      let more = 0;
      for (const key of this.englishKeys) {
        if (more >= 4) break;
        if (key !== token && !key.includes(' ') && key.startsWith(token)) {
          const row = this.english.get(key)!;
          unit.push(...row.hindi);
          reading ??= row.written ?? row.hindi[0]?.join(' ');
          more++;
        }
      }
    }
    const latinWord = this.latin.has(token) || !!this.node(this.data.w, token)?.$;
    if (!english) {
      const all = this.candidates(token, prefix);
      // Spelt the same, a word keeps only its own spelling and the longer words it begins ("hatya" is
      // हत्या, not हटाया); an English word of an Act's name ("dowry"), only its own spelling.
      const exact = all.some((c) => c.tier === 0);
      const kept = latinWord ? all.filter((c) => c.tier === 0) : exact ? all.filter((c) => c.tier !== 1) : all;
      const hindi = kept.slice(0, 3).map((c) => c.word);
      if (hindi.length && this.stop.has(hindi[0]!) && !prefix) return null;
      unit.push(...hindi.map((w) => [w]));
      reading ??= hindi[0];
    }
    if (this.node(this.data.w, token)) unit.push([token]);
    return { unit: dedupe(unit), reading };
  }

  /** The words a word typed in the left rail's filter may be (scripts/filter-hinglish.ts; its items are
   * Acts), as the topbar's box reads it, the one it reads first leading, a phrase's words
   * as one string:
   * - a Roman or English word: its Hindi words ("bhar" → भार, भारत …; "murder" → हत्या; "child" →
   *   बच्चा, बालक; "order", "rule" → आदेश, नियम);
   * - an Act's abbreviation or id ("mva", "bsa"): only its glossary row ("arms" → आयुध), else none:
   *   it is found as typed;
   * - a word of an Act's English name keeps only the Hindi words of the Acts' names ("nyaya" → न्याय,
   *   not नया; "uapa" none);
   * - null for a word to drop (DROP_IN_FILTER, the Roman fillers: "ki", "of", "section").
   * - a Hindi word: the statute's words for it, if the glossary has them (बच्चा → बालक, शिशु);
   * [] for a word nothing knows. */
  readings(token: string, prefix: boolean): string[] | null {
    const w = token.toLowerCase();
    if (DROP_IN_FILTER.has(w)) return null;
    // A Hindi word the statute says otherwise: the glossary's words (बच्चा → बालक, शिशु; बलात्कार →
    // बलात्संग), as the query reads it.
    if (!LATIN.test(w)) return (this.written.get(words(w).join(' ')) ?? []).map((phrase) => phrase.join(' ')).filter((x) => x !== w);
    if (this.stop.has(w)) return null;
    if (ORDER_WORDS.has(w)) return ['आदेश'];
    if (RULE_WORDS.has(w)) return ['नियम'];
    if (REFERENCE_WORDS[w]) return [REFERENCE_WORDS[w]!];
    if (this.latinAlias.has(w) || this.data.acts.some((act) => act.id === w)) {
      return (this.english.get(w)?.hindi ?? []).map((phrase) => phrase.join(' '));
    }
    const read = this.romanUnit(w, prefix);
    let out: string[] = [];
    if (read) {
      out = read.unit.map((phrase) => phrase.join(' ')).filter((x) => x !== w);
      if (read.reading && !out.includes(read.reading)) out.unshift(read.reading);
    }
    // The query reads a word of an Act's English name as itself ("sakshya"), and drops a word whose
    // Hindi is on the index's stop list ("bachcha" → बच्चा); a filter wants their Hindi.
    if (!out.length) out = this.hinglish(w, false);
    // A filter drops only the grammar words ("ki" → की, "mujhe" → मुझे), once typed.
    if (!prefix && out.length && DROP_IN_FILTER.has(out[0]!)) return null;
    // The statute's words for a colloquial reading ("shadi" → शादी → विवाह; "saza" → सज़ा → दंड).
    out = out.flatMap((x) => [x, ...(this.written.get(words(x).join(' ')) ?? []).map((phrase) => phrase.join(' '))]);
    if (this.aliases.some((alias) => alias.words.includes(w))) {
      // A word of an Act's English name: the Acts' own Hindi words only ("nyaya" → न्याय, not नया).
      const known = this.nameWords();
      out = out.filter((x) => x.split(' ').every((part) => known.has(part)));
    }
    return [...new Set(out)].filter((x) => x !== w).slice(0, 8);
  }

  private names?: Set<string>;
  /** Every Hindi word of the Acts' names. */
  private nameWords(): Set<string> {
    return (this.names ??= new Set(this.data.acts.flatMap((act) => act.keys.flatMap((key) => key.split(/\s+/))).filter((x) => DEVANAGARI.test(x))));
  }

  /** The suggestions for what is typed in the topbar's box on `pageAct`'s pages. The page's Act's
   * sections (Orders, rules, forms; a new section shown with this Act's old one: "बीएनएस धारा 101
   * (आईपीसी 300)" on the IPC's pages) come before other Acts', three at most, in the slots sections
   * already hold: a definition's, a phrase's or an Act's row keeps its place, and nothing else joins
   * the list (the Act bar's own box went in PR R: "dahej" on a BSA page → BSA 118 high). Not when an
   * Act or a reference is asked for. Only with `ownFirst` (the topbar's box): the AI सहायक's panel reads
   * the same list for its questions and its hints, where the page's Act counts only when asked about. */
  query(text: string, pageAct?: string, limit = 8, ownFirst = false): Result {
    const page = ownFirst && pageAct ? this.data.acts.findIndex((act) => act.id === pageAct) : -1;
    if (page < 0) return this.collect(text, pageAct, limit);
    const result = this.collect(text, pageAct, limit * 2);
    const list = result.suggestions;
    // "ipc 420" on the BNS's pages is IPC 420 first; a number is the page's Act's first already.
    if (this.asked) return { ...result, suggestions: list.slice(0, limit) };
    const movable = (s: Suggestion) => s.kind >= KIND.section && s.kind <= KIND.form;
    const own = (s: Suggestion) => {
      const [, a, , , x] = this.data.e[s.entry]!;
      return a === page || (x?.o !== undefined && this.data.e[x.o]![1] === page);
    };
    const slots = list.flatMap((s, i) => (movable(s) ? [i] : []));
    const rows = slots.map((i) => list[i]!);
    const first = rows.filter(own).slice(0, 3);
    const order = [...first, ...rows.filter((s) => !first.includes(s))];
    slots.forEach((i, k) => (list[i] = order[k]!));
    return { ...result, suggestions: list.slice(0, limit) };
  }

  private collect(text: string, pageAct: string | undefined, limit: number): Result {
    // A sub-section after a section's number ("103(2)", "156 (3)", "103(2)(क)") is part of that reference,
    // not a section of its own (the gap hunt, 2026-12-17: "bns 103(2)" also listed BNS 2).
    // Only a label is taken so ("(2)", "(3क)", "(ii)", "(क)"), never an Act's name in brackets ("302 (ipc)").
    const typed = normalize(text).replace(/([\p{N}][\p{L}]{0,3})\s*(?:\(\s*(?:\d{1,3}[a-z\u0915-\u0939]?|[a-z]|[ivx]{1,4}|[\u0915-\u0939]{1,2})\s*\))+/gu, '$1 ');
    let tokens = (typed.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).flatMap(splitToken);
    let lastPartial = !/[\s,.;:/]$/.test(text);
    // An English sentence ("my brother hit me on the head", src/transliterate/english.ts) is looked up
    // by the words the site knows in English; the rest would be read as Hinglish ("hit" → हित).
    const englishSentence = isEnglishSentence(tokens);
    if (englishSentence) {
      const kept = tokens.filter((t, i) => this.knownInEnglish(t, i === tokens.length - 1 && lastPartial));
      if (kept.at(-1) !== tokens.at(-1)) lastPartial = false;
      tokens = kept;
    }
    if (!tokens.length) return { suggestions: [] };
    const used = new Array<boolean>(tokens.length).fill(false);

    // 1. Act names.
    const actFilter = new Set<number>();
    for (let i = 0; i < tokens.length; i++) {
      if (used[i]) continue;
      for (const alias of this.aliases) {
        const n = alias.words.length;
        if (i + n > tokens.length) continue;
        if (!alias.words.every((w, k) => !used[i + k] && tokens[i + k] === w)) continue;
        // A word of two letters still being typed after others ("order 39 ni…") is not yet an alias.
        if (i + n === tokens.length && lastPartial && n === 1 && tokens.length > 1 && [...alias.words[0]!].length <= 2) continue;
        actFilter.add(alias.act);
        for (let k = 0; k < n; k++) used[i + k] = true;
        break;
      }
    }

    // 2. References.
    const refs: number[] = [];
    // With an Act named, its section and then the paired section ("ipc 302" → BNS 103); a bare number,
    // the page's own Act first, then every Act in the catalogue's order.
    const pushRef = (e: number | undefined) => {
      if (e === undefined || refs.includes(e)) return;
      refs.push(e);
      if (actFilter.size) for (const c of this.data.e[e]![4]?.c ?? []) if (!refs.includes(c)) refs.push(c);
    };
    const actsToTry = (): number[] => {
      if (actFilter.size) return [...actFilter];
      const page = this.data.acts.findIndex((act) => act.id === pageAct);
      const rest = this.data.acts.map((_, a) => a).filter((a) => a !== page);
      return page >= 0 ? [page, ...rest] : rest;
    };
    for (let i = 0; i < tokens.length; i++) {
      const written = ORDER_WORDS_WRITTEN.has(tokens[i]!);
      if (used[i] || !(ORDER_WORDS.has(tokens[i]!) || written)) continue;
      const order = tokens[i + 1];
      if (!order || !NUMBER.test(order)) continue;
      const ruleAt = RULE_WORDS.has(tokens[i + 2] ?? '') ? i + 3 : -1;
      const rule = ruleAt > 0 ? tokens[ruleAt] : undefined;
      if (written && !(rule && NUMBER.test(rule))) continue;
      for (const a of actsToTry()) {
        if (rule && NUMBER.test(rule)) pushRef(this.byRef.get(`${a}:r${latinId(order)}-${latinId(rule)}`));
        else pushRef(this.byRef.get(`${a}:o${latinId(order)}`));
      }
      for (let k = i; k <= (ruleAt > 0 ? ruleAt : i + 1); k++) used[k] = true;
    }
    for (let i = 0; i < tokens.length; i++) {
      if (used[i] || !NUMBER.test(tokens[i]!)) continue;
      const id = latinId(tokens[i]!);
      // With no Act named and none on the page, the section a reader most likely means first, with its
      // new pair ("302" → IPC 302 and BNS 103, not BNSS 302; the gap hunt, 2026-12-17).
      if (!actFilter.size && !pageAct) {
        for (const actId of FAMOUS[id] ?? []) {
          const a = this.data.acts.findIndex((act) => act.id === actId);
          const e = a >= 0 ? this.byRef.get(`${a}:${id}`) : undefined;
          if (e === undefined) continue;
          pushRef(e);
          for (const c of this.data.e[e]![4]?.c ?? []) pushRef(c);
        }
      }
      for (const a of actsToTry()) pushRef(this.byRef.get(`${a}:${id}`));
      // A bare number also finds the lettered sections it begins, after every exact one: "498" → IPC 498,
      // then 498A (the gap hunt, 2026-12-17: the 498 every advocate means came only with the "a" typed).
      if (/^\d+$/.test(id)) for (const a of actsToTry()) for (const letter of LETTERED) pushRef(this.byRef.get(`${a}:${id}${letter}`));
      used[i] = true;
    }

    // 3–4. Words.
    const units: Unit[] = [];
    const readings: string[] = [];
    let roman = false;
    for (let i = 0; i < tokens.length; i++) {
      if (used[i]) continue;
      const token = tokens[i]!;
      const last = i === tokens.length - 1;
      const prefix = last && lastPartial;
      // One letter still being typed says too little: the list waits for the next.
      if (prefix && [...token].length < 2) continue;
      if (DEVANAGARI.test(token)) {
        // A Hindi phrase the statute says otherwise ("अग्रिम जमानत" → गिरफ्तारी … आशंका), longest first.
        const phrase = this.writtenPhrase(tokens, i, used, lastPartial);
        if (phrase) {
          units.push(phrase.unit);
          readings.push(tokens.slice(i, i + phrase.length).join(' '));
          for (let k = i; k < i + phrase.length; k++) used[k] = true;
          i += phrase.length - 1;
          continue;
        }
        if (this.stop.has(token) && !prefix) continue;
        units.push([[token]]);
        readings.push(token);
        continue;
      }
      if (!LATIN.test(token)) continue;
      roman = true;
      // An English phrase ("breach of trust", "cheque bounce"), longest first.
      const phrase = this.englishPhrase(tokens, i, used, lastPartial);
      if (phrase) {
        units.push(phrase.unit);
        readings.push(phrase.reading);
        for (let k = i; k < i + phrase.length; k++) used[k] = true;
        i += phrase.length - 1;
        continue;
      }
      if (this.stop.has(token) || REFERENCE_WORDS[token]) continue;
      // In an English sentence, a word known only inside a longer phrase ("hit" of "hit and run") is not
      // read on its own: as Hinglish it would be "हित".
      if (englishSentence && !this.english.has(token) && !this.latin.has(token) && !this.latinAlias.has(token) && !(prefix && this.englishKeys.some((key) => key.startsWith(token)))) continue;
      const read = this.romanUnit(token, prefix);
      if (!read) continue;
      const { unit, reading } = read;
      if (!unit.length) {
        // Nothing knows it: still read it, so the hint shows Hindi, but it finds nothing.
        readings.push(romanToHindi(token));
        continue;
      }
      units.push(unit);
      readings.push(reading ?? token);
    }

    const suggestions: Suggestion[] = [];
    const seen = new Set<string>();
    const titleCount = new Map<string, number>();
    const termsOnPage = new Map<string, string[]>();
    // Each place once; a title at most twice ("परिभाषाएं" is in every Act); a defined term once; and a
    // section that only defines a term already shown (“दहेज” की परिभाषा, after दहेज) left out.
    const take = (e: number) => {
      if (suggestions.length >= limit) return;
      const s = this.suggestion(e, units);
      if (seen.has(s.path)) return;
      const key = titleKey(s.title);
      const count = titleCount.get(key) ?? 0;
      const term = s.kind === KIND.term || s.kind === KIND.phrase;
      if (count >= 2 || (count && term)) return;
      const page = s.path.replace(/#.*$/, '');
      if (term) termsOnPage.set(page, [...(termsOnPage.get(page) ?? []), key]);
      else if (termsOnPage.get(page)?.includes(this.defines(s.title))) return;
      seen.add(s.path);
      titleCount.set(key, count + 1);
      suggestions.push(s);
    };

    // An Act named on its own, then references.
    const onlyActs = actFilter.size && !units.length && !refs.length;
    if (onlyActs) for (const a of actFilter) take(this.actEntry(a));
    for (const e of refs) take(e);

    if (units.length) {
      // The entries the most words find: all of them if any entry has them all.
      const matched = new Map<number, number>();
      for (const unit of units) {
        const set = new Set<number>();
        for (const alternative of unit) {
          let inner: Set<number> | undefined;
          for (const word of alternative) {
            const ids = this.find(word);
            inner = inner ? new Set([...inner].filter((id) => ids.has(id))) : ids;
          }
          for (const id of inner ?? []) set.add(id);
        }
        for (const id of set) matched.set(id, (matched.get(id) ?? 0) + 1);
      }
      let most = 0;
      for (const n of matched.values()) if (n > most) most = n;
      const firsts = (units[0] ?? []).map((alt) => normalize(alt[0] ?? '')).filter(Boolean);
      const ranked = [...matched]
        .filter(([e, n]) => {
          if (n < most) return false;
          const [, a, , , x] = this.data.e[e]!;
          if (actFilter.size && !actFilter.has(a)) return false;
          // An old section shown with its new one stays out, unless its own Act was asked for.
          return x?.m === undefined || actFilter.has(a);
        })
        .map(([e]) => {
          const [kind, a, , title, x] = this.data.e[e]!;
          const first = words(title).find((w) => !this.stop.has(w)) ?? '';
          // The title's words run together count too, as the Acts print some in one word ("भरण-पोषण", भरणपोषण).
          const joined = words(title).join('');
          const starts = firsts.some((f) => first.startsWith(f) || joined.startsWith(f)) ? 0 : 1;
          const weight = x?.r ? KIND_WEIGHT[KIND.section]! + 0.5 : (KIND_WEIGHT[kind] ?? 9);
          // Its length as the index spells it: "दण्ड" and "दंड" are one length.
          return { e, starts, length: [...titleKey(title)].length, kind: weight, era: this.data.era[this.data.acts[a]!.era] ?? 9 };
        })
        .sort((x, y) => x.starts - y.starts || x.length - y.length || x.kind - y.kind || x.era - y.era || x.e - y.e);
      for (const { e } of ranked) {
        if (suggestions.length >= limit) break;
        take(e);
      }
    }
    this.asked = actFilter.size > 0 || refs.length > 0;
    return { suggestions, reading: roman && readings.length ? readings.join(' ') : undefined };
  }
  /** The last query named an Act or a reference ("ipc 420", "302"): its list is kept as it is. */
  private asked = false;

  /** A word of an English sentence the site knows in English: the glossary's (with the phrases' words),
   * an Act's name, a reference word ("section", "order"), a number; the last, still being typed, may
   * begin a glossary row ("mur" → murder). */
  private englishKeyWords?: Set<string>;
  private knownInEnglish(token: string, partial: boolean): boolean {
    if (!/^[a-z]+$/.test(token)) return true;
    this.englishKeyWords ??= new Set(this.englishKeys.flatMap((key) => key.split(' ')));
    if (this.englishKeyWords.has(token) || this.phraseWords.has(token) || this.latin.has(token)) return true;
    if (this.latinAlias.has(token) || this.aliases.some((alias) => alias.words.includes(token))) return true;
    if (REFERENCE_WORDS[token] || ORDER_WORDS.has(token) || RULE_WORDS.has(token)) return true;
    return partial && token.length >= 3 && !isEnglishWord(token) && this.englishKeys.some((key) => key.startsWith(token));
  }

  /** The longest English phrase (two words or more) starting at token i. The last word may still be
   * being typed: the phrases it can begin ("breach of tr" → "breach of trust") count then. */
  private englishPhrase(tokens: string[], i: number, used: boolean[], lastPartial: boolean) {
    for (let n = Math.min(5, tokens.length - i); n >= 2; n--) {
      if (used.slice(i, i + n).some(Boolean)) continue;
      const typed = tokens.slice(i, i + n).join(' ');
      const exact = this.english.get(typed);
      if (exact?.hindi.length) {
        return { unit: exact.hindi, reading: exact.written ?? exact.hindi[0]!.join(' '), length: n };
      }
      if (!(i + n === tokens.length && lastPartial) || tokens[i + n - 1]!.length < 2) continue;
      const keys = this.englishKeys.filter((key) => key.startsWith(typed) && key.split(' ').length === n);
      if (keys.length) {
        const first = this.english.get(keys[0]!)!;
        const unit = dedupe(keys.slice(0, 3).flatMap((key) => this.english.get(key)!.hindi));
        return { unit, reading: first.written ?? first.hindi[0]!.join(' '), length: n };
      }
    }
    return undefined;
  }

  /** The longest Hindi phrase or word at token i that the statute says otherwise ("बलात्कार" → बलात्संग).
   * The last word still being typed may begin one ("धोखा" → धोखाधड़ी). The unit keeps the words as typed. */
  private writtenPhrase(tokens: string[], i: number, used: boolean[], lastPartial: boolean) {
    for (let n = Math.min(3, tokens.length - i); n >= 1; n--) {
      if (used.slice(i, i + n).some(Boolean)) continue;
      const typed = tokens.slice(i, i + n);
      const key = typed.join(' ');
      const asTyped = typed.filter((w) => !this.stop.has(w));
      const exact = this.written.get(key);
      if (exact) return { unit: dedupe([...exact, ...(asTyped.length ? [asTyped] : [])]), length: n };
      if (!(i + n === tokens.length && lastPartial) || [...typed[n - 1]!].length < 3) continue;
      const found: Unit = [];
      for (const [written, hindi] of this.written) {
        if (written.startsWith(key) && written.split(' ').length === n) found.push(...hindi);
      }
      if (found.length) return { unit: dedupe([...found, typed]), length: n };
    }
    return undefined;
  }

  /** The term a section's title says it defines: “दहेज” की परिभाषा → "दहेज". */
  private defines(title: string): string {
    return words(title)
      .filter((w) => !this.stop.has(w) && !DEFINITION_WORDS.has(w))
      .join(' ');
  }

  /** The old law's section shown beside the new one's: " (आईपीसी 304ख)". */
  private besides(o: number | undefined): string {
    if (o === undefined) return '';
    const [, oa, on, , ox] = this.data.e[o]!;
    return ` (${this.data.acts[oa]!.s} ${ox?.p ?? hindiId(on)})`;
  }

  private actEntry(a: number): number {
    return this.data.e.findIndex(([kind, act]) => kind === KIND.act && act === a);
  }

  /** An entry as the box shows it. */
  suggestion(e: number, units: Unit[] = []): Suggestion {
    const [kind, a, n, title, x] = this.data.e[e]!;
    const act = this.data.acts[a]!;
    const printed = x?.p ?? hindiId(n);
    let sub: string;
    let path: string;
    switch (kind) {
      case KIND.act:
        sub = act.era === 'special' ? act.name : `${act.s} · अधिनियम`;
        path = act.path;
        break;
      case KIND.term:
        sub = `परिभाषा · ${act.s} धारा ${printed}`;
        path = `/${act.id}/${n}/${x?.h ? `#${x.h}` : ''}`;
        break;
      case KIND.phrase:
        sub = n.startsWith('order-') ? `पद · ${act.s} ${printed}` : `पद · ${act.s} धारा ${printed}${this.besides(x?.o)}`;
        path = `/${act.id}/${n}/${x?.h ? `#${x.h}` : ''}`;
        break;
      case KIND.order:
        sub = `${act.s} ${printed}`;
        path = `/${act.id}/order-${n}/`;
        break;
      case KIND.rule: {
        const [order, rule] = [n.slice(0, n.indexOf('-')), n.slice(n.indexOf('-') + 1)];
        sub = `${act.s} ${printed}`;
        path = `/${act.id}/order-${order}/rule-${rule}/`;
        break;
      }
      case KIND.form:
        sub = `${act.s} ${printed}`;
        path = `/${act.id}/forms/${n}/`;
        break;
      default: {
        sub = `${act.s} धारा ${printed}${this.besides(x?.o)}`;
        path = `/${act.id}/${n}/`;
      }
    }
    return { entry: e, kind, title, sub, path, mark: markOf(title, units) };
  }
}

/** Where the first typed word shows in a title, as printed. */
function markOf(title: string, units: Unit[]): [number, number] | undefined {
  for (const unit of units) {
    for (const alternative of unit) {
      for (const word of alternative) {
        const at = title.indexOf(word);
        if (word && at >= 0) return [at, at + word.length];
      }
    }
  }
  return undefined;
}

const titleKey = (title: string) => words(title).join(' ');

function dedupe(unit: Unit): Unit {
  const seen = new Set<string>();
  return unit.filter((alt) => {
    const key = alt.join(' ');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
