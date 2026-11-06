// Writes build/mcp/data.txt, the data the MCP connector (mcp/) serves: every page with text
// (sections, the CPC's Orders, rules, forms, Appendices and उपाबंध, the First Schedule's pages), its
// counterparts and change line, and a word index for search. It loads src/lib/data.ts through Vite,
// as the site's build does, so the connector shows what the site shows. Run from the repo root,
// after `npm ci`:
//   node scripts/export_mcp.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = async (path) => (await runnerImport(join(root, path), { root, configFile: false, logLevel: 'warn' })).module;
const d = await load('src/lib/data.ts');
const { OFFICIAL_SOURCES } = await load('src/lib/site.mjs');
const { words } = await load('mcp/src/words.ts');

/** The address the site is served at (astro.config.mjs). */
const SITE = 'https://advocate.manzill.com';

const items = [];
const add = (item) => items.push(Object.fromEntries(Object.entries(item).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length))));
const pdfPage = (source) => source?.pdf_pages?.[0];

for (const act of d.actList) {
  const info = d.infoOf(act.id);
  const other = d.pairOf(act.id);
  const isNew = info.era === 'new';

  // Sections, in reading order. A counterpart's change line is its own (Counterpart.astro): a new
  // section's line covers all its old ones, and an old section with no counterpart has a line saying why.
  for (const page of d.sectionPages().filter((p) => p.act.id === act.id)) {
    const { section, chapter } = page;
    const pair = other ? d.counterparts(act.id, section.number) : [];
    const own = !other || (!isNew && pair.length) ? undefined : d.changeOf(act.id, section.number);
    const run = /^(\d+)–(\d+)$/.exec(section.label ?? '');
    add({
      id: `${act.id}/${section.number}`,
      kind: 'section',
      act: act.id,
      number: section.number,
      name: `धारा ${d.labelOf(act.id, section.number)}`,
      title: section.title_hi,
      group: d.chapterHeading(act.id, chapter),
      text: section.text_hi,
      tables: section.tables,
      footnotes: section.footnotes,
      note: section.note_hi,
      verified: section.verified,
      pdf: pdfPage(section.source),
      url: d.sectionPath(act.id, section.number),
      pair: pair.map((n) => `${other.id}/${n}`),
      change: own,
      forms: d.formsCiting(act.id, section.number).map((f) => `${act.id}/forms/${f.number}`),
      range: run ? [Number(run[1]), Number(run[2])] : undefined,
    });
  }

  // The CPC's Orders, and their rules.
  for (const order of act.orders) {
    const rules = d.rulesOf(act, order);
    add({
      id: `${act.id}/order-${order.number}`,
      kind: 'order',
      act: act.id,
      number: order.number,
      name: d.orderName(order),
      title: order.title_hi,
      group: 'प्रथम अनुसूची',
      text: [
        ...(order.text_hi ?? []),
        ...(order.listed_hi ?? []).map((t) => `सूची में: ${t}`),
      ],
      footnotes: order.footnotes,
      note: order.note_hi,
      url: d.orderPath(act.id, order.number),
      rules: rules.map((r) => `${act.id}/order-${order.number}/rule-${r.rule}`),
      forms: d.formsOfOrder(act, order).map((f) => `${act.id}/forms/${f.number}`),
      pdf: pdfPage(order.source),
    });
    for (const rule of rules) {
      add({
        id: `${act.id}/order-${order.number}/rule-${rule.rule}`,
        kind: 'rule',
        act: act.id,
        number: rule.number,
        name: d.ruleName(act, rule),
        title: rule.title_hi,
        group: `${d.orderName(order)} — ${order.title_hi}`,
        text: rule.text_hi,
        tables: rule.tables,
        footnotes: rule.footnotes,
        note: rule.note_hi ?? order.note_hi,
        verified: rule.verified,
        pdf: pdfPage(rule.source),
        url: d.rulePath(act.id, order.number, rule.rule),
        forms: d.formsUnder(act.id, rule.number).map((f) => `${act.id}/forms/${f.number}`),
      });
    }
  }

  // Forms: the Second Schedule's, the BSA's certificate, the CPC's Appendices'.
  for (const form of act.forms) {
    const appendix = d.appendixOf(act, form);
    add({
      id: `${act.id}/forms/${form.number}`,
      kind: 'form',
      act: act.id,
      number: form.number,
      name: form.appendix ? d.appendixFormName(act, form) : d.formSerial(act.id, form),
      title: form.title_hi,
      group: appendix ? `${d.appendixName(appendix)} — ${appendix.title_hi}` : d.formsHeading(act.id),
      provision: form.provision_hi,
      text: form.text_hi,
      formTables: form.tables,
      footnotes: form.footnotes,
      verified: form.verified,
      pdf: pdfPage(form.source),
      url: d.formPath(act.id, form.number),
      pair: other ? d.formCounterparts(act.id, form.number).map((n) => `${other.id}/forms/${n}`) : [],
      sections: form.sections.map((n) => `${act.id}/${d.sectionEntry(act.id, n) ?? n}`),
      rules: (form.rules ?? []).map((r) => d.ruleTarget(act, r)?.href.replace(/^\/|\/$/g, '')).filter(Boolean),
    });
  }
  for (const appendix of act.appendices) {
    add({
      id: `${act.id}/appendix-${appendix.number}`,
      kind: 'appendix',
      act: act.id,
      number: appendix.number,
      name: d.appendixName(appendix),
      title: appendix.title_hi,
      group: 'प्रथम अनुसूची',
      text: appendix.divisions.map((v) => `(${v.number}) ${v.title_hi}`),
      url: d.appendixPath(act.id, appendix.number),
      forms: appendix.forms.map((n) => `${act.id}/forms/${n}`),
      pdf: pdfPage(appendix.source),
    });
  }
  if (act.annex) {
    add({
      id: `${act.id}/annex`,
      kind: 'annex',
      act: act.id,
      number: 'annex',
      name: 'उपाबंध',
      title: act.annex.title_hi,
      group: act.annex.heading_hi.join(' — '),
      text: act.annex.text_hi,
      footnotes: act.annex.footnotes,
      verified: act.annex.verified,
      pdf: pdfPage(act.annex.source),
      url: d.annexPath(act.id),
    });
  }

  // The First Schedule (BNSS, CrPC), a page at a time: its rows of offences.
  for (const page of act.schedule?.pages ?? []) {
    add({
      id: `${act.id}/schedule-1/${page.number}`,
      kind: 'schedule',
      act: act.id,
      number: page.number,
      name: `${act.schedule.title_hi}, पृष्ठ ${page.number}`,
      title: act.schedule.subtitle_hi,
      group: act.schedule.title_hi,
      text: page.text_hi,
      tables: page.tables,
      footnotes: page.footnotes,
      verified: page.verified,
      pdf: pdfPage(page.source),
      url: d.schedulePath(act.id),
    });
  }
}

