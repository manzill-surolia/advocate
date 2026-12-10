// Writes extracted/terms/report.txt: every term the Acts define (src/lib/terms.ts), and every link the
// site makes from a word in a section's text to its definition, for review. It loads the same code
// the site's build does (through Vite, as scripts/export_mcp.mjs), so the report is what the site
// shows. The checks rerun it and fail if the committed report differs. Run from the repo root, after
// `npm ci`:
//   node scripts/terms_report.mjs
// It exits 1 on an error: a fallback to an Act not on the site, a skip.csv term no Act defines, a
// phrases.csv row whose target isn't on the site, whose phrase an Act it names already defines, or that
// skip.csv skips on one of its Acts.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = async (path) => (await runnerImport(join(root, path), { root, configFile: false, logLevel: 'warn' })).module;
const t = await load('src/lib/terms.ts');
const d = await load('src/lib/data.ts');
const special = await load('src/lib/special/data.ts');
const l = await load('src/lib/links.ts');

const acts = t.allActs();
const errors = [];
const scopeName = (s) => (s.kind === 'act' ? '' : s.kind === 'chapter' ? ` [अध्याय ${s.chapter} में]` : s.kind === 'part' ? ` [भाग ${s.part} में]` : ' [इसी धारा में]');
const where = (def) => `${def.act} ${def.section}#${def.anchor}${def.phrase ? ' (पद)' : ''}`;

// Every page with law text, linked as its page links it: sections (and the CPC's rules), in order.
const pages = [];
for (const act of acts.values()) {
  const isSpecial = special.isSpecial(act.id);
  for (const n of act.order) {
    const section = act.sections.get(n);
    pages.push({ act: act.id, id: `${act.id} ${n}`, page: { section: n, chapter: section.chapter }, text: section.text_hi, isSpecial, sa: isSpecial ? special.actOf(act.id) : undefined });
  }
  if (!isSpecial) {
    const full = d.actOf(act.id);
    for (const order of full.orders) {
      for (const rule of d.rulesOf(full, order)) pages.push({ act: act.id, id: `${act.id} आदेश ${order.number} नियम ${rule.rule}`, page: { order: order.number, rule: rule.rule }, text: rule.text_hi });
    }
  }
}

const links = new Map(); // "act|term key" → { act, term, def, count, samples }
let total = 0;
let pagesLinked = 0;
const perPage = new Map();
const cites = new Map(); // "from|to" → { count, samples }
const citeSamples = (key, sample) => {
  const row = cites.get(key) ?? { count: 0, samples: [] };
  row.count++;
  if (row.samples.length < 4) row.samples.push(sample);
  cites.set(key, row);
};
let citeTotal = 0;
for (const p of pages) {
  const link = l.pageLinker(p.act, p.page);
  let n = 0;
  for (const text of p.text) {
    const pieces = link(text);
    // The words around each link, for the report.
    const flat = pieces.map((x) => (x.kind === 'note' ? '' : x.text));
    const around = (i, x) => `${p.id}: …${flat.slice(0, i).join('').slice(-34)}[${x.text}]${flat.slice(i + 1).join('').slice(0, 20)}…`;
    pieces.forEach((x, i) => {
      if (x.kind === 'cite' || x.kind === 'act') {
        citeTotal++;
        const rule = x.kind === 'cite' && x.id.startsWith('order-') ? (x.id.includes('/rule-') ? ' (नियम)' : ' (आदेश)') : '';
        citeSamples(`${p.act}|${x.kind === 'act' ? `${x.act} (नाम)` : x.act === p.act ? `(अपनी)${rule}` : `${x.act}${rule}`}`, around(i, x));
        return;
      }
      if (x.kind !== 'term') return;
      n++;
      const key = `${p.act}|${x.def.key}`;
      const row = links.get(key) ?? { act: p.act, term: x.def.term, def: x.def, count: 0, samples: [], forms: new Map() };
      row.count++;
      row.forms.set(x.text, (row.forms.get(x.text) ?? 0) + 1);
      if (row.samples.length < 3) row.samples.push(around(i, x).replace(/^(.*?): …(.*)$/, (_, id, rest) => `${id}: …${rest.slice(-90)}`));
      links.set(key, row);
    });
  }
  total += n;
  if (n) pagesLinked++;
  perPage.set(n, (perPage.get(n) ?? 0) + 1);
}

// Errors.
for (const [act, froms] of t.fallbacks) {
  if (!acts.has(act)) errors.push(`fallback.csv: ${act} is not on the site`);
  for (const from of froms) if (!acts.has(from)) errors.push(`fallback.csv: ${act} → ${from}, which is not on the site`);
}
const definedKeys = new Set([...acts.keys()].flatMap((id) => t.definitionsOf(id).map((def) => def.key)));
for (const key of t.skipped.keys()) if (!definedKeys.has(key)) errors.push(`skip.csv: "${key}" is defined by no Act`);
const phraseOn = new Set();
for (const row of t.phraseRows) {
  const target = t.phraseTarget(row);
  if (typeof target === 'string') errors.push(`phrases.csv: ${row.phrase}: ${target}`);
  if (!row.on.length) errors.push(`phrases.csv: ${row.phrase}: no Acts to link it on`);
  for (const page of row.not) {
    const [act, n] = page.split(/\s+/);
    const rule = /^order-([^/]+)\/rule-(.+)$/.exec(n ?? '');
    const exists = rule ? !special.isSpecial(act) && d.actOf(act).rules.has(`${rule[1]}-${rule[2]}`) : acts.get(act)?.sections.has(n);
    if (!row.on.includes(act) || !exists) errors.push(`phrases.csv: ${row.phrase}: "${page}" in "not" is no page it links on`);
  }
  for (const act of row.on) {
    if (!acts.has(act)) errors.push(`phrases.csv: ${row.phrase}: ${act} is not on the site`);
    if (phraseOn.has(`${t.termKey(row.phrase)}|${act}`)) errors.push(`phrases.csv: ${row.phrase}: ${act} twice`);
    phraseOn.add(`${t.termKey(row.phrase)}|${act}`);
    if (t.isSkipped(t.termKey(row.phrase), act)) errors.push(`phrases.csv: ${row.phrase}: in skip.csv for ${act}, so never linked there`);
    const own = t.definitionsOf(act).find((def) => def.key === t.termKey(row.phrase) && def.scope.kind === 'act');
    if (own) errors.push(`phrases.csv: ${row.phrase}: ${act} defines it itself, at ${where(own)}`);
  }
}

