/**
 * Word and phrase links inside the law text (शब्द और पद). A term an Act defines ("“दस्तावेज” से …
 * अभिप्रेत है") links, where a section uses it, to the clause that defines it, and the link's title
 * gives the definition's first words.
 *
 * Which definition applies follows the Act's own words:
 * 1. the Act's own definitions (a chapter's or Part's own definitions only within it);
 * 2. the laws its definitions section sends undefined words to, in content/terms/fallback.csv (the
 *    BNSS to the BNS, the CrPC to the IPC …), and the General Clauses Act, 1897 for the Central Acts
 *    made after it;
 * 3. nothing else: a word another Act happens to define is not linked.
 * Words used on most pages (व्यक्ति, न्यायालय …) are left plain: content/terms/skip.csv.
 *
 * Legal phrases no section defines in quotes link to the section that sets them out: content/terms/
 * phrases.csv (दुष्प्रेरण → BNS 45 on the new codes' pages, IPC 107 on the old ones'). On a page a
 * phrase comes after the Act's own definition and before the laws of fallback.csv.
 *
 * On a page a term is linked once, where it first appears, at most MAX_LINKS terms, and never to the
 * page itself. The words are not changed, only how they look. scripts/terms_report.mjs lists every
 * definition and every link for review (extracted/terms/report.txt).
 */
import fallbackCsv from '../../content/terms/fallback.csv?raw';
import phrasesCsv from '../../content/terms/phrases.csv?raw';
import skipCsv from '../../content/terms/skip.csv?raw';
import * as codes from './data';
import * as special from './special/data';

/** The most terms linked on one page. */
export const MAX_LINKS = 8;

// ---------------------------------------------------------------------------------------------
// The Acts, seen the same way: the seven codes (src/lib/data.ts) and the special Acts.

interface SectionLike {
  number: string;
  chapter: string;
  title_hi: string;
  text_hi: string[];
}

interface ActLike {
  id: string;
  short_hi: string;
  sections: Map<string, SectionLike>;
  /** Its sections in reading order. */
  order: string[];
  /** How the Act prints a section's number: "29क". */
  label: (number: string) => string;
}

let actsCache: Map<string, ActLike> | undefined;

/** Every Act on the site, by id. */
export function allActs(): Map<string, ActLike> {
  if (!actsCache) {
    actsCache = new Map();
    for (const act of codes.actList) {
      actsCache.set(act.id, {
        id: act.id,
        short_hi: act.short_hi,
        sections: act.sections,
        order: codes.readingOrder(act.id),
        label: (n) => codes.labelOf(act.id, n),
      });
    }
    for (const act of special.actList) {
      actsCache.set(act.id, {
        id: act.id,
        short_hi: act.short_hi,
        sections: act.sections,
        order: special.readingOrder(act.id),
        label: (n) => special.labelOf(act.id, n),
      });
    }
  }
  return actsCache;
}

// ---------------------------------------------------------------------------------------------
// Comparing and matching words.

/** What a word is made of: Devanagari letters, signs and digits (not the danda), and the joiners. */
export const W = '\\u0900-\\u0963\\u0966-\\u097F\\u200c\\u200d';
/** A nasal with a halant before a consonant of its own class ("दण्ड"), written as the anusvara ("दंड"). */
const CLASS_NASAL = /ङ्(?=[क-घ])|ञ्(?=[च-झ])|ण्(?=[ट-ढ])|न्(?=[त-ध])|म्(?=[प-भ])/g;
const SEPARATORS = /[\s\-‐–]+/g;

/** A term written one way, as the old and new Acts spell it differently: no nukta, joiners or chandrabindu,
 * a class nasal as the anusvara (as mcp/src/words.ts's normalize()), and no spaces or hyphens. */
export function termKey(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[‌‍़]/g, '')
    .replace(/ँ/g, 'ं')
    .replace(CLASS_NASAL, 'ं')
    .replace(SEPARATORS, '');
}

/** The class nasal of each consonant: क → ङ, त → न … */
const NASAL_OF = new Map<string, string>();
for (const [nasal, from, to] of [
  ['ङ', 'क', 'घ'],
  ['ञ', 'च', 'झ'],
  ['ण', 'ट', 'ढ'],
  ['न', 'त', 'ध'],
  ['म', 'प', 'भ'],
] as const) {
  for (let c = from.charCodeAt(0); c <= to.charCodeAt(0); c++) NASAL_OF.set(String.fromCharCode(c), nasal);
}

