// The typing engine (engine.ts, docs/TRANSLITERATE.md), tested against a built site's /suggest.json and
// /hindi-words.txt (`npm run build`, then `node --test src/transliterate/engine.test.ts`; SITE_DIST sets
// the build's folder, `dist` by default). Google's answers come from google-fixture.json, so the test
// runs offline; `node src/transliterate/refresh.mjs` refreshes them. Run in the checks.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Suggester, type SuggestData } from '../lib/suggest-query.ts';
import { transliterate, type Sources } from './engine.ts';
import { googleSource, googleUrl, parseGoogle, type Remote } from './google.ts';
import { localSources } from './local.ts';
import { ENGLISH, englishFrom, HINGLISH, isEnglishSentence, isEnglishWord } from './english.ts';
import { percent, readSentences, score, typeSentence } from './yardstick.ts';

const dist = process.env.SITE_DIST ?? 'dist';
const suggester = new Suggester(JSON.parse(readFileSync(`${dist}/suggest.json`, 'utf8')) as SuggestData);
suggester.addWords(readFileSync(`${dist}/hindi-words.txt`, 'utf8'));
const here = new URL('.', import.meta.url);
const sentences = readSentences(readFileSync(new URL('sentences.tsv', here), 'utf8'));
const fixture = JSON.parse(readFileSync(new URL('google-fixture.json', here), 'utf8')) as Record<string, string[]>;

/** Google, as saved; every request is noted. A request the file doesn't have fails the test that made it. */
function saved(asked: string[] = []): Remote {
  return async (words) => {
    const key = words.join(' ').toLowerCase();
    asked.push(key);
    const answer = fixture[key];
    assert.ok(answer, `google-fixture.json has no answer for "${key}": run node src/transliterate/refresh.mjs`);
    return answer.map((a) => a.split(' '));
  };
}
const engine = (remote: Remote = saved()) => localSources(suggester, remote);
const googleAlone = (remote: Remote = saved()): Sources => ({ own: () => undefined, remote, local: () => null });
const localAlone: Sources = { own: () => undefined, local: (w) => suggester.convertWord(w) };
const type = async (text: string, sources: Sources = engine()) => (await typeSentence(text.split(' '), sources)).join(' ');

test('the yardstick: the engine beats Google alone and the site\'s converter alone', async () => {
  const withEngine = await score(sentences, engine());
  const withGoogle = await score(sentences, googleAlone());
  const withLocal = await score(sentences, localAlone);
  console.log(`engine: ${percent(withEngine)}\nGoogle alone: ${percent(withGoogle)}\nthe site's converter alone: ${percent(withLocal)}`);
  if (withEngine.wrong.length) console.log(`the engine's slips: ${withEngine.wrong.join('; ')}`);
  assert.ok(withEngine.right > withGoogle.right, 'the engine is no better than Google alone');
  assert.ok(withEngine.right > withLocal.right, "the engine is no better than the site's converter");
  assert.ok(withEngine.right / withEngine.words >= 0.97, `the engine gets ${percent(withEngine)}`);
});

test('the reader\'s sentence of 2026-12-11, exactly', async () => {
  assert.equal(await type('mera bhai ne mujh per jan leva hamla kiya'), 'मेरा भाई ने मुझ पर जान लेवा हमला किया');
});

test("the site's lists decide first: complaint, fir, thane, beta, ipc", async () => {
  assert.equal(await type('police ne meri complaint nahi likhi'), 'पुलिस ने मेरी शिकायत नहीं लिखी');
  assert.equal(await type('thane me fir darj nahi ho rahi'), 'थाने में एफआईआर दर्ज नहीं हो रही');
  assert.equal(await type('budhe maa baap ko beta kharcha nahi deta'), 'बूढ़े मां बाप को बेटा खर्चा नहीं देता');
});

test('nothing is sent for a word the lists know, nor any word with a digit', async () => {
  const asked: string[] = [];
  assert.equal(await type('ipc 420 kya hai', engine(saved(asked))), 'आईपीसी 420 क्या है');
  assert.deepEqual(asked, []);
  await type('dhara 302 me kitni saja hai', engine(saved(asked)));
  assert.ok(asked.length > 0);
  for (const request of asked) assert.doesNotMatch(request, /\d/);
});

