/**
 * The start of a page's text for its description (and so a WhatsApp or search preview): cut at the last
 * space within `max` characters, never inside a word or a letter's signs, with "…" only when something
 * was cut (the gap hunt, 2026-12-17: "…कोई सम…", "…दण्डनीय होगा ।…").
 */
export function snippet(text: string, max = 150): string {
  const plain = text.replace(/\s+/g, ' ').trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max + 1);
  const at = cut.lastIndexOf(' ');
  return `${(at > max / 2 ? cut.slice(0, at) : plain.slice(0, max)).replace(/[\s,;:—-]+$/, '')}…`;
}