const isConsonant = (ch: string) => /[क-ह]/.test(ch);
export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** A term's spelling in the term's own form, before matching: NFC, no nukta or joiners, the anusvara for a class nasal. */
const plainForm = (term: string) =>
  term.normalize('NFC').replace(/[‌‍़]/g, '').replace(/ँ/g, 'ं').replace(CLASS_NASAL, 'ं').trim();

/** The plural oblique a term can take in the text: "दस्तावेजों", "संपत्तियों". */
function pluralForms(term: string): string[] {
  const last = term.at(-1) ?? '';
  if (isConsonant(last)) return [`${term}ों`];
  if (last === 'ी' || last === 'ि') return [`${term.slice(0, -1)}ियों`];
  return [];
}

/** A regular expression source matching the term as any of the Acts may print it, as a whole word. */
export function termPattern(term: string): string {
  const plain = plainForm(term);
  const words = plain.split(SEPARATORS);
  const lastWord = words.length - 1;
  const parts = words.map((word, w) => {
    const chars = [...word];
    let ending = '';
    // The plural oblique on the last word.
    if (w === lastWord) {
      const last = chars.at(-1) ?? '';
      if (isConsonant(last)) ending = '(?:ों)?';
      else if (last === 'ी' || last === 'ि') {
        chars.pop();
        ending = `(?:${last}|ियों)`;
      }
    }
    const body = chars
      .map((ch, i) => {
        if (ch === 'ं') {
          const nasal = NASAL_OF.get(chars[i + 1] ?? '');
          return nasal ? `(?:[ंँ]|${nasal}्)` : '[ंँ]';
        }
        if (isConsonant(ch)) return `${ch}\\u093c?`;
        return escapeRe(ch);
      })
      .join('');
    return body + ending;
  });
  return `(?<![${W}])${parts.join('[\\s\\-‐]?')}(?![${W}])`;
}

// ---------------------------------------------------------------------------------------------
// Finding the definitions.

export type Scope =
  | { kind: 'act' }
  /** "इस अध्याय में …": the chapter's own definitions (BNSS 111). */
  | { kind: 'chapter'; chapter: string }
  /** "इस भाग में …": the Part's own definitions (IBC 5, 79). */
  | { kind: 'part'; part: string }
  /** "इस धारा में …": the section's own. */
  | { kind: 'section' };

export interface Definition {
  /** The term as the definition prints it, without its quotes. */
  term: string;
  key: string;
  act: string;
  section: string;
  /** The defining paragraph: its index in the section, and its id on the page; no id where the whole
   * section is the definition (IPC 29 “दस्तावेज”, BNS 303 चोरी). */
  para: number;
  anchor: string;
  scope: Scope;
  /** The link's title: "बीएनएस, धारा 2: (8) “दस्तावेज” से कोई ऐसा विषय अभिप्रेत है …". */
  hint: string;
  /** A phrase of content/terms/phrases.csv, linked to the section that sets it out. */
  phrase?: boolean;
  /** A phrase's pages where its words mean something else ("bsa 63"). */
  not?: string[];
  /** A phrase's other printed spellings, matched in the text as it is: the CrPC's "दुप्रेरण", the
   * oblique "बलवे". */
  forms?: string[];
}

/** A paragraph without its footnote markers and amendment brackets. */
const clean = (text: string) => text.replace(/\[\^\d+\]/g, '').replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim();

/** The terms a section's title names in quotes, when that is all it is: IPC 29 “दस्तावेज”, IPC 10 “पुरुष”, “स्त्री”. */
function quotedTitle(title: string): string[] | undefined {
  const t = clean(title).replace(/\s*।$/, '');
  if (!/^(?:\s*“[^”]+”\s*(?:,|और|या|।)?)+$/.test(t)) return undefined;
  return [...t.matchAll(/“([^”]+)”/g)].map((m) => m[1]!.trim());
}

