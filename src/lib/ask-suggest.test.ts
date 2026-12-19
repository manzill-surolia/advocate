// The AI सहायक's suggestions (src/lib/ask-suggest.ts), tested against a built site's /suggest.json:
// `npm run build`, then `node --test src/lib/ask-suggest.test.ts` (SITE_DIST sets the build's folder).
// Run in the checks (.github/workflows/checks.yml), with src/lib/suggest.test.ts.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { COMMON, completions, didYouMean, FOLLOW_UPS, hintsFor, pageItem, starters } from './ask-suggest.ts';
import { topicsFor } from '../../ask/src/topics.ts';
import { Suggester, type SuggestData } from './suggest-query.ts';

const dist = process.env.SITE_DIST ?? 'dist';
const s = new Suggester(JSON.parse(readFileSync(`${dist}/suggest.json`, 'utf8')) as SuggestData);
const texts = (text: string, kind?: string, page?: string) =>
  completions(s, text, text.length, page ? pageItem(s, page) : undefined)
    .filter((c) => !kind || c.kind === kind)
    .map((c) => c.text);

test('the empty box: questions about the page, then the common ones', () => {
  assert.deepEqual(texts(''), COMMON);
  assert.deepEqual(texts('', 'starter', '/bns/80/').slice(0, 3), ['बीएनएस धारा 80 आसान भाषा में समझाएं।', 'इसमें सज़ा क्या है?', 'पुराने कानून से क्या बदला?']);
  assert.ok(texts('', 'starter', '/ipc/302/').includes('आईपीसी धारा 302 अब नए कानून में कौन-सी धारा है?'));
  assert.equal(texts('', 'starter', '/ndps/37/')[0], 'एनडीपीएस अधिनियम धारा 37 आसान भाषा में समझाएं।');
  assert.equal(texts('', 'starter', '/pocso/')[0], 'पॉक्सो अधिनियम किन मामलों पर लागू होता है?');
  for (const c of completions(s, '')) assert.equal(c.kind, 'starter');
});

test('the empty box after an answer: the questions that usually come next, on any page', () => {
  assert.deepEqual(completions(s, '', 0, pageItem(s, '/bns/80/'), true).map((c) => c.text), FOLLOW_UPS);
  assert.deepEqual(completions(s, '', 0, undefined, true).map((c) => c.text), FOLLOW_UPS);
  // Typed text is suggested for as before.
  assert.deepEqual(completions(s, 'दहे', 3, undefined, true), completions(s, 'दहे', 3));
  // Each reads the conversation (ask/src/retrieve.ts): no topic of its own, or a word pointing back.
  for (const q of FOLLOW_UPS) assert.ok(!topicsFor(q).length || /उसे|इसमें/.test(q) || q.startsWith('पुलिस'), q);
});

test('a word being typed is completed with a phrase, and only that word is replaced', () => {
  assert.deepEqual(texts('दहे', 'phrase').slice(0, 2), ['दहेज', 'दहेज मृत्यु']);
  const text = 'मेरे पति दहे';
  const row = completions(s, text).find((c) => c.text === 'दहेज मृत्यु')!;
  assert.equal(row.kind, 'phrase');
  assert.equal(text.slice(0, row.from) + row.text + text.slice(row.to), 'मेरे पति दहेज मृत्यु');
  // Not a phrase that only shares the first word ("पति या पत्नी …").
  assert.ok(texts(text, 'phrase').every((t) => t.startsWith('दहे')));
  // Hinglish, two words: both replaced.
  const roman = completions(s, 'dahej mrityu').find((c) => c.kind === 'phrase')!;
  assert.equal(roman.text, 'दहेज मृत्यु');
  assert.equal(roman.from, 0);
  // A word just ended: no phrase, only questions.
  assert.equal(texts('दहेज मृत्यु ', 'phrase').length, 0);
});

test('whole questions about the best match', () => {
  assert.ok(texts('दहेज मृत्यु', 'question').includes('दहेज मृत्यु की सज़ा क्या है?'));
  assert.ok(texts('ipc 498a ', 'question').includes('आईपीसी धारा 498क अब नए कानून में कौन-सी धारा है?'));
  // A long title is named by its section.
  assert.ok(texts('ipc 498a ', 'question').includes('आईपीसी धारा 498क में सज़ा क्या है?'));
  assert.ok(texts('attempt to murder', 'question').includes('हत्या करने का प्रयत्न की सज़ा क्या है?'));
  assert.ok(texts('o39 r1', 'question').includes('सीपीसी आदेश 39 नियम 1 आसान भाषा में समझाएं।'));
  assert.ok(texts('cheque bounce', 'question').includes('परक्राम्य लिखत अधिनियम धारा 138 आसान भाषा में समझाएं।'));
  // A question replaces the whole box, and at most eight rows show.
  for (const text of ['दहे', 'dahej mrityu', 'ipc 498a ', 'जमानत']) {
    const rows = completions(s, text);
    assert.ok(rows.length <= 8, text);
    for (const r of rows.filter((r) => r.kind === 'question')) assert.deepEqual([r.from, r.to], [0, text.length]);
  }
});

