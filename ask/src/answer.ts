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
  nums: string[];
  abbr: string;
}

function named(link: AnswerLink): Named | undefined {
  const m = NAME.exec(link.label);
  if (!m) return undefined;
  const [, act, name, unit, num] = m;
  const last = link.id?.split('/').pop() ?? '';
  // The number as the label writes it ("498क") and as the id does ("498A").
  const nums = [num!, ...(unit === 'धारा' && last && last !== num ? [last] : [])];
  return { act: act!, name: name!, unit: unit!, nums, abbr: (link.id?.split('/')[0] ?? '').toUpperCase() };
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

/** The link for a marker and the text before it, with the words that already name the section taken
 * into the link. `bare`: nothing named it, the marker stands for the section on its own. */
function name(before: string, link: AnswerLink): { before: string; text: string; bare: boolean } {
  const n = named(link);
  if (!n) return { before, text: link.label, bare: true };
  // "धारा 420 ", "आईपीसी धारा 420 ", "धारा 173(4) ", "IPC 420 ": the words name it; the link takes them,
  // and the Act's name when the words don't have it ("क्रूरता की धारा 498क" → "… आईपीसी धारा 498क").
  const written = new RegExp(
    String.raw`(?<![\p{L}\p{M}\p{N}])((?:${escape(n.unit)}\s*)?)(${n.nums.map(escape).join('|')})((?:\s*\([^()]{1,8}\))*)\s*$`,
    'iu',
  ).exec(before);
  if (written) {
    const rest = before.slice(0, written.index);
    // "IPC 420 ", "आईपीसी 420 ": the Act's short name goes into the link with the number.
    const short = written[1] ? undefined : shortAtEnd(rest, n);
    if (short) return { before: rest.slice(0, short.index), text: before.slice(short.index).trimEnd(), bare: false };
    if (actAtEnd(rest, n)) return { before: rest, text: before.slice(written.index).trimEnd(), bare: false };
    return { before: rest, text: `${link.label}${written[3]!.replace(/\s+/g, '')}`, bare: false };
  }
  // "की धारा ", "भारतीय न्याय संहिता की धारा ": the unit without its number.
  const unit = new RegExp(String.raw`(?<![\p{L}\p{M}])${escape(n.unit)}\s*$`, 'u').exec(before);
  if (unit) {
    const rest = before.slice(0, unit.index);
    return actAtEnd(rest, n) ? { before: rest, text: n.name, bare: false } : { before: rest, text: link.label, bare: false };
  }
  // "बीएनएस ", "BNS की ": the Act's short name alone.
  const act = new RegExp(String.raw`(?<![\p{L}\p{M}])(?:${[n.act && escape(n.act), n.abbr && escape(n.abbr)].filter(Boolean).join('|')})${OF}\s*$`, 'iu').exec(before);
  if (act) return { before: before.slice(0, act.index), text: link.label, bare: false };
  return { before, text: link.label, bare: true };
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
  let at = 0;
  let before = '';
  for (const m of text.matchAll(MARKER)) {
    before += text.slice(at, m.index);
    at = m.index! + m[0].length;
    const link = byId.get(m[1]!);
    if (!link) {
      // Left out: no space before the mark after it ("देखें [[x]]।" → "देखें।").
      if (/^[।.,;:!?)]/.test(text.slice(at))) before = before.replace(/[ \t]+$/, '');
      continue;
    }
    const it = name(before, link);
    parts.push(it.before, { link, text: it.text, bare: it.bare });
    before = '';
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
 * कानून" stays text. */
const HELPLINE = /(?<![\p{L}\p{M}\p{N}/.,:-])(15100|1930|1098|1091|112|181)(?![\p{L}\p{M}\p{N}])(?![/.,:-]\p{N})/gu;
const SURE = new Set(['15100', '1098', '1091']);
const CALL = /हेल्पलाइन|हेल्प\s*लाइन|नंबर|नम्बर|फ़ोन|फोन|कॉल|काल|डायल|helpline|call|dial|phone|पुलिस|police|आपात|emergency/iu;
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
    if (!SURE.has(m[1]!) && !CALL.test(near)) continue;
    out.push(text.slice(at, m.index), { tel: m[1]! });
    at = m.index! + m[0].length;
  }
  out.push(text.slice(at));
  return out;
}