/** What follows a term being defined: "“X” से …", "“X” के अंतर्गत …", "“X” शब्द …", "“X” कहलाता है". */
const CUE =
  /^\s*(?:शब्द|से(?![ऀ-ॿ])|के\s+अ(?:न्त|ंत)र्गत|के\s+वही|का\s+(?:उसके|वही|अर्थ)|का\s+.{0,40}?वही\s+अर्थ|—|–|कहलात|कहे\s+जात|कहा\s+जाता|द्योतक)/;
/** What stands between two terms defined together: "“X”, “Y” और “Z” से क्रमशः …". */
const JOIN = /^\s*(?:,|और|या|तथा|एवं|\s)*$/;
const NAMES_LATER = /^\s*(?:कहलात|कहे\s+जात|कहा\s+जाता)/;

/** The terms a paragraph of a definitions section defines, in order. Quoted terms joined by
 * "," "और" "या" form one run ("“मोटर यान” या “यान” से …", "“X”, “Y” और “Z” से क्रमशः …"): the run is
 * a definition when a cue follows its first or its last term. */
export function definedIn(paragraph: string): string[] {
  const text = clean(paragraph);
  const runs: { term: string; start: number; end: number }[][] = [];
  for (const m of text.matchAll(/“([^”]{1,60})”/g)) {
    const q = { term: m[1]!.trim(), start: m.index!, end: m.index! + m[0].length };
    const run = runs[runs.length - 1];
    const prev = run?.[run.length - 1];
    if (prev && JOIN.test(text.slice(prev.end, q.start))) run!.push(q);
    else runs.push([q]);
  }
  const out: string[] = [];
  let defining = false;
  for (const run of runs) {
    const cue = (q: { end: number }) => CUE.test(text.slice(q.end, q.end + 60));
    const later = (q: { end: number }) => NAMES_LATER.test(text.slice(q.end, q.end + 60));
    // After the first defining run, a run is taken only if a cue follows it, or it names a term later.
    const take = (!defining && (cue(run[0]!) || cue(run[run.length - 1]!))) || later(run[run.length - 1]!);
    if (!take) {
      if (defining) break;
      continue;
    }
    defining = true;
    for (const { term } of run) {
      if (term && term.length <= 50 && !/\d/.test(term) && !out.includes(term)) out.push(term);
    }
  }
  return out;
}

const DEVANAGARI_SEQ = 'कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह';

/** A clause label as Latin, for an id: "(ठ)" → "l", "(8)" → "8", "(xxix)" → "xxix", "(चच)" → "ff". */
function latinLabel(label: string): string {
  return [...label]
    .map((ch) => {
      if (/[0-9a-z]/i.test(ch)) return ch.toLowerCase();
      const i = DEVANAGARI_SEQ.indexOf(ch);
      if (i < 0) return '';
      return i < 26 ? String.fromCharCode(97 + i) : `z${String.fromCharCode(97 + i - 26)}`;
    })
    .join('');
}

/** A paragraph's own clause label: "(ठ)", "[^1][(i) …". */
const LABEL = /^(?:\[\^\d+\])*\[?(?:\[\^\d+\])*\(([^()\s]{1,8})\)/;

const FOR_THIS_SECTION = /(?:इस\s+धारा|(?:खंड|खण्ड|उपधारा|उपखंड|उपखण्ड)\s+\([^)]{1,6}\))[^।]{0,60}?के\s+प्रयोजन(?:ों)?\s+के\s+लिए/;

function scopeOf(section: SectionLike): Scope {
  const first = clean(section.text_hi[0] ?? '').replace(/^\(\d+\)\s*/, '');
  // BNSS 301 prints "इस अध्याय मैं".
  if (/^इस\s+अध्याय\s+(?:में|मैं|के)/.test(first)) return { kind: 'chapter', chapter: section.chapter };
  if (/^इस\s+भाग\s+(?:में|के)/.test(first)) {
    const part = partOf(section.chapter);
    return part ? { kind: 'part', part } : { kind: 'act' };
  }
  if (/^इस\s+धारा\s+(?:में|के)/.test(first)) return { kind: 'section' };
  return { kind: 'act' };
}

/** The Part a chapter is in, where the Act has Parts: "2-3" (भाग 2, अध्याय 3) → "2", "P5" → "5". */
function partOf(chapter: string | undefined): string | undefined {
  return /^P(\d+)/.exec(chapter ?? '')?.[1] ?? /^(\d+)-/.exec(chapter ?? '')?.[1];
}

