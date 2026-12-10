/**
 * The suggestions' query: what the topbar's box shows for what is typed, from /suggest.json
 * (src/lib/suggest.ts). Used by the browser (src/scripts/suggest.ts) and by the tests
 * (src/lib/suggest.test.ts); plain TypeScript, so `node --test` runs it.
 *
 * A query is read word by word:
 * 1. an Act's name or alias ("आईपीसी", "ipc", "दहेज प्रतिषेध अधिनियम") narrows to that Act;
 * 2. a number is a reference ("ipc 302", "धारा 302", "आदेश 39 नियम 1"): that page first, then its pair;
 * 3. a Hindi word is looked up as a prefix in the words' trie, so "दहे" finds दहेज;
 * 4. a word in Roman letters is, in this order: a word to drop ("to", "section"), an English word or
 *    phrase (content/terms/english.csv: "murder" → हत्या), an English word of an Act's name ("dowry"),
 *    or Hindi in Roman letters ("dahej" → दहेज, src/lib/roman.ts);
 * 5. the entries every word finds are ranked: those whose title starts with the first word, shorter
 *    titles, Acts before terms before sections, rules and forms, the new laws first.
 */
import { normalize, words } from '../../mcp/src/words.ts';
import { coarseKey, fineKey, hindiToRoman, romanToHindi } from './roman.ts';

export const KIND = { act: 0, term: 1, section: 2, order: 3, rule: 4, form: 5 } as const;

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
  /** Every name it goes by, normalized. */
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

export interface SuggestData {
  v: number;
  counts: Record<string, number>;
  era: Record<string, number>;
  acts: ActRow[];
  e: Entry[];
  w: Trie;
  r: Trie;
  en: [string, string[][]][];
  stop: string[];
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

const KIND_WEIGHT = [0, 1, 2, 2, 3, 4];
const LETTERS = 'कखगघङचछजझञटठ';
const hindiId = (id: string) => id.replace(/[A-L]/g, (ch) => LETTERS[ch.charCodeAt(0) - 65]!);
const latinId = (id: string) =>
  id.replace(/[कखगघङचछजझञटठ]/g, (ch) => String.fromCharCode(97 + LETTERS.indexOf(ch))).toLowerCase();
const NUMBER = /^\d+(?:[a-l]{1,3}|[कखगघङचछजझञटठ]{1,3})?$/;
const LATIN = /^[a-z]+$/;
const DEVANAGARI = /[ऀ-ॿ]/;
/** Hindi words in Roman letters that say what a number is; the English ones ("section") are
 * dropped words in content/terms/english.csv and stay English in the box. */
const REFERENCE_WORDS: Record<string, string> = {
  dhara: 'धारा', dharaa: 'धारा', aadesh: 'आदेश', adesh: 'आदेश', niyam: 'नियम', prarup: 'प्ररूप', prarub: 'प्ररूप',
};
const ORDER_WORDS = new Set(['आदेश', 'order', 'aadesh', 'adesh', 'o']);
const RULE_WORDS = new Set(['नियम', 'rule', 'niyam', 'r']);

type Unit = string[][];

export class Suggester {
  readonly data: SuggestData;
  private readonly stop: Set<string>;
  private readonly aliases: { words: string[]; act: number }[] = [];
  private readonly latinAlias = new Map<string, number>();
  private readonly byRef = new Map<string, number>();
  private readonly english = new Map<string, string[][]>();
  private readonly englishKeys: string[];
  private readonly subtree = new WeakMap<Trie, number[]>();

