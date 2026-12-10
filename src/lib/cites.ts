/**
 * Citations inside the law text: "धारा 41" links to that section, and "भारतीय दंड संहिता (1860 का 45)
 * की धारा 124क" to the IPC's 124A. Only what the text itself names is linked:
 *
 * - "धारा N" (and "धाराओं 20, 21 और 22") is a section of the Act the page is in, unless a law's name
 *   comes just before it ("… अधिनियम, 1961 की धारा 2"), or it continues a run that began with one
 *   ("… संहिता की धारा 166क, धारा 166ख या धारा 354": all three are the named law's), or "उक्त संहिता/
 *   अधिनियम" points back to the law last named in the paragraph.
 * - A law named with a year is the Act of that year: "मोटर यान अधिनियम, 1939" is not the 1988 Act on the
 *   site, and "दंड प्रक्रिया संहिता, 1898" is not the CrPC of 1973, so neither is linked. A name without
 *   a year is the latest Act of that name not newer than the citing Act ("भारतीय साक्ष्य अधिनियम" in a
 *   1985 Act is the 1872 one).
 * - A law on the site named without a section ("दहेज प्रतिषेध अधिनियम, 1961 (1961 का 28)") links to its
 *   home page, once a page.
 * - A section the site doesn't have (a number inside a range entry, a repealed Act) is left plain.
 * - The CPC's Orders and rules: "आदेश 21 के नियम 58" (also "का", "," or nothing between, and lists:
 *   "आदेश 39 नियम 1 और 2") links to the rule's page, "आदेश 39" alone to the Order's. In the CPC's own
 *   text always; in another Act only right after the CPC's name ("सिविल प्रक्रिया संहिता, 1908 की प्रथम
 *   अनुसूची के आदेश 21 …"). A bare "नियम 58" on a rule's or an Order's page is that Order's rule.
 */
import * as codes from './data';
import * as special from './special/data';
import { allActs, termKey, termPattern, W, type Page } from './terms';

export interface ActName {
  id: string;
  /** The name without its year: "भारतीय दंड संहिता". */
  base: string;
  year: number;
  short_hi: string;
  home: string;
}

/** Every Act on the site, by the name the Acts cite it by. */
let namesCache: { byKey: Map<string, ActName[]>; regex: RegExp; byId: Map<string, ActName> } | undefined;

function names() {
  if (!namesCache) {
    const list: ActName[] = [];
    for (const act of codes.actList) list.push(nameOf(act.id, act.name_hi, act.short_hi, codes.overviewPath(act.id)));
    for (const act of special.actList) list.push(nameOf(act.id, act.name_hi, act.short_hi, special.overviewPath(act.id)));
    const byKey = new Map<string, ActName[]>();
    for (const n of list) byKey.set(termKey(n.base), [...(byKey.get(termKey(n.base)) ?? []), n]);
    const bases = [...new Set(list.map((n) => n.base))].sort((a, b) => b.length - a.length);
    // The name, then its year as the Acts print it: ", 1961", " (1961 का 28)", or both; an amendment's
    // closing bracket can stand between ("[भारतीय दंड संहिता] (1860 का45)").
    const source = `(${bases.map(termPattern).join('|')})\\]?(?:,?\\s*(\\d{4})(?![\\d]))?(?:\\s*\\((\\d{4})\\s+का\\s*[^)]{1,16}\\))?`;
    namesCache = { byKey, regex: new RegExp(source, 'g'), byId: new Map(list.map((n) => [n.id, n])) };
  }
  return namesCache;
}

function nameOf(id: string, name: string, short_hi: string, home: string): ActName {
  const m = /^(.*?),\s*(\d{4})$/.exec(name.trim());
  return { id, base: m ? m[1]! : name, year: m ? Number(m[2]) : 0, short_hi, home };
}

/** The Act a name means, as the citing Act uses it; undefined when it isn't on the site. The year in
 * its title ("संहिता, 1973") must match; the year of its number ("(1974 का 2)") is the year it was
 * passed, which can be a year after its title's (the CrPC of 1973 is Act 2 of 1974). */
