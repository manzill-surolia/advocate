/**
 * Every Act on the site, the seven codes and the special Acts, in one list for the places that show
 * them all (the left rail's ActsNav, the header's ActStrip, the phone landing's counts): in the
 * switcher's order, the new codes, the old ones, the CPC, then the special Acts by category.
 */
import * as codes from './data';
import * as special from './special/data';

export interface ActEntry {
  id: string;
  /** Its short name: "बीएनएस", "एनडीपीएस अधिनियम". */
  short: string;
  name: string;
  path: string;
  /** Its size: "358 धाराएं", "167 धाराएं · 700 नियम". */
  size: string;
  /** Two lines on what it covers (about_hi). */
  about: string;
  /** The names it is found by besides its full name, which the link shows (scripts/catalog.ts reads both),
   * lower-cased: kept short, as the rail is on every page. */
  find: string;
}

export interface ActGroup {
  label: string;
  items: ActEntry[];
}

const ERA_LABEL = { new: 'नए आपराधिक कानून (2023)', old: 'पुराने कानून', unchanged: 'बदले नहीं' } as const;

// The codes' English names and the abbreviations people type, for the filter.
const CODE_FIND: Record<codes.ActId, string> = {
  bnss: 'bharatiya nagarik suraksha sanhita bnss',
  bns: 'bharatiya nyaya sanhita bns',
  bsa: 'bharatiya sakshya adhiniyam bsa evidence',
  crpc: 'code of criminal procedure crpc',
  ipc: 'indian penal code ipc',
  iea: 'indian evidence act iea evidence',
  cpc: 'code of civil procedure cpc civil',
};

// "नया कानून", "old law": the new codes and the old ones.
const ERA_FIND = { new: 'नया नए नई new naya naye nai', old: 'पुराना पुराने पुरानी old purana purane purani', unchanged: '' } as const;

const number = (n: number) => n.toLocaleString('en-IN');

export const actGroups: ActGroup[] = [
  ...(['new', 'old', 'unchanged'] as const).map((era) => ({
    label: ERA_LABEL[era],
    items: codes.catalog
      .filter((info) => info.era === era && codes.acts[info.id])
      .map((info) => {
        const act = codes.acts[info.id]!;
        return {
          id: info.id,
          short: info.short_hi,
          name: info.name_hi,
          path: codes.overviewPath(info.id),
          size: [`${number(codes.listedCount(act))} धाराएं`, ...(act.rules.size ? [`${number(act.rules.size)} नियम`] : [])].join(' · '),
          about: info.about_hi,
          find: [info.short_hi, CODE_FIND[info.id], ERA_FIND[era]].join(' ').toLowerCase(),
        };
      }),
  })),
  ...special.categories().map((group) => ({
    label: group.label,
    items: group.items
      .filter((info) => special.acts[info.id])
      .map((info) => ({
        id: info.id,
        short: info.short_hi,
        name: info.name_hi,
        path: special.overviewPath(info.id),
        size: `${number(special.listedCount(special.acts[info.id]!))} धाराएं`,
        about: info.about_hi,
        find: [info.short_hi, ...(info.aka_hi ?? []), info.name_en ?? '', info.category_hi, info.id].join(' ').toLowerCase(),
      })),
  })),
].filter((group) => group.items.length > 0);

export const allActs: ActEntry[] = actGroups.flatMap((group) => group.items);

// An Act's description: one or two sentences, shown under its title and in search results' snippets.
for (const act of allActs) {
  if (!act.about || act.about.length > 240) throw new Error(`${act.id}: about_hi is missing or longer than 240 characters`);
}

/** The site's size, as the phone landing and the left rail's head show it. */
export const totals = {
  laws: allActs.length,
  sections:
    codes.actList.reduce((n, act) => n + codes.listedCount(act), 0) + special.actList.reduce((n, act) => n + special.listedCount(act), 0),
  rules: codes.actList.reduce((n, act) => n + act.rules.size, 0),
  forms: codes.actList.reduce((n, act) => n + act.forms.length, 0),
};

export const totalsLine = `${number(totals.laws)} कानून · ${number(totals.sections)} धाराएं · ${number(totals.rules)} नियम · ${number(totals.forms)} प्ररूप`;