test('Google is asked with the words before it, at most four', async () => {
  const asked: string[] = [];
  await type('mera bhai ne mujh per jan leva hamla kiya', engine(saved(asked)));
  // "per" was written by a list, and goes as context all the same.
  assert.ok(asked.includes('bhai ne mujh per jan'), asked.join(' | '));
  for (const request of asked) assert.ok(request.split(' ').length <= 5, request);
});

test("Google's second look, at a word Google wrote: निकल → निकाल once दिया comes", async () => {
  assert.equal(await type('sasural walon ne ghar se nikal diya'), 'ससुराल वालों ने घर से निकाल दिया');
});

test('"to", "is", "the": English after English, Hindi after Hindi', async () => {
  assert.equal(suggester.ownWord('to'), null);
  assert.equal(suggester.ownWord('to', true), undefined);
  assert.equal(suggester.ownWord('section'), null);
  const written = await transliterate(['pagdi', 'aur', 'talwar', 'lekar', 'aaye', 'the'], engine(), true);
  assert.equal(written.hindi, 'थे');
});

test('Google down: every word still turns Hindi, from the site\'s converter', async () => {
  const down: Remote = async () => null;
  const text = await type('mera bhai ne mujh per jan leva hamla kiya', engine(down));
  assert.doesNotMatch(text, /[a-z]/);
  assert.equal(text, 'मेरा भाई ने मुझ पर जान लेवा हमला किया');
});

test('Google too slow: the word waits no longer than the timeout, then Google is left aside', async () => {
  let calls = 0;
  let clock = 0;
  const never = () => {
    calls++;
    return new Promise<Response>(() => {});
  };
  const remote = googleSource(never, 50, () => clock);
  const started = Date.now();
  assert.equal(await remote(['hamla']), null);
  assert.ok(Date.now() - started < 1000);
  clock += 1000;
  assert.equal(await remote(['kiya']), null);
  assert.equal(calls, 1, 'asked again while left aside');
  clock += 60_000;
  void remote(['mera']);
  assert.equal(calls, 2);
});

test("Google's answer read, and a request's address", () => {
  assert.deepEqual(parseGoogle(['SUCCESS', [['mujh per', ['मुझ पर', 'मुझ पैर'], [], {}]]]), [
    ['मुझ', 'पर'],
    ['मुझ', 'पैर'],
  ]);
  assert.equal(parseGoogle(['FAILED_TO_PARSE_REQUEST_BODY']), null);
  assert.equal(parseGoogle(['SUCCESS', [['xyz', ['xyz'], [], {}]]]), null);
  assert.equal(parseGoogle(null), null);
  assert.equal(googleUrl(['mujh', 'per']), 'https://inputtools.google.com/request?text=mujh%20per&itc=hi-t-i0-und&num=6&cp=0&cs=1&ie=utf-8&oe=utf-8');
});

test('the words Google reads as fewer: the word alone', async () => {
  const asked: string[] = [];
  const remote: Remote = async (words) => {
    asked.push(words.join(' '));
    return words.length > 1 ? [['जानलेवा']] : [['लेवा']];
  };
  const written = await transliterate(['jan', 'leva'], { own: () => undefined, remote, local: () => null });
  assert.deepEqual(asked, ['jan leva', 'leva']);
  assert.equal(written.hindi, 'लेवा');
});

test('choices for the chips: Google\'s other readings of the word, never the word itself', async () => {
  const written = await transliterate(['me', 'usne', 'lathi', 'se', 'sir'], engine());
  assert.equal(written.hindi, 'सिर');
  assert.ok(written.choices.length > 0 && written.choices.length <= 3);
  assert.ok(!written.choices.includes('सिर'));
  assert.equal(written.choices[0], 'सर');
  assert.ok(!written.choices.some((c) => c.endsWith('\u094D')), `no word ending in a halant: ${written.choices.join(' ')}`);
});

