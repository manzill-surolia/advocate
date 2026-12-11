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

// A marker as the model writes it, slips included: one bracket or two on either side ("[[bnss/173],",
// seen live 2026-12-12), but an id with a slash between them, so a bracket the text itself prints
// ("[भारत]") is never taken for one.
const MARKER = /\[\[\s*([^\[\]]+?)\s*\]\]|\[{1,2}\s*([a-z][a-z0-9-]*\/[^\[\]\s,।]+?)\s*\]{1,2}/gi;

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
    .replace(MARKER, (_, whole: string | undefined, loose: string | undefined) => {
      const id = idOf(whole ?? loose ?? '').toLowerCase();
      // A clause after the section ("bnss/173(4)") cites the section.
      const source = byId.get(id) ?? byId.get(id.replace(/(?:\([^()]*\))+$/, ''));
      if (!source) return '';
      if (!cited.includes(source)) cited.push(source);
      return `[[${source.id}]]`;
    })
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([।,.;:)])/g, '$1')
    .replace(/,+(?=[।.])/g, '')
    .replace(/\(\s*\)/g, '')
    .trim();
  return { answer, links: cited.map(linkOf) };
}

/** Markdown the model writes despite its rules: bold, headings. */
const plain = (text: string) =>
  text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^[*-]\s+/gm, '• ');
