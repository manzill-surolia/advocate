// node --test (Node 22's type stripping): the connector's lookups against the exported data
// (build/mcp/data.txt; run `node scripts/export_mcp.mjs` from the repo root first). With SITE_DIST
// set to a built site (../dist), every item's page must be in its sitemap.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Law, type Data } from '../src/law.ts';

const data = JSON.parse(readFileSync(new URL('../../build/mcp/data.txt', import.meta.url), 'utf8')) as Data;
const law = new Law(data);
const ids = (items: { id: string }[]) => items.map((i) => i.id);
const one = (reference: string, act?: string) => ids(law.resolve(reference, act))[0];

test('every Act and its counts', () => {
  const codes = Object.fromEntries(law.acts.filter((a) => a.era !== 'special').map((a) => [a.id, a.counts.sections]));
  assert.deepEqual(codes, { bnss: 531, bns: 358, bsa: 170, crpc: 534, ipc: 570, iea: 185, cpc: 167 });
  assert.equal(law.act('cpc')!.counts.rules, 700);
  const special = law.acts.filter((a) => a.era === 'special');
  assert.equal(special.length, 33);
  assert.deepEqual([law.act('mva')!.counts.sections, law.act('ndps')!.counts.sections, law.act('pocso')!.counts.sections, law.act('tpa')!.counts.sections], [223, 114, 47, 144]);
  assert.equal(law.items.filter((i) => law.act(i.act)!.era === 'special' && i.kind === 'section').length, 2495);
  assert.equal(law.items.filter((i) => i.kind === 'schedule' && law.act(i.act)!.era === 'special').length, 41);
  for (const a of special) assert.equal(a.counts.verified, a.counts.sections, `${a.id}: proofread by the legal team`);
});

test('no name means two Acts it shouldn’t', () => {
  const byName = new Map<string, string[]>();
  for (const a of law.acts) for (const alias of a.aliases ?? []) byName.set(alias.toLowerCase(), [...new Set([...(byName.get(alias.toLowerCase()) ?? []), a.id])]);
  assert.deepEqual([...byName].filter(([, ids]) => ids.length > 1), []);
});

test('known pairs, both ways', () => {
  assert.deepEqual(law.get('ipc/302')!.pair, ['bns/103']);
  assert.deepEqual(law.get('bns/103')!.pair, ['ipc/302']);
  assert.ok(law.get('bns/318')!.pair!.includes('ipc/420'));
  assert.deepEqual(law.get('crpc/154')!.pair, ['bnss/173']);
  assert.deepEqual(law.get('crpc/438')!.pair, ['bnss/482']);
  assert.ok(law.get('bnss/173')!.change);
  assert.equal(law.get('ipc/302')!.change, undefined, 'an old section with a counterpart shows the counterpart’s line');
});

test('references as people write them', () => {
  assert.equal(one('ipc/302'), 'ipc/302');
  assert.equal(one('https://advocate.manzill.com/ipc/302/'), 'ipc/302');
  assert.equal(one('IPC 302'), 'ipc/302');
  assert.equal(one('आईपीसी की धारा 302'), 'ipc/302');
  assert.equal(one('धारा 302 भारतीय दंड संहिता, 1860'), 'ipc/302');
  assert.equal(one('section 420 I.P.C.'), 'ipc/420');
  assert.equal(one('BNS 103(1)'), 'bns/103');
  assert.equal(one('crpc/41क'), 'crpc/41A');
  assert.equal(one('CrPC 41-A'), 'crpc/41A');
  assert.equal(one('Cr.P.C. 41a'), 'crpc/41A');
  assert.equal(one('धारा १७३ बीएनएसएस'), 'bnss/173');
  assert.equal(one('भारतीय साक्ष्य अधिनियम, 2023 की धारा 63'), 'bsa/63');
  assert.equal(one('भारतीय साक्ष्य अधिनियम, 1872 की धारा 65ख'), 'iea/65B');
  assert.equal(one('Evidence Act 65B'), 'iea/65B');
  assert.equal(one('302', 'bns'), 'bns/302');
  assert.deepEqual(ids(law.resolve('धारा 302')).slice(0, 2), ['bnss/302', 'bns/302']);
});