test("Google's nukta where the Acts print none: दहेज़ → दहेज; ज़मीन as the everyday list writes it", async () => {
  const remote: Remote = async (words) => [words.map((w) => (w === 'dahej' ? 'दहेज़' : w === 'zameen' ? 'ज़मीन' : 'राम'))];
  assert.equal((await transliterate(['dahej'], engine(remote))).hindi, 'दहेज');
  assert.equal((await transliterate(['zameen'], engine(remote))).hindi, 'ज़मीन');
  assert.equal(suggester.siteSpelling('ज़ुबैर'), 'ज़ुबैर', 'a word the site does not know (a name) stays as it is');
});

test("a list's word offers the converter's other readings: fir → एफआईआर, or फिर", async () => {
  const fir = await transliterate(['fir'], engine());
  assert.equal(fir.hindi, 'एफआईआर');
  assert.ok(fir.choices.includes('फिर'), fir.choices.join(' '));
  assert.ok(!fir.choices.includes('एफआईआर'));
});

test("the site's converter: hamla, maar, chaku, gaon, per", () => {
  assert.equal(suggester.convertWord('hamla'), 'हमला');
  assert.equal(suggester.convertWord('maar'), 'मार');
  assert.equal(suggester.convertWord('chaku'), 'चाकू');
  assert.equal(suggester.convertWord('gaon'), 'गांव');
  assert.equal(suggester.convertWord('per'), 'पर');
});

