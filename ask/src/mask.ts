// Numbers a reader should not send to the assistant: phone numbers, email addresses, Aadhaar and PAN
// numbers, account numbers. The site's script masks a question before it leaves the page
// (src/scripts/assistant.ts imports this file), and the Worker masks it again. Names can't be found
// this way: the panel asks readers not to write them.

/** What a masked number becomes. */
export const MASK = '[हटाया]';

// A digit in either script: readers type Devanagari digits too.
const D = '[0-9०-९]';
const NOT_D = '(?<![0-9०-९])';
const NOT_D_AFTER = '(?![0-9०-९])';

const RULES: RegExp[] = [
  // An email address.
  /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu,
  // An Indian mobile number: 10 digits from 6–9, perhaps after +91 or 0, perhaps split 5+5.
  new RegExp(`(?:\\+?91[\\s-]?|0)?${NOT_D}[6-9६-९]${D}{4}[\\s-]?${D}{5}${NOT_D_AFTER}`, 'gu'),
  // An Aadhaar number written 4 4 4.
  new RegExp(`${NOT_D}${D}{4}[\\s-]${D}{4}[\\s-]${D}{4}${NOT_D_AFTER}`, 'gu'),
  // A PAN.
  /(?<![A-Za-z])[A-Za-z]{5}[0-9]{4}[A-Za-z](?![A-Za-z0-9])/gu,
  // Any other run of nine digits or more: Aadhaar, account and card numbers.
  new RegExp(`${NOT_D}${D}{9,}${NOT_D_AFTER}`, 'gu'),
];

/** The text with every such number replaced by MASK. Section numbers, years and amounts stay. */
export function mask(text: string): string {
  return RULES.reduce((out, rule) => out.replace(rule, MASK), text);
}
