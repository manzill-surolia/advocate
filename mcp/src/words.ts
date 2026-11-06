// How text is cut into words, for the search index (built by scripts/export_mcp.mjs) and for a
// query (src/law.ts): both must cut the same way, so both import this file.

const DIGITS = '०१२३४५६७८९';

/** A nasal with a halant (ङ् ञ् ण् न् म्) before a consonant of its own class. */
const CLASS_NASAL = /ङ्(?=[क-घ])|ञ्(?=[च-झ])|ण्(?=[ट-ढ])|न्(?=[त-ध])|म्(?=[प-भ])/g;

/**
 * A string as the index compares it:
 * - NFC, without ZWNJ/ZWJ (the IPC's text layer joins words with ZWJ);
 * - no nukta, and chandrabindu as anusvara (OCR and the printed copies differ there);
 * - a nasal with a halant before a consonant of its own class as anusvara: the older Acts print
 *   "दण्ड", "सम्बन्ध", "अन्तर्गत" where the new ones and most readers write "दंड", "संबंध",
 *   "अंतर्गत" (न्य, न्न, म्म keep theirs);
 * - Devanagari digits as ASCII, and lower case for the English in queries.
 */
export function normalize(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[‌‍़]/g, '')
    .replace(/ँ/g, 'ं')
    .replace(CLASS_NASAL, 'ं')
    .replace(/[०-९]/g, (d) => String(DIGITS.indexOf(d)))
    .toLowerCase();
}

/** The words of a text: letters with their marks, two characters or more; numbers alone are left
 * out (a section number is found by reference, not as a word). */
export function words(text: string): string[] {
  return normalize(text)
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((w) => [...w].length >= 2 && !/^\d+$/.test(w));
}
