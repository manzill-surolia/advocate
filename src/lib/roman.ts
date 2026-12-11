/**
 * Hindi typed in Roman letters ("dahej ki dhara"): how a Roman word finds the Hindi word it means.
 *
 * Every Hindi word the suggestions know gets a Roman spelling (`hindiToRoman`), and both that and
 * what the reader types are cut down to keys that let the usual spellings meet:
 * - `fineKey`: vowel length dropped (aa → a, ee → i, oo → u), and letters people swap (w → v,
 *   z → j, q → k, c → k, ph → f), doubled letters made single;
 * - `coarseKey`: the fine key without "sh"/"chh"'s h and without any "a" after the first letter,
 *   so "apradh" meets अपराध ("aparadh") and "dhara" meets धारा, and "hamla" meets हमला.
 * A word nothing matches is written in Hindi by plain rules (`romanToHindi`), so the box still shows
 * Hindi.
 *
 * Used by the build (src/lib/suggest.ts), by the browser (src/scripts/suggest.ts) and by the tests:
 * plain TypeScript, no imports.
 */

const CONSONANTS: Record<string, string> = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n',
  च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n',
  ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n',
  त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm',
  य: 'y', र: 'r', ल: 'l', ळ: 'l', व: 'v',
  श: 'sh', ष: 'sh', स: 's', ह: 'h',
};

const VOWELS: Record<string, string> = {
  अ: 'a', आ: 'aa', इ: 'i', ई: 'ee', उ: 'u', ऊ: 'oo', ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऑ: 'o', ऍ: 'e',
};

const SIGNS: Record<string, string> = {
  'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e',
};

const HALANT = '्';
const NUKTA = '़';

/** A Hindi word as people write it in Roman letters: दहेज → "dahej", धारा → "dhaaraa", अपराध → "aparaadh".
 * A consonant carries its "a" unless a sign or a halant follows, or it ends the word. */
export function hindiToRoman(word: string): string {
  const chars = [...word.normalize('NFC').replace(new RegExp(NUKTA, 'g'), '')];
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]!;
    const next = chars[i + 1];
    if (ch in CONSONANTS) {
      out += CONSONANTS[ch];
      if (next === undefined) break;
      if (next === HALANT || next in SIGNS) continue;
      if (next === 'ं' || next === 'ँ' || next === 'ः') {
        out += 'a';
        continue;
      }
      out += 'a';
    } else if (ch in VOWELS) out += VOWELS[ch];
    else if (ch in SIGNS) out += SIGNS[ch];
    else if (ch === 'ं' || ch === 'ँ') out += 'n';
    else if (ch === 'ः') out += 'h';
    else if (ch === HALANT || ch === '‌' || ch === '‍') continue;
    else if (/[०-९]/.test(ch)) out += String('०१२३४५६७८९'.indexOf(ch));
    else if (/[a-z0-9]/i.test(ch)) out += ch.toLowerCase();
  }
  return out;
}

/** A Roman spelling with the differences people don't hear taken out: "dhaaraa" → "dhara". */
export function fineKey(roman: string): string {
  return roman
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    // छ ("chh") is kept apart from च ("ch"): written "C" until the doubled letters are made single.
    .replace(/chh/g, 'C')
    .replace(/ph/g, 'f')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/c(?!h)/g, 'k')
    .replace(/aa+/g, 'a')
    .replace(/ee+|ii+/g, 'i')
    .replace(/oo+|uu+/g, 'u')
    .replace(/ou/g, 'au')
    .replace(/m(?=[^aeiou])/g, 'n')
    .replace(/([a-z])\1+/g, '$1')
    .replace(/C/g, 'chh');
}

/** The fine key with the vowels' length kept ("maar" and मार "maar", not मर "mar"); a word-final long
 * "a" counts as typed short, as it mostly is ("mara" and मारा). */
export function lengthKey(roman: string): string {
  return roman
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/chh/g, 'C')
    .replace(/ph/g, 'f')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/c(?!h)/g, 'k')
    .replace(/ii+/g, 'ee')
    .replace(/uu+/g, 'oo')
    .replace(/m(?=[^aeiou])/g, 'n')
    .replace(/aa$/, 'a')
    .replace(/([b-df-hj-np-tv-z])\1+/g, '$1')
    .replace(/C/g, 'chh');
}

/** A looser key, for finding candidates: no h in "sh" or "chh", no "a" after the first letter.
 * "apradh" and अपराध ("aparaadh") both give "aprdh"; "dhara" and धारा give "dhr". */
export function coarseKey(roman: string): string {
  const fine = fineKey(roman).replace(/chh/g, 'ch').replace(/sh/g, 's');
  // With the "a"s gone, an "m" before a consonant is an "n", as in the fine key: "hamla" ("hanla") and
  // हमला ("hamalaa") both give "hnl".
  const rest = fine.slice(1).replace(/a/g, '').replace(/m(?=[^aeiou])/g, 'n');
  return (fine[0] ?? '') + rest.replace(/([a-z])\1+/g, '$1');
}

// ---------------------------------------------------------------------------------------------
// Plain rules, for a word no Hindi word matches.

