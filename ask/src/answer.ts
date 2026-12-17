// How an answer reads on the page (src/scripts/assistant.ts): its [[id]] markers as links named by the
// section, and the helpline numbers as tel: links. Plain TypeScript, no DOM, so it is tested with the
// Worker's tests (test/ask.test.ts); the site's script builds the DOM from the pieces.
//
// The model often names a section and then marks it ("आईपीसी धारा 420 [[ipc/420]]", "भारतीय न्याय संहिता
// की धारा [[bns/318]]"), and a marker became the section's whole label after those words: "की धारा
// बीएनएस धारा 318", "आईपीसी धारा 420 आईपीसी धारा 420" (the live audit, 2026-12-17). So the words before a
// marker that already name its section become the link, and only what is missing is added; a marker
// standing alone at a sentence's end reads in brackets ("… दे सकते हैं (बीएनएसएस धारा 482)।").

export interface AnswerLink {
  /** The connector's id: "bns/80". */
  id?: string;
  path: string;
  /** "बीएनएस धारा 80" */
  label: string;
  title?: string;
}

/** A piece of an answer: plain text, a link to a section (with the words it reads), or a phone number. */
export type Piece = string | { link: AnswerLink; text: string } | { tel: string };

const MARKER = /\[\[([^\]]+)\]\]/g;
/** A label's own name: "बीएनएस धारा 318" → act "बीएनएस", unit "धारा", number "318"; "सीपीसी आदेश 39
 * नियम 1" → "आदेश", "39 नियम 1". A Schedule's or a page's label is used as it is. */
const NAME = /^(.*?)\s*((धारा|आदेश|प्ररूप|परिशिष्ट)\s+(.+))$/u;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
/** Words that end a phrase naming an Act: "भारतीय न्याय संहिता, 2023 (BNS) की", "आईपीसी", "IPC". */
const ACT_WORDS = 'संहिता|अधिनियम|एक्ट|कानून|act|code';
const OF = String.raw`(?:\s*(?:की|का|के|ki|ka|ke|में|me|mein))?`;

interface Named {
  act: string;
  name: string;
  unit: string;
  /** The number as a pattern: "498A" as 498A, 498-A, 498क, 498 ए, ४९८क …; "85" as 85, ८५. */
  num: string;
  abbr: string;
}

/** Devanagari digits, as an answer may write them ("धारा ८५"). */
const DEVANAGARI_DIGITS = '०१२३४५६७८९';
const digits = (s: string) => s.replace(/\d/g, (d) => `[${d}${DEVANAGARI_DIGITS[Number(d)]}]`);
/** A section's letter as the Acts print it (क), in Latin (A) and as readers spell it out (ए). */
const LETTER_FORMS: Record<string, string[]> = {
  A: ['क', 'ए'], B: ['ख', 'बी'], C: ['ग', 'सी'], D: ['घ', 'डी'], E: ['ङ', 'ई'], F: ['च', 'एफ'], G: ['छ', 'जी'], H: ['ज', 'एच'],
};
const DEVANAGARI_LETTERS = Object.fromEntries(Object.entries(LETTER_FORMS).map(([latin, [hindi]]) => [hindi!, latin]));

/** A section number with its letters ("498", "A") as a pattern: the letters joined to it or after a
 * hyphen or a space, in any of their forms. */
function numberPattern(base: string, letters: string): string {
  const letter = (l: string) => `(?:${[l, ...(LETTER_FORMS[l.toUpperCase()] ?? [])].map(escape).join('|')})`;
  return digits(base) + (letters ? String.raw`\s*-?\s*` + [...letters].map(letter).join(String.raw`\s*-?\s*`) : '');
}

function named(link: AnswerLink): Named | undefined {
  const m = NAME.exec(link.label);
  if (!m) return undefined;
  const [, act, name, unit, num] = m;
  const last = link.id?.split('/').pop() ?? '';
  // A section: its number from the id ("498A") or the label ("498क"); an Order or a form as the label writes it.
  const id = unit === 'धारा' ? /^(\d+)([A-Za-z]*)$/.exec(last) : null;
  const label = unit === 'धारा' ? /^(\d+)([क-ह]*)$/u.exec(num!) : null;
  const pattern = id
    ? numberPattern(id[1]!, id[2]!)
    : label
      ? numberPattern(label[1]!, [...label[2]!].map((l) => DEVANAGARI_LETTERS[l] ?? l).join(''))
      : digits(escape(num!));
  return { act: act!, name: name!, unit: unit!, num: pattern, abbr: (link.id?.split('/')[0] ?? '').toUpperCase() };
}

