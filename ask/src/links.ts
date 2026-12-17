// The model cites a section as [[id]]. Only the ids of the sections it was given stay; any other
// (a section it made up) is dropped, so every link in an answer leads to a page the connector gave.
import type { Source } from './retrieve.ts';

export interface Link {
  id: string;
  /** "/bns/80/" */
  path: string;
  /** "बीएनएस धारा 80" */
  label: string;
  /** "बीएनएस धारा 80 — दहेज मृत्यु" */
  title: string;
}

// A marker as the model writes it, slips included: two brackets either side (three on the left if
// the model doubled one), or a bracket short ("[[bnss/173],", seen live 2026-12-12) around an id with a
// slash. A loose one that names no section given is the answer's own text ("[IPC/BNS]",
// "[FIR/शिकायत]") and stays, unless it is plainly a site id ("[ipc/304B]"). The closing side takes
// exactly two brackets, so an aside's own "]" after a marker stays ("[देखें [[bns/80]]]").
const MARKER =
  /\[\[\[?\s*([^\[\]\s](?:[^\[\]]*?[^\[\]\s])?)\s*\]\]|\[{1,2}\s*([a-z][a-z0-9-]*\/[^\[\]\s,।]+?)\s*\]{1,2}/gi;

// A site id as the connector writes them: an Act's id, then a section number, an Order, a form or a
// Schedule ("ipc/304B", "cpc/order-39/rule-1", "cpc/forms/B-4A", "bnss/schedule-1/227"); lower case.
const SITE_ID = /^[a-z][a-z0-9-]*\/(?:\d|order-\d|forms\/|schedule-|annex|appendix-)/;

// Marks a dropped marker until the comma after it is tidied.
const GONE = '\u0000';

const idOf = (raw: string) =>
  raw
    .trim()
    .replace(/^https?:\/\/[^/]+/, '')
    .replace(/^\/+|\/+$/g, '');

export const linkOf = (s: Source): Link => ({ id: s.id, path: s.path, label: s.label, title: s.title });

/** The answer with its markers checked, and the links it cites: none, if it cites none (an answer
 * that names no section found none that fits, and the sections it was given would only mislead). */
export function cite(text: string, sources: Source[]): { answer: string; links: Link[] } {
  // Ids are matched without case: the model may write "ipc/498a" for ipc/498A.
  const byId = new Map(sources.map((s) => [s.id.toLowerCase(), s]));
  const cited: Source[] = [];
  const answer = plain(text)
    .replace(MARKER, (match: string, whole: string | undefined, loose: string | undefined) => {
      const id = idOf(whole ?? loose ?? '').toLowerCase();
      // A clause after the section ("bnss/173(4)", "bnss/173 (4)") cites the section.
      const source = byId.get(id) ?? byId.get(id.replace(/(?:\s*\([^()]*\))+$/, '').trim());
      if (!source) return whole === undefined && !SITE_ID.test(loose!) ? match : GONE;
      if (!cited.includes(source)) cited.push(source);
      return `[[${source.id}]]`;
    })
    .replace(/(\]\]|\u0000),+(?=[।.])/g, '$1')
    .replaceAll(GONE, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([।,.;:)])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .trim();
  return { answer, links: cited.map(linkOf) };
}

/** An id as the connector's text shows a counterpart's ("(id: ipc/498A, https://…)"), which the model
 * copied into a live answer for the reader ("धारा 498क (id: ipc/498A)", "(id: arb/30, id: arb/73)",
 * 2026-12-17): "id:", "ids:", "आईडी:", then one id or more, a page address after it. */
