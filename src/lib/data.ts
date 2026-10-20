import bnssChapters from '../../content/bnss/chapters.json';
import crpcChapters from '../../content/crpc/chapters.json';
import mappingCsv from '../../content/mapping/bnss-crpc.csv?raw';
import bnssVerifiedCsv from '../../extracted/bnss/verified.csv?raw';
import crpcVerifiedCsv from '../../extracted/crpc/verified.csv?raw';

export type ActId = 'bnss' | 'crpc';

export interface Section {
  /** Id used in URLs and the mapping: "173", or "41A" for a lettered CrPC section. */
  number: string;
  /** How the Act prints a lettered number ("41क"); absent when it equals `number`. */
  label?: string;
  chapter: string;
  title_hi: string;
  text_hi: string[];
  /** Tables printed in the section (BNSS 359, CrPC 320), each placed before paragraph `at`. */
  tables?: LawTable[];
  /** Amendment footnotes printed under the section (CrPC). */
  footnotes?: string[];
  /** A caution shown above the text, e.g. wording that predates a later amendment. */
  note_hi?: string;
  source?: { label: string; url?: string; pdf_pages?: number[]; gazette_pages?: number[] };
  sample?: boolean;
  verified: boolean;
  /** Words where the two OCR readings differ, for proofreading (not shown on the site). */
  flags?: string[];
}

export interface LawTable {
  at: number;
  caption: string;
  /** Column heads; the Act numbers the columns 1, 2, 3 under them. */
  head: string[];
  rows: string[][];
}

export interface Chapter {
  number: string;
  title_hi: string;
  sections: string[];
  /** Lettered sub-parts of a chapter ("क—समन"), each starting at a section. */
  parts?: { title_hi: string; from: string }[];
}

export interface Act {
  id: ActId;
  name_hi: string;
  short_hi: string;
  chapters: Chapter[];
  sections: Map<string, Section>;
}

const LETTERS = 'कखगघङचछजझञटठ';

/** "41क" → "41A": the id used in URLs and the mapping. */
const latinId = (number: string) =>
  number.replace(/[कखगघङचछजझञटठ]/g, (ch) => String.fromCharCode(65 + LETTERS.indexOf(ch)));

/**
 * Sections a person has proofread against the PDF: extracted/<act>/verified.csv
 * (section,checked_by,date). scripts/split_sections.py reads it too; reading it here as well
 * means a row added on GitHub shows on the next deploy.
 */
function proofread(csv: string): Set<string> {
  return new Set(
    csv
      .trim()
      .split(/\r?\n/)
      .slice(1)
      .map((line) => latinId(line.split(',')[0]!.trim()))
      .filter(Boolean),
  );
}

function loadSections(files: Record<string, unknown>, verified: Set<string>): Map<string, Section> {
  const sections = new Map<string, Section>();
  for (const data of Object.values(files)) {
    const section = data as Section;
    sections.set(section.number, { ...section, verified: section.verified || verified.has(section.number) });
  }
  return sections;
}

export const acts: Record<ActId, Act> = {
  bnss: {
    id: 'bnss',
    name_hi: 'भारतीय नागरिक सुरक्षा संहिता, 2023',
    short_hi: 'बीएनएसएस',
    chapters: bnssChapters,
    sections: loadSections(
      import.meta.glob('../../content/bnss/sections/*.json', { eager: true, import: 'default' }),
      proofread(bnssVerifiedCsv),
    ),
  },
  crpc: {
    id: 'crpc',
    name_hi: 'दंड प्रक्रिया संहिता, 1973',
    short_hi: 'सीआरपीसी',
    chapters: crpcChapters,
    sections: loadSections(
      import.meta.glob('../../content/crpc/sections/*.json', { eager: true, import: 'default' }),
      proofread(crpcVerifiedCsv),
    ),
  },
};

export function otherAct(id: ActId): ActId {
  return id === 'bnss' ? 'crpc' : 'bnss';
}

// Each CSV row pairs one BNSS section with one CrPC section. A section that
// maps to several sections appears on several rows; a blank cell means the
// section has no counterpart in the other code.
const pairs = mappingCsv
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => line.split(',').map((cell) => cell.trim()))
  .map(([bnss = '', crpc = '']) => ({ bnss, crpc }));

export function counterparts(id: ActId, number: string): string[] {
  const other = otherAct(id);
  return pairs.filter((pair) => pair[id] === number && pair[other]).map((pair) => pair[other]);
}

// Reading order follows chapters.json, skipping sections not yet uploaded.
export function readingOrder(id: ActId): string[] {
  const act = acts[id];
  return act.chapters.flatMap((chapter) => chapter.sections).filter((n) => act.sections.has(n));
}

/** Both acts, the new law first. */
export const actList: Act[] = [acts.bnss, acts.crpc];

export const sectionPath = (act: ActId, number: string) => `/${act}/${number}/`;

/** An act's overview: "/" for BNSS, whose /bnss/ page duplicates the landing page. */
export const overviewPath = (act: ActId) => (act === 'bnss' ? '/' : `/${act}/`);

/** Sections listed in chapters.json, uploaded or not. */
export const listedCount = (act: Act) => act.chapters.reduce((n, c) => n + c.sections.length, 0);

export function chapterOf(act: ActId, number: string): Chapter | undefined {
  return acts[act].chapters.find((c) => c.sections.includes(number));
}

export interface SectionPage {
  act: Act;
  chapter: Chapter;
  section: Section;
  /** 1-based position among the act's listed sections. */
  index: number;
  prev?: Section;
  next?: Section;
}

export function sectionPages(): SectionPage[] {
  return actList.flatMap((act) => {
    const listed = act.chapters.flatMap((c) => c.sections);
    const order = readingOrder(act.id);
    return order.map((number, i) => ({
      act,
      chapter: chapterOf(act.id, number)!,
      section: act.sections.get(number)!,
      index: listed.indexOf(number) + 1,
      prev: act.sections.get(order[i - 1]!),
      next: act.sections.get(order[i + 1]!),
    }));
  });
}

/** True while any section still holds placeholder text; such builds stay out of search engines. */
export const hasSample = actList.some((act) => [...act.sections.values()].some((s) => s.sample));

/** "41A" → "41क": the number as the Act prints it. */
export function hindiNumber(id: string): string {
  return id.replace(/[A-L]/g, (ch) => LETTERS[ch.charCodeAt(0) - 65]!);
}

/** A section's printed number, whether or not its text is uploaded. */
export const labelOf = (act: ActId, id: string) => acts[act].sections.get(id)?.label ?? hindiNumber(id);