test('the special Acts: by name, nickname, year and Schedule', () => {
  assert.equal(one('NDPS 37'), 'ndps/37');
  assert.equal(one('एनडीपीएस अधिनियम की धारा 37'), 'ndps/37');
  assert.equal(one('NI Act 138'), 'nia/138');
  assert.equal(one('Section 138 Negotiable Instruments Act'), 'nia/138');
  assert.equal(one('posco 4'), 'pocso/4');
  assert.equal(one('MV Act 185'), 'mva/185');
  assert.equal(one('SC/ST Act 3'), 'scst/3');
  assert.equal(one('धन शोधन निवारण अधिनियम धारा 3'), 'pmla/3');
  assert.equal(one('दहेज प्रतिषेध अधिनियम, 1961 की धारा 3'), 'dpa/3');
  assert.equal(one('भारतीय संविदा अधिनियम, 1872 की धारा 10'), 'ica/10');
  assert.equal(one('tpa 88'), 'tpa/86', 'section 88 is in the entry 86–90');
  assert.equal(one('ndps/37'), 'ndps/37');
  assert.equal(one('https://advocate.manzill.com/mva/185/'), 'mva/185');
  assert.deepEqual(ids(law.resolve('NDPS अनुसूची')), ['ndps/schedule-1']);
  assert.deepEqual(ids(law.resolve('UAPA पहली अनुसूची')), ['uapa/schedule-1']);
  assert.deepEqual(ids(law.resolve('sma schedule 2')), ['sma/schedule-2']);
  assert.deepEqual(ids(law.resolve('UAPA अनुसूची')), ['uapa/schedule-1', 'uapa/schedule-2', 'uapa/schedule-3']);
  assert.deepEqual(ids(law.resolve('NDPS अनुसूची 3')), [], 'it has one');
  assert.equal(one('SC/ST Act 3', undefined), 'scst/3', '"अनुसूचित" is not "अनुसूची"');
});

test('the CPC: Orders, rules, forms, entries printed together', () => {
  assert.deepEqual(ids(law.resolve('आदेश 21 नियम 58')), ['cpc/order-21/rule-58']);
  assert.deepEqual(ids(law.resolve('आदेश 15 नियम 1')), ['cpc/order-15'], 'an Order the edition leaves out');
  assert.equal(one('Order 21 Rule 58 CPC'), 'cpc/order-21/rule-58');
  assert.equal(one('O.21 R.58'), 'cpc/order-21/rule-58');
  assert.equal(one('21/58', 'cpc'), 'cpc/order-21/rule-58');
  assert.equal(one('आदेश 39'), 'cpc/order-39');
  assert.equal(one('cpc/forms/b-4a'), 'cpc/forms/B-4A');
  assert.equal(one('परिशिष्ट ख संख्यांक 4क'), 'cpc/forms/B-4A');
  assert.equal(one('वादपत्र 12'), 'cpc/forms/A3-12');
  assert.equal(one('परिशिष्ट ख'), 'cpc/appendix-B');
  assert.equal(one('सीपीसी धारा 70'), 'cpc/68', 'section 70 is in the entry 68–72');
  assert.equal(one('cpc annex'), 'cpc/annex');
  assert.equal(one('BNSS form 2'), 'bnss/forms/2');
  assert.equal(one('BSA certificate'), 'bsa/forms/1');
});

test('search by words: Hindi text and titles', () => {
  const murder = ids(law.search('हत्या के लिए दंड', undefined, 10));
  assert.ok(murder.includes('bns/103') && murder.includes('ipc/302'), murder.join(' '));
  assert.ok(ids(law.search('जमानत', 'bnss', 10)).length > 0);
  assert.equal(ids(law.search('IPC 420'))[0], 'ipc/420');
  assert.equal(ids(law.search('IPC 420'))[1], 'bns/318', 'a reference brings its counterpart next');
  assert.ok(!ids(law.search('7 वर्ष कारावास')).includes('bnss/7'), 'a number among words is not a reference');
  assert.ok(law.search('हत्या', 'ipc', 50).length <= 20, 'at most 20 results');
  assert.ok(law.search('हत्या', 'ipc').every((h) => h.id.startsWith('ipc/')));
  assert.equal(ids(law.search('NDPS 37'))[0], 'ndps/37');
  assert.equal(ids(law.search('चेक अनादरण'))[0], 'nia/138');
  assert.ok(ids(law.search('दहेज', undefined, 20)).includes('dpa/3'));
  const named = ids(law.search('POCSO दुष्प्रेरण'));
  assert.ok(named.length && named.every((id) => id.startsWith('pocso/')), `a query naming an Act looks in it: ${named.join(' ')}`);
  assert.ok(ids(law.search('NDPS जमानत')).includes('ndps/37'));
});