  constructor(data: SuggestData) {
    this.data = data;
    this.stop = new Set(data.stop);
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
    for (const [english, hindi] of data.en) this.english.set(english, hindi);
    this.englishKeys = data.en.map(([english]) => english);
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

  /** Hindi words a Roman word may be: the closest spellings first, then the most frequent.
   * `prefix` while the word is still being typed. */
  hinglish(token: string, prefix: boolean): string[] {
    const fine = fineKey(token);
    const coarse = coarseKey(token);
    if (!coarse) return [];
    const node = this.node(this.data.r, coarse);
    if (!node) return [];
    const items: [string, number][] = [];
    const collect = (n: Trie) => {
      for (const item of (n.$ as [string, number][] | undefined) ?? []) items.push(item);
      if (prefix && items.length < 3000) for (const [ch, child] of Object.entries(n)) if (ch !== '$' && child) collect(child as Trie);
    };
    collect(node);
    const scored = items.map(([word, count]) => {
      const f = fineKey(hindiToRoman(word));
      const closeness = f === fine ? 0 : prefix && f.startsWith(fine) ? 1 : 2;
      return { word, count, closeness };
    });
    scored.sort((x, y) => x.closeness - y.closeness || y.count - x.count || x.word.length - y.word.length);
    const best = scored[0]?.closeness;
    return scored.filter((s) => s.closeness === best).slice(0, 3).map((s) => s.word);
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
    if (this.english.has(w) || this.stop.has(w) || this.englishKeys.some((k) => k.startsWith(`${w} `))) return null;
    const exact = this.node(this.data.w, w);
    if (exact?.$) return null;
    if (this.data.acts.some((act) => act.id === w)) return null;
    return this.hinglish(w, false)[0] ?? (romanToHindi(w) || null);
  }

  // -------------------------------------------------------------------------------------------
  // A query.

  query(text: string, pageAct?: string, limit = 8): Result {
    const typed = normalize(text);
    const tokens = typed.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
    if (!tokens.length) return { suggestions: [] };
    const lastPartial = !/[\s,.;:/]$/.test(text);
    const used = new Array<boolean>(tokens.length).fill(false);

    // 1. Act names.
    const actFilter = new Set<number>();
    for (let i = 0; i < tokens.length; i++) {
      if (used[i]) continue;
      for (const alias of this.aliases) {
        const n = alias.words.length;
        if (i + n > tokens.length) continue;
        if (!alias.words.every((w, k) => !used[i + k] && tokens[i + k] === w)) continue;
        // A one-word alias still being typed ("ip") is not yet the alias.
        if (i + n === tokens.length && lastPartial && n === 1 && tokens.length > 1) continue;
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
      if (used[i] || !ORDER_WORDS.has(tokens[i]!)) continue;
      const order = tokens[i + 1];
      if (!order || !NUMBER.test(order)) continue;
      const ruleAt = RULE_WORDS.has(tokens[i + 2] ?? '') ? i + 3 : -1;
      const rule = ruleAt > 0 ? tokens[ruleAt] : undefined;
      for (const a of actsToTry()) {
        if (rule && NUMBER.test(rule)) pushRef(this.byRef.get(`${a}:r${latinId(order)}-${latinId(rule)}`));
        else pushRef(this.byRef.get(`${a}:o${latinId(order)}`));
      }
      for (let k = i; k <= (ruleAt > 0 ? ruleAt : i + 1); k++) used[k] = true;
    }
    for (let i = 0; i < tokens.length; i++) {
      if (used[i] || !NUMBER.test(tokens[i]!)) continue;
      for (const a of actsToTry()) pushRef(this.byRef.get(`${a}:${latinId(tokens[i]!)}`));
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
      if (DEVANAGARI.test(token)) {
        if (this.stop.has(token) && !prefix) continue;
        units.push([[token]]);
        readings.push(token);
        continue;
      }
      if (!LATIN.test(token)) continue;
      roman = true;
      // An English phrase ("breach of trust"), longest first, of finished words.
      const phrase = this.englishPhrase(tokens, i, used, lastPartial);
      if (phrase) {
        units.push(phrase.hindi);
        readings.push(phrase.hindi[0]!.join(' '));
        for (let k = i; k < i + phrase.length; k++) used[k] = true;
        i += phrase.length - 1;
        continue;
      }
      if (this.stop.has(token) || REFERENCE_WORDS[token]) continue;
      const unit: Unit = [];
      const english = this.english.get(token);
      if (english) unit.push(...english);
      if (prefix && token.length >= 3) {
        for (const key of this.englishKeys) if (key.startsWith(token) && !key.includes(' ') && key !== token) unit.push(...this.english.get(key)!);
      }
      if (this.node(this.data.w, token)) unit.push([token]);
      if (!english) {
        const hindi = this.hinglish(token, prefix);
        if (hindi.length && this.stop.has(hindi[0]!) && !prefix) continue;
        unit.push(...hindi.map((w) => [w]));
      }
      if (!unit.length) {
        // Nothing knows it: still read it, so the hint shows Hindi, but it finds nothing.
        readings.push(romanToHindi(token));
        units.push([]);
        continue;
      }
      units.push(dedupe(unit));
      readings.push(unit[0]!.join(' '));
    }

    const suggestions: Suggestion[] = [];
    const seenPage = new Set<string>();
    const titleCount = new Map<string, number>();
    // Each place once; a title at most twice ("परिभाषाएं" is in every Act), a defined term once.
    const take = (e: number) => {
      if (suggestions.length >= limit) return;
      const s = this.suggestion(e, units);
      if (seenPage.has(s.path)) return;
      const key = titleKey(s.title);
      const count = titleCount.get(key) ?? 0;
      if (count >= 2 || (count && s.kind === KIND.term)) return;
      seenPage.add(s.path);
      titleCount.set(key, count + 1);
      suggestions.push(s);
    };

    // An Act named on its own, then references.
    const onlyActs = actFilter.size && !units.length && !refs.length;
    if (onlyActs) for (const a of actFilter) take(this.actEntry(a));
    for (const e of refs) take(e);

    if (units.length) {
      let found: Set<number> | undefined;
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
        found = found ? new Set([...found].filter((id) => set.has(id))) : set;
        if (!found.size) break;
      }
      const firsts = (units[0] ?? []).map((alt) => normalize(alt[0] ?? '')).filter(Boolean);
      const ranked = [...(found ?? [])]
        .filter((e) => {
          const [, a, , , x] = this.data.e[e]!;
          if (actFilter.size && !actFilter.has(a)) return false;
          // An old section shown with its new one stays out, unless its own Act was asked for.
          return x?.m === undefined || actFilter.has(a);
        })
        .map((e) => {
          const [kind, a, , title, x] = this.data.e[e]!;
          const first = words(title).find((w) => !this.stop.has(w)) ?? '';
          const starts = firsts.some((f) => first.startsWith(f)) ? 0 : 1;
          const weight = x?.r ? KIND_WEIGHT[KIND.section]! + 0.5 : (KIND_WEIGHT[kind] ?? 9);
          return { e, starts, length: [...title].length, kind: weight, era: this.data.era[this.data.acts[a]!.era] ?? 9 };
        })
        .sort((x, y) => x.starts - y.starts || x.length - y.length || x.kind - y.kind || x.era - y.era || x.e - y.e);
      for (const { e } of ranked) {
        if (suggestions.length >= limit) break;
        take(e);
      }
    }
    return { suggestions, reading: roman && readings.length ? readings.join(' ') : undefined };
  }

  /** The longest English phrase (two words or more) starting at token i, if every word is finished. */
  private englishPhrase(tokens: string[], i: number, used: boolean[], lastPartial: boolean) {
    for (let n = Math.min(5, tokens.length - i); n >= 2; n--) {
      if (i + n === tokens.length && lastPartial) continue;
      if (used.slice(i, i + n).some(Boolean)) continue;
      const hindi = this.english.get(tokens.slice(i, i + n).join(' '));
      if (hindi) return { hindi, length: n };
    }
    return undefined;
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
        sub = `${act.s} धारा ${printed}`;
        if (x?.o !== undefined) {
          const [, oa, on, , ox] = this.data.e[x.o]!;
          sub += ` (${this.data.acts[oa]!.s} ${ox?.p ?? hindiId(on)})`;
        }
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
