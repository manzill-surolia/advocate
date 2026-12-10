// Lists candidate legal phrases for content/terms/phrases.csv (reads only): every run of 1–5 words
// in a section's title (and a CPC Order's or rule's title) that is found in the text of other
// sections of the Acts named, with where it comes from, how often it is found, and two sample
// sentences. A person (or a reviewing agent) then keeps the real legal concepts, each with the
// section that sets it out. Words an Act already defines (src/lib/terms.ts) and skip.csv's are left
// out, and so is every phrase already in phrases.csv.
//   node scripts/phrase_candidates.mjs <name> <act> [<act> …]
//   e.g. node scripts/phrase_candidates.mjs criminal bnss bns bsa crpc ipc iea
// → extracted/terms/phrase-candidates-<name>.txt (one block per candidate) and .json (the same, for scripts).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = async (path) => (await runnerImport(join(root, path), { root, configFile: false, logLevel: 'warn' })).module;
const t = await load('src/lib/terms.ts');
const d = await load('src/lib/data.ts');
const special = await load('src/lib/special/data.ts');

const [name, ...actIds] = process.argv.slice(2);
if (!name || !actIds.length) {
  console.error('usage: node scripts/phrase_candidates.mjs <name> <act> [<act> …]');
  process.exit(2);
}
const acts = t.allActs();
for (const id of actIds) if (!acts.has(id)) throw new Error(`${id} is not on the site`);

