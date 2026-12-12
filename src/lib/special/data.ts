/**
 * The site's data: every Act in acts/<id>.json (the same files the text pipeline reads), and its
 * text in content/<id>/, written by scripts/build_text.py. An Act is on the site once
 * content/<id>/chapters.json exists; adding an Act needs no change here.
 *
 * Ported from manzill-surolia/advocate (src/lib/data.ts), without its catalogue of seven codes and
 * the CPC's Orders, forms and Schedules: port those parts when an Act here needs them
 * (docs/ADDING-AN-ACT.md).
 */

export type ActId = string;

/** acts/<id>.json. */
export interface ActInfo {
  id: ActId;
  /** Its place in lists: the switcher, the home page, the sitemap. */
  order: number;
  name_hi: string;
  /** Its short name, used in page titles: "एमवी एक्ट". */
  short_hi: string;
  /** Other names people search for: "मोटर वाहन अधिनियम". */
  aka_hi?: string[];
  name_en?: string;
  act_no_hi: string;
  /** The date it was enacted, YYYY-MM-DD. */
  enacted: string;
  /** Groups the switcher and the home page: "परिवहन". */
  category_hi: string;
  /** What it covers, in one or two plain sentences: under its title, in search results, in tooltips. */
  about_hi: string;
  /** What the edition does and doesn't include, shown with its text. */
  edition_hi?: string;
  /** What its sections are grouped in, where not chapters ("अध्याय"). */
  unit_hi?: string;
  /** An Act it replaced or was replaced by, if both are on the site and paired (content/mapping/). */
  pair?: ActId;
  /** `schedule_pages`: a Schedule that is a long table, left to the PDF at these pages. */
  source: { pdf: string; url: string | null; label: string; pages: [number, number]; schedule_pages?: [number, number] };
}

export interface Source {
  label: string;
  url?: string;
  pdf_pages?: number[];
}

export interface Section {
  /** Id used in URLs: "185", or "163A" for धारा 163क. */
  number: string;
  /** How the Act prints a lettered number ("163क"); absent when it equals `number`. */
  label?: string;
  chapter: string;
  title_hi: string;
  /** One paragraph per entry. "[^n]" is where footnote n's marker is printed. */
  text_hi: string[];
  /** Amendment footnotes printed under the section, numbered from 1 for each section. */
  footnotes?: string[];
  /** A caution shown above the text. */
  note_hi?: string;
  source?: Source;
  sample?: boolean;
  verified: boolean;
  flags?: string[];
}

export interface Chapter {
  /** Its id: "3"; in an Act printed in Parts, "1-3" (भाग 1, अध्याय 3) or "P3" (भाग 3, with no chapters). */
  number: string;
  /** Its name, where the number alone isn't it: "भाग 1, अध्याय 3". */
  label_hi?: string;
  /** On a Part's first chapter: the Part's heading, "भाग 1 — माध्यस्थम्". */
  part_hi?: string;
  title_hi: string;
  sections: string[];
  /** A chapter repealed whole, printed as one line: what became of its sections. It has none. */
  note_hi?: string;
  /** Sub-headings within a chapter, each above the section it starts at. */
  parts?: { title_hi: string; from: string }[];
}

/** content/<id>/act.json: the lines printed above the first chapter (title, number, date, long title). */
export interface ActFront {
  preamble_hi: string[];
  /** The Schedules printed after the last section, line by line. */
  schedules_hi?: { title_hi: string; text_hi: string[]; pdf_pages?: [number, number] }[];
}

export interface Act extends ActInfo {
  chapters: Chapter[];
  sections: Map<string, Section>;
  front?: ActFront;
}

const LETTERS = 'कखगघङचछजझञटठ';

/** "163क" → "163A": the id used in URLs. */
export const latinId = (number: string) =>
  number.replace(/[कखगघङचछजझञटठ]/g, (ch) => String.fromCharCode(65 + LETTERS.indexOf(ch)));

