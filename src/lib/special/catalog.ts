/** The home page's filter: what an Act is found by (scripts/catalog.ts matches against it). */
import type { ActInfo } from './data';

/** Every name of an Act, its number and year, and its category, lower-cased. */
export const findText = (info: ActInfo) =>
  [info.name_hi, info.short_hi, ...(info.aka_hi ?? []), info.name_en ?? '', info.act_no_hi, info.category_hi, info.id]
    .join(' ')
    .toLowerCase();
