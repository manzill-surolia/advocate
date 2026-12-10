/**
 * Everything a page's law text links, in one pass, the same for the seven codes and the special Acts:
 * footnote markers ("[^1]", the special Acts), citations ("धारा 41", another law's sections and names:
 * src/lib/cites.ts), then the terms the Act defines (src/lib/terms.ts) in the text left over.
 */
import { citeLinker, type ActLink, type Cite, type Name } from './cites';
import { termLinker, type Page, type TermLink } from './terms';

export type Part = { kind: 'text'; text: string } | { kind: 'note'; n: number } | Cite | ActLink | Name | TermLink;

const NOTE = /\[\^(\d+)\]/g;

/** A function that cuts a page's paragraphs, in order, into the parts its text component renders. */
export function pageLinker(actId: string, page: Page = {}): (text: string) => Part[] {
  const cite = citeLinker(actId, page.section);
  // The pages the citations link: a phrase doesn't link one of them again.
  const places = new Set<string>();
  const term = termLinker(actId, page, places);
  const plain = (text: string): Part[] => term(text).map((t) => (typeof t === 'string' ? { kind: 'text' as const, text: t } : t));

  return (text: string) => {
    // Citations are found in the text without its footnote markers ("अधिनियम, 1961[^2] की धारा 2"),
    // and placed back: `at[i]` is where the bare text's i-th character stands in the paragraph.
    const notes = [...text.matchAll(NOTE)].map((m) => ({ start: m.index!, end: m.index! + m[0].length, n: Number(m[1]) }));
    let bare = '';
    const at: number[] = [];
    let i = 0;
    for (const note of [...notes, { start: text.length, end: text.length, n: 0 }]) {
      for (; i < note.start; i++) {
        bare += text[i];
        at.push(i);
      }
      i = note.end;
    }
    at.push(text.length);
    const cuts = cite(bare)
      .map((c) => ({ start: at[c.start]!, end: at[c.end - 1]! + 1, piece: c.piece }))
      // A citation with a footnote marker inside it is left as printed.
      .filter((c) => !notes.some((n) => n.start >= c.start && n.start < c.end));
    for (const c of cuts) if (c.piece.kind === 'cite') places.add(c.piece.path);

    const marks = [...notes.map((n) => ({ start: n.start, end: n.end, part: { kind: 'note', n: n.n } as Part })), ...cuts.map((c) => ({ start: c.start, end: c.end, part: c.piece as Part }))].sort(
      (a, b) => a.start - b.start,
    );
    const out: Part[] = [];
    let last = 0;
    for (const mark of marks) {
      if (mark.start > last) out.push(...plain(text.slice(last, mark.start)));
      out.push(mark.part);
      last = mark.end;
    }
    if (last < text.length) out.push(...plain(text.slice(last)));
    // Neighbouring plain text as one part.
    return out.reduce<Part[]>((acc, part) => {
      const prev = acc.at(-1);
      if (part.kind === 'text' && prev?.kind === 'text') prev.text += part.text;
      else acc.push(part.kind === 'text' ? { ...part } : part);
      return acc;
    }, []);
  };
}