// The report.
const out = [];
const defsAll = [...acts.keys()].flatMap((id) => t.definitionsOf(id));
out.push('# Word and phrase links: definitions and links (written by scripts/terms_report.mjs)');
out.push('');
out.push(`Definitions: ${defsAll.length} in ${new Set(defsAll.map((x) => x.act)).size} Acts (${new Set(defsAll.map((x) => x.key)).size} distinct terms).`);
out.push(`Links: ${total} on ${pagesLinked} of ${pages.length} pages; at most ${t.MAX_LINKS} a page.`);
out.push(`Pages by number of links: ${[...perPage.entries()].sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}: ${v}`).join(', ')}`);
out.push(`Skipped terms (skip.csv): ${t.skipped.size}.`);
out.push(`Phrases (phrases.csv): ${new Set(t.phraseRows.map((row) => t.termKey(row.phrase))).size} in ${t.phraseRows.length} rows; ${[...links.values()].filter((r) => r.def.phrase).reduce((n, r) => n + r.count, 0)} links.`);
out.push('');
if (errors.length) {
  out.push('## Errors');
  for (const e of errors) out.push(`- ${e}`);
  out.push('');
}

out.push('## Links by Act: term → definition (links; forms) — samples');
for (const act of acts.values()) {
  const rows = [...links.values()].filter((r) => r.act === act.id).sort((a, b) => b.count - a.count || a.term.localeCompare(b.term));
  if (!rows.length) continue;
  out.push('');
  out.push(`### ${act.id}: ${rows.reduce((s, r) => s + r.count, 0)} links, ${rows.length} terms; falls back to: ${(t.fallbacks.get(act.id) ?? []).join(', ') || '—'}`);
  for (const r of rows) {
    const forms = [...r.forms.entries()].map(([f, c]) => (f === r.term ? `${c}` : `${f} ${c}`)).join(', ');
    out.push(`- ${r.term} → ${where(r.def)} (${r.count}; ${forms})`);
    for (const s of r.samples) out.push(`    ${s}`);
  }
}

out.push('');
out.push('## Phrases (phrases.csv): phrase [Acts] → target: links by Act');
for (const row of t.phraseRows) {
  const target = t.phraseTarget(row);
  const counts = row.on.map((act) => `${act} ${links.get(`${act}|${t.termKey(row.phrase)}`)?.def.phrase ? links.get(`${act}|${t.termKey(row.phrase)}`).count : 0}`);
  out.push(`- ${[row.phrase, ...row.forms].join(' | ')} [${row.on.join(' ')}] → ${typeof target === 'string' ? '?' : where(target).replace(' (पद)', '')}: ${counts.join(', ')}${row.not.length ? `; not on ${row.not.join(', ')}` : ''}`);
}

out.push('');
out.push('## Definitions by Act: term → section#anchor [scope]');
for (const act of acts.values()) {
  const defs = t.definitionsOf(act.id);
  if (!defs.length) continue;
  out.push('');
  out.push(`### ${act.id}: ${defs.length}`);
  const seen = new Map();
  for (const def of defs) {
    const again = seen.get(def.key);
    out.push(`- ${def.term} → ${def.section}#${def.anchor}${scopeName(def.scope)}${again ? ` (also defined at ${again}; the first applies)` : ''}${t.skipped.has(def.key) ? ' (skipped)' : ''}`);
    if (!again) seen.set(def.key, `${def.section}#${def.anchor}`);
  }
}

// Citations: by citing Act, the Act each links to, with samples.
const citeOut = ['# Citation links: "धारा N" and laws named in the text (written by scripts/terms_report.mjs)', '', `Links: ${citeTotal}.`, ''];
for (const act of acts.values()) {
  const rows = [...cites.entries()].filter(([k]) => k.split('|')[0] === act.id).sort((a, b) => b[1].count - a[1].count);
  if (!rows.length) continue;
  citeOut.push(`### ${act.id}: ${rows.reduce((s, [, r]) => s + r.count, 0)}`);
  for (const [k, r] of rows) {
    citeOut.push(`- → ${k.split('|')[1]}: ${r.count}`);
    for (const x of r.samples) citeOut.push(`    ${x}`);
  }
  citeOut.push('');
}
mkdirSync(join(root, 'extracted/terms'), { recursive: true });
writeFileSync(join(root, 'extracted/terms/citations.txt'), `${citeOut.join('\n')}\n`);
writeFileSync(join(root, 'extracted/terms/report.txt'), `${out.join('\n')}\n`);
console.log(out.slice(0, 6).join('\n'));
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