/** The Act named right at the end of `text` ("भारतीय न्याय संहिता की ", "आईपीसी ", "BNS के तहत" no). */
function actAtEnd(text: string, n: Named): boolean {
  const names = [n.act && escape(n.act), n.abbr && escape(n.abbr), ACT_WORDS].filter(Boolean).join('|');
  return new RegExp(String.raw`(?:^|[^\p{L}\p{M}])(?:${names})(?:,?\s*\d{4})?\s*(?:\([^()]{1,40}\))?${OF}\s*$`, 'iu').test(text);
}

/** The Act's short name or abbreviation right at the end of `text`, with the space after it ("IPC "). */
function shortAtEnd(text: string, n: Named): RegExpExecArray | null {
  const names = [n.act && escape(n.act), n.abbr && escape(n.abbr)].filter(Boolean).join('|');
  return names ? new RegExp(String.raw`(?<![\p{L}\p{M}])(?:${names})\s*$`, 'iu').exec(text) : null;
}

/** A clause after a section's number: "(4)", "(1)(क)", "(iv)". */
const CLAUSES = String.raw`((?:\s*\((?:\p{N}{1,3}\p{L}?|[\u0915-\u0939]|[ivxl]{1,5}|[a-z])\))*)`;
/** What may stand between the words naming a section and its marker: a short aside ("बीएनएस धारा 85
 * (पुरानी आईपीसी 498क) [[bns/85]]"), the bracket that closes them ("चेक बाउंस (धारा 138) [[nia/138]]"). */
const BETWEEN = String.raw`((?:\s*\([^()]{2,40}\))?(?:\s*\))?)`;

/** The words before a marker that name its section, as a link: where they start, where they end, and the
 * link's words. */
interface Written {
  start: number;
  end: number;
  text: string;
}

/** "धारा 420 ", "आईपीसी धारा 420 ", "धारा 173(4) ", "IPC 420 ", "धारा 498-ए ", "धारा ८५ ": the words name
 * the section; the link takes them, and the Act's name when the words don't have it ("क्रूरता की धारा
 * 498क" → "… आईपीसी धारा 498क"). `unit`: the unit's pattern; `tail`: what may follow before the end. */
function writtenAt(before: string, n: Named, label: string, unit = escape(n.unit), tail = BETWEEN): Written | undefined {
  const written = new RegExp(String.raw`(?<![\p{L}\p{M}\p{N}])((?:${unit}\s*)?)(${n.num})${CLAUSES}${tail}\s*$`, 'iu').exec(before);
  if (!written) return undefined;
  const end = written.index + written[1]!.length + written[2]!.length + written[3]!.length;
  const rest = before.slice(0, written.index);
  // "IPC 420 ", "आईपीसी 420 ": the Act's short name goes into the link with the number.
  const short = written[1] ? undefined : shortAtEnd(rest, n);
  if (short) return { start: short.index, end, text: before.slice(short.index, end) };
  if (actAtEnd(rest, n)) return { start: written.index, end, text: before.slice(written.index, end) };
  return { start: written.index, end, text: `${label}${written[3]!.replace(/\s+/g, '')}` };
}

/** The link for a marker and the text before it, with the words that already name the section taken
 * into the link, and what stood between them and the marker after it (`after`: an aside, a closing
 * bracket). `bare`: nothing named it, the marker stands for the section on its own. */
function name(before: string, link: AnswerLink): { before: string; text: string; after: string; bare: boolean } {
  const n = named(link);
  if (!n) return { before, text: link.label, after: '', bare: true };
  const written = writtenAt(before, n, link.label);
  if (written) return { before: before.slice(0, written.start), text: written.text, after: before.slice(written.end).trimEnd(), bare: false };
  // "की धारा ", "भारतीय न्याय संहिता की धारा ": the unit without its number.
  const unit = new RegExp(String.raw`(?<![\p{L}\p{M}])${escape(n.unit)}\s*$`, 'u').exec(before);
  if (unit) {
    const rest = before.slice(0, unit.index);
    return actAtEnd(rest, n) ? { before: rest, text: n.name, after: '', bare: false } : { before: rest, text: link.label, after: '', bare: false };
  }
  // "बीएनएस ", "BNS की ": the Act's short name alone.
  const act = new RegExp(String.raw`(?<![\p{L}\p{M}])(?:${[n.act && escape(n.act), n.abbr && escape(n.abbr)].filter(Boolean).join('|')})${OF}\s*$`, 'iu').exec(before);
  if (act) return { before: before.slice(0, act.index), text: link.label, after: '', bare: false };
  return { before, text: link.label, after: '', bare: true };
}

