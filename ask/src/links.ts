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

/** Markdown the model writes despite its rules: bold, headings, a link whose text is an id. */
const plain = (text: string) =>
  text
    .replace(/\[{1,2}([a-z][a-z0-9-]*\/[^\[\]\s]+?)\]{1,2}\((?:https?:\/\/|\/)[^()\s]*\)/g, (link, id: string) =>
      SITE_ID.test(id) ? `[[${id}]]` : link,
    )
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^[*-]\s+/gm, '• ');
