// The connector's answers, from build/mcp/data.txt (scripts/export_mcp.mjs): finding an item by
// reference ("IPC 302", "आदेश 21 नियम 58"), searching by words, and writing an item out as Markdown.
// No Worker APIs here, so `node --test` can run it.
import { normalize, words } from './words.ts';

export interface LawTable {
  at: number;
  caption: string;
  head: string[];
  rows: string[][];
}

export interface FormTable {
  rows: { t: string; c?: number; r?: number }[][];
}

export type Kind = 'section' | 'order' | 'rule' | 'form' | 'appendix' | 'annex' | 'schedule';

export interface Item {
  /** "ipc/302", "cpc/order-21/rule-58", "bnss/forms/2", "cpc/forms/B-4A", "cpc/annex", "bnss/schedule-1/223". */
  id: string;
  kind: Kind;
  act: string;
  number: string;
  /** As printed: "धारा 41क", "आदेश 21 नियम 58", "प्ररूप 2", "परिशिष्ट ख, संख्यांक 4क". */
  name: string;
  title: string;
  /** Its chapter, Part, Order or Appendix: "अध्याय 16 — …". */
  group: string;
  text?: string[];
  tables?: LawTable[];
  formTables?: FormTable[];
  footnotes?: string[];
  note?: string;
  provision?: string;
  verified?: boolean;
  /** Its page in the official PDF. */
  pdf?: number;
  /** Its page on the site: "/ipc/302/". */
  url: string;
  /** Its counterparts in the other Act of the pair. */
  pair?: string[];
  /** What changed: a new section's line, or a dropped old section's (an old section with a
   * counterpart shows the counterpart's). */
  change?: string;
  forms?: string[];
  rules?: string[];
  sections?: string[];
  /** A CPC entry printed for several sections ("68–72"). */
  range?: [number, number];
}

export interface ActData {
  id: string;
  name: string;
  short: string;
  /** "special": one of the special Acts (acts/<id>.json), with no counterpart. */
  era: 'new' | 'old' | 'unchanged' | 'special';
  /** What it covers, in one or two plain Hindi sentences. */
  about?: string;
  pair?: string;
  savings?: string;
  savings_hi?: string;
  unchanged_hi?: string;
  unit: string;
  url: string;
  source?: string;
  pdf: string;
  /** A Part's heading above its first chapter; a chapter repealed whole, with no sections. */
  chapters: { number: string; name: string; sections: string[]; part?: string; note?: string }[];
  orders: string[];
  appendices: string[];
  schedule: string[];
  forms: number;
  counts: { sections: number; rules: number; forms: number; verified: number };
  /** A special Act's subject ("परिवहन"), English name, and what its edition leaves out. */
  category?: string;
  name_en?: string;
  edition?: string;
  /** A special Act's other names, as a query may give them; and the year in its name. */
  aliases?: string[];
  year?: string;
  /** A special Act's Schedules, in print order: "ndps/schedule-1". */
  schedules?: string[];
}

export interface Data {
  site: string;
  built: string;
  acts: ActData[];
  items: Item[];
  index: { words: string[]; body: number[][]; title: number[][] };
}

export interface Hit {
  id: string;
  title: string;
  url: string;
  snippet: string;
}

/** Hindi clause letters in numbers ("41क") are the ids' Latin ones ("41A"). */
const LETTERS = 'कखगघङचछजझञटठ';
const latin = (s: string) => s.replace(/[कखगघङचछजझञटठ]/g, (ch) => String.fromCharCode(97 + LETTERS.indexOf(ch)));

/** Names an Act goes by, in queries: each with the Acts it may mean. Matched as whole words. */
export const ALIASES: [string, string[]][] = [
  ['bnss', ['bnss']], ['बीएनएसएस', ['bnss']], ['भारतीय नागरिक सुरक्षा संहिता', ['bnss']], ['नागरिक सुरक्षा संहिता', ['bnss']],
  ['nagarik suraksha sanhita', ['bnss']], ['bharatiya nagarik suraksha sanhita', ['bnss']],
  ['bns', ['bns']], ['बीएनएस', ['bns']], ['भारतीय न्याय संहिता', ['bns']], ['न्याय संहिता', ['bns']],
  ['nyaya sanhita', ['bns']], ['bharatiya nyaya sanhita', ['bns']],
  ['bsa', ['bsa']], ['बीएसए', ['bsa']], ['साक्ष्य अधिनियम 2023', ['bsa']], ['sakshya adhiniyam', ['bsa']],
  ['bharatiya sakshya adhiniyam', ['bsa']], ['भारतीय साक्ष्य अधिनियम', ['bsa', 'iea']], ['साक्ष्य अधिनियम', ['bsa', 'iea']],
  ['crpc', ['crpc']], ['सीआरपीसी', ['crpc']], ['दंड प्रक्रिया संहिता', ['crpc']], ['दण्ड प्रक्रिया संहिता', ['crpc']],
  ['code of criminal procedure', ['crpc']], ['criminal procedure code', ['crpc']],
  ['ipc', ['ipc']], ['आईपीसी', ['ipc']], ['भारतीय दंड संहिता', ['ipc']], ['भारतीय दण्ड संहिता', ['ipc']], ['दंड संहिता', ['ipc']],
  ['दण्ड संहिता', ['ipc']], ['indian penal code', ['ipc']], ['penal code', ['ipc']],
  ['iea', ['iea']], ['आईईए', ['iea']], ['साक्ष्य अधिनियम 1872', ['iea']], ['indian evidence act', ['iea']], ['evidence act', ['iea']],
  ['cpc', ['cpc']], ['सीपीसी', ['cpc']], ['सिविल प्रक्रिया संहिता', ['cpc']], ['code of civil procedure', ['cpc']],
  ['civil procedure code', ['cpc']],
];