const acts = d.actList.map((act) => {
  const info = d.infoOf(act.id);
  return {
    id: act.id,
    name: info.name_hi,
    short: info.short_hi,
    era: info.era,
    pair: info.pair,
    savings: info.savings,
    savings_hi: info.savings_hi,
    unchanged_hi: info.unchanged_hi,
    unit: d.unitOf(act.id),
    url: d.overviewPath(act.id),
    source: OFFICIAL_SOURCES[act.id],
    pdf: `/pdf/${act.id}.pdf`,
    chapters: act.chapters.map((c) => ({ number: c.number, name: d.chapterHeading(act.id, c), sections: c.sections.filter((n) => act.sections.has(n)) })),
    orders: act.orders.map((o) => o.number),
    appendices: act.appendices.map((a) => a.number),
    schedule: (act.schedule?.pages ?? []).map((p) => p.number),
    forms: act.appendices.length ? 0 : act.forms.length,
    counts: { sections: act.sections.size, rules: act.rules.size, forms: act.forms.length, verified: [...act.sections.values()].filter((s) => s.verified).length },
  };
});

// The word index: each word, the items it is in (by position in `items`), and the items whose title
// or name has it.
const cells = (rows) => (rows ?? []).flat().map((cell) => (typeof cell === 'string' ? cell : cell.t));
const body = (item) =>
  [
    ...(item.text ?? []),
    ...(item.tables ?? []).flatMap((t) => [t.caption, ...t.head, ...cells(t.rows)]),
    ...(item.formTables ?? []).flatMap((t) => cells(t.rows)),
    ...(item.footnotes ?? []),
    item.note ?? '',
    item.provision ?? '',
    item.change ?? '',
  ].join(' ');
const index = new Map();
items.forEach((item, i) => {
  const head = new Set(words(`${item.title} ${item.name}`));
  for (const w of new Set([...head, ...words(body(item))])) {
    if (!index.has(w)) index.set(w, { b: [], t: [] });
    index.get(w).b.push(i);
    if (head.has(w)) index.get(w).t.push(i);
  }
});
const vocab = [...index.keys()].sort();

const out = { site: SITE, built: new Date().toISOString().slice(0, 10), acts, items, index: { words: vocab, body: vocab.map((w) => index.get(w).b), title: vocab.map((w) => index.get(w).t) } };
const file = join(root, 'build/mcp/data.txt');
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, JSON.stringify(out));

const byKind = {};
for (const item of items) byKind[`${item.act} ${item.kind}`] = (byKind[`${item.act} ${item.kind}`] ?? 0) + 1;
console.log(Object.entries(byKind).map(([k, n]) => `${k}: ${n}`).join('\n'));
console.log(`${items.length} items, ${vocab.length} words; ${(JSON.stringify(out).length / 1e6).toFixed(1)} MB → build/mcp/data.txt`);