/** A list of sections written before a run of their markers ("धारा 85 और 86 [[bns/85]] [[bns/86]]",
 * "बीएनएस धाराएं 85, 86 [[bns/85]], [[bns/86]]"): the text before the list, each number as its link (the
 * first with the Act's name), the words between them, and what follows the list. Undefined unless the
 * list names exactly these sections, in this order, all of one Act. */
function list(before: string, links: AnswerLink[]): { before: string; parts: (string | { link: AnswerLink; text: string; bare: boolean })[]; after: string } | undefined {
  const all = links.map(named);
  if (all.some((n) => !n || n.unit !== 'धारा' || n.abbr !== all[0]!.abbr)) return undefined;
  const ns = all as Named[];
  const UNITS = '(?:धाराओं|धाराएं|धाराएँ|धारा)';
  const SEP = String.raw`(\s*(?:,|और|या|तथा|एवं|and|or|&)\s*(?:,\s*)?)`;
  const later = ns.slice(1).map((n) => `${SEP}(${n.num})${CLAUSES}`).join('');
  const m = new RegExp(String.raw`(?<![\p{L}\p{M}])${UNITS}\s*(${ns[0]!.num})${CLAUSES}${later}((?:\s*\))?)\s*$`, 'diu').exec(before);
  if (!m) return undefined;
  // The first number, named as a single one would be ("बीएनएस धारा 85", "धारा 85" after the Act's name).
  const first = writtenAt(before.slice(0, m.indices![2]![1]), ns[0]!, links[0]!.label, UNITS, '()');
  if (!first) return undefined;
  const parts: (string | { link: AnswerLink; text: string; bare: boolean })[] = [{ link: links[0]!, text: first.text, bare: false }];
  for (let k = 1; k < links.length; k++) {
    const [sep, num, clause] = [m[3 + (k - 1) * 3]!, m[4 + (k - 1) * 3]!, m[5 + (k - 1) * 3]!];
    parts.push(sep, { link: links[k]!, text: `${num}${clause}`, bare: false });
  }
  return { before: before.slice(0, first.start), parts, after: m[m.length - 1]!.trim() };
}

/** Between two markers of one run: nothing, a comma, "और", "या". */
const JOIN = /^\s*(?:,|और|या|तथा|एवं|and|or)?\s*$/u;
/** A run that ends a sentence or a clause. */
const ENDS = /^\s*(?:[।.!?;,:]|$|\n)/u;
/** Text a run follows as a word of its own: a letter or a closing bracket, not "(", "•", ":" or a joining word. */
const AFTER_WORD = /[\p{L}\p{M}\p{N}]\s*$/u;
const JOINING = /(?:^|[^\p{L}\p{M}])(?:और|या|तथा|एवं|व|and|or)\s*$/u;

/** The answer as pieces: its text, its markers as links, its helpline numbers. A marker whose id is not
 * among the links (an older answer, a slip) is left out. */
export function pieces(text: string, links: AnswerLink[]): Piece[] {
  const byId = new Map(links.filter((l) => l.id).map((l) => [l.id!, l]));
  // First the markers named: each one's link, and the text before it.
  const parts: (string | { link: AnswerLink; text: string; bare: boolean })[] = [];
  const marks = [...text.matchAll(MARKER)];
  let at = 0;
  let before = '';
  for (let i = 0; i < marks.length; i++) {
    const m = marks[i]!;
    before += text.slice(at, m.index);
    at = m.index! + m[0].length;
    const link = byId.get(m[1]!);
    if (!link) {
      // Left out: no space before the mark after it ("देखें [[x]]।" → "देखें।").
      if (/^[।.,;:!?)]/.test(text.slice(at))) before = before.replace(/[ \t]+$/, '');
      continue;
    }
    // A run of markers after a list that names them ("धारा 85 और 86 [[bns/85]] [[bns/86]]").
    let j = i;
    while (j + 1 < marks.length && byId.has(marks[j + 1]![1]!) && JOIN.test(text.slice(marks[j]!.index! + marks[j]![0].length, marks[j + 1]!.index))) j++;
    const listed = j > i ? list(before, marks.slice(i, j + 1).map((x) => byId.get(x[1]!)!)) : undefined;
    if (listed) {
      parts.push(listed.before, ...listed.parts);
      at = marks[j]!.index! + marks[j]![0].length;
      before = listed.after;
      i = j;
      continue;
    }
    const it = name(before, link);
    parts.push(it.before, { link, text: it.text, bare: it.bare });
    before = it.after;
  }
  parts.push(before + text.slice(at));
  // Then each run of bare markers that ends a sentence, after a word: in brackets.
  const out: (string | { link: AnswerLink; text: string })[] = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]!;
    if (typeof p === 'string') {
      out.push(p);
      continue;
    }
    let j = i;
    while (j + 2 < parts.length && typeof parts[j + 2] !== 'string' && JOIN.test(parts[j + 1] as string)) j += 2;
    const run = parts.slice(i, j + 1);
    const prev = (out[out.length - 1] as string | undefined) ?? '';
    const next = (parts[j + 1] as string | undefined) ?? '';
    const markers = run.filter((r): r is { link: AnswerLink; text: string; bare: boolean } => typeof r !== 'string');
    const wrap = markers.every((r) => r.bare) && AFTER_WORD.test(prev) && !JOINING.test(prev) && ENDS.test(next);
    if (wrap) out[out.length - 1] = `${prev.replace(/\s*$/, ' ')}(`;
    for (const r of run) out.push(typeof r === 'string' ? r : { link: r.link, text: r.text });
    if (wrap) parts[j + 1] = `)${next.replace(/^[ \t]+(?=[।.!?;,:])/, '')}`;
    i = j;
  }
  return out.flatMap((p) => (typeof p === 'string' ? phones(p) : [p])).filter((p) => p !== '');
}

