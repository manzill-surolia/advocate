// The suggestions (src/lib/suggest.ts, src/lib/suggest-query.ts), tested against a built site's
// /suggest.json: `npm run build`, then `node --test src/lib/suggest.test.ts` (SITE_DIST sets the
// build's folder, `dist` by default). Run in the checks (.github/workflows/checks.yml).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { KIND, Suggester, type SuggestData } from './suggest-query.ts';

const dist = process.env.SITE_DIST ?? 'dist';
const raw = readFileSync(`${dist}/suggest.json`, 'utf8');
const data = JSON.parse(raw) as SuggestData;
const s = new Suggester(data);

// As the topbar's box asks (the page's Act's sections first, PR R).
const paths = (text: string, page?: string) => s.query(text, page, 8, true).suggestions.map((x) => x.path);
const titles = (text: string, page?: string) => s.query(text, page, 8, true).suggestions.map((x) => x.title);

test('one file, within its budget', () => {
  const kb = gzipSync(raw).length / 1024;
  console.log(`suggest.json: ${(raw.length / 1024) | 0} KB, ${kb.toFixed(0)} KB gzipped`, data.counts);
  assert.ok(kb <= 300, `${kb.toFixed(0)} KB gzipped, over 300`);
  assert.ok(data.counts.terms! > 700, `only ${data.counts.terms} defined terms`);
});

test('"दहे": दहेज, दहेज मृत्यु (बीएनएस 80), दहेज प्रतिषेध अधिनियम', () => {
  const [first, second, third] = s.query('दहे').suggestions;
  assert.equal(first?.title, 'दहेज');
  assert.equal(first?.kind, KIND.term);
  assert.equal(first?.path, '/dpa/2/#para-1');
  assert.equal(second?.title, 'दहेज मृत्यु');
  assert.equal(second?.path, '/bns/80/');
  assert.match(second!.sub, /बीएनएस धारा 80 \(आईपीसी 304ख\)/);
  assert.equal(third?.title, 'दहेज प्रतिषेध अधिनियम');
  assert.equal(third?.path, '/dpa/');
  // The Dowry Act's section 2 only defines दहेज: the term row stands for it.
  assert.ok(!paths('दहे').includes('/dpa/2/'));
});