function resolveName(text: string, titleYear: number | undefined, passedYear: number | undefined, citing: string): ActName | undefined {
  const { byKey, byId } = names();
  const all = byKey.get(termKey(text)) ?? [];
  if (titleYear) return all.find((n) => n.year === titleYear);
  if (passedYear) return all.find((n) => n.year === passedYear || n.year === passedYear - 1);
  if (all.some((n) => n.id === citing)) return byId.get(citing);
  const before = byId.get(citing)?.year ?? 9999;
  return all.filter((n) => n.year <= before).sort((a, b) => b.year - a.year)[0];
}

const LETTERS = 'कखगघङचछजझञटठ';
/** "124क" → "124A", "376कख" → "376AB": a section's id on the site. The CrPC's text prints ङ as ड
 * ("धारा 376ड", "105ड"); ड is never a section letter, so it is read as ङ. */
export const sectionId = (number: string) =>
  number.replace(/ड/g, 'ङ').replace(/[कखगघङचछजझञटठ]/g, (ch) => String.fromCharCode(65 + LETTERS.indexOf(ch)));

const NUMBER = `\\d+[${LETTERS}ड]{0,2}`;
const JOIN = `\\s*(?:,|और|या|तथा|अथवा|एवं)\\s*`;
/** "धारा 41", "धाराओं 20, 21 और 22", "धाराएं 386, 389": the numbers, each linked. */
const SECTIONS = new RegExp(`(?<![${W}])(?:धारा|धाराओं|धाराएं|धाराओ)\\s+(${NUMBER}(?:(?:${JOIN})(?:${NUMBER})(?![\\d${W}]))*)(?![\\d${W}])`, 'g');
const ONE_NUMBER = new RegExp(NUMBER, 'g');
/** Between two citations of one run: ", ", " या ", " से ", " (दोनों सहित), ", " की उपधारा (2) और ",
 * " के साथ पठित) ". Anything else ("… के अधीन अपराध …") ends the run. */
const RUN = /^(?:\s|,|—|-|:|और|या|तथा|अथवा|एवं|से|तक|की|के|उपधारा|उपखंड|उपखण्ड|खंड|खण्ड|साथ|पठित|\(|\)|\([^()।]{0,70}\))*$/;
/** What stands between a law's name and its first section: "की", "के", "की, यथास्थिति,", "की निम्नलिखित
 * धाराओं, अर्थात्—", "की (". */
