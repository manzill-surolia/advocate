/**
 * Links inside an Act's text: "धारा 112" to that section's page, and "[^n]" to footnote n.
 * Also which sections a section cites, and which cite it, for the right rail.
 */
import type { Act } from './data';

export type Segment =
  | { kind: 'text'; text: string }
  /** "धारा 112", citing a section of the same Act that is on the site. */
  | { kind: 'ref'; text: string; id: string }
  /** Footnote n's marker. */
  | { kind: 'note'; n: number };

const LETTERS = 'कखगघङचछजझञटठ';
const latin = (number: string) => number.replace(/[कखगघङचछजझञटठ]/g, (ch) => String.fromCharCode(65 + LETTERS.indexOf(ch)));

// "धारा 112" or "धारा 163क", but not "उपधारा …"; and "[^1]".
const TOKEN = /\[\^(\d+)\]|(?<![ऀ-ॿ])धारा\s+(\d+[कखगघङचछजझञटठ]?)(?![\dऀ-ॿ])/g;

// A citation of another law ends with its name, year and number: "भारतीय दंड संहिता (1860 का 45) की",
// "मोटर यान अधिनियम, 1939 (1939 का 4) की". "इस अधिनियम की धारा 75" is this Act.
const OTHER_LAW = /(\S+)\s+(?:संहिता|अधिनियम|अधिनियमिति|अधिनियमितियों)(?:,\s*\d{4})?\s*(?:\(\d{4}\s+का\s+\d+\))?\s+(?:की|के)\s*$/;

function citesOtherLaw(text: string, index: number): boolean {
  const before = text.slice(Math.max(0, index - 120), index);
  const m = OTHER_LAW.exec(before);
  return m !== null && m[1] !== 'इस';
}

/** A paragraph cut into text, links to the sections it cites, and footnote markers. */
export function segments(text: string, act: Act, self?: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  const push = (t: string) => {
    if (!t) return;
    const prev = out[out.length - 1];
    if (prev?.kind === 'text') prev.text += t;
    else out.push({ kind: 'text', text: t });
  };
  for (const m of text.matchAll(TOKEN)) {
    const start = m.index!;
    if (m[1]) {
      push(text.slice(last, start));
      out.push({ kind: 'note', n: Number(m[1]) });
      last = start + m[0].length;
      continue;
    }
    const id = latin(m[2]!);
    if (id === self || !act.sections.has(id) || citesOtherLaw(text, start)) continue;
    push(text.slice(last, start));
    out.push({ kind: 'ref', text: m[0], id });
    last = start + m[0].length;
  }
  push(text.slice(last));
  return out;
}

/** The sections of the same Act that a section cites, in the order they are first cited. */
export function citedBy(act: Act, number: string): string[] {
  const section = act.sections.get(number);
  if (!section) return [];
  const ids = section.text_hi.flatMap((p) => segments(p, act, number).flatMap((s) => (s.kind === 'ref' ? [s.id] : [])));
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
