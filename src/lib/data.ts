import changesCsv from '../../content/mapping/changes.csv?raw';
import formsCsv from '../../content/mapping/forms.csv?raw';
import highlightsCsv from '../../content/mapping/highlights.csv?raw';

/**
 * Every Act the site covers or will cover, in the order the Act switcher lists them: the new laws,
 * then the old ones, each paired with the law it replaced, then the laws the 2023 codes left
 * unchanged, which have no pair. An Act is on the site ("live") once its text is in content/<id>/;
 * until then the switcher shows it greyed. `savings` is the new law's repeal and savings section,
 * which keeps some matters under the old law, and `savings_hi` says which, in a line for the old
 * law's pages.
 */
const CATALOG = [
  { id: 'bnss', name_hi: 'भारतीय नागरिक सुरक्षा संहिता, 2023', short_hi: 'बीएनएसएस', about_hi: "गिरफ्तारी, FIR, पुलिस अन्वेषण (जांच), ज़मानत, आरोप पत्र, विचारण और अपील की पूरी प्रक्रिया का कानून। 1 जुलाई 2024 से इसने दंड प्रक्रिया संहिता, 1973 की जगह ली।", era: 'new', pair: 'crpc' },
  { id: 'bns', name_hi: 'भारतीय न्याय संहिता, 2023', short_hi: 'बीएनएस', about_hi: "अपराधों और उनकी सज़ा का मुख्य कानून: हत्या, चोरी, बलात्संग, छल (धोखाधड़ी), दहेज मृत्यु आदि। 1 जुलाई 2024 से इसने भारतीय दंड संहिता, 1860 की जगह ली।", era: 'new', pair: 'ipc' },
  {
    id: 'bsa', name_hi: 'भारतीय साक्ष्य अधिनियम, 2023', short_hi: 'बीएसए', about_hi: "अदालत में कौन-सा साक्ष्य माना जाएगा और तथ्य कैसे साबित होंगे: दस्तावेज़, इलेक्ट्रॉनिक अभिलेख, गवाह और स्वीकृति। 1 जुलाई 2024 से इसने भारतीय साक्ष्य अधिनियम, 1872 की जगह ली।", era: 'new', pair: 'iea',
    forms_hi: { schedule: 'अनुसूची', form: 'प्रमाणपत्र' },
  },
  {
    id: 'crpc', name_hi: 'दंड प्रक्रिया संहिता, 1973', short_hi: 'सीआरपीसी', about_hi: "गिरफ्तारी, FIR, पुलिस अन्वेषण (जांच), ज़मानत, विचारण और अपील की पुरानी प्रक्रिया संहिता। 1 जुलाई 2024 से बीएनएसएस ने इसकी जगह ली; उस दिन लंबित मामले अब भी इसी के अनुसार चलते हैं।", era: 'old', pair: 'bnss', savings: '531',
    savings_hi: '1 जुलाई 2024 से ठीक पहले लंबित अपील, आवेदन, विचारण, जांच या अन्वेषण इसी पुरानी संहिता के अनुसार निपटाए जाते हैं',
  },
  {
    id: 'ipc', name_hi: 'भारतीय दंड संहिता, 1860', short_hi: 'आईपीसी', about_hi: "30 जून 2024 तक अपराध और सज़ा का मुख्य कानून (1862 से लागू)। 1 जुलाई 2024 से बीएनएस ने इसकी जगह ली; उससे पहले किए गए अपराधों पर अब भी यही लागू होती है।", era: 'old', pair: 'bns', savings: '358',
    savings_hi: '1 जुलाई 2024 से पहले किए गए अपराधों का दंड, और उनका अन्वेषण या कार्यवाही, इसी पुरानी संहिता के अनुसार होते हैं, मानो इसका निरसन नहीं हुआ',
  },
  {
    id: 'iea', name_hi: 'भारतीय साक्ष्य अधिनियम, 1872', short_hi: 'आईईए', about_hi: "1872 से 30 जून 2024 तक साक्ष्य का कानून: कौन-सा तथ्य कैसे साबित हो, गवाहों की परीक्षा और दस्तावेज़। 1 जुलाई 2024 से बीएसए ने इसकी जगह ली।", era: 'old', pair: 'bsa', savings: '170',
    savings_hi: '1 जुलाई 2024 से ठीक पहले लंबित आवेदन, विचारण, जांच, अन्वेषण, कार्यवाही या अपील इसी पुराने अधिनियम के अनुसार निपटाए जाते हैं',
  },
  {
    id: 'cpc', name_hi: 'सिविल प्रक्रिया संहिता, 1908', short_hi: 'सीपीसी', about_hi: "दीवानी (सिविल) मुकदमों की पूरी प्रक्रिया: वाद दायर करना, समन, लिखित कथन, व्यादेश, डिक्री, निष्पादन, अपील और पुनर्विलोकन। 2023 के नए कानूनों ने इसे नहीं बदला।", era: 'unchanged', unit_hi: 'भाग',
    unchanged_hi: '2023 के नए आपराधिक कानूनों ने इसे नहीं बदला। यह 1 जनवरी 1909 से लागू है, समय-समय पर हुए संशोधनों के साथ।',
  },
] as const;

