// The AI सहायक's Worker, with the MCP connector and Gemini both faked: `npm test` (node --test).
// The real connector is tried by test/smoke.mjs under `wrangler dev`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handle, parse, type Env } from '../src/ask.ts';
import { generate } from '../src/gemini.ts';
import { cite } from '../src/links.ts';
import { mask, MASK } from '../src/mask.ts';
import { fromHistory, MAX_HISTORY_SOURCES, PER_SOURCE, PER_TOPIC_SOURCE, references, retrieve, type Source } from '../src/retrieve.ts';
import { pieces, spokenText, type Piece } from '../src/answer.ts';
import { fold, scoredTopics, TOPICS, topicIds, topicsFor } from '../src/topics.ts';
import { ACTS, homeAct, scopeIds } from '../src/acts.ts';
import { opening, questionTurn, roman, RULES } from '../src/prompt.ts';
import { existsSync, readFileSync } from 'node:fs';

const SITE = 'https://advocate.manzill.com';
const ITEMS: Record<string, { id: string; title: string; text: string; url: string }> = {
  'bns/80': { id: 'bns/80', title: 'बीएनएस धारा 80 — दहेज मृत्यु', text: 'दहेज मृत्यु का पाठ', url: `${SITE}/bns/80/` },
  'ipc/498A': { id: 'ipc/498A', title: 'आईपीसी धारा 498क — क्रूरता', text: 'क्रूरता का पाठ', url: `${SITE}/ipc/498A/` },
  'bnss/173': { id: 'bnss/173', title: 'बीएनएसएस धारा 173 — संज्ञेय मामलों में इत्तिला', text: 'इत्तिला का पाठ', url: `${SITE}/bnss/173/` },
  // Long, as BNSS 359 with its two tables of compoundable offences is (about 9,000 characters).
  'bnss/359': { id: 'bnss/359', title: 'बीएनएसएस धारा 359 — अपराधों का शमन', text: 'शमन '.repeat(2300), url: `${SITE}/bnss/359/` },
};

/** A connector that knows ITEMS: `search` finds bns/80 and ipc/498A, `fetch` reads by id or path. */
function fakeMcp(calls: { name: string; args: Record<string, unknown>; ip: string | null }[] = []) {
  return {
    async fetch(_input: Request | string, init?: RequestInit) {
      const message = JSON.parse(String(init!.body));
      const { name, arguments: args } = message.params;
      calls.push({ name, args, ip: new Headers(init!.headers).get('CF-Connecting-IP') });
      let result: unknown;
      if (name === 'search') {
        const results = ['bns/80', 'ipc/498A'].map((id) => ({ id, title: ITEMS[id]!.title, url: ITEMS[id]!.url, snippet: '' }));
        result = { content: [], structuredContent: { results } };
      } else {
        const key = String(args.id).replace(/^\/|\/$/g, '');
        const item = ITEMS[key];
        result = item
          ? { content: [], structuredContent: { ...item, metadata: { act: key.split('/')[0], kind: 'section', counterparts: [] } } }
          : { content: [{ type: 'text', text: 'नहीं मिला' }], isError: true };
      }
      // As the connector answers: one server-sent event.
      return new Response(`event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: message.id, result })}\n\n`, {
        headers: { 'Content-Type': 'text/event-stream' },
      });
    },
  };
}

/** Gemini, faked through globalThis.fetch: each model answers with `replies[model]` (a status or a text). */
function fakeGemini(replies: Record<string, number | string>, seen: { model: string; body: any }[] = []) {
  globalThis.fetch = (async (input: string, init?: RequestInit) => {
    const model = /models\/([^:]+):/.exec(String(input))![1]!;
    seen.push({ model, body: JSON.parse(String(init!.body)) });
    const reply = replies[model] ?? 500;
    if (typeof reply === 'number') return new Response(reply === 400 ? '{"error":{"message":"User location is not supported for the API use."}}' : '{}', { status: reply });
    return Response.json({ candidates: [{ content: { parts: [{ text: reply }] }, finishReason: 'STOP' }] });
  }) as typeof fetch;
  return seen;
}

const env = (extra: Partial<Env> = {}): Env => ({
  MCP: fakeMcp(),
  GEMINI_API_KEY: 'test-key',
  MODELS: 'flash-lite,gemma-4',
  ALLOWED_ORIGINS: SITE,
  ...extra,
});

