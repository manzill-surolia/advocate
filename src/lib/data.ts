import bnssChapters from '../../content/bnss/chapters.json';
import crpcChapters from '../../content/crpc/chapters.json';
import mappingCsv from '../../content/mapping/bnss-crpc.csv?raw';

export type ActId = 'bnss' | 'crpc';

export interface Section {
  number: string;
  chapter: string;
  title_hi: string;
  text_hi: string[];
  source?: { label: string; url?: string };
  sample?: boolean;
  verified: boolean;
}

export interface Chapter {
  number: string;
  title_hi: string;
  sections: string[];
}

export interface Act {
  id: ActId;
  name_hi: string;
  short_hi: string;
  chapters: Chapter[];
  sections: Map<string, Section>;
}

function loadSections(files: Record<string, unknown>): Map<string, Section> {
  const sections = new Map<string, Section>();
  for (const data of Object.values(files)) {
    const section = data as Section;
    sections.set(section.number, section);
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
    ),
  },
  crpc: {
    id: 'crpc',
    name_hi: 'दंड प्रक्रिया संहिता, 1973',
    short_hi: 'सीआरपीसी',
    chapters: crpcChapters,
    sections: loadSections(
      import.meta.glob('../../content/crpc/sections/*.json', { eager: true, import: 'default' }),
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

export function neighbours(id: ActId, number: string): { prev?: string; next?: string } {
  const order = readingOrder(id);
  const i = order.indexOf(number);
  return { prev: order[i - 1], next: order[i + 1] };
}