export type ActId = (typeof CATALOG)[number]['id'];

export interface ActInfo {
  id: ActId;
  name_hi: string;
  short_hi: string;
  /** What it covers, in one or two plain sentences: under its title, in search results, in tooltips. */
  about_hi: string;
  era: 'new' | 'old' | 'unchanged';
  /** The Act this one replaced, or was replaced by; none for an Act the 2023 codes left unchanged. */
  pair?: ActId;
  /** An old law's section in its new law that keeps some matters under it, and which matters. */
  savings?: string;
  savings_hi?: string;
  /** Where its Schedule of forms is not the Second Schedule of numbered "प्ररूप": the BSA's
   * "अनुसूची" is one form, a "प्रमाणपत्र". */
  forms_hi?: { schedule: string; form: string };
  /** What its sections are grouped in, where not chapters ("अध्याय"): the CPC's Parts, "भाग". */
  unit_hi?: string;
  /** An unchanged Act's line for its card ("यह कानून बदला नहीं है"). */
  unchanged_hi?: string;
}

export const catalog: readonly ActInfo[] = CATALOG;

export const infoOf = (id: ActId): ActInfo => catalog.find((info) => info.id === id)!;

/** The other Act of an Act's pair, live or not; undefined for an Act with no pair (the CPC). */
export const pairOf = (id: ActId): ActInfo | undefined => {
  const pair = infoOf(id).pair;
  return pair && infoOf(pair);
};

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

/** A form of the Second Schedule ("प्ररूप सं० 2"), or a Schedule that is one form (the BSA's certificate),
 * or a form in an Appendix of the CPC's First Schedule ("परिशिष्ट ख, संख्यांक 4क"). */
export interface Form {
  /** Id used in URLs and the pairing: "2", or "44A" for the CrPC's form 44क; in the CPC the
   * Appendix's letter and the number, "B-4A", in Appendix क its division's too, "A3-12" (वादपत्र 12),
   * and "A1", "A2", "A4" for the divisions' own pages. */
  number: string;
  label?: string;
  title_hi: string;
  /** The sections it is made under, from "(धारा 63 देखिए)" or the CPC's "(धारा 34)". */
  sections: string[];
  /** One paragraph per entry. Tabs set a line out as printed: "\tX" at the right, "\tX\t" in the
   * centre, "A\tB" at the left and the right (a seal and a signature). "……" is a blank to fill in.
   * "{{table:N}}" stands where `tables[N]` is printed. */
  text_hi: string[];
  footnotes?: string[];
  /** The CPC's: its Appendix ("B"), the rules it is made under ("5-1", Order and rule ids), and the
   * provision as printed under its title ("(आदेश 5 के नियम 1 और 5)"). */
  appendix?: string;
  rules?: string[];
  provision_hi?: string;
  tables?: FormTable[];
  source?: Source;
  verified: boolean;
  flags?: string[];
}

/** A table printed in a CPC form, cell by cell as ruled: a cell spans `c` columns and `r` rows; "\n"
 * breaks a line in a cell as printed, and "\t" sets its words apart ("डिक्री में अधिनिर्णीत\t47 10 4"). */
export interface FormTable {
  rows: { t: string; c?: number; r?: number }[][];
}

/** An Appendix of the CPC's First Schedule ("परिशिष्ट ख — आदेशिका"): its forms in printed order. */
export interface Appendix {
  /** "B": the Latin letter used in URLs; `label` is the printed one, "ख". */
  number: string;
  label: string;
  title_hi: string;
  /** Appendix क's four divisions: "(3) वादपत्र". */
  divisions: { number: string; title_hi: string }[];
  forms: string[];
  source?: Source;
}