const ID_WORD = String.raw`(?<![\p{L}\p{M}])(?:ids?|आईडी|आई\.?डी\.?)\s*[:：]\s*`;
const AN_ID = String.raw`[a-z][a-z0-9-]*\/[^\s,;()\[\]।]+`;
const URL = String.raw`(?:\s*,\s*https?:\/\/[^\s,;()\[\]]+)?`;
const ID_LIST = String.raw`${ID_WORD}${AN_ID}${URL}(?:\s*(?:,|;|और|and)\s*(?:${ID_WORD})?${AN_ID}${URL})*`;
const ID_PAREN = new RegExp(String.raw`\s*\(\s*${ID_LIST}\s*\)`, 'giu');
const ID_BARE = new RegExp(ID_LIST, 'giu');
const ids = (list: string) => [...list.matchAll(new RegExp(AN_ID, 'giu'))].map((m) => m[0]);
/** Each id written out as a marker, which `cite` then keeps if it was given and drops if not. */
const unid = (text: string) =>
  text
    .replace(ID_PAREN, (list) => ` ${ids(list).map((id) => `[[${id}]]`).join(' ')}`)
    .replace(ID_BARE, (list) => ids(list).map((id) => `[[${id}]]`).join(' '));

/** A sentence about the prompt rather than the law ("यहाँ दी गई धाराओं में इस बात की जानकारी नहीं है"):
 * the reader never sees "the sections given", so it is dropped, and its line too if nothing is left
 * (the rules ask for the next step instead, and the closing line names the lawyer and 15100). Only the
 * prompt's own words: "यहां/ऊपर दी गई धाराओं", "दी गई धाराओं में", "दिए गए पाठ में", "prompt"; never
 * an ordinary "दी गई" or "यहां दिए गए" ("पुलिस को दी गई जानकारी पर FIR …", "यहां दिए गए कदम उठाएं",
 * "यहाँ दिया गया पता देखें"), nor "नीचे दी गई धाराएं पढ़ें" (the links are under the answer). */
const GIVEN = String.raw`(?:दी\s+गई|दी\s+गयी|दिए\s+गए|दिये\s+गये|दिया\s+गया|प्रदान\s+की\s+गई|उपलब्ध\s+कराई\s+गई)`;
const META = new RegExp(
  String.raw`(?:यहां|यहाँ|ऊपर)\s+${GIVEN}\s+(?:धाराओं|धाराएं|धाराएँ|पाठ|कानूनी\s+पाठ)` +
    String.raw`|${GIVEN}\s+(?:धाराओं|पाठ|कानूनी\s+पाठ)\s+(?:में|से)(?![\p{L}\p{M}])` +
    String.raw`|\b(?:given|provided)\s+(?:sections|text)\b|प्रॉम्प्ट|\bprompt\b`,
  'iu',
);
/** A sentence that cites a section in the model's own markers ("[[bnss/173]]") is advice, and stays
 * whatever words it has; one whose ids were copied out of the connector's text ("(id: ipc/498A)") is
 * read before those become markers (`plain`), so the live leak still goes. */
const CITES = /\[{1,3}\s*[a-z][a-z0-9-]*\//;
function unmeta(text: string): string {
  const meta = (sentence: string) => META.test(sentence) && !CITES.test(sentence);
  return text
    .split('\n')
    .map((line) => {
      if (!META.test(line)) return line;
      // The line's bullet stays with the sentences left.
      const lead = /^[\s•*-]*/.exec(line)![0];
      const kept = line.slice(lead.length).split(/(?<=[।?!])\s+/).filter((sentence) => !meta(sentence)).join(' ');
      return kept.trim() ? lead + kept : undefined;
    })
    .filter((line): line is string => line !== undefined)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
}

/** Markdown the model writes despite its rules: bold, headings, a link whose text is an id. Sentences
 * about the prompt are dropped, then the ids it writes out are made markers. */
const plain = (text: string) =>
  unid(unmeta(text))
    .replace(/\[{1,2}([a-z][a-z0-9-]*\/[^\[\]\s]+?)\]{1,2}\((?:https?:\/\/|\/)[^()\s]*\)/g, (link, id: string) =>
      SITE_ID.test(id) ? `[[${id}]]` : link,
    )
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^[*-]\s+/gm, '• ');