/** Words a query may carry that say what kind of item it means, not what it is about. */
export const FILLER = new Set(
  [
    'धारा', 'धाराएं', 'धाराओं', 'section', 'sections', 'sec', 'u/s', 'उपधारा', 'की', 'के', 'का', 'में', 'से', 'को', 'और', 'या',
    'है', 'हैं', 'पर', 'अधीन', 'अंतर्गत', 'तहत', 'of', 'the', 'and', 'or', 'in', 'under', 'what', 'is', 'क्या', 'कौन', 'सी',
    'संख्या', 'सं', 'no', 'अब', 'नई', 'नया', 'पुरानी', 'पुराना', 'new', 'old',
  ].map(normalize),
);

/** The years the codes are known by: which Acts a year after a name may mean (the special Acts'
 * years come with their data). */
const YEARS: Record<string, string[]> = {
  '1860': ['ipc'], '1872': ['iea'], '1973': ['crpc'], '1908': ['cpc'], '2023': ['bnss', 'bns', 'bsa'],
};

/** A section, rule or form number: "302", "41a", "41-a", "41क", "376घक". */
const NUM = '(\\d+(?:-?[a-l]{1,3}|[कखगघङचछजझञटठ]{1,3})?)(?![\\p{L}\\p{M}])';

/** Words that mark a query as a reference. */
const REFERENCE_WORD = /(?<![\p{L}\p{M}])(धारा|section|sec|आदेश|order|नियम|rule|प्ररूप|प्रपत्र|form|परिशिष्ट|appendix|वादपत्र|लिखित कथन|उपाबंध|annex|u\/s)/u;

/** A keyword, as a whole word's start. */
const kw = (alternatives: string) => `(?<![\\p{L}\\p{M}])(?:${alternatives})`;

const KIND_ORDER: Record<Kind, number> = { section: 0, rule: 0, annex: 1, form: 2, order: 3, appendix: 3, schedule: 4 };

/** A special Act's Schedule by its ordinal ("पहली अनुसूची", "second schedule"); the index is its number less 1. */
const ORDINALS = [
  'पहली|प्रथम|first|1st', 'दूसरी|द्वितीय|second|2nd', 'तीसरी|तृतीय|third|3rd', 'चौथी|चतुर्थ|fourth|4th', 'पांचवीं|पांचवी|पंचम|fifth|5th',
  'छठी|षष्ठ|sixth|6th', 'सातवीं|सातवी|सप्तम|seventh|7th', 'आठवीं|आठवी|अष्टम|eighth|8th', 'नवीं|नवी|नवम|ninth|9th',
  'दसवीं|दसवी|दशम|tenth|10th', 'ग्यारहवीं|ग्यारहवी|एकादश|eleventh|11th',
].map((alternatives) => new RegExp(`${kw(alternatives)}(?![\\p{L}\\p{M}])`, 'u'));

/** The word "Schedule", singular or plural, as a whole word ("अनुसूचित" is not it). */
const SCHEDULE_WORD = new RegExp(`${kw('अनुसूची|अनुसूचियां|अनुसूचियों|schedules?')}(?![\\p{L}\\p{M}])`, 'u');

export class Law {
  readonly site: string;
  readonly built: string;
  readonly acts: ActData[];
  readonly items: Item[];
  private readonly byId = new Map<string, Item>();
  private readonly byKey = new Map<string, Item>();
  private readonly index: Data['index'];
  private readonly aliases: { words: string[]; acts: string[] }[];
  private readonly years: Record<string, string[]>;
  /** Entries printed for several sections ("68–72"), for `entry()`. */
  private readonly ranges: Item[];