const isRepealed = (section: SectionLike) =>
  section.text_hi.length <= 1 && /निरसित|लोप\s+किया/.test(section.text_hi.join(' ')) && section.text_hi.join(' ').length < 120;

/** The hint shown on a link: the Act, the section and the definition's first words. */
function hintOf(act: ActLike, section: string, paragraph: string): string {
  let text = clean(paragraph);
  if (text.length > 150) text = `${text.slice(0, 150).replace(/\s+\S*$/, '')} …`;
  return `${act.short_hi}, धारा ${act.label(section)}: ${text}`;
}

/**
 * A section that defines its own title in its text, without quotes, as the BNS and IPC define their
 * offences: "वह चोरी करता है, यह कहा जाता है", "आपराधिक मानव वध हत्या है", "… सबूत का भार … कहा जाता है".
 * The title is the term; the index of the paragraph that defines it, or -1.
 */
function titleDefinedAt(section: SectionLike, title: string): number {
  if (!title || title.split(' ').length > 4 || /\d|दंड|दण्ड|के लिए|परिभाषा/.test(title)) return -1;
  const t = escapeRe(title).replace(/\\? /g, '[\\s\\-]?');
  const b = `(?<![${W}])`;
  const e = `(?![${W}])`;
  const says = [
    `${b}${t}${e}\\s*(?:(?:करता|करती|करते|कारित\\s+करता)\\s+है,?\\s+(?:यह|ऐसा)\\s+कहा\\s+जाता|कहलात|कहा\\s+जाता|कहा\\s+जाएगा)`,
    `को\\s+${t}${e}\\s+कहते`,
  ];
  // "… हत्या है ;": only for a title that is a plain name, not "निदेश देने की शक्ति".
  if (!/\s(?:का|की|के)\s/.test(` ${title} `)) says.push(`${b}${t}\\s+है\\s*[,;।]`);
  const rx = new RegExp(says.join('|'));
  return section.text_hi.findIndex((p) => rx.test(clean(p)));
}

/** The terms a section defines, if it is a definitions section, with their paragraphs. */
function sectionDefinitions(act: ActLike, section: SectionLike): Definition[] {
  if (isRepealed(section)) return [];
  const title = clean(section.title_hi);
  const quoted = quotedTitle(section.title_hi);
  const plainTitle = title.replace(/\s*।$/, '');
  const titleQuotedInText = !quoted && plainTitle.split(' ').length <= 4 && section.text_hi.some((p) => p.includes(`“${plainTitle}”`));
  const titleSaid = quoted || titleQuotedInText ? -1 : titleDefinedAt(section, plainTitle);
  // A section that is the definition of its title: IPC 29 “दस्तावेज”, IPC 21 लोक सेवक, BNS 303 चोरी.
  const titleTerms = quoted ?? (titleQuotedInText || titleSaid >= 0 ? [plainTitle] : []);
  if (!/परिभाषा|निर्वचन/.test(title) && !titleTerms.length) return [];

  const scope = scopeOf(section);
  const found: { term: string; para: number; whole?: boolean }[] = [];
  section.text_hi.forEach((paragraph, i) => {
    for (const term of definedIn(paragraph)) {
      // BNS 317 quotes only the last word of its title: चुराई हुई “संपत्ति” कहलाती है.
      if (titleTerms.some((t) => t !== term && termKey(t).endsWith(termKey(term)))) continue;
      // The section's own title term: the whole section defines it.
      const whole = titleTerms.some((t) => termKey(t) === termKey(term));
      found.push({ term, para: i, whole });
    }
  });
  for (const term of titleTerms) {
    if (found.some((f) => termKey(f.term) === termKey(term))) continue;
    const at = section.text_hi.findIndex((p) => p.includes(`“${term}”`));
    found.push({ term, para: titleSaid >= 0 ? titleSaid : Math.max(at, 0), whole: true });
  }

  const anchors = paragraphAnchors(section, new Set(found.filter((f) => !f.whole).map((f) => f.para)));
  // A meaning given only "for this section" or one of its clauses (CPC 35's “खर्चे”, "खंड (क) के प्रयोजन के लिए").
  const forThisSection = (para: number) => FOR_THIS_SECTION.test(clean(section.text_hi[para] ?? ''));
  return found.map(({ term, para, whole }) => ({
    term,
    key: termKey(term),
    act: act.id,
    section: section.number,
    // A section that is one definition is linked at its top, its first words as the hint.
    para: whole ? 0 : para,
    anchor: whole ? '' : anchors.get(para)!,
    scope: forThisSection(para) ? { kind: 'section' as const } : scope,
    hint: hintOf(act, section.number, section.text_hi[whole ? 0 : para]!),
  }));
}