test('references', () => {
  assert.deepEqual(paths('ipc 302').slice(0, 2), ['/ipc/302/', '/bns/103/']);
  assert.deepEqual(paths('आईपीसी 302').slice(0, 2), ['/ipc/302/', '/bns/103/']);
  assert.deepEqual(paths('302 ipc').slice(0, 2), ['/ipc/302/', '/bns/103/']);
  assert.deepEqual(paths('section 302 ipc').slice(0, 2), ['/ipc/302/', '/bns/103/']);
  assert.equal(paths('bns 80')[0], '/bns/80/');
  assert.equal(paths('बीएनएस 80')[0], '/bns/80/');
  assert.equal(paths('ipc 498a')[0], '/ipc/498A/');
  assert.equal(paths('धारा 41क')[0], '/crpc/41A/');
  assert.equal(paths('आदेश 39 नियम 1')[0], '/cpc/order-39/rule-1/');
  assert.equal(paths('order 39 rule 1')[0], '/cpc/order-39/rule-1/');
  assert.equal(paths('o39 r1')[0], '/cpc/order-39/rule-1/');
  // As the box writes the words once they end ("rule " → रूल), now that the Act bar's box is gone (PR R).
  assert.equal(paths('order 39 रूल 1')[0], '/cpc/order-39/rule-1/');
  assert.equal(paths('ओ 39 र 1')[0], '/cpc/order-39/rule-1/');
  assert.equal(paths('order 39 रूल 2a')[0], '/cpc/order-39/rule-2A/');
  assert.equal(paths('ओरदेर 39 रुले 1')[0], '/cpc/order-39/rule-1/');
  // ओ, आर्डर without a rule are Hindi words: the number stays a section's.
  assert.ok(paths('मजिस्ट्रेट का आर्डर 302').some((p) => /^\/(bns|ipc|bnss|crpc)\/302\//.test(p)));
  assert.ok(!paths('ओ 2').every((p) => p.startsWith('/cpc/order-2/')));
  assert.equal(paths('ni act 138')[0], '/nia/138/');
  assert.equal(paths('motor vehicle act 185')[0], '/mva/185/');
  // A bare number: the page's own Act first.
  assert.equal(paths('dhara 302', 'bns')[0], '/bns/302/');
  assert.equal(paths('धारा 302', 'ipc')[0], '/ipc/302/');
  // Words too, since the Act bar's own search box went (PR R): the page's Act's sections come before
  // other Acts' in the sections' places; a definition's or an Act's row keeps its place.
  assert.deepEqual(paths('dahej', 'bsa').slice(0, 2), ['/dpa/2/#para-1', '/bsa/118/']);
  assert.equal(paths('narcotic', 'jj')[2], '/jj/77/');
  // A new section shown with this Act's old one counts as this Act's (BNS 101 "(आईपीसी 300)").
  assert.equal(paths('hatya', 'ipc')[0], '/bns/101/');
  // Three at most, and nothing else joins: another Act typed by name still shows.
  for (const act of ['/bns/', '/bsa/', '/iea/']) assert.ok(paths('भारतीय', 'ipc').includes(act), act);
  assert.equal(paths('dahej', 'dpa').filter((p) => p.startsWith('/dpa/2/')).length, 1);
  assert.equal(paths('charge', 'bnss')[0], '/bnss/2/#clause-f');
  // An Act or a reference asked for keeps its place: "ipc 420" on the BNS's pages is IPC 420 first.
  assert.equal(paths('ipc 420', 'bns')[0], '/ipc/420/');
  assert.equal(paths('ipc 302 murder', 'bns')[0], '/ipc/302/');
  // Not for the AI सहायक's panel, which asks without it: its list is as it was.
  assert.equal(s.query('साक्ष्य', 'cpc', 6).suggestions[1]?.path, '/arb/47/');
  assert.equal(paths('dahej')[0] !== '/bsa/118/', true);
});

test('Acts by name', () => {
  // "dowry" turns Hindi in the box; the Act is still found.
  assert.equal(paths('दहेज prohibition act ')[0], '/dpa/');
  for (const name of ['pocso', 'posco', 'पॉक्सो', 'pocso act']) assert.equal(paths(name)[0], '/pocso/', name);
  assert.equal(paths('dowry act')[0], '/dpa/');
  assert.equal(paths('indian penal code')[0], '/ipc/');
  assert.equal(paths('mv act')[0], '/mva/');
  assert.equal(paths('bhartiya nyay sanhita')[0], '/bns/');
});

test('Hindi words', () => {
  assert.equal(paths('दहेज मृत्यु')[0], '/bns/80/');
  assert.deepEqual(titles('दण्ड'), titles('दंड'));
  assert.equal(paths('शिशु')[0], '/bns/2/#clause-3');
  assert.ok(s.query('बालक').suggestions.some((x) => x.kind === KIND.term && x.title === 'बालक'));
  assert.equal(paths('चोरी')[0], '/bns/303/');
  // A word the statute says otherwise.
  assert.equal(paths('बलात्कार')[0], '/bns/63/');
  assert.equal(paths('अग्रिम जमानत')[0], '/bnss/482/');
});

test('phrases (content/terms/phrases.csv): the section that sets each out', () => {
  const [first] = s.query('दुष्प्रेरण').suggestions;
  assert.equal(first?.kind, KIND.phrase);
  assert.equal(first?.path, '/bns/45/');
  assert.match(first!.sub, /बीएनएस धारा 45 \(आईपीसी 107\)/);
  // The General Clauses Act's definition, which only sends the reader to the IPC, is left out.
  assert.ok(!paths('दुष्प्रेरण').some((p) => p.startsWith('/gca/')));
  assert.equal(paths('अनुरोध पत्र')[0], '/bnss/112/');
  assert.equal(paths('सामान्य आशय')[0], '/bns/3/#clause-5');
  assert.equal(paths('प्रतिपरीक्षा')[0], '/bsa/142/');
  // As the Acts print it, in one word: BNSS 144's भरणपोषण, BSA 142's मुख्यपरीक्षा.
  assert.ok(paths('भरणपोषण').includes('/bnss/144/'), paths('भरणपोषण').join(' '));
  assert.equal(paths('मुख्यपरीक्षा')[0], '/bsa/142/');
  // A phrase only the old law's rows give, on the new section that replaced it.
  assert.ok(paths('दुर्व्यापार')[0]?.startsWith('/bns/'), paths('दुर्व्यापार').join(' '));
  assert.equal(paths('न्यायिक अवेक्षा')[0], '/bsa/52/');
  // A CPC phrase whose target is a rule: the row names the rule.
  const [injunction] = s.query('अस्थायी व्यादेश').suggestions;
  assert.equal(injunction?.kind, KIND.phrase);
  assert.equal(injunction?.path, '/cpc/order-39/rule-1/');
  assert.equal(injunction?.sub, 'पद · सीपीसी आदेश 39 नियम 1');
  // One that is its rule's whole title is left to the rule's own row.
  assert.equal(s.query('लिखित कथन').suggestions[0]?.kind, KIND.rule);
  // A special Act's phrase: on its own section, named by its Act, never a code's pair (POCSO 16's
  // दुष्प्रेरण is a row of its own, BNS 45's stays with IPC 107).
  assert.ok(paths('दुष्प्रेरण').includes('/pocso/16/'), paths('दुष्प्रेरण').join(' '));
  assert.ok(paths('दिवाला वृत्तिक').includes('/ibc/3/#clause-19'), paths('दिवाला वृत्तिक').join(' '));
  for (const p of ['/ndps/36/', '/ea/153/']) assert.ok(paths('विशेष न्यायालय').includes(p), paths('विशेष न्यायालय').join(' '));
  // C1b: a phrase on its clause, with the old pair; one that is its section's whole title is left to the section's row.
  assert.equal(paths('मृत्युकालिक कथन')[0], '/bsa/26/#clause-a');
  assert.equal(paths('उद्घोषित अपराधी')[0], '/bnss/84/#clause-4');
  const [extortion] = s.query('उद्दापन').suggestions;
  assert.equal(extortion?.path, '/bns/308/');
  assert.match(extortion!.sub, /आईपीसी 383/);
  assert.ok(data.counts.phrases! >= 250, `only ${data.counts.phrases} phrases`);
});

test('Hinglish: each word in Hindi in the box', () => {
  const box = (text: string) => text.split(' ').map((w) => s.convertWord(w) ?? w).join(' ');
  assert.equal(box('dahej ki dhara'), 'दहेज की धारा');
  assert.equal(box('jamanat kab milti hai'), 'जमानत कब मिलती है');
  assert.equal(box('bhartiya nyay sanhita'), 'भारतीय न्याय संहिता');
  assert.equal(box('ipc 302'), 'आईपीसी 302');
  assert.equal(box('dhara 302'), 'धारा 302');
  for (const [roman, hindi] of [
    ['hatya', 'हत्या'], ['apradh', 'अपराध'], ['apraadh', 'अपराध'], ['chhal', 'छल'], ['chori', 'चोरी'],
    ['jamanat', 'जमानत'], ['zamanat', 'जमानत'], ['balatkar', 'बलात्कार'], ['talak', 'तलाक'],
  ]) assert.equal(s.convertWord(roman!), hindi, roman);
  // Everyday English words in everyday Hindi, as a reader mixes them ("court me case" → अदालत में केस).
  assert.equal(box('police ne meri complaint nahi likhi'), 'पुलिस ने मेरी शिकायत नहीं लिखी');
  assert.equal(box('court me case chal raha hai'), 'अदालत में केस चल रहा है');
  assert.equal(box('mera pati mujhe marta hai'), 'मेरा पति मुझे मारता है');
  assert.equal(box('beti ki shadi'), 'बेटी की शादी');
  for (const [english, hindi] of [
    ['murder', 'हत्या'], ['bail', 'जमानत'], ['divorce', 'तलाक'], ['witness', 'गवाह'], ['land', 'ज़मीन'], ['dowry', 'दहेज'],
    ['daughter', 'बेटी'], ['lawyer', 'वकील'],
  ]) {
    assert.equal(s.convertWord(english!), hindi, english);
  }
  // English words with several everyday meanings ("fine", "charge"), an Act's name in English, and numbers
  // stay as typed.
  for (const word of ['fine', 'charge', 'attempt', 'section', 'breach', 'trust', 'prohibition', 'posco', '302']) {
    assert.equal(s.convertWord(word), null, word);
  }
  assert.equal(s.convertPhrase(['gujara', 'bhatta']), 'गुजारा भत्ता');
});

test('Hindi autocorrect: a slip fixed as the word ends', () => {
  const fixer = new Suggester(data);
  assert.equal(fixer.correctWord('शिक्यायत'), null, 'nothing fixed before /hindi-words.txt is added');
  fixer.addWords(readFileSync(`${dist}/hindi-words.txt`, 'utf8'));
  const box = (text: string) => text.split(' ').map((w) => fixer.correctWord(w) ?? w).join(' ');
  for (const [typed, fixed] of [
    ['शिक्यायत', 'शिकायत'], ['गिरफतारी', 'गिरफ्तारी'], ['नही', 'नहीं'], ['मे', 'में'], ['पुलीस', 'पुलिस'],
    ['अदालात', 'अदालत'], ['जमानात', 'जमानत'], ['कबजा', 'कब्ज़ा'], ['दवारा', 'द्वारा'], ['सरंक्षक', 'संरक्षक'],
  ]) assert.equal(fixer.correctWord(typed!), fixed, typed);
  assert.equal(box('पुलिस ने मेरी शिक्यायत नही लिखी'), 'पुलिस ने मेरी शिकायत नहीं लिखी');
  // Names, other forms of a word, and words two forms could be stay as typed.
  for (const word of ['रमेश', 'सुनीता', 'शिकायतें', 'लड़को', 'कर्ता', 'होंगी', 'हों', 'करे', 'थीं', 'परंतु', 'इतनी', 'चाहे', 'जाति', 'जाती', 'कि', 'की']) {
    assert.equal(fixer.correctWord(word), null, word);
  }
  for (const sentence of [
    'मेरे पति ने मुझे घर से निकाल दिया और दहेज मांगते हैं',
    'मेरा भाई जेल में है उसकी जमानत कैसे होगी',
    'बेटी को ससुराल वाले परेशान करते हैं',
    'हमारे खेत पर पड़ोसी ने कब्ज़ा कर लिया पटवारी सुनता नहीं',
  ]) assert.equal(box(sentence), sentence);
  // No word of the Acts' text, nor an everyday word, is changed.
  const changed = readFileSync(`${dist}/hindi-words.txt`, 'utf8').split('\n').filter((w) => w && fixer.correctWord(w));
  assert.deepEqual(changed, []);
});

test('Hinglish: what it finds', () => {
  const dahej = s.query('dahej ki dhara');
  assert.equal(dahej.reading, 'दहेज');
  assert.equal(dahej.suggestions[0]?.title, 'दहेज');
  assert.equal(paths('hatya')[0], '/bns/101/');
  assert.equal(paths('chhal')[0], '/bns/318/');
  assert.equal(paths('chori')[0], '/bns/303/');
  assert.equal(paths('ipc chori')[0], '/ipc/378/');
  assert.equal(paths('apradh')[0], '/bnss/2/#clause-q');
  assert.equal(paths('balatkar')[0], '/bns/63/');
  assert.equal(paths('jamanat kab milti hai')[0], '/bnss/2/#clause-b');
});

test('English: the glossary into the statute’s Hindi', () => {
  const attempt = s.query('attempt to murder section');
  assert.equal(attempt.suggestions[0]?.path, '/bns/109/');
  assert.equal(attempt.reading, 'हत्या का प्रयास');
  assert.ok(paths('murder').includes('/bns/103/'));
  assert.ok(paths('murd').includes('/bns/103/'), 'a word still being typed');
  assert.equal(paths('theft')[0], '/bns/303/');
  assert.equal(paths('dowry death')[0], '/bns/80/');
  assert.equal(paths('rape')[0], '/bns/63/');
  assert.equal(paths('cheque bounce')[0], '/nia/138/');
  assert.equal(paths('breach of tr')[0], '/bns/316/');
  assert.ok(titles('bail').every((title) => title.includes('जमानत')));
});

test('every glossary row finds something', () => {
  const none: string[] = [];
  for (const [english, hindi, written] of data.en) {
    if (!hindi.length) continue;
    if (!s.query(`${english} `).suggestions.length) none.push(english);
    if (written && !s.query(`${written} `).suggestions.length) none.push(written);
  }
  assert.deepEqual(none, []);
});

test('nothing for nothing', () => {
  assert.deepEqual(s.query('').suggestions, []);
  assert.deepEqual(s.query('  ').suggestions, []);
  assert.deepEqual(s.query('d').suggestions, [], 'one letter waits for the next');
  assert.deepEqual(s.query('xqzv ').suggestions, []);
});

test('every suggestion opens a page of the site, at a clause that exists', () => {
  const sitemap = readFileSync(`${dist}/sitemap.xml`, 'utf8');
  const pages = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname));
  const html = new Map<string, string>();
  const missing: string[] = [];
  for (let e = 0; e < data.e.length; e++) {
    const { path } = s.suggestion(e);
    const [page, clause] = path.split('#') as [string, string?];
    if (!pages.has(page)) {
      missing.push(path);
      continue;
    }
    if (!clause) continue;
    const file = `${dist}${page}index.html`;
    if (!html.has(file)) html.set(file, existsSync(file) ? readFileSync(file, 'utf8') : '');
    if (!html.get(file)!.includes(`id="${clause}"`)) missing.push(path);
  }
  assert.deepEqual(missing.slice(0, 20), []);
});