/** "163A" → "163क": the number as the Act prints it. */
export function hindiNumber(id: string): string {
  return id.replace(/[A-L]/g, (ch) => LETTERS[ch.charCodeAt(0) - 65]!);
}

/**
 * Sections a person has proofread against the PDF: extracted/<act>/verified.csv
 * (section,checked_by,date). scripts/build_text.py reads it too; reading it here as well means a
 * row added on GitHub shows on the next deploy.
 */
function proofread(csv = ''): Set<string> {
  return new Set(
    csv
      .trim()
      .split(/\r?\n/)
      .slice(1)
      .map((line) => latinId(line.split(',')[0]!.trim()))
      .filter(Boolean),
  );
}

// Every Act's files, found by folder. (Vite reads these options only when written out in each call.)
const infoFiles = import.meta.glob<ActInfo>('../../../acts/*.json', { eager: true, import: 'default' });
const chapterFiles = import.meta.glob<Chapter[]>('../../../content/*/chapters.json', { eager: true, import: 'default' });
const sectionFiles = import.meta.glob<Section>('../../../content/*/sections/*.json', { eager: true, import: 'default' });
const frontFiles = import.meta.glob<ActFront>('../../../content/*/act.json', { eager: true, import: 'default' });
const verifiedFiles = import.meta.glob<string>('../../../extracted/*/verified.csv', { eager: true, query: '?raw', import: 'default' });

/** Every Act in acts/, on the site or not, in its `order`. */
export const catalog: ActInfo[] = Object.values(infoFiles).sort((a, b) => a.order - b.order);

export const infoOf = (id: ActId): ActInfo => {
  const info = catalog.find((a) => a.id === id);
  if (!info) throw new Error(`No acts/${id}.json`);
  return info;
};

function loadAct(info: ActInfo): Act | undefined {
  const dir = `../../../content/${info.id}/`;
  const chapters = chapterFiles[`${dir}chapters.json`];
  if (!chapters) return undefined;
  const verified = proofread(verifiedFiles[`../../../extracted/${info.id}/verified.csv`]);
  const sections = new Map<string, Section>();
  for (const [path, section] of Object.entries(sectionFiles)) {
    if (path.startsWith(`${dir}sections/`)) {
      sections.set(section.number, { ...section, verified: section.verified || verified.has(section.number) });
    }
  }
  return { ...info, chapters, sections, front: frontFiles[`${dir}act.json`] };
}

/** The Acts on the site: those whose text is in content/. */
export const acts: Record<ActId, Act> = Object.fromEntries(
  catalog.flatMap((info) => {
    const act = loadAct(info);
    return act ? [[info.id, act]] : [];
  }),
);

/** An Act on the site; for one that may not be, use `acts[id]`. */
export function actOf(id: ActId): Act {
  const act = acts[id];
  if (!act) throw new Error(`${id} is not on the site (no content/${id}/chapters.json)`);
  return act;
}

/** The Acts on the site, in their `order`. */
export const actList: Act[] = catalog.flatMap((info) => acts[info.id] ?? []);

/** Every Act in acts/, grouped by `category_hi`, groups in the order of their first Act. */
export function categories(): { label: string; items: ActInfo[] }[] {
  const groups = new Map<string, ActInfo[]>();
  for (const info of catalog) groups.set(info.category_hi, [...(groups.get(info.category_hi) ?? []), info]);
  return [...groups].map(([label, items]) => ({ label, items }));
}

// Pairs: content/mapping/<new>-<old>.csv pairs one section of one Act with one of another (the
// header names the two Acts, "bnss,crpc"), as on advocate. None yet: the Acts here replaced none
// that is on the site. A blank cell means no counterpart.
type PairRow = Record<ActId, string>;

function pairRows(csv: string): PairRow[] {
  const [head = [], ...rows] = csv
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(',').map((cell) => cell.trim()));
  return rows.map((row) => Object.fromEntries(head.map((id, i) => [id, row[i] ?? ''])));
}

const pairs = Object.values(
  import.meta.glob<string>('../../../content/mapping/*-*.csv', { eager: true, query: '?raw', import: 'default' }),
).flatMap(pairRows);