/** Ids for a section's defining paragraphs: "clause-l" for "(ठ)", "para-3" where a paragraph has no label. */
function paragraphAnchors(section: SectionLike, paras: Set<number>): Map<number, string> {
  const ids = new Map<number, string>();
  const used = new Set<string>();
  for (const i of [...paras].sort((a, b) => a - b)) {
    const label = LABEL.exec(section.text_hi[i] ?? '')?.[1];
    const latin = label ? latinLabel(label) : '';
    let id = latin ? `clause-${latin}` : `para-${i + 1}`;
    if (used.has(id)) id = `${id}-${i + 1}`;
    used.add(id);
    ids.set(i, id);
  }
  return ids;
}

const definitionsCache = new Map<string, Definition[]>();

/** Every definition an Act prints, in reading order. */
export function definitionsOf(actId: string): Definition[] {
  let defs = definitionsCache.get(actId);
  if (!defs) {
    const act = allActs().get(actId);
    defs = act ? act.order.flatMap((n) => sectionDefinitions(act, act.sections.get(n)!)) : [];
    definitionsCache.set(actId, defs);
  }
  return defs;
}

/** The ids of a section's defining paragraphs. */
function anchorsOfDefinitions(actId: string, section: string): Map<number, string> {
  return new Map(definitionsOf(actId).filter((d) => d.section === section && d.anchor).map((d) => [d.para, d.anchor]));
}

/** The ids of a section's defining paragraphs, and of the clauses phrases.csv links to, by paragraph
 * index, for its page. */
export function anchorsOf(actId: string, section: string): Map<number, string> {
  const ids = anchorsOfDefinitions(actId, section);
  for (const def of phraseTargets()) if (def.act === actId && def.section === section && def.anchor) ids.set(def.para, def.anchor);
  return ids;
}

// ---------------------------------------------------------------------------------------------
// The terms each Act's text links.

function csvRows(csv: string): string[][] {
  const rows: string[][] = [];
  for (const line of csv.trim().split(/\r?\n/).slice(1)) {
    if (!line.trim()) continue;
    const cells: string[] = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]!;
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') {
        cells.push(cell);
        cell = '';
      } else cell += ch;
    }
    cells.push(cell);
    rows.push(cells.map((c) => c.trim()));
  }
  return rows;
}

/** content/terms/fallback.csv: for each Act, the laws its undefined words take their meaning from, in order. */
export const fallbacks: Map<string, string[]> = (() => {
  const map = new Map<string, string[]>();
  for (const [act, from] of csvRows(fallbackCsv)) {
    if (act && from) map.set(act, [...(map.get(act) ?? []), from]);
  }
  return map;
})();

/** content/terms/skip.csv: terms not linked, by key: on every Act's pages, or only on the Acts named
 * ("ea mva"), where the term is the Act's own subject and on nearly every page. */
export const skipped: Map<string, { acts?: Set<string>; why: string }> = (() => {
  const map = new Map<string, { acts?: Set<string>; why: string }>();
  for (const [term, acts, why] of csvRows(skipCsv)) {
    map.set(termKey(term!), { acts: acts ? new Set(acts.split(/\s+/)) : undefined, why: why ?? '' });
  }
  return map;
})();

/** Whether a term is left plain on an Act's pages. */
export const isSkipped = (key: string, actId: string): boolean => {
  const skip = skipped.get(key);
  return Boolean(skip && (!skip.acts || skip.acts.has(actId)));
};

