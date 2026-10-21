import bnssChapters from '../../content/bnss/chapters.json';
import bnssSchedule1 from '../../content/bnss/schedule-1.json';
import bnssSchedule2 from '../../content/bnss/schedule-2.json';
import crpcChapters from '../../content/crpc/chapters.json';
import crpcSchedule1 from '../../content/crpc/schedule-1.json';
import crpcSchedule2 from '../../content/crpc/schedule-2.json';
import changesCsv from '../../content/mapping/changes.csv?raw';
import mappingCsv from '../../content/mapping/bnss-crpc.csv?raw';
import formsCsv from '../../content/mapping/forms.csv?raw';
import bnssVerifiedCsv from '../../extracted/bnss/verified.csv?raw';
import crpcVerifiedCsv from '../../extracted/crpc/verified.csv?raw';

export type ActId = 'bnss' | 'crpc';

export interface Source {
  label: string;
  url?: string;
  pdf_pages?: number[];
  gazette_pages?: number[];
}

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
  source?: Source;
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

/** A form of the Second Schedule ("प्ररूप सं० 2"). */
export interface Form {
  /** Id used in URLs and the pairing: "2", or "44A" for the CrPC's form 44क. */
  number: string;
  label?: string;
  title_hi: string;
  /** The sections it is made under, from "(धारा 63 देखिए)". */
  sections: string[];
  /** One paragraph per entry. Tabs set a line out as printed: "\tX" at the right, "\tX\t" in the
   * centre, "A\tB" at the left and the right (a seal and a signature). "……" is a blank to fill in. */
  text_hi: string[];
  footnotes?: string[];
  source?: Source;
  verified: boolean;
  flags?: string[];
}

/** A page of the First Schedule: its rows, as a table per part, and on the first page the notes. */
export interface SchedulePage {
  number: string;
  text_hi: string[];
  /** Rows of [section, offence, punishment, cognizable, bailable, court] (Part I), or one cell: a
   * chapter heading. */
  tables: LawTable[];
  footnotes?: string[];
  source?: Source;
  verified: boolean;
  flags?: string[];
}

export interface Schedule {
  title_hi: string;
  subtitle_hi: string;
  parts: string[];
  pages: SchedulePage[];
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
  /** The First Schedule: the classification of offences. */
  schedule: Schedule;
  /** The Second Schedule's forms, in order. */
  forms: Form[];
}

function byNumber<T extends { number: string }>(files: Record<string, unknown>, order: string[]): T[] {
  const found = new Map(Object.values(files).map((data) => [(data as T).number, data as T]));
  return order.filter((n) => found.has(n)).map((n) => found.get(n)!);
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
    schedule: {
      ...bnssSchedule1,
      pages: byNumber(import.meta.glob('../../content/bnss/schedule/*.json', { eager: true, import: 'default' }), bnssSchedule1.pages),
    },
    forms: byNumber(import.meta.glob('../../content/bnss/forms/*.json', { eager: true, import: 'default' }), bnssSchedule2.forms),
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
    schedule: {
      ...crpcSchedule1,
      pages: byNumber(import.meta.glob('../../content/crpc/schedule/*.json', { eager: true, import: 'default' }), crpcSchedule1.pages),
    },
    forms: byNumber(import.meta.glob('../../content/crpc/forms/*.json', { eager: true, import: 'default' }), crpcSchedule2.forms),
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

// The forms, paired the same way (scripts/pair_forms.py): one row per pair, blank for none.
const formPairs = formsCsv
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => line.split(',').map((cell) => cell.trim()))
  .map(([bnss = '', crpc = '']) => ({ bnss, crpc }));

export function formCounterparts(id: ActId, number: string): string[] {
  const other = otherAct(id);
  return formPairs.filter((pair) => pair[id] === number && pair[other]).map((pair) => pair[other]);
}

/** A CSV file's rows, with "quoted, cells" (and "" for a quote inside one) as Excel writes them. */
function csvRows(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i]!;
    if (quoted) {
      if (ch === '"' && csv[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && csv[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

// content/mapping/changes.csv: what changed, in a line or two, for each BNSS section (from its CrPC
// counterparts), and for each CrPC section the BNSS dropped, why. Written by comparing the two
// texts; nobody has checked them yet (see /about/#changes).
const changes = new Map(
  csvRows(changesCsv)
    .slice(1)
    .map(([act = '', section = '', text = '']) => [`${act}/${section}`, text]),
);

/**
 * What changed: a BNSS section's line, or a dropped CrPC section's. A CrPC section that has a BNSS
 * counterpart has no line of its own: use the counterpart's.
 */
export const changeOf = (id: ActId, number: string): string | undefined => changes.get(`${id}/${number}`) || undefined;

/** The forms made under a section ("(धारा 63 देखिए)"). */
export function formsCiting(id: ActId, section: string): Form[] {
  return acts[id].forms.filter((form) => form.sections.includes(section));
}

export const formOf = (id: ActId, number: string) => acts[id].forms.find((form) => form.number === number);

// Reading order follows chapters.json, skipping sections not yet uploaded.
export function readingOrder(id: ActId): string[] {
  const act = acts[id];
  return act.chapters.flatMap((chapter) => chapter.sections).filter((n) => act.sections.has(n));
}

/** Both acts, the new law first. */
export const actList: Act[] = [acts.bnss, acts.crpc];

export const sectionPath = (act: ActId, number: string) => `/${act}/${number}/`;
export const formPath = (act: ActId, number: string) => `/${act}/forms/${number}/`;
export const schedulePath = (act: ActId) => `/${act}/schedule-1/`;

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

export interface FormPage {
  act: Act;
  form: Form;
  /** 1-based position among the act's forms. */
  index: number;
  prev?: Form;
  next?: Form;
}

export function formPages(): FormPage[] {
  return actList.flatMap((act) =>
    act.forms.map((form, i) => ({ act, form, index: i + 1, prev: act.forms[i - 1], next: act.forms[i + 1] })),
  );
}

/** A form's printed number ("44क"). */
export const formLabel = (form: Form) => form.label ?? form.number;

/** True while any section still holds placeholder text; such builds stay out of search engines. */
export const hasSample = actList.some((act) => [...act.sections.values()].some((s) => s.sample));

/** "41A" → "41क": the number as the Act prints it. */
export function hindiNumber(id: string): string {
  return id.replace(/[A-L]/g, (ch) => LETTERS[ch.charCodeAt(0) - 65]!);
}

/** A section's printed number, whether or not its text is uploaded. */
export const labelOf = (act: ActId, id: string) => acts[act].sections.get(id)?.label ?? hindiNumber(id);