/** The other Act of an Act's pair, if it has one on the site. */
export const pairOf = (id: ActId): Act | undefined => {
  const pair = infoOf(id).pair;
  return pair ? acts[pair] : undefined;
};

/** A section's counterparts in its Act's pair. */
export const counterparts = (id: ActId, number: string): string[] => {
  const other = infoOf(id).pair;
  if (!other) return [];
  return pairs.filter((row) => row[id] === number && row[other]).map((row) => row[other]!);
};

// Reading order follows chapters.json, skipping sections without text.
export function readingOrder(id: ActId): string[] {
  const act = actOf(id);
  return act.chapters.flatMap((chapter) => chapter.sections).filter((n) => act.sections.has(n));
}

export const sectionPath = (act: ActId, number: string) => `/${act}/${number}/`;
export const overviewPath = (act: ActId) => `/${act}/`;
export const pdfPath = (act: ActId) => `/pdf/${act}.pdf`;

/** What an Act's sections are grouped in: "अध्याय", or another word from acts/<id>.json. */
export const unitOf = (id: ActId) => infoOf(id).unit_hi ?? 'अध्याय';

/** How many chapters an Act has: a group numbered 0 ("प्रारम्भिक") is none, nor is a Part with no chapters. */
export const unitCount = (act: Act) => act.chapters.filter((c) => c.number !== '0' && !c.number.startsWith('P')).length;

/** How many Parts an Act is printed in: 0 for most. */
export const partCount = (act: Act) =>
  act.chapters.filter((c) => c.part_hi || c.number.startsWith('P')).length;

/** "223 धाराएं · 14 अध्याय", "86 धाराएं · 4 भाग · 12 अध्याय", or "13 धाराएं" for an Act with no chapters. */
export const sizeLine = (id: ActId, act: Act) =>
  [
    `${listedCount(act)} धाराएं`,
    ...(partCount(act) ? [`${partCount(act)} भाग`] : []),
    ...(unitCount(act) ? [`${unitCount(act)} ${unitOf(id)}`] : []),
  ].join(' · ');

/** A group's name: "अध्याय 3", "भाग 1, अध्याय 3", or a group numbered 0 by its title alone. */
export const chapterName = (id: ActId, chapter: Chapter) =>
  chapter.number === '0' ? chapter.title_hi : (chapter.label_hi ?? `${unitOf(id)} ${chapter.number}`);

/** A group's heading: "अध्याय 3 — शीर्षक". */
export const chapterHeading = (id: ActId, chapter: Chapter) =>
  chapter.number === '0' ? chapter.title_hi : `${chapterName(id, chapter)} — ${chapter.title_hi}`;

/** Sections listed in chapters.json, with text or not. */
export const listedCount = (act: Act) => act.chapters.reduce((n, c) => n + c.sections.length, 0);

export function chapterOf(act: ActId, number: string): Chapter | undefined {
  return actOf(act).chapters.find((c) => c.sections.includes(number));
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

/** The rail's search box: "223 धाराओं में खोजें…". */
export const filterPlaceholder = (act: Act) => `${listedCount(act)} धाराओं में खोजें…`;

/** True while any section still holds placeholder text; such builds stay out of search engines. */
export const hasSample = actList.some((act) => [...act.sections.values()].some((s) => s.sample));

/** A section's printed number, whether or not its text is on the site. */
export const labelOf = (act: ActId, id: string) => acts[act]?.sections.get(id)?.label ?? hindiNumber(id);

/** An Act's name with the other names people search for: "मोटर यान अधिनियम, 1988 (मोटर वाहन अधिनियम)". */
export const fullName = (info: ActInfo) => (info.aka_hi?.length ? `${info.name_hi} (${info.aka_hi.join(', ')})` : info.name_hi);

/** True for a special Act (acts/<id>.json), false for the seven codes (src/lib/data.ts). */
export const isSpecial = (id: string): boolean => catalog.some((info) => info.id === id);
