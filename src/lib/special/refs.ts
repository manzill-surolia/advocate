/**
 * Which sections a section cites, and which cite it, for the right rail; and a section's amendments.
 * The citations are found as the page links them (src/lib/cites.ts).
 */
import { citeLinker } from '../cites';
import type { Act } from './data';

/** The sections of the same Act a paragraph cites, in order. */
function ownCites(text: string, act: Act, self: string): string[] {
  return citeLinker(act.id, self)(text.replace(/\[\^\d+\]/g, '')).flatMap((c) => (c.piece.kind === 'cite' && c.piece.act === act.id ? [c.piece.id] : []));
}

/** The sections of the same Act that a section cites, in the order they are first cited. */
export function citedBy(act: Act, number: string): string[] {
  const section = act.sections.get(number);
  if (!section) return [];
  const ids = section.text_hi.flatMap((p) => ownCites(p, act, number));
  return [...new Set(ids)];
}

const citingIndex = new WeakMap<Act, Map<string, string[]>>();

/** The sections of the same Act that cite a section, in reading order. */
export function citing(act: Act, number: string): string[] {
  let index = citingIndex.get(act);
  if (!index) {
    index = new Map();
    for (const chapter of act.chapters) {
      for (const from of chapter.sections) {
        for (const to of citedBy(act, from)) index.set(to, [...(index.get(to) ?? []), from]);
      }
    }
    citingIndex.set(act, index);
  }
  return index.get(number) ?? [];
}

export interface Amendment {
  /** "1994 का अधिनियम सं० 54". */
  act: string;
  /** "14-11-1994", when the footnote gives it. */
  from?: string;
  /** What it did: "प्रतिस्थापित", "अंतःस्थापित", "लोप". */
  did: string[];
  /** The footnotes that name it (1-based). */
  notes: number[];
}

const AMENDING = /(\d{4})\s+के\s+अधिनियम\s+सं०?\s*(\d+)/;
const FROM = /\((\d{1,2}-\d{1,2}-\d{4})\s+से\)/;

function actionOf(note: string): string | undefined {
  if (/लोप/.test(note)) return 'लोप';
  if (/प्रतिस्थापित/.test(note)) return 'प्रतिस्थापित';
  if (/अंत[ःः:]?स्थापित/.test(note)) return 'अंतःस्थापित';
  if (/संशोधित/.test(note)) return 'संशोधित';
  return undefined;
}

/** A section's footnotes, grouped by the Act that amended it. */
export function amendments(footnotes: string[] = []): Amendment[] {
  const byAct = new Map<string, Amendment>();
  footnotes.forEach((note, i) => {
    const m = AMENDING.exec(note);
    if (!m) return;
    const key = `${m[1]} का अधिनियम सं० ${m[2]}`;
    const entry = byAct.get(key) ?? { act: key, from: FROM.exec(note)?.[1], did: [], notes: [] };
    const did = actionOf(note);
    if (did && !entry.did.includes(did)) entry.did.push(did);
    entry.notes.push(i + 1);
    byAct.set(key, entry);
  });
  return [...byAct.values()];
}