const OF = /^\s*(?:की|के)(?:\s*,?\s*यथास्थिति\s*,?|\s+निम्नलिखित\s+धाराओं\s*,?\s*(?:अर्थात्)?\s*[-—:,]?)?\s*\(?\s*$/;
/** A law named but not on the site, or "उक्त संहिता": "… अधिनियम, 1939 (1939 का 4) की". */
const OTHER_LAW = new RegExp(`(\\S+)\\s+(?:संहिता|अधिनियम|अधिनियमिति|अधिनियमितियों)(?:,\\s*\\d{4})?\\s*(?:\\(\\d{4}\\s+का\\s*[^)]+\\))?\\s+(?:की|के)\\s*\\(?\\s*$`);

/** "आदेश 21 के नियम 58", "आदेश 39 नियम 1 और 2", "आदेश 3, नियम 4", "आदेश 39": the Order, then the rules. */
const ORDERS = new RegExp(
  `(?<![${W}])आदेश\\s+(\\d+[${LETTERS}]?)(?![\\d${W}])(?:(\\s*(?:का|के|की|,)?\\s*)(?:नियम|नियमों|नियमो)\\s+(${NUMBER}(?:(?:${JOIN})(?:${NUMBER})(?![\\d${W}]))*)(?![\\d${W}]))?`,
  'g',
);
/** A bare "नियम 58", "नियमों 6, 7 और 8": a rule of the Order whose page this is. */
const RULES = new RegExp(`(?<![${W}])(?:नियम|नियमों|नियमो)\\s+(${NUMBER}(?:(?:${JOIN})(?:${NUMBER})(?![\\d${W}]))*)(?![\\d${W}])`, 'g');
/** Between the CPC's name and an Order: "की प्रथम अनुसूची के", "की अनुसूची 1,", "के", "की प्रथम अनुसूची में". */
const TO_ORDER = /^\s*(?:की|के|का)?\s*(?:(?:प्रथम\s+अनुसूची|पहली\s+अनुसूची|अनुसूची\s*1)\s*(?:के|का|की|में|,)?)?\s*$/;

export interface Cite {
  kind: 'cite';
  /** The words as printed: "धारा 124क", or "389" in a list. */
  text: string;
  act: string;
  /** The section's id on the site: "124A". */
  id: string;
  path: string;
  /** "आईपीसी, धारा 124क: राजद्रोह". */
  hint: string;
}

export interface ActLink {
  kind: 'act';
  text: string;
  act: string;
  path: string;
  hint: string;
}

/** A law's name that isn't linked: shown as printed, and never cut for term links ("साक्ष्य"). */
export interface Name {
  kind: 'name';
  text: string;
}

/** A piece of the text to link, by its place in the paragraph. */
export interface Cut {
  start: number;
  end: number;
  piece: Cite | ActLink | Name;
}

interface Mention {
  start: number;
  end: number;
  act?: ActName;
}

/**
 * A function that finds a page's paragraphs' citations and law names, in order, without overlaps. It
 * remembers which Acts it has linked by name, so each is linked once a page.
 */
export function citeLinker(actId: string, page: Page | string = {}): (text: string) => Cut[] {
  const acts = allActs();
  const linkedActs = new Set<string>();
  const self = typeof page === 'string' ? page : page.section;
  const where = typeof page === 'string' ? {} : page;
  const cpc = codes.actOf('cpc');
  return (text: string) => {
    const mentions: Mention[] = [];
    for (const m of text.matchAll(names().regex)) {
      const titleYear = m[2] ? Number(m[2]) : undefined;
      const passedYear = m[3] ? Number(m[3]) : undefined;
      mentions.push({ start: m.index!, end: m.index! + m[0].length, act: resolveName(m[1]!, titleYear, passedYear, actId) });
    }
    const cuts: Cut[] = [];
    const followed = new Set<Mention>();

    let lastEnd = -1;
    let lastLaw: string | null = null; // the law of the run before, or null for a law not on the site
    for (const m of text.matchAll(SECTIONS)) {
      const start = m.index!;
      const before = text.slice(0, start);
      const mention = mentions.filter((x) => x.end <= start).at(-1);
      let law: string | null;
      if (mention && OF.test(text.slice(mention.end, start))) {
        law = mention.act?.id ?? null;
        followed.add(mention);
      } else if (lastEnd >= 0 && RUN.test(text.slice(lastEnd, start))) {
        law = lastLaw;
      } else {
        const other = OTHER_LAW.exec(before.slice(-160));
        if (other && /^(?:उक्त|उस|उसी)$/.test(other[1]!)) law = mention?.act?.id ?? null;
        else if (other && other[1] !== 'इस') law = null;
        else {
          // This Act's own, unless another law was named earlier in the paragraph: an illustration's
          // "… संहिता की धारा 316 के अधीन आरोप लगाया गया है । … धारा 346 …" (BNSS 245) is the other law's.
          const named = mentions.some((x) => x.end <= start && x.act?.id !== actId);
          law = named && !other ? null : actId;
        }
      }
      lastEnd = start + m[0].length;
      lastLaw = law;
      if (!law) continue;
      const target = acts.get(law);
      if (!target) continue;
      // Each number of "धाराओं 20, 21 और 22"; the first with its word.
      const list = m[1]!;
      const listStart = start + m[0].length - list.length;
      let first = true;
      for (const n of list.matchAll(ONE_NUMBER)) {
        const id = sectionId(n[0]);
        const from = first ? start : listStart + n.index!;
        const to = listStart + n.index! + n[0].length;
        first = false;
        const section = target.sections.get(id);
        if (!section || (law === actId && id === self)) continue;
        const where = law === actId ? '' : `${target.short_hi}, `;
        cuts.push({
          start: from,
          end: to,
          piece: { kind: 'cite', text: text.slice(from, to), act: law, id, path: `/${law}/${id}/`, hint: `${where}धारा ${target.label(id)}: ${section.title_hi}` },
        });
      }
    }
    // The CPC's Orders and rules.
    if (cpc) {
      const label = (order: string, rule?: string) => {
        const o = cpc.orders.find((x) => x.number === order);
        const r = rule ? cpc.rules.get(`${order}-${rule}`) : undefined;
        const name = `आदेश ${o?.label ?? order}${r ? ` नियम ${r.label ?? r.rule}` : ''}`;
        return `${actId === 'cpc' ? '' : `${cpc.short_hi}, `}${name}: ${(r ?? o)!.title_hi}`;
      };
      const ruleCuts = (order: string, list: string, listStart: number, from: number) => {
        let first = true;
        for (const n of list.matchAll(ONE_NUMBER)) {
          const id = sectionId(n[0]);
          const start = first ? from : listStart + n.index!;
          const end = listStart + n.index! + n[0].length;
          first = false;
          if (!cpc.rules.has(`${order}-${id}`) || (actId === 'cpc' && where.order === order && where.rule === id)) continue;
          cuts.push({ start, end, piece: { kind: 'cite', text: text.slice(start, end), act: 'cpc', id: `order-${order}/rule-${id}`, path: codes.rulePath('cpc', order, id), hint: label(order, id) } });
        }
      };
      const orderEnds: { order: string; end: number }[] = [];
      for (const m of text.matchAll(ORDERS)) {
        const start = m.index!;
        const order = sectionId(m[1]!);
        if (!cpc.orders.some((o) => o.number === order)) continue;
        if (actId !== 'cpc') {
          const mention = mentions.filter((x) => x.end <= start).at(-1);
          if (mention?.act?.id !== 'cpc' || !TO_ORDER.test(text.slice(mention.end, start))) continue;
          followed.add(mention);
        }
        const end = start + m[0].length;
        orderEnds.push({ order, end });
        if (!m[3]) {
          if (!(actId === 'cpc' && where.order === order && !where.rule)) {
            cuts.push({ start, end, piece: { kind: 'cite', text: m[0], act: 'cpc', id: `order-${order}`, path: codes.orderPath('cpc', order), hint: label(order) } });
          }
          continue;
        }
        ruleCuts(order, m[3], end - m[3].length, start);
      }
      // Bare rules: on an Order's or a rule's page, or right after "आदेश N के नियम …".
      if (actId === 'cpc') {
        for (const m of text.matchAll(RULES)) {
          const start = m.index!;
          if (cuts.some((c) => c.start <= start && start < c.end)) continue;
          const lastOrder = orderEnds.filter((o) => o.end <= start).at(-1);
          const before = lastOrder && RUN.test(text.slice(lastOrder.end, start)) ? lastOrder.order : undefined;
          // "उस आदेश के नियम 1": the Order named last, not this page's.
          const that = /(?:उस|उसी|उक्त)\s+आदेश\s+(?:के|का|की)\s*$/.test(text.slice(0, start));
          if (that && !lastOrder) continue;
          const order = that ? lastOrder!.order : (before ?? where.order);
          if (!order) continue;
          const end = start + m[0].length;
          ruleCuts(order, m[1]!, end - m[1]!.length, start);
        }
      }
    }

    // A law's name: linked to its home page when no section follows it, once a page; never term-linked.
    for (const x of mentions) {
      const name = x.act;
      const link = name && !followed.has(x) && name.id !== actId && !linkedActs.has(name.id);
      if (link) linkedActs.add(name.id);
      cuts.push({
        start: x.start,
        end: x.end,
        piece: link
          ? { kind: 'act', text: text.slice(x.start, x.end), act: name.id, path: name.home, hint: `${name.base}, ${name.year}` }
          : { kind: 'name', text: text.slice(x.start, x.end) },
      });
    }

    cuts.sort((a, b) => a.start - b.start);
    let at = 0;
    return cuts.filter((c) => {
      if (c.start < at) return false;
      at = c.end;
      return true;
    });
  };
}