// The gap hunt before the WhatsApp launch (2026-12-17): what advocates type, on the front page (no Act).
test('the gap hunt: famous numbers, lettered sections, sub-sections, headline changes', () => {
  // A bare famous number leads with the section readers mean, then its new pair.
  assert.deepEqual(paths('302').slice(0, 2), ['/ipc/302/', '/bns/103/']);
  assert.deepEqual(paths('धारा 302').slice(0, 2), ['/ipc/302/', '/bns/103/']);
  assert.equal(paths('420')[0], '/ipc/420/');
  assert.equal(paths('138')[0], '/nia/138/');
  // On an Act's page its own section still comes first.
  assert.equal(paths('302', 'bnss')[0], '/bnss/302/');
  // A bare number also finds its lettered sections.
  assert.ok(paths('498').includes('/ipc/498A/'), paths('498').join(' '));
  // A sub-section is part of its reference, not a section of its own.
  assert.ok(!paths('bns 103(2)').includes('/bns/2/'));
  assert.equal(paths('crpc 156(3)')[0], '/crpc/156/');
  // FIR is the FIR, not "firearm".
  assert.equal(paths('FIR')[0], '/bnss/173/');
  assert.equal(paths('zero FIR')[0], '/bnss/173/');
  // The new codes' headline changes, in English and as written in Hindi.
  assert.equal(paths('mob lynching')[0], '/bns/103/');
  assert.equal(paths('मॉब लिंचिंग')[0], '/bns/103/');
  assert.equal(paths('hit and run')[0], '/bns/106/');
  assert.equal(paths('remand')[0], '/bnss/187/');
  assert.equal(paths('police custody')[0], '/bnss/187/');
  assert.ok(paths('stay order').slice(0, 2).includes('/cpc/order-41/rule-5/'));
  // "limitation": the Act, and the sections on the period (the review of PR AA).
  assert.ok(paths('limitation').includes('/la/'), paths('limitation').join(' '));
  assert.ok(paths('limitation').some((p) => /^\/(bnss\/51[35]|crpc\/46[78])\//.test(p)), paths('limitation').join(' '));
  // An Act's name in brackets is no sub-section.
  assert.equal(paths('302 (ipc)', 'bns')[0], '/ipc/302/');
  // As the box now reads them, from what was typed (hinglish.ts typedText).
  assert.equal(paths('pocso 4')[0], '/pocso/4/');
  assert.equal(paths('o 7 r 11')[0], '/cpc/order-7/rule-11/');
  assert.equal(paths('anticipatory bail')[0], '/bnss/482/');
  assert.equal(paths('cheque bounce')[0], '/nia/138/');
});