  constructor(data: Data) {
    this.site = data.site;
    this.built = data.built;
    this.acts = data.acts;
    this.items = data.items;
    this.index = data.index;
    data.items.forEach((item) => {
      this.byId.set(item.id, item);
      this.byKey.set(latin(normalize(item.id)), item);
    });
    // The codes' names (ALIASES), then each special Act's own; a name two Acts share means both.
    const byName = new Map<string, string[]>();
    const name = (alias: string, acts: string[]) => {
      const key = tokens(alias).join(' ');
      if (key) byName.set(key, [...new Set([...(byName.get(key) ?? []), ...acts])]);
    };
    for (const [alias, acts] of ALIASES) name(alias, acts);
    for (const act of data.acts) for (const alias of act.aliases ?? []) name(alias, [act.id]);
    this.aliases = [...byName].map(([key, acts]) => ({ words: key.split(' '), acts })).sort((a, b) => b.words.length - a.words.length);
    this.ranges = data.items.filter((item) => item.range);
    this.years = { ...YEARS };
    for (const act of data.acts) if (act.year && act.era === 'special') this.years[act.year] = [...(this.years[act.year] ?? []), act.id];
  }

  act(id: string): ActData | undefined {
    return this.acts.find((a) => a.id === id);
  }

  get(id: string): Item | undefined {
    return this.byId.get(id);
  }

  /** An item's page on the site, in full. */
  url(item: Item | ActData): string {
    return `${this.site}${item.url}`;
  }

  pdfUrl(item: Item): string | undefined {
    return item.pdf ? `${this.site}/pdf/${item.act}.pdf#page=${item.pdf}` : undefined;
  }

  /** "आईपीसी धारा 302". */
  label(item: Item): string {
    return `${this.act(item.act)?.short ?? item.act} ${item.name}`;
  }

  /**
   * The items a reference names: an id or a site URL ("ipc/302", "/cpc/order-21/rule-58/"), or a
   * reference as people write it ("IPC 302", "धारा 41क दंड प्रक्रिया संहिता", "आदेश 21 नियम 58",
   * "Order 21 Rule 58", "21/58", "प्ररूप 2", "परिशिष्ट ख 4क"). `act` stands in when the reference
   * names none; with neither, a bare number gives that section of every Act.
   */
  resolve(reference: string, act?: string): Item[] {
    const direct = this.direct(reference);
    if (direct) return [direct];
    const { named, rest } = this.parse(reference);
    const acts = named.length ? named : act ? [act] : this.acts.map((a) => a.id);
    const scoped = named.length > 0 || act !== undefined;
    const text = rest.join(' ');
    const out: Item[] = [];
    const push = (id: string) => {
      const item = this.byKey.get(latin(normalize(id)));
      if (item && !out.includes(item)) out.push(item);
    };
    const num = NUM;
    const fix = (n: string) => latin(n).replace('-', '');

    // The CPC's Orders and rules.
    const rule = new RegExp(`${kw('आदेश|order|o')}\\s*${num}\\s*,?\\s*${kw('नियम|rule|r')}\\s*${num}`, 'u').exec(text) ??
      (acts.includes('cpc') ? new RegExp(`^${num}\\s*/\\s*${num}$`, 'u').exec(text) : null);
    if (rule) {
      push(`cpc/order-${fix(rule[1]!)}/rule-${fix(rule[2]!)}`);
      // An Order whose ordinary rules aren't printed (Orders 11, 15) lists them on its own page.
      if (!out.length) push(`cpc/order-${fix(rule[1]!)}`);
      return out;
    }
    const order = new RegExp(`${kw('आदेश|order')}\\s*${num}`, 'u').exec(text);
    if (order) {
      push(`cpc/order-${fix(order[1]!)}`);
      return out;
    }
    // The CPC's Appendices and their forms; Appendix क's plaints and written statements.
    const division = new RegExp(`(वादपत्र|लिखित कथन)\\s*(?:संख्यांक)?\\s*${num}`, 'u').exec(text);
    if (division) {
      push(`cpc/forms/${division[1] === 'वादपत्र' ? 'A3' : 'A4'}-${fix(division[2]!)}`);
      return out;
    }
    const appendix = new RegExp(`${kw('परिशिष्ट|appendix')}\\s*([क-ज]|[a-h])(?![\\p{L}\\p{M}])(?:\\s*(?:संख्यांक|form|प्ररूप)?\\s*${num})?`, 'u').exec(text);
    if (appendix) {
      const letter = /[a-h]/.test(appendix[1]!) ? appendix[1]!.toUpperCase() : 'ABCDEFGH'['कखगघङचछज'.indexOf(appendix[1]!)];
      if (appendix[2]) {
        const n = fix(appendix[2]).toUpperCase();
        if (letter === 'A') ['A3', 'A4'].forEach((d) => push(`cpc/forms/${d}-${n}`));
        else push(`cpc/forms/${letter}-${n}`);
      } else push(`cpc/appendix-${letter}`);
      return out;
    }
    // Forms of a Second Schedule, and the BSA's certificate.
    const form = new RegExp(`${kw('प्ररूप|प्रपत्र|form')}\\s*${num}`, 'u').exec(text);
    if (form) {
      for (const a of acts) push(`${a}/forms/${fix(form[1]!)}`);
      return out;
    }
    if (acts.length === 1 && acts[0] === 'bsa' && /अनुसूची|प्रमाणपत्र|certificate|schedule/.test(text)) {
      push('bsa/forms/1');
      return out;
    }
    if (/उपाबंध|उपाबन्ध|annex/.test(text) && acts.includes('cpc')) {
      push('cpc/annex');
      return out;
    }
    // A special Act's Schedules: "NDPS अनुसूची", "UAPA पहली अनुसूची", "SMA schedule 2"; all of
    // them without a number. Only for an Act named, or given.
    const withSchedules = scoped ? acts.flatMap((a) => this.act(a)?.schedules ?? []) : [];
    if (withSchedules.length && SCHEDULE_WORD.test(text)) {
      const numbered = new RegExp(`${SCHEDULE_WORD.source}\\s*(\\d+)|(\\d+)\\s*${SCHEDULE_WORD.source}`, 'u').exec(text);
      const ordinal = ORDINALS.findIndex((re) => re.test(text));
      const n = numbered ? Number(numbered[1] ?? numbered[2]) : ordinal + 1;
      for (const a of acts) {
        const list = this.act(a)?.schedules ?? [];
        if (n > 0) {
          if (list[n - 1]) push(list[n - 1]!);
        } else list.forEach(push);
      }
      return out;
    }
    // A section, by its number.
    const section = new RegExp(num, 'u').exec(text);
    if (section) {
      const n = fix(section[1]!);
      for (const a of acts) {
        const found = this.byKey.get(`${a}/${n}`) ?? this.entry(a, n);
        if (found && !out.includes(found)) out.push(found);
      }
    }
    return out;
  }