// Words a phrase may not start or end with: they join, they don't name anything.
const EDGE = new Set(
  ('का की के को में मैं से पर द्वारा लिए और या तथा एवं अथवा आदि कतिपय किसी किन्हीं कोई कुछ जो जिसे जिसके जिनके वह वे यह ये इस उस उन इन ऐसे ऐसी ऐसा ' +
    'अन्य संबंध सम्बन्ध बारे विरुद्ध विरूद्ध अधीन अंतर्गत अन्तर्गत होना होने होती होता होते है हैं था थी थे करना करने करता करती किया किए किये गया गई गए ' +
    'जब तब जहां वहां कब कैसे क्या न नहीं भी ही तक प्रति साथ बिना बाद पूर्व पश्चात् पश्चात समय दशा मामले मामलों दशाओं रूप प्रकार ' +
    'वाला वाली वाले देना देने लेना लेने रखना रखने ' +
    // verb forms, pronouns, numbers and time: never the head of a legal phrase
    'जाएगा जाएगी जाएंगे करेगा करेगी होगा होगी होंगे सकेगा सकेगी सकेंगे सकता सकती सकते जाने जाता जाती जाते जाना जाए जाएं दिया दिए दी दे देगा कर हो जा रहा रही रहे हुए हुआ हुई कि ' +
    'चाहिए करे करें हों लाया लाई लाए लाने रखते रखता करते करता उसके उसकी उसका उसने उसे उससे उन्हें जिसकी जिसका जिसमें जिससे जिन्हें अपने अपनी अपना ' +
    'एक दो तीन चार पांच छह सात आठ नौ दस सौ हजार वर्ष वर्षों मास दिन दिनों घंटे रुपए रुपये दोनों प्रत्येक भांति अधिक कम किंतु किन्तु परंतु परन्तु अन्यथा ठीक जानते जानता जानती ' +
    'समक्ष पास अनुसार दौरान उपरांत बावजूद सिवाय समेत सहित').split(/\s+/),
);
const words = (s) => s.replace(/[“”"'‘’(),;:।.\[\]—–]/g, ' ').split(/\s+/).filter(Boolean);
const actsText = actIds.flatMap((id) => {
  const act = acts.get(id);
  const out = act.order.map((n) => ({ act: id, where: `${id} ${n}`, section: n, title: act.sections.get(n).title_hi, text: act.sections.get(n).text_hi.join(' ') }));
  if (!special.isSpecial(id)) {
    const full = d.actOf(id);
    for (const order of full.orders ?? []) {
      out.push({ act: id, where: `${id} आदेश ${order.number}`, section: `order-${order.number}`, title: order.title_hi, text: '' });
      for (const rule of d.rulesOf(full, order)) out.push({ act: id, where: `${id} आदेश ${order.number} नियम ${rule.rule}`, section: `order-${order.number}/rule-${rule.rule}`, title: rule.title_hi, text: rule.text_hi.join(' ') });
    }
  }
  return out;
});

const known = new Set();
for (const id of actIds) for (const def of t.definitionsOf(id)) known.add(def.key);
// The General Clauses Act's terms stay candidates: a phrase's own section outranks its general meaning.
for (const id of actIds) for (const from of t.fallbacks.get(id) ?? []) if (from !== 'gca') for (const def of t.definitionsOf(from)) known.add(def.key);
for (const row of t.phraseRows ?? []) known.add(t.termKey(row.phrase));

// Every run of 1–5 title words, not starting or ending on a joining word.
const candidates = new Map(); // key → { phrase, sources: [] }
for (const s of actsText) {
  if (!s.title) continue;
  const w = words(s.title);
  for (let i = 0; i < w.length; i++) {
    for (let n = 1; n <= 5 && i + n <= w.length; n++) {
      const run = w.slice(i, i + n);
      if (EDGE.has(run[0]) || EDGE.has(run[n - 1])) continue;
      const phrase = run.join(' ');
      if ([...phrase].length < 4 || /\d|संहिता|अधिनियम/.test(phrase)) continue;
      const key = t.termKey(phrase);
      if (known.has(key) || t.skipped.has(key)) continue;
      const c = candidates.get(key) ?? { phrase, key, sources: [] };
      if (!c.sources.includes(s.where)) c.sources.push(s.where);
      candidates.set(key, c);
    }
  }
}

// Where each is found in the text (not counting the sections whose titles it came from).
const out = [];
for (const c of candidates.values()) {
  const re = new RegExp(t.termPattern(c.phrase), 'g');
  const found = [];
  const samples = [];
  for (const s of actsText) {
    if (!s.text || c.sources.includes(s.where)) continue;
    re.lastIndex = 0;
    const m = re.exec(s.text);
    if (!m) continue;
    found.push(s.where);
    if (samples.length < 2) samples.push(`${s.where}: …${s.text.slice(Math.max(0, m.index - 50), m.index + m[0].length + 30).replace(/\s+/g, ' ')}…`);
  }
  if (!found.length) continue;
  const byAct = {};
  for (const w of found) byAct[w.split(' ')[0]] = (byAct[w.split(' ')[0]] ?? 0) + 1;
  out.push({ phrase: c.phrase, key: c.key, words: words(c.phrase).length, sources: c.sources, found: found.length, byAct, samples });
}
out.sort((a, b) => b.words - a.words || b.found - a.found || a.key.localeCompare(b.key));

mkdirSync(join(root, 'extracted/terms'), { recursive: true });
const base = join(root, `extracted/terms/phrase-candidates-${name}`);
writeFileSync(`${base}.json`, JSON.stringify(out, null, 1) + '\n');
const lines = [`# Phrase candidates: ${actIds.join(' ')} (written by scripts/phrase_candidates.mjs, read only)`, '', `Candidates: ${out.length}.`, ''];
for (const c of out) {
  lines.push(`## ${c.phrase}  (${c.found} sections: ${Object.entries(c.byAct).map(([a, n]) => `${a} ${n}`).join(', ')})`);
  lines.push(`- from the title of: ${c.sources.slice(0, 8).join('; ')}${c.sources.length > 8 ? ` … ${c.sources.length} in all` : ''}`);
  for (const s of c.samples) lines.push(`- ${s}`);
  lines.push('');
}
writeFileSync(`${base}.txt`, lines.join('\n'));
console.log(`${out.length} candidates → extracted/terms/phrase-candidates-${name}.txt`);