const R_CONSONANTS: [string, string][] = [
  ['ksh', 'क्ष'], ['chh', 'छ'], ['cch', 'च्च'], ['gy', 'ज्ञ'], ['kh', 'ख'], ['gh', 'घ'], ['ch', 'च'], ['jh', 'झ'], ['th', 'थ'],
  ['dh', 'ध'], ['ph', 'फ'], ['bh', 'भ'], ['sh', 'श'], ['k', 'क'], ['g', 'ग'], ['j', 'ज'], ['t', 'त'], ['d', 'द'], ['n', 'न'],
  ['p', 'प'], ['f', 'फ'], ['b', 'ब'], ['m', 'म'], ['y', 'य'], ['r', 'र'], ['l', 'ल'], ['v', 'व'], ['w', 'व'], ['s', 'स'],
  ['h', 'ह'], ['z', 'ज'], ['q', 'क'], ['c', 'क'], ['x', 'क्स'],
];

/** Vowels: [Roman, the letter, the sign after a consonant]. */
const R_VOWELS: [string, string, string][] = [
  ['aa', 'आ', 'ा'], ['ai', 'ऐ', 'ै'], ['au', 'औ', 'ौ'], ['ou', 'औ', 'ौ'], ['ee', 'ई', 'ी'], ['ii', 'ई', 'ी'], ['oo', 'ऊ', 'ू'],
  ['uu', 'ऊ', 'ू'], ['ri', 'ऋ', 'ृ'], ['a', 'अ', ''], ['i', 'इ', 'ि'], ['u', 'उ', 'ु'], ['e', 'ए', 'े'], ['o', 'ओ', 'ो'],
];

const matchAt = <T extends [string, ...string[]]>(table: T[], s: string, i: number): T | undefined =>
  table.find(([roman]) => s.startsWith(roman, i));

/** The consonants an "n" before them is the anusvara for ("andar" → अंदर, "sanhita" → संहिता), and an "m"'s
 * ("sambandh" → संबंध, "lamba" → लंबा). Before others they are a letter of their own ("hamla" → हमला). */
const N_NASAL = new Set(['k', 'kh', 'g', 'gh', 'ch', 'chh', 'cch', 'j', 'jh', 't', 'th', 'd', 'dh', 's', 'sh', 'h', 'v', 'w']);
const M_NASAL = new Set(['p', 'ph', 'f', 'b', 'bh', 'v', 'w']);
/** After "s" or "sh", the consonants that join it ("pustak" → पुस्तक, "sthan" → स्थान). */
const AFTER_S = new Set(['t', 'th', 'k', 'kh', 'p', 'ph', 'n', 'm']);

/** Whether two consonants typed together are joined (क्या, पत्ता, प्रधान, धर्म) or the first keeps its
 * "a", as Hindi typed in Roman letters mostly drops it ("hamla" → हमला, "milti" → मिलती, "karta" → करता). */
function joined(prev: string, next: string, prevAtStart: boolean, nextAtEnd: boolean): boolean {
  if (prev === next || next === 'y') return true;
  if (next === 'r' && (prevAtStart || prev === 't' || prev === 'd')) return true;
  if ((next === 'v' || next === 'w') && prevAtStart) return true;
  if ((prev === 's' || prev === 'sh') && AFTER_S.has(next)) return true;
  if (next === 'h' && (prev === 'm' || prev === 'l')) return true;
  return nextAtEnd;
}

/** A Roman word in Hindi letters by plain rules: "sanhita" → "संहिता", "kab" → "कब", "milti" → "मिलती",
 * "hamla" → "हमला", "gaon" → "गांव". A word-final "a" or "i" after a consonant is read long; "n" or "m"
 * before a consonant of its kind as the anusvara (`N_NASAL`, `M_NASAL`); two consonants together keep the
 * "a" between them unless they are of the kinds that join (`joined`). The last resort, for a word no
 * list and no candidate knows. */
export function romanToHindi(word: string): string {
  const s = word.toLowerCase().replace(/[^a-z]/g, '').replace(/([^aeiou])aon$/, '$1aanv');
  let out = '';
  /** The consonant just written, with no vowel after it yet. */
  let prev: string | undefined;
  let prevAt = -1;
  let i = 0;
  while (i < s.length) {
    // "ri" is the vowel ृ only after a consonant and before another consonant ("kritya" → कृत्य).
    const vowel = R_VOWELS.find(
      ([roman]) => s.startsWith(roman, i) && (roman !== 'ri' || (prev !== undefined && !/[aeiou]/.test(s[i + 2] ?? 'a'))),
    );
    if (vowel) {
      const [roman, letter, sign] = vowel;
      // A word-final "a" or "i" after a consonant is mostly long: "hatya" → हत्या, "milti" → मिलती.
      const last = i + roman.length === s.length;
      if (prev !== undefined) out += last && roman === 'a' ? 'ा' : last && roman === 'i' ? 'ी' : sign;
      else out += letter;
      prev = undefined;
      i += roman.length;
      continue;
    }
    const consonant = matchAt(R_CONSONANTS, s, i);
    if (!consonant) {
      i++;
      continue;
    }
    const [roman, letter] = consonant;
    const rest = s.slice(i + roman.length);
    const nextConsonant = rest && !/^[aeiou]/.test(rest) ? matchAt(R_CONSONANTS, rest, 0)?.[0] : undefined;
    if (out && nextConsonant && ((roman === 'n' && N_NASAL.has(nextConsonant)) || (roman === 'm' && M_NASAL.has(nextConsonant)))) {
      out += 'ं';
      prev = undefined;
      i += 1;
      continue;
    }
    if (prev !== undefined && joined(prev, roman, prevAt === 0, i + roman.length === s.length)) out += HALANT;
    out += letter;
    prev = roman;
    prevAt = i;
    i += roman.length;
  }
  return out;
}
