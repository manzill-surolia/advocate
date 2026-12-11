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

const MARKER = /\[\[\s*([^\]]+?)\s*\]\]/g;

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
    .replace(MARKER, (_, raw: string) => {
      const source = byId.get(idOf(raw).toLowerCase());
      if (!source) return '';
      if (!cited.includes(source)) cited.push(source);
      return `[[${source.id}]]`;
    })
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([।,.;:)])/g, '$1')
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