  /** The Acts a reference names (an alias as whole words; a year after it, as in "साक्ष्य अधिनियम,
   * 2023", picks between the Acts it may mean and is dropped), and the rest of its words. */
  parse(reference: string): { named: string[]; rest: string[] } {
    // "Cr.P.C.", "I.P.C." → "crpc", "ipc"; other dots part words ("o.21 r.58").
    let rest = tokens(reference.replace(/(?:(?<![\p{L}])[a-z]{1,2}\.){2,}/giu, (m) => m.replace(/\./g, '')).replace(/\./g, ' '));
    let named: string[] = [];
    for (const alias of this.aliases) {
      const at = findRun(rest, alias.words);
      if (at < 0) continue;
      let acts = alias.acts;
      const year = rest[at + alias.words.length];
      let drop = alias.words.length;
      if (year && /^(18|19|20)\d\d$/.test(year)) {
        drop++;
        const by = this.years[year];
        if (acts.length > 1 && by) acts = acts.filter((a) => by.includes(a));
      }
      if (!named.length) named = acts;
      rest = [...rest.slice(0, at), ...rest.slice(at + drop)];
    }
    return { named, rest };
  }

  /** An id, or a site URL. */
  private direct(reference: string): Item | undefined {
    const path = normalize(reference.trim())
      .replace(/^https?:\/\/[^/]+/, '')
      .replace(/^\/|\/$/g, '')
      .replace(/#.*$/, '');
    if (!/^[a-z]+\//.test(path) || /\s/.test(path)) return undefined;
    return this.byKey.get(latin(path));
  }

  /** A CPC section printed in one entry with others ("68–72"). */
  private entry(act: string, n: string): Item | undefined {
    if (!/^\d+$/.test(n)) return undefined;
    const k = Number(n);
    return this.ranges.find((item) => item.act === act && item.kind === 'section' && item.range![0] <= k && k <= item.range![1]);
  }

  /**
   * Items found by a query: those it names by reference first, then by its words, in the Hindi
   * text and titles (a word also finds its longer forms: "हत्या" finds "हत्याओं").
   */
  search(query: string, act?: string, limit = 10): Hit[] {
    limit = Math.max(1, Math.min(20, Math.floor(limit)));
    const terms = this.terms(query);
    // A number among other words ("7 वर्ष कारावास") isn't a reference: one is, with an Act's name or
    // a word such as धारा, आदेश, प्ररूप, or alone.
    const { named } = this.parse(query);
    const reference = !terms.length || named.length > 0 || REFERENCE_WORD.test(normalize(query)) || this.direct(query) !== undefined;
    const exact = reference ? this.resolve(query, act).filter((item) => !act || item.act === act) : [];
    const found: Item[] = [];
    for (const item of exact) {
      found.push(item);
      if (exact.length === 1) for (const p of this.pairItems(item)) if (!found.includes(p)) found.push(p);
    }
    if (terms.length) {
      // Words are looked for in the Act given, or else in the Acts the query names ("NDPS जमानत").
      for (const i of this.rank(terms, act ? [act] : named)) {
        if (found.length >= limit) break;
        const item = this.items[i]!;
        if (!found.includes(item)) found.push(item);
      }
    }
    return found.slice(0, limit).map((item) => ({
      id: item.id,
      title: `${this.label(item)} — ${item.title}`,
      url: this.url(item),
      snippet: snippet(item, terms),
    }));
  }

  /** A query's words, less act names, numbers and filler. */
  terms(query: string): string[] {
    const rest = this.parse(query).rest.flatMap((w) => words(w));
    return [...new Set(rest.filter((w) => !FILLER.has(w) && !/^\d/.test(w)))];
  }

  /** Items by how well they match all the terms: rarer words count more, titles three times. */
  private rank(terms: string[], acts: string[] = []): number[] {
    const n = this.items.length;
    const score = new Float64Array(n);
    const matched = new Uint8Array(n);
    const { words: vocab, body, title } = this.index;
    // Each term's best weight in each item; only the items a term touches are visited again.
    const best = new Float64Array(n);
    const touched: number[] = [];
    for (const term of terms) {
      for (let w = lowerBound(vocab, term); w < vocab.length && vocab[w]!.startsWith(term); w++) {
        const weight = (vocab[w] === term ? 1 : 0.7) * Math.log(1 + n / body[w]!.length);
        for (const i of body[w]!) {
          if (best[i] === 0) touched.push(i);
          if (weight > best[i]!) best[i] = weight;
        }
        for (const i of title[w]!) if (3 * weight > best[i]!) best[i] = 3 * weight;
      }
      for (const i of touched) {
        score[i] += best[i]!;
        matched[i]++;
        best[i] = 0;
      }
      touched.length = 0;
    }
    const order: number[] = [];
    for (let i = 0; i < n; i++) if (matched[i] && (!acts.length || acts.includes(this.items[i]!.act))) order.push(i);
    return order.sort(
      (a, b) =>
        matched[b]! - matched[a]! ||
        score[b]! - score[a]! ||
        KIND_ORDER[this.items[a]!.kind] - KIND_ORDER[this.items[b]!.kind] ||
        a - b,
    );
  }

  /** The counterpart a pair id names, if on the site. */
  private pairItems(item: Item): Item[] {
    return (item.pair ?? []).flatMap((id) => this.byId.get(id) ?? []);
  }

  /** An item in full, as Markdown, with its counterparts and what changed. */
  render(item: Item): string {
    const act = this.act(item.act)!;
    const out: string[] = [`## ${this.label(item)} — ${item.title}`, '', `${act.name} · ${item.group}`];
    out.push(`पेज: ${this.url(item)}`);
    const pdf = this.pdfUrl(item);
    if (pdf) out.push(`आधिकारिक PDF, पृष्ठ ${item.pdf}: ${pdf}`);
    // A special Act's edition: what its copy leaves out, as every page of it says.
    if (act.edition) out.push(`संस्करण: ${act.edition}`);
    out.push('');
    if (item.note) out.push(`> ${item.note}`, '');
    if (item.provision) out.push(item.provision, '');
    out.push(...body(item), '');
    if (item.footnotes?.length) out.push('**पाद-टिप्पणियां**', ...item.footnotes.map((f, i) => `${i + 1}. ${f}`), '');
    out.push(...this.counterpart(item));
    const links = this.links(item);
    if (links.length) out.push(...links, '');
    out.push(this.status(item));
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  /** The counterpart card (src/components/Counterpart.astro), in words. */
  counterpart(item: Item): string[] {
    const act = this.act(item.act)!;
    if (!['section', 'form'].includes(item.kind)) {
      return act.era === 'unchanged' ? ['**यह कानून बदला नहीं है।** ' + (act.unchanged_hi ?? ''), ''] : [];
    }
    if (act.era === 'unchanged') return ['**यह कानून बदला नहीं है।** ' + (act.unchanged_hi ?? ''), ''];
    const other = act.pair ? this.act(act.pair) : undefined;
    if (!other) return [];
    const isNew = act.era === 'new';
    const isForm = item.kind === 'form';
    const pairs = this.pairItems(item);
    const out: string[] = [];
    out.push(`**${isNew ? (isForm ? 'पुराना प्ररूप' : 'पुराना कानून') : isForm ? 'यह प्ररूप बदल दिया गया है' : 'यह धारा बदल दी गई है'}** (${other.name}${isNew ? '' : ', 1 जुलाई 2024 से लागू'}):`);
    if (pairs.length) {
      for (const p of pairs) {
        out.push(`- ${this.label(p)} — ${p.title} (id: ${p.id}, ${this.url(p)})`);
        if (!isNew && p.change) out.push(`  - क्या बदला: ${p.change}`);
      }
    } else {
      out.push(isNew ? (isForm ? '- नया प्ररूप — पुराने कानून में नहीं था' : '- नई धारा — पुराने कानून में नहीं थी') : isForm ? '- नए कानून में यह प्ररूप नहीं रखा गया' : '- नए कानून में यह धारा नहीं रखी गई');
    }
    if (item.change) out.push(`- क्या बदला: ${item.change}`);
    if (item.change || pairs.some((p) => !isNew && p.change)) out.push('- (बदलाव का सार दोनों पाठों की तुलना से लिखा गया है, और विधि-विशेषज्ञों की टीम ने इसे जांचा है।)');
    if (!isNew && !isForm && act.savings_hi && act.savings) out.push(`- ${act.savings_hi} (${other.short} धारा ${act.savings}, id: ${other.id}/${act.savings})।`);
    out.push('');
    return out;
  }

  private links(item: Item): string[] {
    const list = (head: string, ids: string[] | undefined) => {
      const found = (ids ?? []).flatMap((id) => this.byId.get(id) ?? []);
      return found.length ? [`**${head}:** ${found.map((f) => `${f.name} (${f.id})`).join('; ')}`] : [];
    };
    return [
      ...list(item.kind === 'appendix' ? 'प्ररूप' : 'इसके अधीन प्ररूप', item.forms),
      ...list(item.kind === 'order' ? 'नियम' : 'जिन नियमों के अधीन', item.rules),
      ...list('जिन धाराओं के अधीन', item.sections),
    ];
  }

  status(item: Item): string {
    if (item.verified === undefined) return '';
    return item.verified
      ? 'स्थिति: सत्यापित — विधि-विशेषज्ञों की टीम ने यह पाठ आधिकारिक PDF से मिलाकर पढ़ा है।'
      : 'स्थिति: अभी सत्यापित नहीं — OCR से पढ़ा और जांचा गया पाठ; अभी किसी व्यक्ति ने PDF से पूरा मिलान नहीं किया। उद्धृत करने से पहले PDF देखें।';
  }

  /** A section beside its counterparts, each in full, with what changed. */
  compare(item: Item): string {
    const act = this.act(item.act)!;
    if (act.era === 'unchanged') return `${this.render(item)}\n\n(${act.name} 2023 के नए कानूनों से नहीं बदला: इसका कोई जोड़ीदार नहीं।)`;
    if (act.era === 'special') return `${this.render(item)}\n\n(${act.name}: 2023 के नए कानूनों ने इसे प्रतिस्थापित नहीं किया, और इस साइट पर इसका कोई जोड़ीदार नहीं।)`;
    const pairs = this.pairItems(item);
    const parts = [this.render(item)];
    for (const p of pairs) parts.push(this.render(p));
    if (!pairs.length) parts.push(act.era === 'new' ? '(नई धारा — पुराने कानून में इसका कोई जोड़ीदार नहीं।)' : '(नए कानून में यह धारा नहीं रखी गई।)');
    return parts.join('\n\n---\n\n');
  }

  /** An Act's contents, or one of its parts: chapter "3", "order-21", "orders", "appendix-B",
   * "appendices", "forms", "schedule-1". Titles only. */
  contents(actId: string, part?: string): string {
    const act = this.act(actId);
    if (!act) return `"${actId}" नाम का कोई अधिनियम नहीं। ये हैं: ${this.acts.map((a) => a.id).join(', ')}।`;
    const line = (item: Item | undefined) => (item ? `- ${item.name} — ${item.title} (${item.id})` : '');
    const items = (ids: string[]) => ids.map((id) => line(this.byId.get(id))).filter(Boolean);
    if (!part) {
      const out = [`## ${act.name}${act.name.startsWith(act.short) ? '' : ` (${act.short})`}`, `पेज: ${this.url(act)}`];
      if (act.era === 'special') {
        out.push(`आधिकारिक PDF: ${this.site}${act.pdf}${act.source ? `; स्रोत: ${act.source}` : ''}`);
        if (act.edition) out.push(`संस्करण: ${act.edition}`);
      }
      out.push('', `**${act.unit}** (part = संख्या):`);
      for (const c of act.chapters) {
        // A Part's heading above its first chapter (the Arbitration Act's "भाग 1 — माध्यस्थम्").
        if (c.part) out.push(`**${c.part}**`);
        if (!c.sections.length && c.note) {
          out.push(`- ${c.number}: ${c.name} — ${c.note}`);
          continue;
        }
        const first = c.sections[0];
        const last = c.sections[c.sections.length - 1];
        const label = (n: string | undefined) => this.byId.get(`${act.id}/${n}`)?.name.replace('धारा ', '');
        const span = !first ? '' : first === last ? ` — धारा ${label(first)}` : ` — धाराएं ${label(first)}–${label(last)}`;
        out.push(`- ${c.number}: ${c.name}${span} (${c.sections.length})`);
      }
      if (act.schedules?.length) out.push('', `**अनुसूचियां** (part = "schedules"):`, ...items(act.schedules));
      if (act.orders.length) out.push('', `**प्रथम अनुसूची:** ${act.orders.length} आदेश, ${act.counts.rules} नियम (part = "orders", या "order-21")`);
      if (act.appendices.length) out.push(`**परिशिष्ट:** ${act.appendices.length}, ${act.counts.forms} प्ररूप (part = "appendices", या "appendix-B")`);
      if (act.forms) out.push(`**प्ररूप:** ${act.forms} (part = "forms")`);
      if (act.schedule.length) out.push(`**प्रथम अनुसूची (अपराधों का वर्गीकरण):** ${act.schedule.length} पृष्ठ (part = "schedule-1")`);
      if (this.byId.has(`${act.id}/annex`)) out.push(`**उपाबंध:** ${act.id}/annex`);
      return out.join('\n');
    }
    const p = normalize(part.trim()).replace(/^अध्याय\s*|^भाग\s*|^chapter\s*|^part\s*/, '');
    const chapter = act.chapters.find((c) => normalize(c.number) === latin(p) || c.number === p);
    if (chapter) return [`## ${act.short} ${chapter.name}`, ...items(chapter.sections.map((n) => `${act.id}/${n}`))].join('\n');
    if (p === 'orders') return [`## ${act.short} — प्रथम अनुसूची के आदेश`, ...items(act.orders.map((o) => `${act.id}/order-${o}`))].join('\n');
    if (p === 'appendices') return [`## ${act.short} — परिशिष्ट`, ...items(act.appendices.map((a) => `${act.id}/appendix-${a}`))].join('\n');
    if (/^(schedules|अनुसूचियां|अनुसूची)$/.test(p) && act.schedules?.length) return [`## ${act.short} — अनुसूचियां`, ...items(act.schedules)].join('\n');
    if (p === 'forms') return [`## ${act.short} — प्ररूप`, ...items(this.items.filter((i) => i.act === act.id && i.kind === 'form').map((i) => i.id))].join('\n');
    if (p === 'schedule-1' || p === 'schedule') {
      return [
        `## ${act.short} — प्रथम अनुसूची, अपराधों का वर्गीकरण (${this.site}/${act.id}/schedule-1/)`,
        ...act.schedule.map((n) => {
          const page = this.byId.get(`${act.id}/schedule-1/${n}`)!;
          const nums = (page.tables ?? []).flatMap((t) => t.rows.map((r) => r[0] ?? '')).filter((c) => /^\d/.test(c));
          return `- ${page.id}${nums.length ? `: धाराएं ${nums[0]}–${nums[nums.length - 1]}` : ''}`;
        }),
      ].join('\n');
    }
    const item = this.byKey.get(latin(`${act.id}/${p}`));
    if (item && (item.kind === 'order' || item.kind === 'appendix')) {
      return [`## ${this.label(item)} — ${item.title}`, ...items(item.kind === 'order' ? (item.rules ?? []) : (item.forms ?? []))].join('\n');
    }
    return `${act.short} में "${part}" नाम का कोई भाग नहीं। part के बिना पूछें तो सूची मिलेगी।`;
  }

  /** The Acts, in a few lines each; the special Acts by subject, a line each. */
  listActs(): string {
    const era = { new: 'नया (1 जुलाई 2024 से लागू)', old: 'पुराना (निरसित)', unchanged: 'बदला नहीं', special: 'विशेष अधिनियम' };
    const codes = this.acts
      .filter((a) => a.era !== 'special')
      .map((a) => {
        const pair = a.pair ? this.act(a.pair) : undefined;
        const c = a.counts;
        const lines = [
          `## ${a.id}: ${a.name} (${a.short})`,
          ...(a.about ? [`- ${a.about}`] : []),
          `- ${era[a.era]}${pair ? `; जोड़ीदार: ${pair.id} (${pair.name})` : ''}`,
          `- ${c.sections} धाराएं${c.rules ? `, ${c.rules} नियम` : ''}${c.forms ? `, ${c.forms} प्ररूप` : ''}; सत्यापित: ${c.verified}`,
          `- पेज: ${this.url(a)}${a.source ? `; स्रोत: ${a.source}` : ''}`,
        ];
        if (a.savings && a.savings_hi && pair) lines.push(`- ${a.savings_hi} (${pair.short} धारा ${a.savings})।`);
        if (a.unchanged_hi) lines.push(`- ${a.unchanged_hi}`);
        return lines.join('\n');
      })
      .join('\n\n');
    const special = this.acts.filter((a) => a.era === 'special');
    if (!special.length) return codes;
    const groups = new Map<string, ActData[]>();
    for (const a of special) groups.set(a.category ?? '', [...(groups.get(a.category ?? '') ?? []), a]);
    const out = [codes, '', `# विशेष अधिनियम (${special.length}): 2023 के नए कानूनों ने इन्हें प्रतिस्थापित नहीं किया, और इनका कोई जोड़ीदार नहीं`];
    for (const [category, list] of groups) {
      out.push('', `## ${category}`);
      for (const a of list) {
        const names = [...(a.name.startsWith(a.short) ? [] : [a.short]), ...(a.name_en ? [a.name_en] : [])].join('; ');
        const schedules = a.schedules?.length ? `, ${a.schedules.length} अनुसूची` : '';
        out.push(`- ${a.id}: ${a.name}${names ? ` (${names})` : ''} — ${a.counts.sections} धाराएं${schedules}; सत्यापित: ${a.counts.verified}; ${this.url(a)}`);
        if (a.about) out.push(`  ${a.about}`);
      }
    }
    return out.join('\n');
  }
}

/** A query's words for matching Act names: kept in order, numbers included. */
function tokens(text: string): string[] {
  return normalize(text)
    .split(/[^\p{L}\p{M}\p{N}/-]+/u)
    .filter(Boolean);
}

function findRun(list: string[], run: string[]): number {
  outer: for (let i = 0; i + run.length <= list.length; i++) {
    for (let k = 0; k < run.length; k++) if (list[i + k] !== run[k]) continue outer;
    return i;
  }
  return -1;
}

function lowerBound(sorted: string[], key: string): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid]! < key) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

const cell = (s: string) => s.replace(/\n/g, ' / ').replace(/\t/g, ' ').replace(/\|/g, '\\|').trim();

function lawTable(table: LawTable): string[] {
  const width = Math.max(table.head.length, ...table.rows.map((r) => r.length));
  const head = table.head.length ? table.head : Array.from({ length: width }, () => '');
  const out = table.caption ? [`**${table.caption}**`, ''] : [];
  out.push(`| ${head.map(cell).join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`);
  for (const row of table.rows) out.push(`| ${row.map(cell).join(' | ')} |`);
  return [...out, ''];
}

function formTable(table: FormTable): string[] {
  return [...table.rows.map((row) => row.map((c) => cell(c.t)).join(' │ ')), ''];
}

/** An item's text as Markdown: paragraphs, with its tables where they are printed. */
function body(item: Item): string[] {
  const text = item.text ?? [];
  const out: string[] = [];
  const tables = item.tables ?? [];
  text.forEach((para, i) => {
    for (const t of tables.filter((t) => t.at === i)) out.push(...lawTable(t));
    const placed = /^\{\{table:(\d+)\}\}$/.exec(para.trim());
    if (placed) out.push(...formTable(item.formTables?.[Number(placed[1])] ?? { rows: [] }));
    else out.push(para.replace(/\t+/g, '    ').trim(), '');
  });
  for (const t of tables.filter((t) => t.at >= text.length)) out.push(...lawTable(t));
  return out;
}

/** A few lines of an item around the first place its terms are found. */
function snippet(item: Item, terms: string[], width = 220): string {
  const paras = [...(item.text ?? []), ...(item.tables ?? []).flatMap((t) => t.rows.map((r) => r.join(' · ')))];
  if (!terms.length || !paras.length) return (paras[0] ?? '').slice(0, width);
  let best = paras[0]!;
  let bestNormal = '';
  let bestCount = -1;
  for (const para of paras) {
    const n = normalize(para);
    const count = terms.filter((t) => n.includes(t)).length;
    if (count > bestCount) {
      best = para;
      bestNormal = n;
      bestCount = count;
    }
  }
  const at = Math.max(0, ...terms.map((t) => bestNormal.indexOf(t)).filter((k) => k >= 0).slice(0, 1));
  const start = Math.max(0, at - width / 3);
  const cut = best.slice(start, start + width);
  return `${start > 0 ? '…' : ''}${cut}${start + width < best.length ? '…' : ''}`;
}