export interface PhraseRow {
  /** The phrase, and the suggestions' spelling of it. */
  phrase: string;
  /** Other spellings the text prints, matched as the phrase: "दुष्प्रेरण|दुप्रेरण" in the file. */
  forms: string[];
  /** The Acts whose pages link it. */
  on: string[];
  /** "bns 45", or a clause: "bns 3(5)". */
  target: string;
  /** Pages where the words mean something else: "bsa 63". */
  not: string[];
  why: string;
}

/** content/terms/phrases.csv: legal phrases and the section that sets each out, by the Acts whose pages link it. */
export const phraseRows: PhraseRow[] = csvRows(phrasesCsv).map(([phrase, on, target, not, why]) => ({
  phrase: (phrase ?? '').split('|')[0]!.trim(),
  forms: (phrase ?? '').split('|').slice(1).map((form) => form.trim()).filter(Boolean),
  on: (on ?? '').split(/\s+/).filter(Boolean),
  target: target ?? '',
  not: (not ?? '').split(/\s*[,;]\s*/).filter(Boolean),
  why: why ?? '',
}));

/** A phrase row's target, as a definition its links can carry, or why it has none. */
export function phraseTarget(row: PhraseRow): Definition | string {
  const m = /^([a-z0-9]+)\s+(\S+?)(?:\(([^()\s]+)\))?$/.exec(row.target);
  if (!m) return `target "${row.target}" is not "act section" or "act section(clause)"`;
  const [, actId, number, clause] = m as unknown as [string, string, string, string | undefined];
  const act = allActs().get(actId);
  if (!act) return `target "${row.target}": no Act "${actId}" on the site`;
  const order = /^order-([^/]+)(?:\/rule-(.+))?$/.exec(number);
  if (order) return orderTarget(row, actId, order[1]!, order[2], clause);
  const section = act.sections.get(number);
  if (!section) return `target "${row.target}": ${actId} has no section ${number}`;
  let para = 0;
  let anchor = '';
  if (!clause) {
    // The hint: the section's first paragraph, unless neither it nor the title names the phrase's
    // last word; then the first paragraph that names the phrase (BSA 142's प्रतिपरीक्षा is its (2),
    // not the मुख्य परीक्षा of its (1); BNSS 192's केस डायरी stays on its (1), on the डायरी).
    const spellings = [row.phrase, ...row.forms];
    const head = new RegExp(spellings.map((s) => termPattern(s.split(SEPARATORS).at(-1)!)).join('|'));
    const uses = new RegExp(spellings.map(termPattern).join('|'));
    const names = (text: string) => head.test(clean(text)) || uses.test(clean(text));
    if (!names(section.title_hi) && !names(section.text_hi[0] ?? '')) {
      para = Math.max(0, section.text_hi.findIndex((p) => uses.test(clean(p))));
    }
  } else {
    para = section.text_hi.findIndex((p) => LABEL.exec(p)?.[1] === clause);
    if (para < 0) return `target "${row.target}": ${actId} ${number} has no clause (${clause})`;
    // The clause's id: a definition's, where it has one, else its own.
    const ids = anchorsOfDefinitions(actId, number);
    anchor = ids.get(para) ?? `clause-${latinLabel(clause)}`;
    if (!ids.has(para) && [...ids.values()].includes(anchor)) anchor = `${anchor}-${para + 1}`;
  }
  const title = clean(section.title_hi).replace(/\s*।$/, '');
  return {
    term: row.phrase,
    key: termKey(row.phrase),
    act: actId,
    section: number,
    para,
    anchor,
    scope: { kind: 'act' },
    // A paragraph of its own, as a definition's hint, when it isn't the section's first.
    hint: hintOf(act, number, clause || para === 0 ? `${title} — ${section.text_hi[para] ?? ''}` : (section.text_hi[para] ?? '')),
    phrase: true,
    ...(row.forms.length ? { forms: row.forms } : {}),
  };
}

/** A phrase row whose target is one of the CPC's Orders ("cpc order-39") or rules ("cpc order-39/rule-1"):
 * its `section` is the page's path below the Act ("order-39/rule-1"). */