test('an item written out', () => {
  const text = law.render(law.get('ipc/302')!);
  assert.match(text, /हत्या के लिए दण्ड/);
  assert.match(text, /बीएनएस धारा 103/);
  assert.match(text, /https:\/\/advocate\.manzill\.com\/ipc\/302\//);
  assert.match(text, /pdf\/ipc\.pdf#page=58/);
  assert.match(text, /स्थिति: सत्यापित —/, 'proofread by the legal team');
  assert.match(law.render(law.get('cpc/forms/B-4A')!), /स्थिति: सत्यापित —/, 'forms too');
  assert.match(text, /बीएनएस धारा 358/, 'the savings line');
  assert.match(law.render(law.get('cpc/order-21/rule-58')!), /यह कानून बदला नहीं है/);
  assert.match(law.render(law.get('bnss/359')!), /\| --- \|/, 'a section’s table as a Markdown table');
  assert.match(law.compare(law.get('bns/318')!), /आईपीसी धारा 420/);
  assert.match(law.contents('cpc', 'order-21'), /cpc\/order-21\/rule-58/);
  assert.match(law.contents('bnss', 'schedule-1'), /bnss\/schedule-1\/223/);
  assert.match(law.listActs(), /सिविल प्रक्रिया संहिता, 1908/);
  assert.match(law.listActs(), /- mva: मोटर यान अधिनियम, 1988 \(एमवी एक्ट; Motor Vehicles Act, 1988\)/);
});

test('a special Act written out', () => {
  const text = law.render(law.get('mva/185')!);
  assert.match(text, /एमवी एक्ट धारा 185/);
  assert.match(text, /संस्करण: .*2019/, 'its edition, as its page says');
  assert.match(text, /pdf\/mva\.pdf#page=\d+/);
  assert.match(text, /स्थिति: सत्यापित —/);
  assert.doesNotMatch(text, /जोड़ीदार|पुराना कानून/, 'no counterpart card');
  assert.match(law.compare(law.get('mva/185')!), /कोई जोड़ीदार नहीं/);
  assert.match(law.render(law.get('ndps/schedule-1')!), /आधिकारिक PDF के पृष्ठ 39–42/);
  assert.match(law.render(law.get('pocso/schedule-1')!), /सशस्त्र बल/);
  assert.match(law.contents('arb'), /\*\*भाग 1 — माध्यस्थम्\*\*\n- 1-1: भाग 1, अध्याय 1/);
  assert.match(law.contents('arb', '1-3'), /arb\/10/);
  assert.match(law.contents('ica'), /- 7: अध्याय 7 — माल का विक्रय — .*निरसित/);
  assert.match(law.contents('uapa'), /uapa\/schedule-3/);
  assert.match(law.contents('ndps', 'schedules'), /ndps\/schedule-1/);
});

test('no answer is too long', () => {
  let longest = ['', 0] as [string, number];
  for (const item of law.items) {
    const n = law.render(item).length;
    if (n > longest[1]) longest = [item.id, n];
  }
  assert.ok(longest[1] < 250_000, `${longest[0]}: ${longest[1]} characters`);
});

test('every page is on the site', { skip: !process.env.SITE_DIST && 'SITE_DIST not set' }, () => {
  const sitemap = readFileSync(`${process.env.SITE_DIST}/sitemap.xml`, 'utf8');
  const pages = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname));
  pages.add('/bnss/'); // left out of the sitemap: it duplicates "/", its canonical URL
  // A special Act's Schedule is on its home page, at its anchor (/uapa/#schedule-1).
  const missing = law.items.filter((item) => !pages.has(item.url.replace(/#.*$/, ''))).map((i) => i.id);
  assert.deepEqual(missing.slice(0, 10), []);
  for (const act of law.acts) assert.ok(pages.has(act.url), act.url);
});