/** The answer's text as it is read aloud: each link by its words. */
export function spokenText(all: Piece[]): string {
  return all.map((p) => (typeof p === 'string' ? p : 'tel' in p ? p.tel : p.text)).join('');
}

// -------------------------------------------------------------------------------------------------
// Helpline numbers.

/** Helplines an answer names (NALSA's legal aid 15100; cyber fraud 1930; emergency 112; women 181 and
 * 1091; children 1098). The short ones only beside a word for calling or a helpline, so "1930 में बना
 * कानून" stays text; none as a sum or a count ("₹15100 का जुर्माना", "112 दिन बाद"). */
const HELPLINE = /(?<![\p{L}\p{M}\p{N}/.,:-])(15100|1930|1098|1091|112|181)(?![\p{L}\p{M}\p{N}])(?![/.,:-]\p{N})/gu;
const SURE = new Set(['15100', '1098', '1091']);
/** Words for calling: not "पुलिस" alone ("पुलिस ने 112 दिन बाद चार्जशीट दी"). */
const CALL = /हेल्पलाइन|हेल्प\s*लाइन|नंबर|नम्बर|फ़ोन|फोन|कॉल|काल|डायल|बुलाएं|बुलाइए|बुलाओ|मिलाएं|मिलाइए|helpline|call|dial|phone|आपात|emergency/iu;
/** A sum or a count, not a phone number: "₹15100 का जुर्माना", "Rs. 1930", "112 दिन बाद", "181 रुपये". */
const NOT_PHONE_BEFORE = /(?:₹|rs\.?|inr|रु\.?|रुपये|रुपए)\s*$/iu;
const NOT_PHONE_AFTER = /^\s*(?:दिन|दिनों|रुपये|रुपए|रुपया|रुपयों|रु\.?|साल|सालों|वर्ष|महीने|महीना|महीनों|घंटे|हफ़्ते|हफ्ते|लोग|लोगों|बार|days?|years?|months?|hours?|weeks?|rupees?|rs\b|times|\/-)(?![\p{L}\p{M}])/iu;
/** A section's number, not a phone's: "धारा 112", "धाराएं 110, 112", "section 181". */
const SECTION = /(?:धारा|धाराएं|धाराएँ|धाराओं|सेक्शन|section|sections|नियम|आदेश|अनुच्छेद|article|प्ररूप|संख्या)\s*(?:[\p{N}\p{L}\p{M}()]+\s*(?:,|और|या)\s*)*$/iu;

function phones(text: string): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const m of text.matchAll(HELPLINE)) {
    // Its own sentence only: "… कॉल करें। 1930 में बना कानून" is a year.
    const head = text.slice(Math.max(0, m.index! - 40), m.index).split(/[।.!?\n]/).pop()!;
    const tail = text.slice(m.index! + m[0].length, m.index! + m[0].length + 25).split(/[।!?\n]/)[0]!;
    const near = `${head} ${tail}`;
    if (SECTION.test(text.slice(Math.max(0, m.index! - 30), m.index))) continue;
    if (NOT_PHONE_BEFORE.test(text.slice(Math.max(0, m.index! - 10), m.index)) || NOT_PHONE_AFTER.test(text.slice(m.index! + m[0].length))) continue;
    if (!SURE.has(m[1]!) && !CALL.test(near)) continue;
    out.push(text.slice(at, m.index), { tel: m[1]! });
    at = m.index! + m[0].length;
  }
  out.push(text.slice(at));
  return out;
}