function orderTarget(row: PhraseRow, actId: string, orderId: string, ruleId: string | undefined, clause: string | undefined): Definition | string {
  if (clause) return `target "${row.target}": an Order's or rule's clause can't be a target`;
  const act = codes.actList.find((a) => a.id === actId);
  const order = act?.orders.find((o) => o.number === orderId);
  if (!act || !order) return `target "${row.target}": ${actId} has no Order ${orderId}`;
  let name = codes.orderName(order);
  let title = order.title_hi;
  let text = '';
  if (ruleId !== undefined) {
    const rule = act.rules.get(`${orderId}-${ruleId}`);
    if (!rule) return `target "${row.target}": ${actId} has no rule ${orderId}-${ruleId}`;
    name = codes.ruleName(act, rule);
    title = rule.title_hi;
    text = rule.text_hi[0] ?? '';
  }
  let hint = clean(`${title.replace(/\s*।$/, '')}${text ? ` — ${text}` : ''}`);
  if (hint.length > 150) hint = `${hint.slice(0, 150).replace(/\s+\S*$/, '')} …`;
  return {
    term: row.phrase,
    key: termKey(row.phrase),
    act: actId,
    section: ruleId === undefined ? `order-${orderId}` : `order-${orderId}/rule-${ruleId}`,
    para: 0,
    anchor: '',
    scope: { kind: 'act' },
    hint: `${act.short_hi}, ${name}: ${hint}`,
    phrase: true,
    ...(row.forms.length ? { forms: row.forms } : {}),
  };
}

/** A page's place as a phrase's target or `not` names it: "45", or "order-21/rule-58" for a CPC rule's page. */
export const placeOf = (page: Page): string | undefined =>
  page.rule !== undefined ? `order-${page.order}/rule-${page.rule}` : page.order !== undefined ? `order-${page.order}` : page.section;

let phraseTargetsCache: Definition[] | undefined;

/** Every row's target that exists, once each. */
function phraseTargets(): Definition[] {
  if (!phraseTargetsCache) {
    const seen = new Set<string>();
    phraseTargetsCache = [];
    for (const row of phraseRows) {
      const def = phraseTarget(row);
      if (typeof def === 'string' || seen.has(`${def.key}|${def.act}|${def.section}|${def.anchor}`)) continue;
      seen.add(`${def.key}|${def.act}|${def.section}|${def.anchor}`);
      phraseTargetsCache.push(def);
    }
  }
  return phraseTargetsCache;
}

/** The phrases an Act's pages link, with their targets. */
export function phrasesOf(actId: string): Definition[] {
  return phraseRows.flatMap((row) => {
    if (!row.on.includes(actId)) return [];
    const def = phraseTarget(row);
    return typeof def === 'string' ? [] : [{ ...def, not: row.not }];
  });
}

export interface Entry {
  /** The term as first defined. */
  term: string;
  key: string;
  /** The definitions that can apply on this Act's pages, most binding first. */
  defs: Definition[];
  /** In skip.csv: matched, so a shorter term inside it isn't linked, but not linked itself. */
  skip: boolean;
}

export interface TermTable {
  regex: RegExp;
  /** Entries by the key of every form a term takes in the text. */
  byKey: Map<string, Entry>;
  entries: Entry[];
}

const tableCache = new Map<string, TermTable | null>();