/** The उपाबंध printed at the end of the CPC: a section of the Act that amended it, in the section shape. */
export interface Annex {
  title_hi: string;
  /** The lines printed above its text: the Act's name and number, its chapter. */
  heading_hi: string[];
  text_hi: string[];
  footnotes?: string[];
  source?: Source;
  verified: boolean;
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

/** A rule of the CPC's First Schedule ("आदेश 21 नियम 11क"): a section's text, with its Order. */
export interface Rule extends Omit<Section, 'chapter'> {
  /** "21-11A": the Order's id and the rule's, as in its file name. */
  number: string;
  order: string;
  /** The rule's id within its Order, used in its URL: "11A". */
  rule: string;
}

/** An Order of the CPC's First Schedule: its title, its rules, and anything printed for the Order itself. */
export interface Order {
  /** Id used in URLs: "21", or "13A" for आदेश 13क. */
  number: string;
  label?: string;
  title_hi: string;
  /** A caution shown above its rules, e.g. an Order printed as the business-court Act changed it. */
  note_hi?: string;
  /** Text printed for the Order itself: Order 15's row of asterisks. */
  text_hi?: string[];
  footnotes?: string[];
  /** Its rules' ids within the Order, in printed order: "1", "1A". */
  rules: string[];
  /** Sub-headings, each above the rule it starts at. */
  parts?: { title_hi: string; from: string | null }[];
  /** Rule titles from the edition's own list, where the text doesn't print the Order's ordinary rules. */
  listed_hi?: string[];
  source?: Source;
}

export interface Chapter {
  number: string;
  title_hi: string;
  sections: string[];
  /** Lettered sub-parts of a chapter ("क—समन"), each starting at a section. */
  parts?: { title_hi: string; from: string }[];
}

export interface Act extends ActInfo {
  chapters: Chapter[];
  sections: Map<string, Section>;
  /** The First Schedule: the classification of offences (BNSS, CrPC). */
  schedule?: Schedule;
  /** The Second Schedule's forms, in order, or the CPC's Appendices' forms; none for an Act without forms. */
  forms: Form[];
  /** The CPC's Appendices, and the उपाबंध printed after them. */
  appendices: Appendix[];
  annex?: Annex;
  /** The CPC's First Schedule: its Orders in printed order, and their rules by id ("21-11A"). */
  orders: Order[];
  rules: Map<string, Rule>;
}

function byNumber<T extends { number: string }>(files: Record<string, T>, order: string[]): T[] {
  const found = new Map(Object.values(files).map((data) => [data.number, data]));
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

function loadSections(files: Record<string, Section>, verified: Set<string>): Map<string, Section> {
  const sections = new Map<string, Section>();
  for (const section of Object.values(files)) {
    sections.set(section.number, { ...section, verified: section.verified || verified.has(section.number) });
  }
  return sections;
}

// Every Act's files, found by folder: content/<act>/… and extracted/<act>/verified.csv. (Vite reads
// these options only when they are written out in each call.)
const chapterFiles = import.meta.glob<Chapter[]>('../../content/*/chapters.json', { eager: true, import: 'default' });
const sectionFiles = import.meta.glob<Section>('../../content/*/sections/*.json', { eager: true, import: 'default' });
const schedule1Files = import.meta.glob<Omit<Schedule, 'pages'> & { pages: string[] }>('../../content/*/schedule-1.json', {
  eager: true,
  import: 'default',
});
const schedulePageFiles = import.meta.glob<SchedulePage>('../../content/*/schedule/*.json', { eager: true, import: 'default' });
const schedule2Files = import.meta.glob<{ forms: string[] }>('../../content/*/schedule-2.json', { eager: true, import: 'default' });
const formFiles = import.meta.glob<Form>('../../content/*/forms/*.json', { eager: true, import: 'default' });
const orderFiles = import.meta.glob<Order[]>('../../content/*/orders.json', { eager: true, import: 'default' });
const ruleFiles = import.meta.glob<Rule>('../../content/*/rules/*.json', { eager: true, import: 'default' });
const appendixFiles = import.meta.glob<Appendix[]>('../../content/*/appendices.json', { eager: true, import: 'default' });
const annexFiles = import.meta.glob<Annex>('../../content/*/annex.json', { eager: true, import: 'default' });
const verifiedFiles = import.meta.glob<string>('../../extracted/*/verified.csv', { eager: true, query: '?raw', import: 'default' });

// A source link whose site has moved: India Code's old addresses (indiacode.nic.in, the IPC's and the
// CPC's) now redirect to its new home page, dropping the path, and the new site lists only the state
// amendments of these two codes, with no file (the gap hunt, 2026-12-17). The pages show no "स्रोत ↗"
// for them until a working address is known, as for the IEA; content/ keeps where the PDFs came from.
const DEAD_SOURCE = /^https?:\/\/(www\.)?indiacode\.nic\.in\//;
for (const files of [sectionFiles, schedulePageFiles, formFiles, ruleFiles, annexFiles, orderFiles, appendixFiles] as Record<string, unknown>[]) {
  for (const file of Object.values(files)) {
    for (const record of (Array.isArray(file) ? file : [file]) as { source?: { url?: string } }[]) {
      if (record?.source?.url && DEAD_SOURCE.test(record.source.url)) delete record.source.url;
    }
  }
}

/** The files under `dir` ("../../content/bnss/sections/"). */
const within = <T>(files: Record<string, T>, dir: string): Record<string, T> =>
  Object.fromEntries(Object.entries(files).filter(([path]) => path.startsWith(dir)));

function loadAct(info: ActInfo): Act | undefined {
  const dir = `../../content/${info.id}/`;
  const chapters = chapterFiles[`${dir}chapters.json`];
  if (!chapters) return undefined;
  const schedule1 = schedule1Files[`${dir}schedule-1.json`];
  const schedule2 = schedule2Files[`${dir}schedule-2.json`];
  const appendices = appendixFiles[`${dir}appendices.json`] ?? [];
  return {
    ...info,
    chapters,
    sections: loadSections(within(sectionFiles, `${dir}sections/`), proofread(verifiedFiles[`../../extracted/${info.id}/verified.csv`])),
    schedule: schedule1 && { ...schedule1, pages: byNumber(within(schedulePageFiles, `${dir}schedule/`), schedule1.pages) },
    forms: byNumber(within(formFiles, `${dir}forms/`), schedule2?.forms ?? appendices.flatMap((appendix) => appendix.forms)),
    appendices,
    annex: annexFiles[`${dir}annex.json`],
    orders: orderFiles[`${dir}orders.json`] ?? [],
    rules: new Map(Object.values(within(ruleFiles, `${dir}rules/`)).map((rule) => [rule.number, rule])),
  };
}

/** The Acts on the site: those whose text is in content/. */
export const acts: Partial<Record<ActId, Act>> = Object.fromEntries(
  catalog.flatMap((info) => {
    const act = loadAct(info);
    return act ? [[info.id, act]] : [];
  }),
);

/** An Act on the site; for one that isn't, use `acts[id]`, which may be undefined. */
export function actOf(id: ActId): Act {
  const act = acts[id];
  if (!act) throw new Error(`${id} is not on the site (no content/${id}/chapters.json)`);
  return act;
}

// content/mapping/<new>-<old>.csv pairs one section of the new law with one of the old (the header
// names the two Acts: "bnss,crpc"). A section that maps to several sections appears on several
// rows; a blank cell means the section has no counterpart in the other code. forms.csv pairs the
// BNSS and CrPC forms the same way (scripts/pair_forms.py).
type PairRow = Partial<Record<ActId, string>>;

function pairRows(csv: string): PairRow[] {
  const [head = [], ...rows] = csv
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(',').map((cell) => cell.trim()));
  return rows.map((row) => Object.fromEntries(head.map((id, i) => [id, row[i] ?? ''])));
}

const pairTables = Object.values(
  import.meta.glob<string>('../../content/mapping/*-*.csv', { eager: true, query: '?raw', import: 'default' }),
).map(pairRows);
const pairs = pairTables.flat();
const formPairs = pairRows(formsCsv);

/** True once the Act's sections are paired with its pair's (a mapping file names it). */
export const isPaired = (id: ActId): boolean => pairTables.some((rows) => rows.some((row) => id in row));

const matches = (rows: PairRow[], id: ActId, number: string): string[] => {
  const other = infoOf(id).pair;
  if (!other) return [];
  return rows.filter((row) => row[id] === number && row[other]).map((row) => row[other]!);
};

export const counterparts = (id: ActId, number: string): string[] => matches(pairs, id, number);

export const formCounterparts = (id: ActId, number: string): string[] => matches(formPairs, id, number);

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

// content/mapping/changes.csv: what changed, in a line or two, for each section of a new Act (BNSS,
// BNS, BSA) from its old counterparts, and for each old section the new Act dropped, why. Written by
// comparing the two texts (scripts/diff_pair.py); nobody has checked them yet (see /about/#changes).
const changes = new Map(
  csvRows(changesCsv)
    .slice(1)
    .map(([act = '', section = '', text = '']) => [`${act}/${section}`, text]),
);

/**
 * What changed: a new section's line, or a dropped old section's. An old section that has a new
 * counterpart has no line of its own: use the counterpart's.
 */
export const changeOf = (id: ActId, number: string): string | undefined => changes.get(`${id}/${number}`) || undefined;

/** One of the major changes shown on `/` ("बड़े बदलाव", components/Highlights.astro). */
export interface Highlight {
  act: ActId;
  section: Section;
  /** The old Act's sections it replaced; none for a new section. */
  old: { act: ActId; section: Section }[];
  headline: string;
}

/**
 * content/mapping/highlights.csv: ten major changes of each new code (BNSS, BNS, BSA; the user's ask,
 * 2026-12-16), a short headline each, our own words drawn from that section's line in changes.csv. A row
 * whose section, old counterpart or change line isn't on the site fails the build.
 */
export function highlights(): { act: Act; rows: Highlight[] }[] {
  const rows = csvRows(highlightsCsv).slice(1);
  const order: ActId[] = [];
  const byAct = new Map<ActId, Highlight[]>();
  for (const [id = '', number = '', headline = ''] of rows) {
    const act = acts[id as ActId];
    const section = act?.sections.get(number);
    const pair = act && pairOf(act.id);
    if (!act || !section || !pair || !headline || !changeOf(act.id, number))
      throw new Error(`highlights.csv: ${id} ${number} is not a paired section with a change line`);
    const old = counterparts(act.id, number).map((n) => {
      const s = acts[pair.id]?.sections.get(n);
      if (!s) throw new Error(`highlights.csv: ${id} ${number}'s pair ${pair.id} ${n} is not on the site`);
      return { act: pair.id, section: s };
    });
    if (!byAct.has(act.id)) (order.push(act.id), byAct.set(act.id, []));
    byAct.get(act.id)!.push({ act: act.id, section, old, headline });
  }
  return order.map((id) => ({ act: actOf(id), rows: byAct.get(id)! }));
}

/** The forms made under a section ("(धारा 63 देखिए)"). */
export function formsCiting(id: ActId, section: string): Form[] {
  return acts[id]?.forms.filter((form) => form.sections.includes(section)) ?? [];
}

/** The CPC's forms made under a rule ("21-11"). None on a rule of an Order printed in another version
 * than the one its forms were made for (Order 11): those forms are listed on the Order's page. */
export function formsUnder(id: ActId, rule: string): Form[] {
  const act = acts[id];
  if (!act || act.orders.find((o) => o.number === rule.split('-')[0])?.listed_hi) return [];
  return act.forms.filter((form) => form.rules?.includes(rule));
}

/** The CPC's forms made under any rule of an Order. */
export const formsOfOrder = (act: Act, order: Order): Form[] =>
  act.forms.filter((form) => form.rules?.some((rule) => rule.split('-')[0] === order.number));

export const formOf = (id: ActId, number: string) => acts[id]?.forms.find((form) => form.number === number);

// Reading order follows chapters.json, skipping sections not yet uploaded.
export function readingOrder(id: ActId): string[] {
  const act = actOf(id);
  return act.chapters.flatMap((chapter) => chapter.sections).filter((n) => act.sections.has(n));
}

/** The Acts on the site, in the catalogue's order: the new laws first. */
export const actList: Act[] = catalog.flatMap((info) => acts[info.id] ?? []);

export const sectionPath = (act: ActId, number: string) => `/${act}/${number}/`;
export const formPath = (act: ActId, number: string) => `/${act}/forms/${number}/`;
export const schedulePath = (act: ActId) => `/${act}/schedule-1/`;

/** An act's overview (its home page), /<id>/ for every Act. */
// `/` is the site's own front page (src/pages/index.astro), since PR U; until then it was the BNSS's.
export const overviewPath = (act: ActId) => `/${act}/`;

/** What an Act's sections are grouped in: "अध्याय", or the CPC's "भाग". */
export const unitOf = (id: ActId) => infoOf(id).unit_hi ?? 'अध्याय';

/** How many chapters (or Parts) an Act has: a group numbered 0 ("प्रारम्भिक") is none. */
export const unitCount = (act: Act) => act.chapters.filter((c) => c.number !== '0').length;

/** A group's name: "अध्याय 3", "भाग 2", or a group numbered 0 by its title alone (the CPC's "प्रारम्भिक"). */
export const chapterName = (id: ActId, chapter: Chapter) =>
  chapter.number === '0' ? chapter.title_hi : `${unitOf(id)} ${chapter.number}`;

/** A group's heading: "अध्याय 3 — शीर्षक", or "प्रारम्भिक". */
export const chapterHeading = (id: ActId, chapter: Chapter) =>
  chapter.number === '0' ? chapter.title_hi : `${unitOf(id)} ${chapter.number} — ${chapter.title_hi}`;

/** Sections listed in chapters.json, uploaded or not. */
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

const formsNames = (id: ActId) => infoOf(id).forms_hi ?? { schedule: 'द्वितीय अनुसूची', form: 'प्ररूप' };

/** The Schedule an Act's forms are in: "द्वितीय अनुसूची", or the BSA's "अनुसूची". */
export const formsSchedule = (id: ActId) => formsNames(id).schedule;

/** The heading over an Act's forms: "द्वितीय अनुसूची — प्ररूप", or "अनुसूची — प्रमाणपत्र". */
export const formsHeading = (id: ActId) => `${formsNames(id).schedule} — ${formsNames(id).form}`;

/** A form's name in lists and chips: "प्ररूप 44क", or the Schedule's name where it is one form, or a
 * CPC form's within its Appendix ("संख्यांक 4क"). */
export const formSerial = (id: ActId, form: Form) =>
  form.appendix ? appendixSerial(form) : infoOf(id).forms_hi ? formsSchedule(id) : `प्ररूप ${formLabel(form)}`;

export const appendixPath = (act: ActId, appendix: string) => `/${act}/appendix-${appendix}/`;
export const annexPath = (act: ActId) => `/${act}/annex/`;

/** "परिशिष्ट ख". */
export const appendixName = (appendix: Appendix) => `परिशिष्ट ${appendix.label}`;

/** The Appendix a CPC form is in. */
export const appendixOf = (act: Act, form: Form) => act.appendices.find((a) => a.number === form.appendix);

/** A CPC form's division of Appendix क, from its id: "3" for "A3-12", "1" for "A1". */
const divisionOf = (form: Form) => /^A(\d)/.exec(form.number)?.[1];

/** Appendix क's divisions name their forms: "वादपत्र 12", "लिखित कथन 3". */
const DIVISION_FORMS: Record<string, string> = { '3': 'वादपत्र', '4': 'लिखित कथन' };

/** A CPC form's name within its Appendix, for the rail and chips: "संख्यांक 4क", "वादपत्र 12",
 * or a division's own page, "(1)". */
export function appendixSerial(form: Form): string {
  const division = divisionOf(form);
  if (!form.label) return `(${division})`;
  return division ? `${DIVISION_FORMS[division]} ${form.label}` : `संख्यांक ${form.label}`;
}

/** A CPC form's full name: "परिशिष्ट ख, संख्यांक 4क", "परिशिष्ट क, वादपत्र संख्यांक 12", "परिशिष्ट क (1)". */
export function appendixFormName(act: Act, form: Form): string {
  const appendix = appendixOf(act, form);
  const name = appendix ? appendixName(appendix) : 'परिशिष्ट';
  const division = divisionOf(form);
  if (!form.label) return `${name} (${division})`;
  return `${name}, ${division ? `${DIVISION_FORMS[division]} संख्यांक` : 'संख्यांक'} ${form.label}`;
}

/** A CPC form in a short list: "ख 4क", "क वादपत्र 12". */
export const appendixFormShort = (act: Act, form: Form) => `${appendixOf(act, form)?.label ?? ''} ${appendixSerial(form)}`;

/** A section the CPC prints in one entry with others ("68–72. …निरसित"): the entry's id ("68" for 72). */
export function sectionEntry(id: ActId, number: string): string | undefined {
  const act = acts[id];
  if (!act) return undefined;
  if (act.sections.has(number)) return number;
  const n = Number(number);
  for (const section of act.sections.values()) {
    const run = /^(\d+)–(\d+)$/.exec(section.label ?? '');
    if (run && Number(run[1]) <= n && n <= Number(run[2])) return section.number;
  }
  return undefined;
}

export const orderPath = (act: ActId, order: string) => `/${act}/order-${order}/`;
export const rulePath = (act: ActId, order: string, rule: string) => `/${act}/order-${order}/rule-${rule}/`;

/** "आदेश 13क". */
export const orderName = (order: Order) => `आदेश ${order.label ?? order.number}`;

/** A rule's printed number ("11क") and its name in a list ("नियम 11क"), or in full ("आदेश 21 नियम 11क"). */
export const ruleLabel = (rule: Rule) => rule.label ?? rule.rule;
export const ruleSerial = (rule: Rule) => `नियम ${ruleLabel(rule)}`;
export const ruleName = (act: Act, rule: Rule) => {
  const order = act.orders.find((o) => o.number === rule.order);
  return `${order ? orderName(order) : `आदेश ${rule.order}`} ${ruleSerial(rule)}`;
};

/** An Order's rules, in printed order. */
export const rulesOf = (act: Act, order: Order): Rule[] =>
  order.rules.flatMap((id) => act.rules.get(`${order.number}-${id}`) ?? []);

export interface OrderPage {
  act: Act;
  order: Order;
  /** 1-based position among the act's Orders. */
  index: number;
}

export function orderPages(): OrderPage[] {
  return actList.flatMap((act) => act.orders.map((order, i) => ({ act, order, index: i + 1 })));
}

/** Where a CPC form's rule ("21-11") is read: its page, or its Order's where the Order is printed in
 * another version and lists its ordinary rules by title (Order 11). */
export function ruleTarget(act: Act, rule: string): { href: string; name: string; listed: boolean } | undefined {
  const [orderId = '', ruleId = ''] = rule.split('-');
  const order = act.orders.find((o) => o.number === orderId);
  if (!order) return undefined;
  const name = `${orderName(order)} नियम ${hindiNumber(ruleId)}`;
  if (order.listed_hi) return { href: orderPath(act.id, order.number), name, listed: true };
  return act.rules.has(rule) ? { href: rulePath(act.id, order.number, ruleId), name, listed: false } : undefined;
}

export interface AppendixPage {
  act: Act;
  appendix: Appendix;
  forms: Form[];
  /** 1-based position among the act's Appendices. */
  index: number;
}

export function appendixPages(): AppendixPage[] {
  return actList.flatMap((act) =>
    act.appendices.map((appendix, i) => ({
      act,
      appendix,
      forms: appendix.forms.flatMap((n) => act.forms.find((f) => f.number === n) ?? []),
      index: i + 1,
    })),
  );
}

export interface RulePage {
  act: Act;
  order: Order;
  rule: Rule;
  /** 1-based position among the Order's rules. */
  index: number;
  /** The rules before and after it, running on across Orders. */
  prev?: Rule;
  next?: Rule;
}

export function rulePages(): RulePage[] {
  return actList.flatMap((act) => {
    const all = act.orders.flatMap((order) => rulesOf(act, order).map((rule, i) => ({ order, rule, index: i + 1 })));
    return all.map(({ order, rule, index }, k) => ({ act, order, rule, index, prev: all[k - 1]?.rule, next: all[k + 1]?.rule }));
  });
}

/** True while any section still holds placeholder text; such builds stay out of search engines. */
export const hasSample = actList.some((act) => [...act.sections.values()].some((s) => s.sample));

/** "41A" → "41क": the number as the Act prints it. */
export function hindiNumber(id: string): string {
  return id.replace(/[A-L]/g, (ch) => LETTERS[ch.charCodeAt(0) - 65]!);
}

/** A section's printed number, whether or not its text is uploaded. */
export const labelOf = (act: ActId, id: string) => acts[act]?.sections.get(id)?.label ?? hindiNumber(id);