test('hints: the pages a question most likely means', () => {
  assert.deepEqual(hintsFor(s, 'ipc 498a'), ['/ipc/498A/', '/bns/85/', '/bns/86/']);
  assert.ok(hintsFor(s, 'o39 r1').includes('/cpc/order-39/rule-1/'));
  for (const path of hintsFor(s, 'ipc 302')) assert.match(path, /^\/[a-z]+\/[^#]*\/$/);
  // An everyday situation's sections the Worker finds itself (ask/src/topics.ts): no hints.
  assert.deepEqual(hintsFor(s, 'पोलिक्के ने मेरी शिक्यायत नही लिखी'), []);
  assert.deepEqual(hintsFor(s, 'dahej mrityu'), []);
  // Words of everyday speech alone name no section.
  assert.deepEqual(hintsFor(s, 'मुझे क्या करना चाहिए'), []);
  // A short slip finds nothing by its prefix (2026-12-11: "मुज" brought CPC Order 8 rule 6's मुजरा).
  assert.ok(!hintsFor(s, 'भाई ने मुज पेर').some((p) => p.startsWith('/cpc/')), hintsFor(s, 'भाई ने मुज पेर').join(' '));
});

test('an everyday situation suggests its own question first', () => {
  assert.equal(texts('पुलिस ने मेरी शिकायत नहीं लिखी ', 'question')[0], 'पुलिस FIR दर्ज न करे तो क्या करें?');
  assert.equal(texts('cheque bounce ho gaya ', 'question')[0], 'चेक बाउंस होने पर क्या करें?');
  assert.deepEqual(texts('मुझे क्या करना ', 'question'), []);
});

test('the page an address names', () => {
  assert.equal(pageItem(s, '/bns/80/')?.suggestion.title, 'दहेज मृत्यु');
  assert.equal(pageItem(s, '/cpc/order-39/rule-1/')?.actId, 'cpc');
  assert.equal(pageItem(s, '/about/'), undefined);
});

test('an English sentence: questions from the words the site knows in English, no phrase rows, no Hinglish readings', () => {
  // The reader's sentence, garbled into Devanagari letters before (2026-12-11), then suggested "हित …".
  const hit = completions(s, 'my brother hit me on the head');
  assert.ok(hit.every((c) => c.kind === 'question'), hit.map((c) => c.text).join(' | '));
  assert.equal(hit[0]?.text, 'मारपीट होने पर कौन-सी धारा लगती है?');
  assert.ok(!hit.some((c) => c.text.includes('हित')), hit.map((c) => c.text).join(' | '));
  assert.deepEqual(completions(s, 'also when typing in english it is not'), []);
  assert.ok(texts('what is the punishment for murder').some((q) => q.includes('हत्या')));
  assert.deepEqual(hintsFor(s, 'my brother hit me on the head'), []);
  // Not English: a phrase as before.
  assert.ok(texts('attempt to murder', 'phrase').includes('हत्या करने का प्रयत्न'));
  // A sentence begun in Hindi isn't English for one English word in it: the Hindi word being typed
  // is still completed.
  assert.ok(texts('मेरे पति ने कहा that दहे', 'phrase').some((t) => t.includes('दहेज')), texts('मेरे पति ने कहा that दहे', 'phrase').join(' | '));
});

test('"क्या आप यह पूछना चाहते थे?": the closest questions, the page\'s own, common ones (PR Y)', () => {
  // The user's screenshot: a garbled spoken question on /bns/24/ found nothing; the page's questions come.
  const garbled = didYouMean(s, 'देश में जहां कोई दिशा गयाकर प्यार', pageItem(s, '/bns/24/'));
  assert.ok(garbled.includes('बीएनएस धारा 24 आसान भाषा में समझाएं।'), garbled.join(' | '));
  assert.ok(garbled.length <= 4 && garbled.length >= 3, garbled.join(' | '));
  assert.ok(!garbled.some((q) => q.includes('व्यतिकारी')), garbled.join(' | '));
  // By the section's name, never "इसमें …", which after a conversation points at the earlier topic.
  assert.ok(!garbled.some((q) => q.startsWith('इसमें') || q.startsWith('पुराने कानून से')), garbled.join(' | '));
  // The question itself is left out, with or without its mark.
  const own = didYouMean(s, 'पुलिस FIR दर्ज न करे तो क्या करें', undefined);
  assert.ok(!own.some((q) => q.startsWith('पुलिस FIR दर्ज न करे तो क्या करें')), own.join(' | '));
  // A near miss about dowry: a dowry question first.
  const dowry = didYouMean(s, 'ससुराल वाले दहेज मांगते हैं', pageItem(s, '/bns/24/'));
  assert.ok(/दहेज/.test(dowry[0] ?? ''), dowry.join(' | '));
  // On a page of no Act, the common questions fill it; never the question itself; no repeats.
  const plain = didYouMean(s, 'xyz', undefined);
  assert.deepEqual(plain.slice(-COMMON.length), COMMON);
  assert.equal(new Set(plain).size, plain.length);
});

test('the ready questions written into each page are the empty box\'s, for that page (PR AF)', () => {
  // AssistantPanel.astro writes them at build time (lib/ask-ready.ts); the box's list read them from
  // /suggest.json in the browser. The two must agree, and the follow-ups are FOLLOW_UPS.
  const decode = (t: string) => t.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const ready = (html: string, which: string) => {
    const block = html.match(new RegExp(`data-ready="${which}"[^>]*>([\\s\\S]*?)</div>`))?.[1] ?? '';
    return [...block.matchAll(/class="ai-ready-q">\s*([\s\S]*?)\s*<\/button>/g)].map((m) => decode(m[1]!));
  };
  const pages = ['/', '/acts/', '/bnss/', '/bns/80/', '/ipc/302/', '/bsa/63/', '/crpc/154/', '/cpc/order-39/rule-1/', '/cpc/forms/A3-12/', '/cpc/annex/', '/mva/10/', '/ndps/37/', '/pocso/', '/bnss/forms/1/'];
  for (const page of pages) {
    const html = readFileSync(`${dist}${page}index.html`, 'utf8');
    assert.deepEqual(ready(html, 'start'), starters(s, pageItem(s, page)).slice(0, 4), page);
    assert.deepEqual(ready(html, 'next'), FOLLOW_UPS.slice(0, 4), page);
  }
});