test('English is never garbled: the words before a Hindi word stay as typed, and a clause after a Hindi one starts afresh', async () => {
  // Google stands in as the site's converter here, so no saved answer is needed.
  const stub: Remote = async (words) => [words.map((w) => suggester.convertWord(w) ?? w)];
  const roman = (w: string) => /^[A-Za-z',?.]+$/.test(w);
  // [sentence, the words that stay as typed (by index), the words that are Hindi]
  for (const [q, kept, hindi] of [
    // The review of PR K's final commit: an English clause, then a Hindi one.
    ['What should I do, pati roz marta hai', [0, 1, 2, 3], [7]],
    ['My husband beats me daily, kya karu', [0, 1, 2, 3, 4], [5, 6]],
    ['How can I get bail for my son, police ne pakad liya', [0, 1, 2, 3, 4, 5, 6, 7], [9, 10, 11]],
    // A Hindi clause, then an English one: both kept.
    ['police ne meri complaint nahi likhi, what should I do', [6, 7, 8, 9], [0, 1, 2, 3, 4, 5]],
    ['mera bhai hai; how can I help him', [3, 4, 5, 6, 7], [0, 1, 2]],
    // English, then a Hindi word: the words before it stay; it and the rest are Hindi.
    ['my husband ne mujhe ghar se nikal diya', [0, 1], [2, 3, 4, 5, 6, 7]],
    ['I don\'t know kya karu', [0, 1, 2], [3, 4]],
    // The sixth review: an English question after Hindi words with no comma; "my" alone after Hindi
    // words isn't English; a number's comma ends no clause.
    ['police ne FIR nahi likhi so what should I do now', [5, 6, 7, 8, 9, 10], [0, 1, 3, 4]],
    ['mujhe divorce chahiye how can I file the case', [3, 4, 5, 6, 7, 8], [0, 2]],
    ['maine paise diye but he is not returning my money', [3, 4, 5, 6, 7, 8, 9], [0, 1, 2]],
    ['pati ne mara, my saas bhi maarti hai', [3], [0, 1, 2, 4, 5, 6, 7]],
    ['usne 50,000 my bachche ke liye nahi diye', [2], [0, 3, 4, 5, 6, 7]],
    // The seventh review: "he is" after Hindi words is है इस; "what to do now" after them is English.
    ['mere pati ne complaint di he is baare me kya karu', [], [0, 1, 2, 3, 4, 5, 7, 8, 9, 10]],
    ['kya karu what to do now', [2, 3, 4, 5], [0, 1]],
    // The eighth review: a greeting, then a Hinglish clause opening on "my".
    ['Sir, my husband roz maarpeet karta hai', [1], [2, 3, 4, 5, 6]],
    ['please help, my bhai jail me hai', [2], [3, 4, 5, 6]],
    // The ninth review: "Mere" opening English; a name.
    ['Mere suspicion cannot be ground for arrest', [0, 1, 2, 3, 4, 5, 6], []],
    ['Mere pati roz marte hai', [], [0, 1, 2, 3, 4]],
  ] as const) {
    const out = await typeSentence(q.split(' '), engine(stub));
    const typed = q.split(' ');
    for (const k of kept) assert.equal(out[k], typed[k], `${q} → ${out.join(' ')}`);
    for (const k of hindi) assert.ok(!roman(out[k]!), `${q} → ${out.join(' ')}`);
  }
});

test('English stays as typed: every sentence of english.tsv, exactly; the Hinglish ones still in Hindi', async () => {
  const english = readFileSync(new URL('english.tsv', here), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#'));
  assert.ok(english.length >= 20);
  for (const line of english) assert.equal(await type(line), line);
  // No Hinglish sentence of the yardstick has a word of the list, nor reads as English.
  for (const s of sentences) {
    assert.deepEqual(s.roman.filter(isEnglishWord), [], s.roman.join(' '));
    assert.ok(!isEnglishSentence(s.roman), s.roman.join(' '));
  }
  assert.equal(await type('mere bhai ne mujhe hit kiya'), 'मेरे भाई ने मुझे हिट किया');
});

test('English: a word of the list is never converted; a sentence is English by its first word or two of its words', async () => {
  for (const w of ['my', 'when', 'also', 'they', "don't"]) assert.ok(isEnglishWord(w), w);
  // Hindi too, or borrowed by Hinglish: not on the list.
  for (const w of ['the', 'to', 'is', 'in', 'me', 'he', 'do', 'or', 'are', 'has', 'her', 'main', 'par', 'per', 'sir', 'police', 'case', 'hit', 'help', 'husband', 'land',
    'we', 'our', 'brother', 'mother', 'father', 'daughter', 'neighbour', 'house', 'people']) {
    assert.ok(!ENGLISH.has(w), w);
  }
  assert.equal((await transliterate(['my'], engine())).hindi, null);
  assert.ok(isEnglishSentence(['how']));
  assert.ok(isEnglishSentence(['my']));
  assert.ok(!isEnglishSentence(['but', 'police', 'ne']), 'but alone');
  assert.ok(!isEnglishSentence(['also', 'mujhe']), 'also alone');
  assert.ok(isEnglishSentence(['also', 'when']), 'a weak word and a strong one');
  assert.ok(!isEnglishSentence(['but', 'already', 'bata', 'diya']), 'two weak words');
  // A weak first word and a strong one later: English ("But my husband hit me", the review of PR J).
  assert.ok(isEnglishSentence(['But', 'my', 'husband', 'hit', 'me']));
  assert.ok(isEnglishSentence(['Today', 'police', 'arrested', 'my']));
  // "will": an auxiliary ("He will kill me"), and a noun on a law site ("meri will", वसीयत), which
  // the Hindi word before it tells.
  assert.ok(!isEnglishSentence(['meri', 'will', 'kaise', 'banaye']));
  assert.ok(!isEnglishSentence(['kya', 'will', 'ka', 'registration', 'zaruri', 'hai']));
  assert.ok(isEnglishSentence(['will', 'he', 'get', 'bail']));
  assert.ok(isEnglishSentence(['He', 'will', 'kill', 'me']));
  // A curly apostrophe (iOS) as the straight one.
  assert.ok(isEnglishWord('don’t'));
  assert.ok(isEnglishSentence(['I', 'don’t']));
  assert.ok(isEnglishSentence(['police', 'is', 'not', 'registering', 'my']));
  assert.ok(!isEnglishSentence(['police', 'is', 'not']));
  assert.ok(!isEnglishSentence([]));
  // A labelled set from the reviews of PR J: Hinglish that mixes in English words of the list is
  // Hinglish (a Hindi word of `HINGLISH` decides it); English with no Hindi word is English.
  const hinglish = [
    'mera husband roz marta hai and dahej mangta hai what to do',
    'kya koi solution hai for this',
    'pati every month kharcha nahi deta because uski dusri shaadi hai',
    'bhai ne 2 saal ago zameen par kabza kar liya any idea',
    'sir mujhe bail chahiye but kaise milegi any idea',
    'mera registration already done hai',
    'but police ne kuch nahi kiya',
    'meri will kaise banaye',
    // The review of PR K: "will" second is a will (वसीयत) here; a Hindi word later decides the rest.
    'Papa will likh kar gaye the',
    'Dadaji will bana kar gaye the par chacha nahi maan rahe',
    'police will case darj karegi kya',
    'Mummy will banana chahti hai',
    'my husband ne mujhe ghar se nikal diya',
    'this case me kya hoga',
    'Abhi police ne meri complaint nahi likhi',
    // The review of PR K's final commit: "he is" later in a sentence is है इस.
    'maine complaint di he is baare me batao',
    'pati roz marpeet karta he is baare me batao',
    'pati he is liye pareshan',
    // English questions opening with "Is" (2026-12-13): "is" before a noun is still इस.
    'is case me kya hoga', 'is baat ka kya matlab hai', 'is mamle me kya karu', 'is case me bail possible hai',
    'is section me kya likha hai', 'are bhai meri madad karo', 'kya ye legal hai', 'is ladke ne mujhe mara',
    // Its review: a verdict word before "hai" decides nothing; nor after a Hindi clause.
    'is marriage legal hai kya', 'is agreement valid hai ya nahi', 'is jagah safe hai kya', 'is jagah safe to hai',
    'is tarah divorce possible hai kya', 'are sir bail possible hai kya', 'maine shaadi ki hai, is shaadi legal hai',
    // The review of 480aa71: a section number is not "a"; other spellings of me/par; "to" (तो) after
    // possible, valid.
    'is 498A case me kya hoga', 'are 498A me bail milegi kya', 'is case mei bail possible?', 'is FIR pr action possible?',
    'is baar bail possible to hai?', 'is challan valid to nahi hai?',
    // The review of a272c79: "to" after legal, mandatory; "or" (और); after a greeting.
    'is baar FIR mandatory to hai?', 'is tarah recording legal to hai?', 'is shaadi legal or valid hai',
    'Sir, is baar bail possible?', 'bhai, is baar bail possible?',
    // The review of cb8e504: a Hindi noun before the verdict word; "and", "for", "but" after it; अरे है, हद है.
    'is baar bail possible?', 'are sir bail possible?', 'is shaadi valid?', 'is jagah parking allowed?',
    'is shaadi legal and valid hai?', 'is jagah safe for bachche hai kya',
    // The fourth review: an acronym or a section number after a Hindi word; "and".
    'is baar FIR possible?', 'are bhai FIR mandatory?', 'are sir FIR possible?', 'is saal 498A bailable?', 'is shaadi legal and valid?',
    'is dafa FIR possible?', 'is maamle FIR possible?', 'are dost FIR mandatory?', 'are ji FIR mandatory?',
    'are he bhagwan ye kya ho gaya', 'are he ram ab kya karu', 'mujhe mara are he bhagwan', 'had he yaar police ki',
  ];
  const english = [
    'He will kill me', 'We will file a case', 'my husband will divorce me', 'he will beat me again',
    // The review of PR K: a subject and an auxiliary anywhere; "ji" and names typed with a capital.
    'Now he will kill me', 'So he will kill me', 'He is beating me', 'it is my land',
    'Sir ji how can I get bail for my son', 'My landlord Sharma ji is not returning my security deposit',
    'My son Abhi was arrested yesterday', 'I live in Gaya and my husband beats me',
    'My daughter Diya was harassed at school', 'Namaste ji what should I do if police is not filing my FIR',
    'But my husband hit me', 'Today police arrested my son', 'Yesterday my husband hit me',
    'police is not registering my complaint', 'we have a land dispute with our relatives',
    // The review of PR K's final commit: "mere" the English word, names in lower case or first.
    'What is the punishment for mere possession of ganja', 'can i file a case for a mere slap',
    'Abhi was arrested yesterday', 'my daughter diya was harassed at school', 'i live in gaya and my husband beats me',
    // English questions opening with "Is", "Are", "Am" (2026-12-13).
    'Is section 498A still valid under BNS?', 'Is it legal to record a call', 'Is live in relationship legal in India',
    'is there any law against dowry', 'Are you a lawyer', 'Is FIR mandatory?', 'Am I allowed to record a call',
    'Is dowry a crime in India?', 'Has anyone filed a case against me?', 'Are police allowed to arrest a woman at night?',
    // The review of 480aa71: a greeting clause first; a later verdict word; "or not".
    'Is cheque bounce a criminal offence?', 'Is case law valid in India?', 'Is case diary admissible in court?',
    // A section number first ("498A" is no article): the English after it as before.
    '376D can be compounded?', '498A how can I get bail', 'Is second marriage legal or not?', 'Is FIR mandatory or optional?',
  ];
  // While typing: not English before the deciding word ("is section 498A still" may still be Hinglish).
  for (const q of ['is', 'is case', 'is section 498A still', 'are bhai', 'is case me bail', 'is marriage legal', 'are sir bail possible', 'Is FIR mandatory']) assert.ok(!isEnglishSentence(q.split(' ')), q);
  // After Hindi words, "is it …" starts the English.
  assert.equal(englishFrom('mujhe nahi pata is it legal'.split(' ')), 3);
  for (const q of hinglish) assert.ok(!isEnglishSentence(q.split(' ')), q);
  // The "is …", "are …" ones at every prefix too, as the box decides word by word.
  for (const q of hinglish.filter((h) => /^(is|are) /i.test(h))) {
    const w = q.split(' ');
    for (let i = 1; i <= w.length; i++) assert.ok(!isEnglishSentence(w.slice(0, i)), w.slice(0, i).join(' '));
  }
  // "will" second, before the Hindi word comes: not English yet ("Papa will …").
  for (const q of ['Papa will', 'Papa will likh', 'police will case darj', 'Dadaji will bana']) assert.ok(!isEnglishSentence(q.split(' ')), q);
  for (const q of english) assert.ok(isEnglishSentence(q.split(' ')), q);
  // Where the English begins: after the last clause with a Hindi word, or the last clause alone.
  assert.equal(englishFrom('police ne meri complaint nahi likhi, what should I do'.split(' ')), 6);
  // After Hindi words one English word isn't enough ("what" itself is never converted); two are.
  assert.equal(englishFrom(['police', 'ne', 'likhi', ',', 'what']), null);
  assert.equal(englishFrom(['police', 'ne', 'likhi', ',', 'what', 'should']), 4);
  assert.equal(englishFrom('police ne FIR nahi likhi so what should'.split(' ')), 5);
  assert.equal(englishFrom('usne 50 , 000 my bachche'.split(' ')), null);
  assert.equal(englishFrom('Today, police arrested my son'.split(' ')), 0);
  // The last clause alone, after one that isn't English, by the stricter form: "my" and one word
  // aren't enough ("Sir, my husband roz maarpeet karta hai" is Hinglish; live reads both alike).
  assert.equal(englishFrom('Please help, my husband beats me'.split(' ')), null);
  assert.equal(englishFrom('Please help, how can I get bail'.split(' ')), 0);
  assert.equal(englishFrom('Sir, my husband roz maarpeet karta'.split(' ')), null);
  assert.equal(englishFrom('What should I do, pati roz marta hai'.split(' ')), null);
  assert.equal(englishFrom('mera bhai, jo police me hai'.split(' ')), null);
  // Every word of HINGLISH is Hindi only: none is on the English list, none in an English sentence.
  assert.deepEqual([...HINGLISH].filter((w) => ENGLISH.has(w)), []);
  // Nouns Hinglish borrows stay Hinglish: "mere father ne" is Hindi, not English.
  assert.ok(!isEnglishSentence(['mere', 'father', 'ne', 'meri', 'mother', 'ko', 'mara']));
  assert.ok(!isEnglishSentence(['meri', 'daughter', 'ko', 'pareshan', 'karte', 'hain']));
  // One strong English word first makes the sentence English; a weak one needs a second.
  assert.ok(isEnglishSentence(['my', 'father', 'beat', 'me']));
  assert.ok(!isEnglishSentence(['and', 'phir', 'usne', 'mara']));
  // An auxiliary second makes it English whatever the first word: "we have …".
  assert.ok(isEnglishSentence(['we', 'have']));
  assert.ok(!isEnglishSentence(['we', 'log']));
  // A mark ends a word, and stays: "karu?" → "करूं?".
  assert.equal(await type('police ne fir nahi likhi, ab kya karu?'), 'पुलिस ने एफआईआर नहीं लिखी, अब क्या करूं?');
});