/** The terms an Act's pages can link, and one expression that finds them all, the longest first. */
export function tableOf(actId: string): TermTable | undefined {
  if (tableCache.has(actId)) return tableCache.get(actId) ?? undefined;
  const byTerm = new Map<string, Entry>();
  const add = (def: Definition) => {
    let entry = byTerm.get(def.key);
    if (!entry) {
      entry = { term: def.term, key: def.key, defs: [], skip: isSkipped(def.key, actId) };
      byTerm.set(def.key, entry);
    }
    entry.defs.push(def);
  };
  for (const def of definitionsOf(actId)) add(def);
  // A phrase, where the Act doesn't define it for the whole Act.
  for (const def of phrasesOf(actId)) {
    if (byTerm.get(def.key)?.defs.some((d) => d.scope.kind === 'act')) continue;
    add(def);
  }
  for (const from of fallbacks.get(actId) ?? []) {
    for (const def of definitionsOf(from)) {
      // Another Act's chapter or section definitions don't reach this one.
      if (def.scope.kind !== 'act') continue;
      // The Act's own definition comes first, then the law named first, then that law's first
      // definition. One the Act gives only for a chapter leaves the rest of the Act to this one.
      const entry = byTerm.get(def.key);
      if (entry?.defs.some((d) => d.act !== actId || d.scope.kind === 'act')) continue;
      add(def);
    }
  }
  const entries = [...byTerm.values()];
  if (!entries.length) {
    tableCache.set(actId, null);
    return undefined;
  }
  // Each entry's spellings: its term, and a phrase's other printed forms ("दुप्रेरण", "बलवे").
  const spellings = (entry: Entry) => [entry.term, ...new Set(entry.defs.flatMap((def) => def.forms ?? []))];
  const byKey = new Map<string, Entry>();
  for (const entry of entries) {
    for (const spelling of spellings(entry)) {
      for (const form of [spelling, ...pluralForms(plainForm(spelling))]) {
        const key = termKey(form);
        if (!byKey.has(key)) byKey.set(key, entry);
      }
    }
  }
  const sources = entries
    .flatMap((entry) => spellings(entry).map((spelling) => ({ key: termKey(spelling), source: termPattern(spelling) })))
    .sort((a, b) => b.key.length - a.key.length || a.source.localeCompare(b.source))
    .map((x) => x.source);
  const table = { regex: new RegExp(sources.join('|'), 'g'), byKey, entries };
  tableCache.set(actId, table);
  return table;
}

/** The definition that applies to a term on a page, if any. */
function resolve(entry: Entry, actId: string, page: Page): Definition | undefined {
  for (const def of entry.defs) {
    if (def.act === actId) {
      if (def.scope.kind === 'chapter' && def.scope.chapter !== page.chapter) continue;
      if (def.scope.kind === 'part' && def.scope.part !== partOf(page.chapter)) continue;
      if (def.scope.kind === 'section' && def.section !== page.section) continue;
    }
    return def;
  }
  return undefined;
}

// ---------------------------------------------------------------------------------------------
// Linking a page's text.

/** The page being linked: a section (its id and chapter), or a page with no section (a CPC rule). */
export interface Page {
  section?: string;
  chapter?: string;
  /** A CPC rule's page: its Order and rule ids ("21", "58"); an Order's page: its Order only. */
  order?: string;
  rule?: string;
}

export interface TermLink {
  kind: 'term';
  /** The words as printed. */
  text: string;
  /** The definition's page and clause: "/bns/2/#clause-8". */
  path: string;
  hint: string;
  def: Definition;
}

export type Piece = string | TermLink;

/**
 * A function that cuts a page's paragraphs, in order, into text and term links. It remembers what it
 * has linked: a term once per page, MAX_LINKS terms in all, never the page's own definitions. `places`
 * holds the pages the page's citations have linked already (src/lib/links.ts): a phrase that sets out
 * one of them isn't linked again ("धारा 142 … मुख्य परीक्षा", BNSS 183).
 */
export function termLinker(actId: string, page: Page = {}, places = new Set<string>()): (text: string) => Piece[] {
  const table = tableOf(actId);
  const seen = new Set<string>();
  let count = 0;
  return (text: string) => {
    if (!table || count >= MAX_LINKS) return [text];
    const out: Piece[] = [];
    let last = 0;
    for (const m of text.matchAll(table.regex)) {
      if (count >= MAX_LINKS) break;
      const entry = table.byKey.get(termKey(m[0]));
      if (!entry || entry.skip || seen.has(entry.key)) continue;
      seen.add(entry.key);
      const def = resolve(entry, actId, page);
      // Never the page itself, nor a rule's own Order.
      if (!def || (def.act === actId && (def.section === placeOf(page) || def.section === `order-${page.order}`))) continue;
      if (def.not?.includes(`${actId} ${placeOf(page)}`)) continue;
      const path = `/${def.act}/${def.section}/${def.anchor ? `#${def.anchor}` : ''}`;
      // The places phrases link go in `places` too: two phrases that set out one section (मुख्य परीक्षा,
      // प्रतिपरीक्षा) link it once.
      if (def.phrase) {
        if (places.has(path)) continue;
        places.add(path);
      }
      const start = m.index!;
      if (start > last) out.push(text.slice(last, start));
      out.push({ kind: 'term', text: m[0], path, hint: def.hint, def });
      last = start + m[0].length;
      count++;
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
  };
}