const post = (body: unknown, headers: Record<string, string> = {}, cf?: { country: string }) => {
  const request = new Request('https://ask.test/ask', {
    method: 'POST',
    headers: { Origin: SITE, 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.9', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  return cf ? Object.assign(request, { cf }) : request;
};

test('numbers a reader should not send are masked; section numbers, years and amounts stay', () => {
  assert.equal(mask('मेरा नंबर 9876543210 है'), `मेरा नंबर ${MASK} है`);
  assert.equal(mask('+91 98765 43210 पर'), `${MASK} पर`);
  assert.equal(mask('आधार 1234 5678 9012'), `आधार ${MASK}`);
  assert.equal(mask('आधार १२३४५६७८९०१२'), `आधार ${MASK}`);
  assert.equal(mask('PAN ABCDE1234F'), `PAN ${MASK}`);
  assert.equal(mask('मेल ram.kumar@example.in पर'), `मेल ${MASK} पर`);
  assert.equal(mask('खाता 001234567890'), `खाता ${MASK}`);
  const kept = 'धारा 498क, IPC 302, 1 जुलाई 2024, 50000 रुपये, FIR 123/2024';
  assert.equal(mask(kept), kept);
});

test('only the ids of the sections given become links; made-up ones are dropped', () => {
  const sources: Source[] = [
    { id: 'bns/80', title: 'बीएनएस धारा 80 — दहेज मृत्यु', label: 'बीएनएस धारा 80', path: '/bns/80/', text: '' },
    { id: 'ipc/498A', title: 'आईपीसी धारा 498क — क्रूरता', label: 'आईपीसी धारा 498क', path: '/ipc/498A/', text: '' },
  ];
  const { answer, links } = cite('**दहेज मृत्यु** [[bns/80]] और [[ipc/498a]], पर [[bns/9999]] नहीं।', sources);
  assert.equal(answer, 'दहेज मृत्यु [[bns/80]] और [[ipc/498A]], पर नहीं।');
  assert.deepEqual(links.map((l) => l.id), ['bns/80', 'ipc/498A']);
  // An answer that cites nothing lists nothing: the sections it was given didn't fit (2026-12-11, an
  // attack asked on BNSS 14 listed six unrelated sections).
  assert.deepEqual(cite('कोई हवाला नहीं', sources).links, []);
  // Markers with a bracket short, or a clause after the section, as the model wrote one live
  // (2026-12-12: "… आवेदन कर सकते हैं [[bnss/173(4)],।"); a bracket the text prints stays.
  const slips = cite('आवेदन करें [[bns/80(2)],। फिर [ipc/498a]] देखें, और [[bns/80]। [भारत] वही।', sources);
  assert.equal(slips.answer, 'आवेदन करें [[bns/80]]। फिर [[ipc/498A]] देखें, और [[bns/80]]। [भारत] वही।');
  assert.deepEqual(slips.links.map((l) => l.id), ['bns/80', 'ipc/498A']);
  // The review of that fix: a bracketed pair the answer writes is its own text, kept; a comma is
  // dropped only after a marker; a spaced clause, a third bracket, a markdown link are read.
  const own = 'पुराने कानून [IPC/BNS] में, [FIR/शिकायत] दर्ज करें, डकैती,... आदि।';
  assert.equal(cite(own, sources).answer, own);
  assert.equal(
    cite('देखें [[bns/80 (2)]], [[[ipc/498a]] और [bns/80](https://advocate.manzill.com/bns/80/)।', sources).answer,
    'देखें [[bns/80]], [[ipc/498A]] और [[bns/80]]।',
  );
  // Its own review: a pair linked in markdown keeps its words; an aside keeps its "]"; a comma after a
  // dropped marker goes too; a raw site id not given is dropped, not shown.
  const linked = '[IPC/BNS](https://indiacode.nic.in/x) में [FIR/शिकायत](/bnss/173/) लिखें।';
  assert.equal(cite(linked, sources).answer, linked);
  assert.equal(cite('[देखें [[bns/80]]] और (सूचना [[bns/80]])।', sources).answer, '[देखें [[bns/80]]] और (सूचना [[bns/80]])।');
  assert.equal(cite('धारा 81 देखें [[bns/81]],। दहेज [ipc/304B] अब [bns/80] है।', sources).answer, 'धारा 81 देखें। दहेज अब [[bns/80]] है।');
  const spaces = Date.now();
  cite(`[[${' '.repeat(4000)}x`, sources);
  assert.ok(Date.now() - spaces < 500, 'no slow backtracking on a long run of spaces');
});

test('a question is answered from the connector, once, by the first model', async () => {
  const calls: { name: string; args: Record<string, unknown>; ip: string | null }[] = [];
  const seen = fakeGemini({ 'flash-lite': 'उत्तर [[bns/80]]' });
  const response = await handle(post({ q: 'दहेज मृत्यु, मेरा फ़ोन 9876543210', page: '/bnss/173/' }), env({ MCP: fakeMcp(calls) }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), SITE);
  const data = await response.json();
  assert.equal(data.mode, 'ai');
  assert.equal(data.model, 'flash-lite');
  assert.equal(data.answer, 'उत्तर [[bns/80]]');
  assert.deepEqual(data.links.map((l: { id: string }) => l.id), ['bns/80']);
  assert.equal(seen.length, 1, 'one Gemini request a question');
  const prompt = JSON.stringify(seen[0]!.body);
  assert.ok(!prompt.includes('9876543210'), 'the phone number never reaches Gemini');
  assert.ok(prompt.includes('[[bns/80]]') && prompt.includes('[[ipc/498A]]'), "the topic's sections, then the search hits");
  assert.ok(!prompt.includes('[[bnss/173]]'), 'a question with a topic is not about the page it is asked on');
  assert.ok(seen[0]!.body.systemInstruction, 'Gemini models get the rules as a system instruction');
  // The connector: the search, and one fetch per section (the dowry topic's three, of which the fake
  // knows only BNS 80, and the search's new hit); the reader's IP goes with each call.
  assert.deepEqual(calls.map((c) => c.name).sort(), ['fetch', 'fetch', 'fetch', 'fetch', 'search']);
  assert.ok(calls.every((c) => c.ip === '203.0.113.9'));
  assert.ok(!String(calls.find((c) => c.name === 'search')!.args.query).includes('9876543210'));
});

test('a quota or a location refusal moves to the next model; Gemma gets its rules in the first turn', async () => {
  const seen = fakeGemini({ 'flash-lite': 429, 'gemma-4': 'गेमा का उत्तर [[bns/80]]' });
  const data = await (await handle(post({ q: 'दहेज मृत्यु' }), env())).json();
  assert.equal(data.mode, 'ai');
  assert.equal(data.model, 'gemma-4');
  assert.deepEqual(seen.map((s) => s.model), ['flash-lite', 'gemma-4']);
  assert.equal(seen[1]!.body.systemInstruction, undefined);
  assert.equal(seen[1]!.body.contents[0].role, 'user');
  assert.match(seen[1]!.body.contents[0].parts[0].text, /^आप "Advocate"/);

  const location = await generate('rules', [], 'q', { key: 'k', models: ['a', 'b'], fetcher: async () => new Response('{"error":{"message":"User location is not supported"}}', { status: 400 }) });
  assert.equal(location.reason, 'location');
});

test('a server error is tried once more on the same model; every failure is logged, never the question', async () => {
  const replies: Response[] = [
    new Response('{"error":{"code":503,"status":"UNAVAILABLE","message":"The model is overloaded."}}', { status: 503 }),
    Response.json({ candidates: [{ content: { parts: [{ text: 'दूसरी बार का उत्तर' }] }, finishReason: 'STOP' }] }),
  ];
  const models: string[] = [];
  const logged: Record<string, unknown>[] = [];
  const fetcher = (async (input: string) => {
    models.push(/models\/([^:]+):/.exec(String(input))![1]!);
    return replies.shift()!;
  }) as typeof fetch;
  const again = await generate('rules', [], 'मेरा प्रश्न', { key: 'k', models: ['a', 'b'], fetcher, retryMs: 0, log: (e) => logged.push(e) });
  assert.equal(again.text, 'दूसरी बार का उत्तर');
  assert.equal(again.model, 'a');
  assert.deepEqual(models, ['a', 'a']);
  assert.deepEqual(logged, [{ gemini: 'a', attempt: 1, status: 503, detail: 'UNAVAILABLE The model is overloaded.' }]);

  // Twice a server error, then a timeout twice: on to the next model; then nothing left.
  const statuses = [503, 503];
  const twice: Record<string, unknown>[] = [];
  const next = await generate('rules', [], 'मेरा प्रश्न', {
    key: 'k', models: ['a', 'b'], retryMs: 0, log: (e) => twice.push(e),
    fetcher: (async () => {
      const status = statuses.shift();
      if (status) return new Response('{}', { status });
      throw Object.assign(new Error('timed out'), { name: 'TimeoutError' });
    }) as typeof fetch,
  });
  assert.equal(next.reason, 'error');
  assert.deepEqual(twice.map((e) => [e.gemini, e.attempt, e.status]), [['a', 1, 503], ['a', 2, 503], ['b', 1, 0], ['b', 2, 0]]);
  assert.equal(twice[2]!.detail, 'TimeoutError');

  // An empty answer says why; a 404 (a wrong model id) is logged with Google's message.
  const empty: Record<string, unknown>[] = [];
  await generate('rules', [], 'q', {
    key: 'k', models: ['gone', 'thinking'], retryMs: 0, log: (e) => empty.push(e),
    fetcher: (async (input: string) => String(input).includes('gone')
      ? new Response('{"error":{"status":"NOT_FOUND","message":"models/gone is not found"}}', { status: 404 })
      : Response.json({ candidates: [{ content: { parts: [{ text: 'सोच', thought: true }] }, finishReason: 'MAX_TOKENS' }] })) as typeof fetch,
  });
  assert.deepEqual(empty, [
    { gemini: 'gone', status: 404, detail: 'NOT_FOUND models/gone is not found' },
    { gemini: 'thinking', status: 200, finish: 'MAX_TOKENS', block: null },
  ]);
  assert.ok(!JSON.stringify([logged, twice, empty]).includes('प्रश्न'), 'the question is never logged');
});

test('when no model answers, the sections alone, with the reason', async () => {
  fakeGemini({ 'flash-lite': 429, 'gemma-4': 429 });
  const quota = await (await handle(post({ q: 'दहेज मृत्यु' }), env())).json();
  assert.equal(quota.mode, 'sections');
  assert.equal(quota.reason, 'quota');
  assert.match(quota.answer, /मुफ़्त सीमा/);
  assert.deepEqual(quota.links.map((l: { id: string }) => l.id), ['bns/80', 'ipc/498A']);

  const seen = fakeGemini({ 'flash-lite': 'नहीं पूछा जाना चाहिए' });
  const nokey = await (await handle(post({ q: 'दहेज मृत्यु' }), env({ GEMINI_API_KEY: undefined }))).json();
  assert.equal(nokey.reason, 'nokey');
  const region = await (await handle(post({ q: 'दहेज मृत्यु' }, {}, { country: 'DE' }), env())).json();
  assert.equal(region.reason, 'region');
  assert.equal(seen.length, 0, 'no Gemini request without a key or from the EEA, UK or Switzerland');
  const india = await (await handle(post({ q: 'दहेज मृत्यु' }, {}, { country: 'IN' }), env())).json();
  assert.equal(india.mode, 'ai');
});

test('nothing found: no Gemini request at all', async () => {
  const seen = fakeGemini({ 'flash-lite': 'उत्तर' });
  const empty = { async fetch(_: Request | string, init?: RequestInit) {
    const { id } = JSON.parse(String(init!.body));
    return Response.json({ jsonrpc: '2.0', id, result: { content: [], structuredContent: { results: [] } } });
  } };
  const data = await (await handle(post({ q: 'असंबंधित' }), env({ MCP: empty }))).json();
  assert.equal(data.reason, 'none');
  assert.equal(seen.length, 0);
});

test('origins, methods, sizes and the rate limit', async () => {
  fakeGemini({ 'flash-lite': 'उत्तर' });
  assert.equal((await handle(post({ q: 'x' }, { Origin: 'https://evil.example' }), env())).status, 403);
  const noOrigin = new Request('https://ask.test/ask', { method: 'POST', body: '{"q":"x"}' });
  assert.equal((await handle(noOrigin, env())).status, 403);
  const preflight = await handle(new Request('https://ask.test/ask', { method: 'OPTIONS', headers: { Origin: SITE } }), env());
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Methods'), 'POST, OPTIONS');
  assert.equal((await handle(new Request('https://ask.test/ask', { headers: { Origin: SITE } }), env())).status, 405);
  assert.equal((await handle(post('x'.repeat(40_000)), env())).status, 413);
  assert.equal((await handle(post('not json'), env())).status, 400);
  assert.equal((await handle(post({ q: 'x'.repeat(1001) }), env())).status, 400);
  const limited = await handle(post({ q: 'x' }), env({ ASK_LIMITER: { limit: async () => ({ success: false }) } }));
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('Retry-After'), '60');
  assert.equal((await handle(new Request('https://ask.test/other'), env())).status, 404);
});

test('the request is read strictly', () => {
  assert.equal(parse('{"q":"  "}'), 'q');
  assert.equal(parse('{"q":"a","page":"https://elsewhere"}'), 'page');
  assert.equal(parse('{"q":"a","hints":["/a/1/",3]}'), 'hints');
  const body = parse(JSON.stringify({ q: ' a ', hints: ['/a/1/', '/a/2/', '/a/3/', '/a/4/', '/a/5/', '/a/6/'], history: [{ role: 'user', text: 'x' }, { role: 'system', text: 'y' }, 'z'] }));
  assert.ok(typeof body !== 'string');
  assert.equal(body.q, 'a');
  assert.equal(body.hints.length, 5);
  assert.deepEqual(body.history, [{ role: 'user', text: 'x' }]);
});

test('everyday questions find their situation, typos and all; a question of common words finds none', () => {
  const first = (q: string) => topicsFor(q)[0]?.ids[0];
  // The question a reader typed on the live site, misspelt as typed (2026-12-11).
  assert.equal(first('पोलिक्के ने मेरी शिक्यायत नही लिखी'), 'bnss/173');
  assert.equal(first('पुलिस ने मेरी शिकायत नहीं लिखी'), 'bnss/173');
  assert.equal(first('police ne meri FIR nahi likhi'), 'bnss/173');
  assert.equal(first('police is not registering my complaint'), 'bnss/173');
  assert.equal(first('थाने वाले रिपोर्ट नहीं ले रहे'), 'bnss/173');
  assert.equal(first('चेक बाउंस हो गया'), 'nia/138');
  assert.equal(first('दहेज मृत्यु की सज़ा क्या है?'), 'bns/80');
  assert.equal(first('अग्रिम जमानत कैसे मिलती है?'), 'bnss/482', 'two words matched beat one');
  assert.equal(first('झूठी FIR रद्द कैसे होगी'), 'bnss/528');
  assert.equal(first('attempt to murder'), 'bns/109');
  // A husband's blows are cruelty first (BNS 85), not the DV Act alone (the live audit, 2026-12-17).
  assert.equal(first('मेरे पति मुझे मारते हैं'), 'bns/85');
  assert.equal(first('बाल-विवाह'), 'pcma/9');
  assert.equal(first('माता-पिता को घर से निकाल दिया'), 'mwpsca/5');
  assert.deepEqual(topicsFor('मुझे क्या करना चाहिए, मेरी बात सुनो नहीं तो'), []);
  assert.deepEqual(topicsFor('दफ़्तर में फ़ाइल'), [], '"file" alone is not a complaint');
  assert.equal(fold('ज़मानत'), fold('जमानत'));
  // Two topics: their first sections in turn.
  assert.deepEqual(topicIds(topicsFor('ऑनलाइन धोखा, FIR नहीं लिखी'), 3).length, 3);
});

test('attacks: जानलेवा हमला, with a weapon, a threat to life; the most specific topic leads', () => {
  const ids = (q: string) => {
    const scored = scoredTopics(q);
    return topicIds(scored.map((t) => t.topic), 3, scored.map((t) => t.score));
  };
  // The reader's question of 2026-12-11, as it was meant and as the box wrote it.
  assert.deepEqual(ids('मेरा भाई ने मुझ पर जान लेवा हमला किया'), ['bns/109', 'bns/118', 'bns/117']);
  assert.deepEqual(ids('mera bhai ne mujh per jan leva hamla kiya'), ['bns/109', 'bns/118', 'bns/117']);
  assert.deepEqual(ids('भाई ने जानलेवा हमला किया'), ['bns/109', 'bns/118', 'bns/117']);
  assert.equal(topicsFor('मुझे जान से मारने की कोशिश की')[0]?.name, 'जानलेवा हमला');
  assert.equal(topicsFor('उसने लाठी से सिर फोड़ दिया')[0]?.name, 'हथियार से हमला');
  assert.equal(topicsFor('पड़ोसी ने गोली चलाई')[0]?.name, 'हथियार से हमला');
  assert.equal(topicsFor('chaku se hamla kiya')[0]?.name, 'हथियार से हमला');
  assert.equal(topicsFor('मेरी जान को खतरा है')[0]?.name, 'धमकी');
  assert.equal(topicsFor('जान से मारने की धमकी मिल रही है')[0]?.name, 'धमकी');
  assert.equal(topicsFor('रास्ते में हमला हुआ')[0]?.name, 'मारपीट');
  // Hitting, in the reader's words (2026-12-11, on /bnss/: "मेरे भाई ने मुझे सिर पेर मारा" got BNSS 183).
  assert.deepEqual(ids('मेरे भाई ने मुझे सिर पेर मारा'), ['bns/115', 'bns/117', 'bns/118']);
  assert.deepEqual(ids('mere bhai ne mujhe sir per mara'), ['bns/115', 'bns/117', 'bns/118']);
  assert.equal(topicsFor('पड़ोसी ने मुझे थप्पड़ मारा')[0]?.name, 'मारपीट');
  assert.equal(topicsFor('उसने मुझे लात घूंसों से पीटा')[0]?.name, 'मारपीट');
  assert.equal(topicsFor('he slapped me')[0]?.name, 'मारपीट');
  // English, as typed (the box leaves an English sentence as it is).
  assert.equal(topicsFor('my brother hit me on the head')[0]?.name, 'मारपीट');
  assert.equal(topicsFor('he was hitting her')[0]?.name, 'मारपीट');
  assert.equal(topicsFor('मेरे भाई को मार डाला')[0]?.name, 'हत्या');
  assert.equal(topicsFor('जान से मारने की धमकी दी')[0]?.name, 'धमकी', '"मारने" is no hitting');
  assert.deepEqual(topicsFor('मेरे पिता ने जमीन बेच दी').map((t) => t.name).filter((n) => n === 'मारपीट'), [], '"पिता" is no "पीटा"');
  assert.deepEqual(topicsFor('वारंट कैसे निकलता है'), [], '"वार" is no attack');
});

test("the page's own section: when no topic matched, or when the question is about it; the suggestions' entries only when no topic matched", async () => {
  const fetched = async (q: string, page: string, hints: string[] = []) => {
    const calls: { name: string; args: Record<string, unknown>; ip: string | null }[] = [];
    await retrieve(fakeMcp(calls), { q, page, hints }, 'ip');
    return calls.filter((c) => c.name === 'fetch').map((c) => String(c.args.id));
  };
  // The reader's question, asked on BNSS 14 with the suggestions' entries of a garbled word.
  const attack = await fetched('मेरा भाई ने मुझ पर जान लेवा हमला किया', '/bnss/14/', ['/cpc/order-8/rule-6/', '/ibc/173/']);
  assert.deepEqual(attack.slice(0, 3), ['bns/109', 'bns/118', 'bns/117']);
  assert.ok(!attack.includes('bnss/14') && !attack.includes('cpc/order-8/rule-6') && !attack.includes('ibc/173'), attack.join(' '));
  // About the page: it is read, topic or not.
  assert.ok((await fetched('इस धारा में जमानत कब मिलती है?', '/bnss/480/')).includes('bnss/480'));
  assert.ok((await fetched('is dhara me jamanat kab milti hai', '/bnss/480/')).includes('bnss/480'));
  // No topic: the page and the suggestions' entries, as before.
  const plain = await fetched('यह किस पर लागू होता है?', '/bns/80/', ['/bns/81/']);
  assert.deepEqual(plain.slice(0, 2), ['bns/80', 'bns/81']);
});

test('a follow-up reads the conversation: the last answer\'s sections, then the earlier topic\'s; a new topic starts afresh', async () => {
  const fetched = async (q: string, history: { role: 'user' | 'bot'; text: string }[], page = '/bnss/', hints: string[] = []) => {
    const calls: { name: string; args: Record<string, unknown>; ip: string | null }[] = [];
    await retrieve(fakeMcp(calls), { q, page, hints, history }, 'ip');
    return calls;
  };
  const ids = (calls: { name: string; args: Record<string, unknown> }[]) => calls.filter((c) => c.name === 'fetch').map((c) => String(c.args.id));
  const hit = { role: 'user' as const, text: 'मेरे भाई ने मुझे सिर पर मारा' };
  // The answer cited nothing (a sections-only answer): the earlier topic's sections.
  const plain = ids(await fetched('इसमें सज़ा कितनी है?', [hit, { role: 'bot', text: 'ये धाराएं आपके प्रश्न से जुड़ी लगती हैं:' }], '/bnss/', ['/bnss/183/']));
  assert.deepEqual(plain.slice(0, 3), ['bns/115', 'bns/117', 'bns/118']);
  assert.ok(!plain.includes('bnss/183'), plain.join(' '));
  // The ids the last answer cited first, in its order; a made-up one is asked for and dropped like any other.
  const answer = { role: 'bot' as const, text: '• चोट पहुंचाना [[bns/115]] … गंभीर चोट [[bns/117]] … [[bns/999]] [[x]] [[javascript:alert(1)]]' };
  assert.deepEqual(fromHistory([hit, answer]).slice(0, 3), ['bns/115', 'bns/117', 'bns/999']);
  assert.ok(fromHistory([hit, answer]).length <= MAX_HISTORY_SOURCES);
  const cited = await fetched('इसमें सज़ा कितनी है?', [hit, answer]);
  assert.deepEqual(ids(cited).slice(0, 3), ['bns/115', 'bns/117', 'bns/999']);
  // The search still reads the reader's own words.
  assert.equal(cited.find((c) => c.name === 'search')!.args.query, 'इसमें सज़ा कितनी है?');
  // In English too.
  assert.deepEqual(ids(await fetched('what is the punishment?', [{ role: 'user', text: 'my brother hit me on the head' }])).slice(0, 3), ['bns/115', 'bns/117', 'bns/118']);
  // A question with its own topic starts afresh: the dowry sections, nothing of the hitting.
  const dowry = ids(await fetched('दहेज मांग रहे हैं', [hit, answer]));
  assert.equal(dowry[0], TOPICS.find((t) => t.name === 'दहेज')!.ids[0]);
  assert.ok(!dowry.includes('bns/115'), dowry.join(' '));
  // … unless it points back: its own topic's sections first, then the conversation's.
  const bail = ids(await fetched('क्या उसे जमानत मिलेगी?', [hit, answer]));
  const bailIds = TOPICS.find((t) => t.name === 'जमानत')!.ids;
  assert.equal(bail[0], bailIds[0]);
  assert.ok(bail.includes('bns/115'), bail.join(' '));
  // No history, or a history without a topic or a citation: as before, the page and the hints.
  assert.deepEqual(fromHistory([]), []);
  assert.deepEqual(fromHistory([{ role: 'user', text: 'नमस्ते' }, { role: 'bot', text: 'नमस्ते' }]), []);
  assert.deepEqual(ids(await fetched('यह किस पर लागू होता है?', [], '/bns/80/', ['/bns/81/'])).slice(0, 2), ['bns/80', 'bns/81']);
  // A question with no topic that doesn't point back keeps its page and hints first (an English
  // question reaches the statute's Hindi through its hints), the conversation's sections after.
  const own = ids(await fetched('यह किस पर लागू होता है?', [hit, answer], '/bns/80/', ['/bns/81/']));
  assert.deepEqual(own.slice(0, 2), ['bns/80', 'bns/81']);
  assert.ok(own.includes('bns/115'), own.join(' '));
  // A longer question with a topic of its own tells its own story: "उसके" doesn't point back.
  const story = ids(await fetched('मेरे पति ने उसके घर पर दहेज के लिए मुझे बहुत परेशान किया', [hit, answer]));
  assert.ok(!story.includes('bns/115'), story.join(' '));
  // "use" is the English verb, not उसे.
  const verb = ids(await fetched('how can i use this', [hit, answer], '/bns/80/'));
  assert.equal(verb[0], 'bns/80');
  // A first question that points back, with nothing to point back at (the panel's starter "इसमें सज़ा
  // क्या है?" on a section's page): its page and hints.
  assert.deepEqual(ids(await fetched('इसमें सज़ा क्या है?', [], '/bns/80/', ['/bns/81/'])).slice(0, 2), ['bns/80', 'bns/81']);
  assert.deepEqual(ids(await fetched('what is the punishment for them?', [], '/bns/80/', ['/bns/81/'])).slice(0, 2), ['bns/80', 'bns/81']);
  // A follow-up of up to ten words points back with its own topic: "इस मामले में …".
  const long = ids(await fetched('इस मामले में क्या उसे जमानत मिल सकती है?', [hit, answer]));
  assert.equal(long[0], bailIds[0]);
  assert.ok(long.includes('bns/115'), long.join(' '));
  assert.ok(ids(await fetched('in this case can he get bail from the court?', [hit, answer])).includes('bns/115'));
  // A longer new story with its own topic starts afresh, though "इसके बाद", "इसका" or "in this" point
  // inside it (the review of PR J).
  const cheque = [{ role: 'user' as const, text: 'चेक बाउंस होने पर क्या करें?' }, { role: 'bot' as const, text: '[[nia/138]] [[nia/142]]' }];
  for (const q of [
    'मेरे पड़ोसी ने पहले मुझे गाली दी, इसके बाद लाठी से हमला किया, क्या करूं?',
    'मेरे पति दहेज के लिए मुझे परेशान करते हैं, इसके लिए कौन सी धारा लगेगी?',
    'Someone stole my phone yesterday from the bus, what should I do in this situation?',
    'मेरी पत्नी ने तलाक का केस किया है, इसका जवाब कैसे दूं?',
  ]) {
    assert.ok(!ids(await fetched(q, cheque)).includes('nia/138'), q);
  }
  // A longer question that opens by pointing back is a follow-up whatever its length; a pronoun deep in a
  // new story of ten words is not (the review of PR K).
  assert.ok(ids(await fetched('इस मामले में पुलिस ने अभी तक कुछ नहीं किया, आगे मैं क्या करूं?', [hit, answer])).includes('bns/115'));
  const divorce = [{ role: 'user' as const, text: 'तलाक कैसे लें?' }, { role: 'bot' as const, text: '[[hma/13]]' }];
  const bike = ids(await fetched('my neighbour stole my bike, how do I report him?', divorce));
  assert.ok(!bike.includes('hma/13'), bike.join(' '));
  // A bike stolen is theft of a vehicle: BNS 305 first.
  assert.equal(bike[0], TOPICS.find((t) => t.name === 'घर या वाहन से चोरी')!.ids[0]);
  // The matter named outright, after the subject as Hindi puts it, in up to 14 words.
  assert.ok(ids(await fetched('क्या मेरे भाई को इस मामले में जमानत मिल सकती है?', [hit, answer])).includes('bns/115'));
  assert.ok(ids(await fetched('Can my brother get bail in this case if he surrenders tomorrow?', [hit, answer])).includes('bns/115'));
});

test('topics: English words one letter away from a hitting word are not hitting; a vehicle that struck someone is an accident, an assault in a vehicle is not', () => {
  const first = (q: string) => topicsFor(q)[0]?.name;
  assert.ok(!topicsFor('police picked me up at night').some((t) => t.name === 'मारपीट'));
  assert.ok(!topicsFor('he took me to lunch').some((t) => t.name === 'मारपीट'));
  assert.ok(!topicsFor('I was sitting with him').some((t) => t.name === 'मारपीट'));
  assert.ok(!topicsFor('he cheated me this month').some((t) => t.name === 'मारपीट'));
  assert.ok(!topicsFor('I slipped on the stairs and fell, help me').some((t) => t.name === 'मारपीट'));
  assert.equal(first('my brother hit me on the head'), 'मारपीट');
  assert.equal(first('he was hitting her'), 'मारपीट');
  assert.equal(first('he kicked and punched me'), 'मारपीट');
  assert.equal(first('I was hit by a truck'), 'सड़क दुर्घटना का मुआवज़ा');
  assert.equal(first('a truck knocked me down on the road'), 'सड़क दुर्घटना का मुआवज़ा');
  assert.equal(first('ट्रक ने मुझे टक्कर मारी'), 'सड़क दुर्घटना का मुआवज़ा');
  // A vehicle that hit someone on a road, active or passive.
  for (const q of ['a truck hit me on the road, how do I get compensation?', 'a bus hit my father while he was crossing the road', 'a car hit my son']) {
    assert.equal(first(q), 'सड़क दुर्घटना का मुआवज़ा', q);
  }
  // An assault in a vehicle is not a road accident first (the review of PR J).
  for (const q of ['my husband hit me in the car', 'he hit me in the bus', 'the bus conductor hit me on the head', 'my neighbour hit me with his car keys', 'I was hit by my husband in the car']) {
    assert.notEqual(first(q), 'सड़क दुर्घटना का मुआवज़ा', q);
  }
  assert.equal(first('I was hit by my husband in the car'), 'पति या ससुराल की क्रूरता');
  assert.equal(first('he hit me in the bus'), 'मारपीट');
  // The chest and the mouth are where a blow lands, not "cheat".
  assert.equal(first('he kicked my chest'), 'मारपीट');
  assert.equal(first('he hit my chest with a rod')?.includes('धोखा'), false);
  assert.equal(first('someone punched my mouth'), 'मारपीट');
  // The panel's follow-up chip reads the FIR sections; a hearing (सुनवाई) or a name (सुनील) doesn't.
  assert.equal(first('पुलिस न सुने तो क्या करें?'), 'FIR दर्ज न होना');
  assert.equal(first('पुलिस मेरी बात नहीं सुनती'), 'FIR दर्ज न होना');
  assert.equal(first('मेरे बेटे को पुलिस ने पकड़ लिया, जमानत की सुनवाई कब होगी?'), 'जमानत');
  assert.ok(!topicsFor('पुलिस ने सुनील को गिरफ्तार कर लिया').some((t) => t.name === 'FIR दर्ज न होना'));
  assert.ok(!topicsFor('Police arrested my brother Suneel, how can I get him bail?').some((t) => t.name === 'FIR दर्ज न होना'));
  // English words a hitting word begins, or one letter from one, are not hitting (exact words, "$").
  for (const [q, topic] of [
    ['Marital dispute going on for 6 months, how to get divorce?', 'तलाक'],
    ['We have marital problems since 3 months and my wife wants divorce', 'तलाक'],
    ['My brother was caught with marijuana and is in jail for 2 months, how to get bail?', 'जमानत'],
    ['The mechanic fixed a puncture and cheated, charged 5000', 'धोखाधड़ी'],
    ['My boss took kickbacks and cheated the company', 'धोखाधड़ी'],
  ]) {
    assert.ok(!topicsFor(q).some((t) => t.name === 'मारपीट'), q);
    assert.equal(first(q), topic, q);
  }
});

test('topics: the words of the reviews of PR K, Roman and English, find their situation; words that only look alike do not', () => {
  const names = (q: string) => scoredTopics(q).map((t) => t.topic.name);
  for (const [q, topic] of [
    ['usne mujhe chaku maar diya', 'हथियार से हमला'],
    ['padosi ne lathi maar di', 'हथियार से हमला'],
    ['he hit me with a stick', 'हथियार से हमला'],
    ['the truck driver hit my brother with a rod', 'हथियार से हमला'],
    ['padosi mujhe roz maarta hai', 'मारपीट'],
    ['padosi ne mujhe peet diya', 'मारपीट'],
    ['sasur mujhe maarte hain', 'पति या ससुराल की क्रूरता'],
    ['he hitted me on my head', 'मारपीट'],
    ['he slaped me in front of everyone', 'मारपीट'],
    ['the bus driver hit me when I asked for my change', 'मारपीट'],
    ['my husband hit me while driving the car', 'पति या ससुराल की क्रूरता'],
    ['police nahi sunegi to kya karein', 'FIR दर्ज न होना'],
    ['police is not listening to me', 'FIR दर्ज न होना'],
    ['my son was hit by a car and broke his leg', 'सड़क दुर्घटना का मुआवज़ा'],
    ['a hit and run case killed my father', 'सड़क दुर्घटना का मुआवज़ा'],
    ['truck ne takkar maar di', 'सड़क दुर्घटना का मुआवज़ा'],
    ['pita ji ki zameen par kabza', 'ज़मीन-मकान पर कब्ज़ा'],
    // Roman Hindi stems with their forms (a check of the final commit: the English endings alone missed them).
    ['police ne meri complaint nahi likhi', 'FIR दर्ज न होना'],
    ['wo mujhe dhamkata hai', 'धमकी'],
    ['kisi ne mera mobile churaya', 'चोरी'],
    ['usne mujhe chaku ghonpa', 'हथियार से हमला'],
    ['ladki ko chhedta hai', 'छेड़छाड़ और पीछा'],
    ['dhokhe se paise le liye', 'धोखाधड़ी'],
    ['goli chalai', 'हथियार से हमला'],
    ['the car collided with my scooter and I was injured', 'सड़क दुर्घटना का मुआवज़ा'],
    ['mere papa mar gaye, chacha ne zameen par kabza kar liya', 'ज़मीन-मकान पर कब्ज़ा'],
  ]) {
    assert.equal(names(q)[0], topic, `${q} → ${names(q).join(', ')}`);
  }
  // Found by the review of PR K's final commit: Roman stems with their forms, the rows of a husband and
  // the in-laws in Roman, English words that begin with a trigger, a last vowel that changes.
  for (const [q, topic] of [
    ['bachche ke saath yaun shoshan', 'बच्चों से यौन अपराध'],
    ['mujhe dhamkaya', 'धमकी'],
    ['usne goli chalayi', 'हथियार से हमला'],
    ['mera phone chheena', 'झपटमारी'],
    ['meri badnami ki', 'बदनामी'],
    ['police mukadme ko darj nahi kar rahi', 'FIR दर्ज न होना'],
    ['pati maarta hai', 'पति या ससुराल की क्रूरता'],
    ['sasural wale pareshaan karte hain', 'पति या ससुराल की क्रूरता'],
    ['sasuraal wale tang karte hain', 'पति या ससुराल की क्रूरता'],
    ['cruelty by in-laws', 'पति या ससुराल की क्रूरता'],
    ['worker injured at factory', 'काम पर चोट का मुआवज़ा'],
    ['car collision', 'सड़क दुर्घटना का मुआवज़ा'],
    ['hit by a speeding red car', 'सड़क दुर्घटना का मुआवज़ा'],
    ['illegal occupation of my land', 'ज़मीन-मकान पर कब्ज़ा'],
    ['cybercrime complaint', 'ऑनलाइन ठगी'],
    ['fraudster took my money', 'धोखाधड़ी'],
    ['attacked with knives', 'हथियार से हमला'],
    ['old parents are not cared for', 'माता-पिता और बुजुर्गों का भरणपोषण'],
    ['defamatory post about me', 'बदनामी'],
    ['casteism at my office', 'जाति के आधार पर अत्याचार'],
    // "मारा गया", "mara gaya": died, not hit.
    ['एक्सीडेंट में मेरे पिता मारे गए', 'सड़क दुर्घटना का मुआवज़ा'],
    ['accident mein mera bhai mara gaya', 'सड़क दुर्घटना का मुआवज़ा'],
    // The people of a vehicle are no accident.
    ['I was hurt by the bus driver', 'मारपीट'],
    ['my son was hit by the auto driver after an argument', 'मारपीट'],
  ]) {
    assert.equal(names(q)[0], topic, `${q} → ${names(q).join(', ')}`);
  }
  assert.deepEqual(names('मेरा बेटा मारा गया'), []);
  for (const q of ['the patient was beaten by staff', 'we moved from gujarat', 'my insurance policies claim', 'my facebook was hacked']) {
    assert.ok(!names(q).some((n) => /पति|घरेलू|भरणपोषण|FIR/.test(n)), `${q} → ${names(q).join(', ')}`);
  }
  // The time limit: a particular topic's sections first, the Limitation Act's after them; "file" alone
  // isn't a suit.
  const ids = (q: string) => {
    const scored = scoredTopics(q);
    return topicIds(scored.map((t) => t.topic), 6, scored.map((t) => t.score));
  };
  assert.deepEqual(ids('चेक बाउंस केस की समय सीमा क्या है'), ['nia/138', 'nia/142', 'la/3']);
  assert.deepEqual(ids('time limit to file FIR').includes('la/3'), false);
  assert.deepEqual(ids('police ki chargesheet file karne ki time limit kya hai'), []);
  assert.ok(ids('what is the time limit for filing a case?').includes('la/3'));
  assert.deepEqual(ids('civil suit ki time limit kya hai'), ['la/3']);
  // "mar gaye" is a death, not a blow; "case" is not caste, "filing" is not firing, a care-taker's
  // "career" is not care.
  assert.deepEqual(names('mere papa mar gaye'), []);
  assert.ok(!names('mere papa mar gaye, chacha ne zameen par kabza kar liya').includes('मारपीट'));
  assert.ok(!names('what is the time limit for filing a case?').some((n) => /जाति|गोली/.test(n)));
  assert.ok(!names('my career is ruined').some((n) => /माता-पिता|वरिष्ठ/.test(n)));
  // English words that share a beginning with a trigger, or are one letter from one, find nothing.
  for (const q of ['what is the punishment', 'is it right', 'how do I create a will', 'the patient died in hospital']) {
    assert.ok(!names(q).some((n) => /पुलिस|FIR|धोखा|पति|माता-पिता/.test(n)), `${q} → ${names(q).join(', ')}`);
  }
});

test('a question in English or Roman letters is answered in Hindi, opening on the question in Hindi; a Hindi one is not', () => {
  assert.match(RULES, /रोमन हिंदी में हो, तब भी उत्तर हिंदी/);
  assert.doesNotMatch(RULES, /आपका प्रश्न/);
  // The opening line is asked for in the question's turn, and only for a question in Roman letters.
  const src = [{ id: 'bns/115', title: 'धारा 115', label: 'धारा 115', path: '/bns/115/', text: 'पाठ' }];
  for (const q of ['my brother hit me on the head', 'mere bhai ne mujhe sir per mara', 'police is not registering my FIR']) {
    assert.ok(roman(q), q);
    assert.match(questionTurn(q, src), /आपका प्रश्न: /, q);
  }
  for (const q of ['मेरे भाई ने मुझे सिर पर मारा', 'पुलिस मेरी FIR दर्ज नहीं कर रही', 'IPC 302 क्या है?', 'मेरा मोबाइल चोरी हो गया']) {
    assert.ok(!roman(q), q);
    assert.doesNotMatch(questionTurn(q, src), /आपका प्रश्न/, q);
    assert.ok(!questionTurn(q, src).endsWith('\n'), q);
  }
  // And if the model writes it anyway for a Hindi question, the Worker drops that line.
  const answer = 'आपका प्रश्न: मेरा मोबाइल चोरी हो गया\n\n• सबसे पहले थाने जाएं [[bns/303]]।';
  assert.equal(opening(answer, 'मेरा मोबाइल चोरी हो गया'), '• सबसे पहले थाने जाएं [[bns/303]]।');
  assert.equal(opening(answer, 'mera mobile chori ho gaya'), answer);
  assert.equal(opening('• सबसे पहले थाने जाएं।', 'मेरा मोबाइल चोरी हो गया'), '• सबसे पहले थाने जाएं।');
});

test('the rules: the section that applies directly first, a special case after it', () => {
  assert.match(RULES, /सीधे लागू होती है/);
  assert.match(RULES, /"अगर …" कहकर/);
});

test("every topic: its sections are the connector's, and each row is complete", () => {
  for (const topic of TOPICS) {
    assert.ok(topic.when.length && topic.when.every((t) => t.length), topic.name);
    assert.ok(topic.ids.length && topic.search && topic.question.endsWith('?'), topic.name);
  }
  // The connector's data, exported by scripts/export_mcp.mjs. The checks export it first and set
  // REQUIRE_MCP_DATA; the deploy (deploy-ask.yml) doesn't export it, and skips this part.
  const file = new URL('../../build/mcp/data.txt', import.meta.url);
  if (!existsSync(file)) {
    assert.ok(!process.env.REQUIRE_MCP_DATA, 'build/mcp/data.txt: run node scripts/export_mcp.mjs first');
    return;
  }
  const items = JSON.parse(readFileSync(file, 'utf8')).items as { id: string; act: string }[];
  const ids = new Set(items.map((item) => item.id));
  const missing = TOPICS.flatMap((topic) => topic.ids.filter((id) => !ids.has(id)).map((id) => `${topic.name}: ${id}`));
  assert.deepEqual(missing, []);
  // The Acts the Worker may pass as `act`, and the sections a question about an Act's reach reads.
  assert.deepEqual([...ACTS].sort(), [...new Set(items.map((item) => item.act))].sort());
  const scope = [...ACTS].flatMap((act) => scopeIds(act, fold('किन मामलों पर लागू होता है')));
  assert.deepEqual(scope.filter((id) => !ids.has(id)), []);
});

test("on an Act's home page: a question about its reach reads its section 1; the search keeps to that Act", async () => {
  assert.equal(homeAct('/bnss/'), 'bnss');
  assert.equal(homeAct('/bns/80/'), undefined);
  assert.equal(homeAct('/about/'), undefined);
  assert.equal(homeAct('/'), undefined);
  // The panel's own starter on /bnss/, answered from the wrong sections on the live site (2026-12-11).
  const calls: { name: string; args: Record<string, unknown>; ip: string | null }[] = [];
  await retrieve(fakeMcp(calls), { q: 'भारतीय नागरिक सुरक्षा संहिता, 2023 किन मामलों पर लागू होता है?', page: '/bnss/' }, 'ip');
  assert.deepEqual(calls.filter((c) => c.name === 'fetch').slice(0, 2).map((c) => c.args.id), ['bnss/1', 'bnss/4']);
  assert.equal(calls.find((c) => c.name === 'search')!.args.act, 'bnss');
  const pocso: typeof calls = [];
  await retrieve(fakeMcp(pocso), { q: 'पॉक्सो अधिनियम किन मामलों पर लागू होता है?', page: '/pocso/' }, 'ip');
  // "पॉक्सो" matches the POCSO topic too: its sections first, then section 1.
  assert.deepEqual(pocso.filter((c) => c.name === 'fetch').map((c) => c.args.id).slice(0, 4), [...TOPICS.find((t) => t.ids[0] === 'pocso/4')!.ids, 'pocso/1']);
  // Elsewhere: no section 1, no `act`.
  for (const page of ['/bns/80/', '/about/', undefined]) {
    const other: typeof calls = [];
    await retrieve(fakeMcp(other), { q: 'यह कानून किन मामलों पर लागू होता है?', page }, 'ip');
    assert.ok(!other.some((c) => c.name === 'fetch' && /\/1$/.test(String(c.args.id))), String(page));
    assert.equal(other.find((c) => c.name === 'search')!.args.act, undefined, String(page));
  }
  // A question that matches a topic searches in the topic's words, over every Act.
  const dowry: typeof calls = [];
  await retrieve(fakeMcp(dowry), { q: 'दहेज के लिए परेशान करते हैं', page: '/dpa/' }, 'ip');
  assert.equal(dowry.find((c) => c.name === 'search')!.args.act, undefined);
});

test('the rules: advice on the reader\'s side, first steps, no false promises, nothing made up', () => {
  assert.match(RULES, /सबसे पहले/);
  assert.match(RULES, /पक्ष में/);
  assert.match(RULES, /वादा/);
  assert.match(RULES, /अपनी ओर से न बनाएं/);
  assert.match(RULES, /दोषी/);
  assert.match(RULES, /हेल्पलाइन 15100 पर फ़ोन करें/);
});

test("a question that matches a topic reads its sections first, and searches in the statute's words", async () => {
  const calls: { name: string; args: Record<string, unknown>; ip: string | null }[] = [];
  const sources = await retrieve(fakeMcp(calls), { q: 'पोलिक्के ने मेरी शिक्यायत नही लिखी', page: '/bnss/' }, '203.0.113.9');
  assert.equal(sources[0]!.id, 'bnss/173');
  assert.equal(sources[0]!.path, '/bnss/173/');
  const search = calls.find((c) => c.name === 'search')!;
  assert.equal(search.args.query, TOPICS.find((t) => t.ids[0] === 'bnss/173')!.search);
  assert.ok(!calls.some((c) => c.name === 'fetch' && c.args.id === 'bnss'), "an Act's home page is not read as a section");
});

test("a topic's section keeps more of its text than a search hit", async () => {
  const long = 'क'.repeat(7000);
  const mcp = {
    async fetch(_input: Request | string, init?: RequestInit) {
      const message = JSON.parse(String(init!.body));
      const { name, arguments: args } = message.params;
      const result =
        name === 'search'
          ? { content: [], structuredContent: { results: [{ id: 'bns/80', title: 'बीएनएस धारा 80', url: `${SITE}/bns/80/`, snippet: '' }] } }
          : { content: [], structuredContent: { id: args.id, title: `${args.id} — शीर्षक`, text: long, url: `${SITE}/${args.id}/`, metadata: {} } };
      return Response.json({ jsonrpc: '2.0', id: message.id, result });
    },
  };
  const sources = await retrieve(mcp, { q: 'पुलिस ने मेरी शिकायत नहीं लिखी' }, '203.0.113.9');
  const of = (id: string) => sources.find((s) => s.id === id)!.text.length;
  assert.equal(of('bnss/173'), PER_TOPIC_SOURCE + 2, 'BNSS 173(4) is about 2,700 characters in');
  assert.equal(of('bns/80'), PER_SOURCE + 2);
});

test('the sixth review: the passive of hitting, a vehicle as a place, filing, the generic topic kept', () => {
  const ids = (q: string) => { const s = scoredTopics(q); return topicIds(s.map((x) => x.topic), 3, s.map((x) => x.score)); };
  for (const q of ['थाने में मुझे मारा गया', 'मुझे सिर पर मारा गया', 'mujhe bahut mara gaya', 'मेरी पत्नी को ससुराल में मारा जाता है'])
    assert.ok(ids(q).includes('bns/115') || ids(q).includes('bns/85'), q);
  for (const q of ['मेरे भाई को चाकू मारा गया', 'mere bhai ko goli mari gayi']) assert.equal(ids(q)[0], 'bns/118', q);
  assert.equal(ids('एक्सीडेंट में मेरे पिता मारे गए')[0], 'mva/166');
  for (const q of ['a man in the bus hit me and touched me', 'people in the car hit me with rods']) assert.equal(ids(q)[0], 'bns/115', q);
  for (const q of ['a truck hit me', "I was hit by my neighbour's car", 'I was hit by a very fast moving truck']) assert.equal(ids(q)[0], 'mva/166', q);
  assert.equal(ids('What is the process of filing a divorce case?')[0], 'hma/13');
  assert.equal(ids('process for filing a case for maintenance')[0], 'bnss/144');
  assert.equal(ids('police refused to file my complaint')[0], 'bnss/173');
  assert.ok(ids('दहेज का केस करने की मियाद क्या है').includes('la/3'));
  assert.ok(ids('what is the limitation period for a divorce case').includes('la/3'));
});

test('the seventh review: deaths are not beatings; accidents with hyphens and "from behind"', () => {
  const ids = (q: string) => { const s = scoredTopics(q); return topicIds(s.map((x) => x.topic), 3, s.map((x) => x.score)); };
  for (const q of ['हाईवे पर एक्सीडेंट में मेरे पिता मारे गए', 'सड़क पर एक्सीडेंट में मेरा भाई मारा गया', 'my son was hit by an over-speeding truck', "I was hit by my father-in-law's car", "my father's bike was hit from behind by a truck"])
    assert.equal(ids(q)[0], 'mva/166', q);
  for (const q of ['दहेज के लिए मेरी बहन को मारा गया', 'dahej ke liye meri beti ko mara gaya']) assert.equal(ids(q)[0], 'bns/80', q);
  assert.equal(ids('पुलिस हिरासत में मेरे भाई को मारा गया')[0], 'bnss/35');
  assert.equal(ids('मेरे भाई को सिर पर मारा गया')[0], 'bns/115');
  assert.equal(ids('मेरे सिर पर डंडे मारे गए')[0], 'bns/118');
});

test('the eighth review: beaten on any part of the body or "him"; a driver\'s car hitting someone; a truck that killed', () => {
  const ids = (q: string) => { const s = scoredTopics(q); return topicIds(s.map((x) => x.topic), 3, s.map((x) => x.score)); };
  for (const q of ['मेरे हाथ पर मारा गया', 'mere munh par mara gaya', 'meri peeth par mara gaya', 'उसे बहुत बुरी तरह मारा गया', 'usko bahut mara gaya', 'उसे घर में घुसकर मारा गया'])
    assert.equal(ids(q)[0], 'bns/115', q);
  for (const q of ['my father was hit by a car driver while crossing the road', 'I was hit by a truck driver', 'truck ne mere papa ko maar diya'])
    assert.equal(ids(q)[0], 'mva/166', q);
  for (const q of ['I was hurt by the bus driver', 'car wale ne mujhe maar diya', 'the bus driver hit me']) assert.equal(ids(q)[0], 'bns/115', q);
});

test('the ninth review: "hit … by" a vehicle however it is put; a beating "ko … mara gaya"; barging in is no bribe', () => {
  const ids = (q: string) => { const s = scoredTopics(q); return topicIds(s.map((x) => x.topic), 3, s.map((x) => x.score)); };
  for (const q of ['my father was hit and killed by a truck', 'my son was hit badly by a truck', 'I was hit head-on by a truck on the highway', 'my uncle was hit near the market by a bus',
    'my father was hit by a truck driver, how to fight the case', 'my father was hit by a rashly and negligently driven truck', 'truck ne mere chhote bhai ko maar diya', "I was hit by my husband's car"])
    assert.equal(ids(q)[0], 'mva/166', q);
  for (const q of ['ghar me ghus kar mere papa ko mara gaya', 'mere bhai ko raste me rok kar mara gaya', 'gaon me mere chacha ko mara gaya']) assert.equal(ids(q)[0], 'bns/115', q);
  // A vehicle, "hit" and "by" alone: an assault first, the accident's section after (`near`).
  assert.notEqual(ids('hit by my husband in the car')[0], 'mva/166');
  assert.equal(ids('ghus maangi')[0], 'pca/7');
  assert.deepEqual(ids('मेरा बेटा मारा गया'), []);
});

test('the ninth review: both readings when a question reads both ways; a dowry killing; bribes spelled ghus ke, ghuskhor', () => {
  const ids = (q: string) => { const s = scoredTopics(q); return topicIds(s.map((x) => x.topic), 3, s.map((x) => x.score)); };
  for (const q of ['my father was hit by a man driving a car', 'my son was hit by a boy on a bike', 'my father was hit by a police vehicle', 'A car driven by a drunk man hit my brother', 'a truck coming at high speed hit my father'])
    assert.equal(ids(q)[0], 'mva/166', q);
  // Read both ways: both topics' sections.
  for (const q of ['my son was hit by the auto driver after an argument', 'my father was hit by a truck driver who then abused us and ran away'])
    assert.ok(ids(q).includes('mva/166') && ids(q).includes('bns/115'), q);
  assert.deepEqual(ids('dahej ke liye meri behen ko maar diya').slice(0, 2), ['bns/80', 'bns/115']);
  // A beating by the husband is cruelty first (its BNS 115 comes after, `many`: the next test).
  assert.equal(ids('my husband beat me, I want dahej back')[0], 'bns/85');
  for (const q of ['patwari ghus ke paise maang raha hai', 'bina ghus ke kaam nahi hota', 'patwari ghuskhor hai, kya karu']) assert.equal(ids(q)[0], 'pca/7', q);
});

test('the tenth review: a beating "ko … mara gaya" beside another topic is read too; gaadi and plural vehicles', () => {
  const ids = (q: string) => { const s = scoredTopics(q); return topicIds(s.map((x) => x.topic), 3, s.map((x) => x.score)); };
  for (const q of ['chori ke shak me mere bhai ko mara gaya', 'chori ke ilzam me naukar ko mara gaya', 'ladki ke saath chhedkhani ka virodh kiya to mere bhai ko mara gaya', 'दहेज के लिए मेरी बहन को मारा गया', 'पुलिस हिरासत में मेरे भाई को मारा गया'])
    assert.ok(ids(q).includes('bns/115'), q);
  assert.equal(ids('दहेज के लिए मेरी बहन को मारा गया')[0], 'bns/80');
  assert.equal(ids('हाईवे पर एक्सीडेंट में मेरे पिता मारे गए')[0], 'mva/166');
  for (const q of ['my father was hit by a gaadi', 'my son was hit by two bikes', 'I got hit by vehicles on highway']) assert.equal(ids(q)[0], 'mva/166', q);
});

test('a topic keeps its top-up search to its Act and leaves out the special cases it names (the live UAT of PR T)', async () => {
  const run = async (q: string, results: string[]) => {
    const calls: { name: string; args: Record<string, unknown>; ip: string | null }[] = [];
    const mcp = fakeMcp(calls);
    const search = mcp.fetch.bind(mcp);
    // The search answers with the given ids.
    mcp.fetch = async (input: Request | string, init?: RequestInit) => {
      const message = JSON.parse(String(init!.body));
      if (message.params.name !== 'search') return search(input, init);
      calls.push({ name: 'search', args: message.params.arguments, ip: null });
      const hits = results.map((id) => ({ id, title: id, url: `${SITE}/${id}/`, snippet: '' }));
      const body = { jsonrpc: '2.0', id: message.id, result: { content: [], structuredContent: { results: hits } } };
      return new Response(`event: message\ndata: ${JSON.stringify(body)}\n\n`, { headers: { 'Content-Type': 'text/event-stream' } });
    };
    await retrieve(mcp, { q, page: '/', hints: [] }, 'ip');
    return {
      search: calls.find((c) => c.name === 'search')!.args,
      ids: calls.filter((c) => c.name === 'fetch').map((c) => String(c.args.id)),
    };
  };
  // A stolen phone: plain theft first, the FIR's section next; BNS 305 (a house or a vehicle) not added.
  const phone = await run('मेरा मोबाइल चोरी हो गया', ['bns/303', 'bns/305', 'bns/306', 'bns/309']);
  assert.deepEqual(phone.ids.slice(0, 2), ['bns/303', 'bnss/173']);
  assert.ok(!phone.ids.includes('bns/305') && !phone.ids.includes('bns/306'), phone.ids.join(' '));
  assert.equal(phone.search.act, 'bns');
  // Theft from a house names BNS 305 first.
  assert.equal((await run('मेरे घर में चोरी हो गई', ['bns/303'])).ids[0], 'bns/305');
  assert.equal((await run('someone stole my car', ['bns/303'])).ids[0], 'bns/305');
  // Bail: the search kept to the BNSS (not JJ 12, a child's bail); custody to the GWA, with HMA 26.
  assert.equal((await run('जमानत कैसे मिलेगी?', ['bnss/479'])).search.act, 'bnss');
  const custody = await run('बच्चे की कस्टडी कैसे मिलेगी?', ['gwa/8']);
  assert.equal(custody.search.act, 'gwa');
  assert.ok(custody.ids.includes('hma/26'), custody.ids.join(' '));
  // No topic: the search as before, without an Act.
  assert.equal((await run('संविदा क्या है', ['ica/2'])).search.act, undefined);
});

test('the theft, bail and custody topics after PR U\'s review: whole place words, a capped score, the first topic\'s skip', async () => {
  const top = (q: string) => {
    const s = scoredTopics(q);
    return topicIds(s.map((x) => x.topic), 3, s.map((x) => x.score));
  };
  // "कार" is not कार्रवाई or कारण, "ghar" not gharelu, "shop" not shopping, "दुकान" not दुकानदार.
  for (const q of ['मेरा फोन चोरी हो गया, पुलिस कार्रवाई नहीं कर रही', 'चोरी के कारण क्या सजा होगी', 'my phone was stolen while shopping', 'दुकानदार ने मुझ पर चोरी का आरोप लगाया']) {
    assert.equal(top(q)[0], 'bns/303', q);
  }
  // A theft in a house or a vehicle doesn't push the bail sections out.
  for (const q of ['गाड़ी चोरी का केस, जमानत', 'ghar me chori ke case me bail kaise milegi']) {
    const ids = top(q);
    assert.ok(ids.includes('bnss/478') && ids.includes('bns/305'), `${q}: ${ids.join(' ')}`);
  }
  // A servant's theft: BNS 306 first, and the plain theft topic's skip doesn't drop it.
  assert.equal(top('मेरे नौकर ने पैसे चुरा लिए')[0], 'bns/306');
  assert.equal(top('gharelu naukar ne chori ki')[0], 'bns/306');
  // A child's bail is the JJ Act's by its own words (ages are left to the search: the next test); an
  // adult son's, or an old case's, the BNSS's.
  assert.equal(top('juvenile bail')[0], 'jj/12');
  for (const q of ['मेरे बेटे को जमानत कैसे मिलेगी', 'case 10 saal purana hai bail']) assert.equal(top(q)[0], 'bnss/478', q);
  // Not a child's bail: a sentence's length, a child merely named, a minor offence, the name Kishor, an
  // adult accused of a crime against a girl (the second review of PR U).
  for (const q of ['7 साल की सजा वाले केस में जमानत कैसे मिलेगी', '10 saal ki saja wale case me bail kaise milegi', '7 years old case bail', 'मेरे पति जेल में हैं, दो बच्चे हैं, जमानत कैसे मिलेगी', 'Is bail available for a minor offence?', 'किशोर को जमानत मिलेगी क्या', 'नाबालिग लड़की से रेप के आरोपी को जमानत']) {
    assert.notEqual(top(q)[0], 'jj/12', q);
  }
  assert.equal(top('nabalig bete ki bail kaise hogi')[0], 'jj/12');
  // Police custody is not a child's (a remand is BNSS 187; how long custody lasts is left to the search).
  assert.notEqual(top('पुलिस कस्टडी कितने दिन की होती है')[0], 'gwa/7');
  for (const q of ['police took my son into custody, how to get bail?', 'my brother was beaten in police custody, how do I file complaint', 'पुलिस हिरासत में मेरे भाई की मौत हो गई, कितना मुआवजा मिलेगा']) {
    assert.notEqual(top(q)[0], 'bnss/187', q);
  }
  // A servant's theft in a house or a shop is 306 first, not 305; a public servant's is not 306.
  for (const q of ['घर के नौकर ने चोरी की', 'my maid stole money from my house']) assert.equal(top(q)[0], 'bns/306', q);
  assert.equal(top('लोक सेवक ने चोरी की')[0], 'bns/303');
  assert.equal(top('बच्चे की कस्टडी किसे मिलेगी')[0], 'gwa/7');
});

test('PR U\'s four review rounds: the child-bail, remand and servant topics only where the words can mean nothing else', () => {
  const first = (q: string) => {
    const s = scoredTopics(q);
    return topicIds(s.map((x) => x.topic), 3, s.map((x) => x.score))[0];
  };
  const cases: [string, string | undefined][] = [
    // A child's bail by the JJ Act's words, whatever the offence.
    ['juvenile bail', 'jj/12'], ['how to get bail for a juvenile accused of rape', 'jj/12'], ['juvenile accused in pocso case bail', 'jj/12'],
    ['किशोर न्याय बोर्ड में जमानत, बलात्कार का केस', 'jj/12'], ['nabalig bete ki bail kaise hogi', 'jj/12'], ['minor son bail', 'jj/12'],
    ['child in conflict with law bail', 'jj/12'], ['किशोर न्याय बोर्ड से जमानत कैसे मिलेगी', 'jj/12'],
    // Not a child's bail: a sentence, a duration, a date, a minor offence, a child victim, the name Kishor (ages are left to the search).
    ['7 साल की सजा वाले केस में जमानत कैसे मिलेगी', 'bnss/478'], ['मेरा बेटा 15 दिन से जेल में है, जमानत कैसे मिलेगी', 'bnss/478'],
    ['my husband is in prison for 10 days, how to get bail', 'bnss/478'], ['bete ko 10 baje police le gayi bail', 'bnss/478'],
    ['मेरे पति को उम्र कैद हुई, 14 साल से जेल में हैं, जमानत', 'bnss/478'], ['bail for minor theft', 'bnss/478'], ['bail for a minor fight', 'bnss/478'],
    ['नाबालिग लड़की से रेप के आरोपी को जमानत', 'bnss/478'], ['किशोर को जमानत मिलेगी क्या', 'bnss/478'], ['मेरे 16 साल के बेटे को जमानत कैसे मिलेगी', 'bnss/478'],
    // A remand; police custody never read as a child's; a beating or a death in custody keeps its topics.
    ['रिमांड पर लिया', 'bnss/187'], ['पुलिस कस्टडी कितने दिन की होती है', undefined], ['पुलिस की कस्टडी कितने दिन की होती है', undefined],
    ['बच्चे की कस्टडी किसे मिलेगी', 'gwa/7'], ['पति ने बच्चे की कस्टडी ले ली, पुलिस कितने दिन में कार्रवाई करेगी', 'gwa/7'],
    ['मेरी पत्नी बच्चे को ले गई, कस्टडी के लिए पुलिस कितने दिन में मदद करेगी', 'gwa/7'], ['मेरा भाई 5 दिन से पुलिस हिरासत में है, जमानत कैसे मिलेगी', 'bnss/478'],
    ['my brother died in police custody after 3 days', 'bnss/35'], ['पुलिस हिरासत में मेरे भाई को मारा गया', 'bnss/35'],
    // A household servant's theft is 306; a job, a public servant, staff or a worker are not.
    ['घर के नौकर ने चोरी की', 'bns/306'], ['मेरी कामवाली बाई ने चोरी की', 'bns/306'], ['my housemaid stole jewellery', 'bns/306'],
    ['मैं नौकरी पर गया था, पीछे से घर में चोरी हो गई', 'bns/305'], ['लोक सेवक ने चोरी की', 'bns/303'], ['hotel staff stole my luggage', 'bns/303'],
    ['the worker came to repair and stole my phone', 'bns/303'],
  ];
  for (const [q, want] of cases) assert.equal(first(q), want, q);
});

// ---------------------------------------------------------------------------------------------
// The live audit of 2026-12-17 (four blockers and three polish items), each fixed and kept here.

/** The sections retrieve() asks the connector for, in order, and its searches. */
async function asked(q: string, page = '/') {
  const calls: { name: string; args: Record<string, unknown>; ip: string | null }[] = [];
  const sources = await retrieve(fakeMcp(calls), { q, page, hints: [] }, 'ip');
  return {
    sources,
    fetched: calls.filter((c) => c.name === 'fetch').map((c) => String(c.args.id)),
    searches: calls.filter((c) => c.name === 'search').map((c) => c.args),
  };
}

test('the audit: ids the model writes out never reach the reader; sentences about the prompt are dropped', () => {
  const sources: Source[] = [
    { id: 'ipc/498A', title: 'आईपीसी धारा 498क — क्रूरता', label: 'आईपीसी धारा 498क', path: '/ipc/498A/', text: '' },
    { id: 'bns/85', title: 'बीएनएस धारा 85 — क्रूरता', label: 'बीएनएस धारा 85', path: '/bns/85/', text: '' },
  ];
  // The live answer, as the model wrote it (the counterparts' "(id: …)" in the connector's text copied).
  const live =
    '• यहाँ दी गई धाराओं में इस बात की जानकारी नहीं है कि धारा 498क (id: ipc/498A) या बीएनएस धारा 85 (id: bns/85) में समझौता (राजीनामा) हो सकता है या नहीं।\n\n' +
    '• यहाँ दी गई धाराओं में केवल माध्यस्थम् (id: arb/30, id: arb/73) और मोटर यान अधिनियम (id: mva/152) के समझौतों का नियम है।\n\n' +
    '• सबसे पहले वकील से मिलें।';
  const { answer, links } = cite(live, sources);
  assert.equal(answer, '• सबसे पहले वकील से मिलें।');
  assert.deepEqual(links, []);
  // An id given becomes its marker, one not given is dropped, a page address after it too.
  const ids = cite('क्रूरता धारा 498क (id: ipc/498A, https://advocate.manzill.com/ipc/498A/) में है; पति id: bns/85 देखें, (id: arb/30) नहीं।', sources);
  assert.equal(ids.answer, 'क्रूरता धारा 498क [[ipc/498A]] में है; पति [[bns/85]] देखें, नहीं।');
  assert.deepEqual(ids.links.map((l) => l.id), ['ipc/498A', 'bns/85']);
  assert.doesNotMatch(ids.answer, /id:/);
  // A sentence about the sections given goes, its bullet stays with what is left; an ordinary "दी गई" stays.
  assert.equal(cite('• यहां दी गई धाराओं में यह नहीं है। सबसे पहले थाने जाएं।\n• दूसरा।', sources).answer, '• सबसे पहले थाने जाएं।\n• दूसरा।');
  const ok = '• धारा 85 में दी गई सज़ा तीन साल तक है। नीचे दी गई धाराएं पढ़ें।';
  assert.equal(cite(ok, sources).answer, ok);
});

test('the audit: a settlement of a criminal case reads the compounding table, the High Court\'s power to quash and the offence named', async () => {
  const first = (q: string) => topicsFor(q)[0]?.name;
  for (const q of ['498A में समझौता हो सकता है?', 'IPC 323 me samjhauta ho sakta hai', 'chori ke case me rajinama', 'मारपीट के केस में राजीनामा कैसे होगा', 'can 498a be compromised in court', 'case wapas lena hai', 'एफआईआर वापस कैसे लें', 'कौन से अपराध शमनीय हैं'])
    assert.equal(first(q), 'समझौता या राजीनामा', q);
  // A civil suit's compromise, or an agreement, is not a compounding.
  for (const q of ['जमीन के केस में समझौता', 'किराए का समझौता कैसे लिखें', 'property case me samjhauta', 'पति से समझौता'])
    assert.ok(!topicsFor(q).some((t) => t.name === 'समझौता या राजीनामा'), q);
  const topic = TOPICS.find((t) => t.name === 'समझौता या राजीनामा')!;
  assert.deepEqual(topic.ids, ['bnss/359', 'bnss/528', 'bnss/360']);
  // The question's own offence, through the connector's search as a reference ("IPC 498A" → IPC 498A, BNS 85).
  const { fetched, searches, sources } = await asked('498A में समझौता हो सकता है?');
  assert.deepEqual(fetched.slice(0, 3), ['bnss/359', 'bnss/528', 'bnss/360']);
  assert.ok(searches.some((a) => a.query === 'IPC 498A' && a.limit === 2), JSON.stringify(searches));
  assert.ok(fetched.includes('ipc/498A'), fetched.join(' '));
  // BNSS 359 whole, its tables of compoundable offences included.
  assert.equal(sources.find((x) => x.id === 'bnss/359')!.text.length, 'शमन '.repeat(2300).length);
  // References: a section word, an Act, three digits or a letter; never an age, a year, a sum or a case number.
  assert.deepEqual(references('498A में समझौता'), ['IPC 498A']);
  assert.deepEqual(references('धारा 498क या 498-ए'), ['IPC 498A']);
  assert.deepEqual(references('बीएनएस 85 और IPC 323 me samjhauta'), ['BNS 85', 'IPC 323']);
  assert.deepEqual(references('u/s 406 ipc'), ['IPC 406']);
  assert.deepEqual(references('10 साल पुराना केस, 2023 में, 50000 रुपये, FIR 123/2024, धारा 9'), []);
});

test('the audit: a husband or in-laws beating or harassing is cruelty (BNS 85, 86) and the DV Act; BNS 80 only for a death', async () => {
  // The live question, as sent (the box had written "pati dahej ke liye marta hai" in Hindi).
  for (const q of ['पति दहेज के लिए मारता है', 'pati dahej ke liye marta hai']) {
    const { fetched } = await asked(q);
    assert.deepEqual(fetched.slice(0, 6), ['bns/85', 'bns/86', 'pwdva/12', 'pwdva/18', 'bns/115', 'dpa/4'], q);
    assert.ok(!fetched.includes('bns/80'), `${q}: no dowry death without a death`);
  }
  for (const q of ['मेरे पति मुझे मारते हैं', 'mere pati mujhe marte hai', 'सास ताने मारती है', 'sasural wale pareshaan karte hain', 'पति ने घर से निकाल दिया', 'my husband beats me', 'my in-laws harass me for dowry'])
    assert.equal(topicIds(topicsFor(q), 1)[0], 'bns/85', q);
  // A beating by the husband keeps BNS 115 after them.
  assert.ok((await asked('मेरे पति मुझे मारते हैं')).fetched.slice(0, 6).includes('bns/115'));
  // The husband hurt, not hurting; a dowry demand without a blow (DPA 4 first: "मांगते" is not "मारते").
  for (const q of ['मेरे पति को पुलिस ने मारा', 'they beat my husband', 'मेरे पति को मारने की धमकी मिल रही है'])
    assert.ok(!topicsFor(q).some((t) => t.name === 'पति या ससुराल की क्रूरता'), q);
  assert.equal(topicIds(topicsFor('ससुराल वाले दहेज मांगते हैं'), 1)[0], 'dpa/4');
  assert.equal(topicIds(topicsFor('दहेज मांग रहे हैं'), 1)[0], 'dpa/4');
  // A death: BNS 80 first, before a husband's blows.
  for (const q of ['दहेज मृत्यु की सज़ा क्या है?', 'मेरी बेटी ने दहेज के कारण आत्महत्या कर ली', 'पति ने दहेज के लिए मारा, वह मर गई', 'dowry death case'])
    assert.equal(topicIds(scoredTopics(q).map((t) => t.topic), 1, scoredTopics(q).map((t) => t.score))[0], 'bns/80', q);
  // A stranger's blow stays मारपीट.
  assert.equal(topicsFor('पड़ोसी ने मुझे थप्पड़ मारा')[0]?.name, 'मारपीट');
});

test('the audit: a tenant who will not leave is a civil matter (TPA 106, 111, 108; CPC 9, 26), never the magistrate', async () => {
  for (const q of ['किरायेदार मकान खाली नहीं कर रहा', 'kirayedar makan khali nahi kar raha', 'my tenant is not paying rent', 'किरायेदार किराया नहीं दे रहा', 'how to evict a tenant', 'किराए की दुकान खाली नहीं कर रहा'])
    assert.equal(topicsFor(q)[0]?.name, 'किरायेदार से मकान खाली कराना', q);
  const { fetched } = await asked('किरायेदार मकान खाली नहीं कर रहा');
  assert.deepEqual(fetched.slice(0, 5), ['tpa/106', 'tpa/111', 'tpa/108', 'cpc/9', 'cpc/26']);
  // Before a land grab's criminal trespass.
  assert.ok(!topicIds(topicsFor('kirayedar ne makan par kabza kar liya'), 5).includes('bns/329'));
  assert.deepEqual(topicsFor('किराए का समझौता कैसे लिखें'), []);
  assert.match(RULES, /सिविल न्यायालय/);
  assert.match(RULES, /मजिस्ट्रेट या पुलिस के पास न भेजें/);
  assert.match(RULES, /किराया अधिकरण/);
});

test('the audit: the rules: no talk of the sections given, markers in place of names, BNS 80, compounding, anticipatory bail, धारा feminine, हलफ़नामा', () => {
  assert.match(RULES, /"दी गई धाराएं"/);
  assert.match(RULES, /\(id: bns\/303\)/);
  assert.match(RULES, /नाम लिखने की जगह उसका id/);
  assert.match(RULES, /केवल तब है जब महिला की मृत्यु हो चुकी हो/);
  assert.match(RULES, /धारा 359 की सारणियों/);
  assert.match(RULES, /धारा 528/);
  assert.match(RULES, /पक्का नहीं/);
  assert.match(RULES, /धारा 480 की शर्तें/);
  assert.match(RULES, /"धारा" स्त्रीलिंग है/);
  assert.match(RULES, /हलफ़नामा/);
  // The anticipatory-bail topic reads no BNSS 480, nor does its search add it.
  const anticipatory = TOPICS.find((t) => t.name === 'अग्रिम जमानत')!;
  assert.ok(!anticipatory.ids.includes('bnss/480') && anticipatory.skip?.includes('bnss/480'));
});

test('the audit: an answer names each section once; a lone marker at a sentence end in brackets; helplines are tel: links', () => {
  const L = (id: string, label: string) => ({ id, label, path: `/${id}/` });
  const links = [L('bns/318', 'बीएनएस धारा 318'), L('ipc/420', 'आईपीसी धारा 420'), L('bnss/482', 'बीएनएसएस धारा 482'), L('bns/103', 'बीएनएस धारा 103'),
    L('ipc/498A', 'आईपीसी धारा 498क'), L('pwdva/5', 'घरेलू हिंसा अधिनियम धारा 5'), L('pwdva/9', 'घरेलू हिंसा अधिनियम धारा 9'), L('bnss/173', 'बीएनएसएस धारा 173'),
    L('cpc/order-39/rule-1', 'सीपीसी आदेश 39 नियम 1'), L('bns/85', 'बीएनएस धारा 85'), L('bns/86', 'बीएनएस धारा 86')];
  const show = (text: string) =>
    pieces(text, links)
      .map((p: Piece) => (typeof p === 'string' ? p : 'tel' in p ? `<tel:${p.tel}>` : `<${p.text}>`))
      .join('');
  // The live answers (2026-12-17).
  assert.equal(show('यह छल है, जो भारतीय न्याय संहिता की धारा [[bns/318]] के अंतर्गत आता है (पुराने मामलों के लिए आईपीसी धारा 420 [[ipc/420]] लागू होती है)।'),
    'यह छल है, जो भारतीय न्याय संहिता की <धारा 318> के अंतर्गत आता है (पुराने मामलों के लिए आईपीसी <धारा 420> लागू होती है)।');
  assert.equal(show('नया धारा भारतीय न्याय संहिता, 2023 की धारा [[bns/103]] है।'), 'नया धारा भारतीय न्याय संहिता, 2023 की <धारा 103> है।');
  assert.equal(show('आप अर्जी दे सकते हैं [[bnss/482]]।'), 'आप अर्जी दे सकते हैं (<बीएनएसएस धारा 482>)।');
  assert.equal(show('सुरक्षा अधिकारी से मिलें [[pwdva/5]], [[pwdva/9]]।'), 'सुरक्षा अधिकारी से मिलें (<घरेलू हिंसा अधिनियम धारा 5>, <घरेलू हिंसा अधिनियम धारा 9>)।');
  // "की धारा" without the Act: the label in its place; a number already written: the link takes it.
  assert.equal(show('यह चोरी की धारा [[bns/318]] है।'), 'यह चोरी की <बीएनएस धारा 318> है।');
  assert.equal(show('धारा 498क [[ipc/498A]] में क्रूरता है।'), '<आईपीसी धारा 498क> में क्रूरता है।');
  assert.equal(show('धारा 173(4) [[bnss/173]] के अनुसार लिखें।'), '<बीएनएसएस धारा 173(4)> के अनुसार लिखें।');
  assert.equal(show('IPC 420 [[ipc/420]] अब [[bns/318]] है।'), '<IPC 420> अब <बीएनएस धारा 318> है।');
  assert.equal(show('रोक आदेश 39 नियम 1 [[cpc/order-39/rule-1]] में है।'), 'रोक <सीपीसी आदेश 39 नियम 1> में है।');
  assert.equal(show('बीएनएस [[bns/85]] और [[bns/86]] देखें।'), '<बीएनएस धारा 85> और <बीएनएस धारा 86> देखें।');
  // A marker as the section's name (rule 2) reads as before; one inside a list or after "(" is not bracketed.
  assert.equal(show('शिकायत [[bnss/173]] में लिखी जाती है।'), 'शिकायत <बीएनएसएस धारा 173> में लिखी जाती है।');
  assert.equal(show('• [[bns/85]]'), '• <बीएनएस धारा 85>');
  assert.equal(show('क्रूरता (देखें [[bns/85]]) और [[bns/86]]।'), 'क्रूरता (देखें <बीएनएस धारा 85>) और <बीएनएस धारा 86>।');
  // A marker of a section not given is left out.
  assert.equal(show('देखें [[bns/9999]]।'), 'देखें।');
  // Helplines: whole numbers beside a word for calling, never a section's number, a year or a case number.
  assert.equal(
    show('हेल्पलाइन 15100 पर फ़ोन करें। साइबर ठगी में 1930 पर कॉल करें, आपात में 112 डायल करें। धारा 112 संगठित अपराध है। 1930 में बना कानून। धाराएं 110, 112 देखें। 181 महिला हेल्पलाइन। चाइल्डलाइन 1098, FIR 15100/2024'),
    'हेल्पलाइन <tel:15100> पर फ़ोन करें। साइबर ठगी में <tel:1930> पर कॉल करें, आपात में <tel:112> डायल करें। धारा 112 संगठित अपराध है। 1930 में बना कानून। धाराएं 110, 112 देखें। <tel:181> महिला हेल्पलाइन। चाइल्डलाइन <tel:1098>, FIR 15100/2024',
  );
  // Read aloud by the same words.
  assert.equal(spokenText(pieces('की धारा [[bns/318]] देखें, 15100 पर फ़ोन करें।', links)), 'की बीएनएस धारा 318 देखें, 15100 पर फ़ोन करें।');
});

// ---------------------------------------------------------------------------------------------
// The review of the audit's fixes (2026-12-17): each reproduction kept here, positive or negative.

test("the audit's review: a husband hurt by someone else is not the reader hurt by him; a wife's own words keep cruelty", async () => {
  const lead = (q: string) => topicIds(scoredTopics(q).map((t) => t.topic), 1, scoredTopics(q).map((t) => t.score))[0];
  // Beaten wives whose question has "पति को" for his drink, his temper or his demand.
  for (const q of [
    'पति को शराब की लत है और वो मेरे साथ मारपीट करता है',
    'pati ko sharab ki aadat hai, roz maarta hai',
    'pati ko gussa aata hai to maarta hai',
    'मेरे पति को दहेज चाहिए, वे मुझसे मारपीट करते हैं',
    'pati ko sharab ki aadat hai, roz maarta hai, police ne report nahi likhi',
    // Someone else named, but the husband the one who beats (the habitual form).
    'सास ने पति को भड़काया और वो मारता है',
    'sasural walon ne pati ko bhadkaya, ab roz maarte hai',
  ])
    assert.equal(lead(q), 'bns/85', q);
  // A cruelty question reads the DV Act's sections and BNS 115 too.
  assert.deepEqual((await asked('pati ko gussa aata hai to maarta hai')).fetched.slice(0, 5), ['bns/85', 'bns/86', 'pwdva/12', 'pwdva/18', 'bns/115']);
  // Someone else acting on the husband: never cruelty nor the DV Act's row.
  for (const q of ['मेरे पति को पुलिस ने मारा', 'they beat my husband', 'मेरे पति को मारने की धमकी मिल रही है', 'पुलिस ने मेरे पति को मारा', 'पुलिस मेरे पति को उठा ले गई', 'pati ko police ne thane me maara', 'pati ko kisi ne peeta', 'the police arrested my husband'])
    assert.ok(!topicsFor(q).some((t) => t.name === 'पति या ससुराल की क्रूरता' || t.name === 'घरेलू हिंसा'), q);
});

test("the audit's review: \"निकाल\" is cruelty only as being thrown out; a wife told to leave reads the DV Act's residence sections", () => {
  // Money taken out of an account is no cruelty.
  for (const q of ['पति के बैंक खाते से पैसे निकाल लिए', 'pati ne mere account se paise nikal liye'])
    assert.ok(!topicsFor(q).some((t) => t.name === 'पति या ससुराल की क्रूरता'), q);
  // Thrown out: cruelty first, then the right to live there (DV Act 17, 19).
  for (const q of ['पति ने घर से निकाल दिया', 'sasural walon ne ghar se nikal diya', 'मेरी सास ने मुझे निकाल दिया', 'my husband threw me out']) {
    const ids = topicIds(scoredTopics(q).map((t) => t.topic), 6, scoredTopics(q).map((t) => t.score));
    assert.equal(ids[0], 'bns/85', q);
    assert.ok(ids.includes('pwdva/17'), `${q}: ${ids.join(' ')}`);
  }
  // Told to leave, no violence: the residence sections first, no tenancy.
  for (const q of ['ससुराल वालों ने घर खाली करने को कहा', 'पति घर खाली करने को कह रहा है'])
    assert.deepEqual(topicIds(topicsFor(q), 3), ['pwdva/17', 'pwdva/19', 'pwdva/12'], q);
});

test("the audit's review: the tenancy topic needs a tenancy word; a theft, a family, an elder, a hired vehicle or a threat keep their own", () => {
  const names = (q: string) => topicsFor(q).map((t) => t.name);
  const tenancy = 'किरायेदार से मकान खाली कराना';
  for (const q of [
    'घर खाली था तब चोरी हो गई',
    'हम घर पर नहीं थे, घर खाली था, चोर सामान ले गए',
    'ससुराल वालों ने घर खाली करने को कहा',
    'पति घर खाली करने को कह रहा है',
    'बेटा बहू घर खाली नहीं कर रहे, मैं बुजुर्ग हूं',
    'kiraye ki gaadi ka accident hua, insurance nahi mila',
    'घर खाली करो वरना मारेंगे',
    'दुकान खाली नहीं कर रहा',
  ])
    assert.ok(!names(q).includes(tenancy), `${q}: ${names(q).join(', ')}`);
  assert.equal(topicIds(topicsFor('घर खाली था तब चोरी हो गई'), 1)[0], 'bns/305');
  assert.equal(topicIds(topicsFor('हम घर पर नहीं थे, घर खाली था, चोर सामान ले गए'), 1)[0], 'bns/305');
  assert.equal(topicIds(topicsFor('बेटा बहू घर खाली नहीं कर रहे, मैं बुजुर्ग हूं'), 1)[0], 'mwpsca/5');
  assert.equal(topicIds(topicsFor('kiraye ki gaadi ka accident hua, insurance nahi mila'), 1)[0], 'mva/166');
  assert.equal(topicIds(topicsFor('घर खाली करो वरना मारेंगे'), 1)[0], 'bns/351');
  // A tenancy with a threat: the tenancy's sections, then the threat's first keeps a place.
  const threat = scoredTopics('मकान मालिक घर खाली करने के लिए धमकी दे रहा है');
  const ids = topicIds(threat.map((t) => t.topic), 5, threat.map((t) => t.score));
  assert.equal(ids[0], 'tpa/106');
  assert.ok(ids.includes('bns/351'), ids.join(' '));
  // Still a tenancy, landlord or tenant named.
  for (const q of ['मकान मालिक घर खाली करवा रहा है', 'kirayedar makan khali nahi kar raha', 'landlord asking me to vacate the flat'])
    assert.equal(names(q)[0], tenancy, q);
});

test("the audit's review: a divorce or maintenance settlement is no compounding; a cheque's is the NI Act's own (147)", async () => {
  const settlement = 'समझौता या राजीनामा';
  for (const q of ['तलाक के केस में समझौता कैसे करें', 'divorce case settlement', 'भरणपोषण केस में राजीनामा', 'maintenance case me samjhauta', 'गुजारा भत्ता केस में समझौता'])
    assert.ok(!topicsFor(q).some((t) => t.name === settlement), q);
  assert.equal(topicsFor('तलाक के केस में समझौता कैसे करें')[0]?.name, 'तलाक');
  // A criminal case beside the family one stays a compounding question.
  assert.ok(topicsFor('दहेज और तलाक के केस में समझौता').some((t) => t.name === settlement));
  // A cheque: NI Act 147 first, never BNSS 359's tables.
  for (const q of ['चेक बाउंस केस में समझौता हो सकता है?', 'cheque bounce case me rajinama', 'check bounce case settlement', '138 ke case me samjhauta']) {
    const scored = scoredTopics(q);
    const ids = topicIds(scored.map((t) => t.topic), 3, scored.map((t) => t.score));
    assert.equal(ids[0], 'nia/147', q);
    assert.ok(!ids.includes('bnss/359'), `${q}: ${ids.join(' ')}`);
  }
  const { fetched, searches } = await asked('चेक बाउंस केस में समझौता हो सकता है?');
  assert.deepEqual(fetched.slice(0, 3), ['nia/147', 'nia/138', 'nia/142']);
  assert.equal(searches[0]!.act, 'nia');
  // "check" the verb is no cheque.
  assert.equal(topicsFor('check if 498a can be settled')[0]?.name, settlement);
  // The rules: BNSS 359 for the BNS, a special Act's own section, BNSS 528 never promised.
  assert.match(RULES, /बीएनएस के अपराधों में केवल वही अपराध/);
  assert.match(RULES, /परक्राम्य लिखत अधिनियम धारा 147/);
  assert.match(RULES, /उचित मामले में उच्च न्यायालय बीएनएसएस धारा 528/);
});

test("the audit's review: the rules send a wife, a cheque, an elder and farm land where they belong; a dowry demand is DPA 4", () => {
  const rule = (n: number) => RULES.split('\n').find((l) => l.startsWith(`${n}. `))!;
  assert.match(rule(12), /दो निजी पक्षों/);
  assert.match(rule(12), /घरेलू हिंसा अधिनियम: मजिस्ट्रेट निवास आदेश/);
  assert.match(rule(12), /धारा 138: मजिस्ट्रेट के पास शिकायत/);
  assert.match(rule(12), /भरणपोषण अधिकरण/);
  assert.match(rule(12), /राजस्व न्यायालय/);
  assert.match(rule(13), /दहेज मांगना दहेज प्रतिषेध अधिनियम धारा 4 का अपराध है/);
  assert.match(rule(13), /दहेज के लिए तंग करना या मारना क्रूरता है \(बीएनएस धारा 85 और 86/);
  assert.doesNotMatch(rule(13), /दहेज मांगें, तो वह क्रूरता/);
});

test("the audit's review: only the prompt's own words are dropped; advice and its citations stay", () => {
  const sources: Source[] = [{ id: 'bnss/173', title: 'बीएनएसएस धारा 173 — इत्तिला', label: 'बीएनएसएस धारा 173', path: '/bnss/173/', text: '' }];
  for (const kept of [
    '• पुलिस को दी गई जानकारी पर FIR दर्ज नहीं हुई तो एसपी को लिखें [[bnss/173]]।',
    '• शिकायत में दी गई जानकारी सच होनी चाहिए, झूठी नहीं।',
    '• यहां दिए गए कदम उठाएं: पहले थाने जाएं।',
    'SP को लिखें। यहाँ दिया गया पता देखें।',
    // Prompt words beside a citation in the model's markers: the advice stays.
    '• यहां दी गई धाराओं में से [[bnss/173]] सबसे काम की है।',
  ])
    assert.equal(cite(kept, sources).answer, kept);
  // The prompt's own words still go.
  for (const [text, left] of [
    ['• दी गई धाराओं में इसका उत्तर नहीं है। सबसे पहले थाने जाएं।', '• सबसे पहले थाने जाएं।'],
    ['• ऊपर दी गई धाराओं से यह तय नहीं होता।\n• वकील से मिलें।', '• वकील से मिलें।'],
    ['• दिए गए पाठ में यह नहीं लिखा। थाने जाएं।', '• थाने जाएं।'],
  ])
    assert.equal(cite(text, sources).answer, left, text);
});

test("the audit's review: sums and counts are no sections; a bare \"धारा N\" reads the BNS's and the IPC's; three numbers", async () => {
  for (const q of ['मैंने 500 रुपये लेकर समझौता किया', '₹500 देकर राजीनामा', 'Rs. 500 diye the', '100 दिन से केस चल रहा है, समझौता', '10 साल पुराना केस'])
    assert.deepEqual(references(q), [], q);
  assert.deepEqual(references('धारा 85 में समझौता'), ['BNS 85', 'IPC 85']);
  // The BNS ends at 358; a letter or a bare number is the IPC's; an Act named after the number is that Act's.
  assert.deepEqual(references('धारा 420 में समझौता'), ['IPC 420']);
  assert.deepEqual(references('धारा 498क में समझौता'), ['IPC 498A']);
  assert.deepEqual(references('406 आईपीसी'), ['IPC 406']);
  assert.deepEqual(references('section 85 of the BNS'), ['BNS 85']);
  assert.deepEqual(references('323, 504, 506 me rajinama'), ['IPC 323', 'IPC 504', 'IPC 506']);
  // Three numbers are read, each one's first section before any second.
  const { searches, fetched } = await asked('IPC 323, 504, 506 me rajinama');
  assert.deepEqual(searches.slice(1).map((a) => a.query), ['IPC 323', 'IPC 504', 'IPC 506']);
  assert.ok(fetched.includes('bns/80') && fetched.includes('ipc/498A'), fetched.join(' '));
  // "धारा 85": both, the BNS's first.
  assert.deepEqual((await asked('धारा 85 में समझौता')).searches.slice(1).map((a) => a.query), ['BNS 85', 'IPC 85']);
  // A sum in a settlement question searches for no section.
  assert.equal((await asked('मैंने 500 रुपये लेकर समझौता किया, केस खत्म होगा?')).searches.length, 1);
});

test("the audit's review: a section named in any common form is named once", () => {
  const L = (id: string, label: string) => ({ id, label, path: `/${id}/` });
  const links = [L('ipc/498A', 'आईपीसी धारा 498क'), L('bns/85', 'बीएनएस धारा 85'), L('bns/86', 'बीएनएस धारा 86'), L('nia/138', 'परक्राम्य लिखत अधिनियम धारा 138'), L('ipc/376AB', 'आईपीसी धारा 376कख'), L('bnss/173', 'बीएनएसएस धारा 173')];
  const show = (text: string) => pieces(text, links).map((p: Piece) => (typeof p === 'string' ? p : 'tel' in p ? `<tel:${p.tel}>` : `<${p.text}>`)).join('');
  assert.equal(show('धारा 498-ए [[ipc/498A]] में क्रूरता है।'), '<आईपीसी धारा 498क> में क्रूरता है।');
  assert.equal(show('आईपीसी 498ए [[ipc/498A]] में क्रूरता है।'), '<आईपीसी 498ए> में क्रूरता है।');
  assert.equal(show('IPC 498-A [[ipc/498A]] देखें।'), '<IPC 498-A> देखें।');
  assert.equal(show('धारा 376 एबी [[ipc/376AB]] देखें।'), '<आईपीसी धारा 376कख> देखें।');
  assert.equal(show('धारा 85 और 86 [[bns/85]] [[bns/86]] लागू होती हैं।'), '<बीएनएस धारा 85> और <86> लागू होती हैं।');
  assert.equal(show('बीएनएस की धाराएं 85, 86 [[bns/85]], [[bns/86]] देखें।'), 'बीएनएस की <धाराएं 85>, <86> देखें।');
  assert.equal(show('चेक बाउंस (धारा 138) [[nia/138]] का केस करें।'), 'चेक बाउंस (<परक्राम्य लिखत अधिनियम धारा 138>) का केस करें।');
  assert.equal(show('बीएनएस धारा 85 (पुरानी आईपीसी 498क) [[bns/85]] में सज़ा है।'), 'बीएनएस <धारा 85> (पुरानी आईपीसी 498क) में सज़ा है।');
  assert.equal(show('धारा ८५ [[bns/85]] देखें।'), '<बीएनएस धारा 85> देखें।');
  assert.equal(show('धारा 173(4) [[bnss/173]] के अनुसार।'), '<बीएनएसएस धारा 173(4)> के अनुसार।');
  // A list that doesn't name the markers' sections is left as it was.
  assert.equal(show('धारा 85 [[bns/85]] और [[bns/86]] देखें।'), '<बीएनएस धारा 85> और <बीएनएस धारा 86> देखें।');
  assert.equal(show('धारा 85 और 87 [[bns/85]] [[bns/86]] देखें।'), 'धारा 85 और 87 <बीएनएस धारा 85> <बीएनएस धारा 86> देखें।');
});

test("the audit's review: a helpline's number is a phone only when it is one, never a sum or a count", () => {
  const show = (text: string) => pieces(text, []).map((p: Piece) => (typeof p === 'string' ? p : 'tel' in p ? `<tel:${p.tel}>` : `<${p.text}>`)).join('');
  for (const text of ['पुलिस ने 112 दिन बाद चार्जशीट दी', '₹15100 का जुर्माना', 'Rs. 1930 जमा करें', 'हेल्पलाइन पर बताया कि 181 रुपये लगेंगे', 'police ne 112 din baad chargesheet di'])
    assert.equal(show(text), text, text);
  assert.equal(show('पुलिस को 112 पर फ़ोन करें।'), 'पुलिस को <tel:112> पर फ़ोन करें।');
  assert.equal(show('हेल्पलाइन 15100 पर फ़ोन करें।'), 'हेल्पलाइन <tel:15100> पर फ़ोन करें।');
  assert.equal(show('तुरंत 112 पर पुलिस बुलाएं।'), 'तुरंत <tel:112> पर पुलिस बुलाएं।');
});
