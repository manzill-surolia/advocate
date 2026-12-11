// The AI सहायक end to end, through the real MCP connector: under `wrangler dev` (npm run dev, with
// test/stub-gemini.mjs) or live:
//   NO_PROXY=localhost node test/smoke.mjs
//   node test/smoke.mjs https://advocate-ask.manzill-surolia.workers.dev/ask
// Each question must link the sections named; with a key, `mode` is "ai". Prints each answer.
import assert from 'node:assert/strict';

const url = process.argv[2] ?? 'http://127.0.0.1:8787/ask';
const origin = 'https://advocate.manzill.com';
const CASES = [
  { body: { q: 'दहेज मृत्यु की सज़ा क्या है?' }, links: ['bns/80'] },
  { body: { q: 'आईपीसी 498क अब किस धारा में है?' }, links: ['ipc/498A'] },
  { body: { q: 'पुलिस FIR दर्ज न करे तो क्या करें?', hints: ['/bnss/173/'] }, links: ['bnss/173'] },
  { body: { q: 'इस धारा में जमानत कब मिलती है?', page: '/ndps/37/' }, links: ['ndps/37'] },
  // As a reader typed it on the live site (2026-12-11), misspelt: an everyday situation (src/topics.ts).
  { body: { q: 'पोलिक्के ने मेरी शिक्यायत नही लिखी', page: '/bnss/' }, links: ['bnss/173'] },
  { body: { q: 'चेक बाउंस हो गया, क्या करूं?' }, links: ['nia/138'] },
];

let ai = 0;
for (const { body, links } of CASES) {
  const response = await fetch(url, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal(response.status, 200, `${body.q}: HTTP ${response.status}`);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
  const data = await response.json();
  const ids = data.links.map((l) => l.id);
  if (data.mode === 'ai') ai++;
  console.log(`\n${body.q}\n  ${data.mode}${data.reason ? ` (${data.reason})` : ''}${data.model ? ` · ${data.model}` : ''} · ${ids.join(', ')}\n  ${data.answer.replace(/\n/g, '\n  ')}`);
  // In an AI answer the links are the sections it cited; the page's own section is always given to it.
  for (const id of links) assert.ok(data.mode === 'ai' ? ids.length > 0 : ids.includes(id), `${body.q}: ${id} not among ${ids}`);
  if (data.mode === 'sections') for (const id of links) assert.ok(ids.includes(id), `${body.q}: ${id} not among ${ids}`);
}
const refused = await fetch(url, { method: 'POST', headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' }, body: '{"q":"x"}' });
assert.equal(refused.status, 403);
console.log(`\nok: ${CASES.length} questions, ${ai} answered by AI; another origin refused`);
