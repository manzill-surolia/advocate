// Calls each tool of a running connector over Streamable HTTP, as Claude would:
//   npx wrangler dev                       (in mcp/, then in another shell:)
//   node test/smoke.mjs [http://localhost:8787/mcp]
// Also works against the deployed Worker's URL.
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';

const url = new URL(process.argv[2] ?? 'http://localhost:8787/mcp');
const client = new Client({ name: 'advocate-smoke', version: '1.0.0' });
await client.connect(new StreamableHTTPClientTransport(url));

const fail = [];
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) fail.push(name);
};

const instructions = client.getInstructions?.() ?? '';
check('instructions', instructions.includes('1 July 2024'));
const { tools } = await client.listTools();
check('tools', ['list_acts', 'contents', 'search', 'fetch', 'compare'].every((t) => tools.some((x) => x.name === t)), tools.map((t) => t.name).join(', '));

// The directory's compliance rule: a tool's description names no other tool.
const names = tools.map((t) => t.name);
const crossed = tools.flatMap((t) => names.filter((n) => n !== t.name && new RegExp(`\\b${n}\\b`).test(t.description ?? '')).map((n) => `${t.name} → ${n}`));
check('descriptions name no other tool', crossed.length === 0, crossed.join(', '));
check('every tool has a title and readOnlyHint', tools.every((t) => t.title && t.annotations?.readOnlyHint === true));

// The icon, served by the Worker itself.
const base = new URL('/', url);
for (const [path, type] of [['favicon.ico', 'image/png'], ['favicon.png', 'image/png'], ['favicon.svg', 'image/svg+xml']]) {
  const res = await fetch(new URL(path, base));
  check(`/${path}`, res.ok && res.headers.get('content-type') === type, `${res.status} ${res.headers.get('content-type')}`);
}

const call = async (name, args) => {
  const result = await client.callTool({ name, arguments: args });
  return { text: result.content?.map((c) => c.text).join('\n') ?? '', result };
};

let r = await call('list_acts', {});
check('list_acts', r.text.includes('सिविल प्रक्रिया संहिता, 1908'));
r = await call('search', { query: 'हत्या के लिए दंड' });
check('search words', r.result.structuredContent?.results?.some((x) => x.id === 'ipc/302'), r.result.structuredContent?.results?.slice(0, 3).map((x) => x.id).join(' '));
r = await call('search', { query: 'IPC 420' });
check('search reference', r.result.structuredContent?.results?.[1]?.id === 'bns/318');
r = await call('fetch', { id: 'ipc/302' });
check('fetch', r.text.includes('बीएनएस धारा 103') && r.result.structuredContent?.url === 'https://advocate.manzill.com/ipc/302/');
r = await call('fetch', { id: 'आदेश 21 नियम 58' });
check('fetch a rule', r.text.includes('यह कानून बदला नहीं है'));
r = await call('fetch', { id: 'no/such' });
check('fetch, not found', r.result.isError === true);
r = await call('compare', { act: 'bns', section: '318' });
check('compare', ['आईपीसी धारा 415', 'आईपीसी धारा 420'].every((s) => r.text.includes(s)));
r = await call('contents', { act: 'cpc', part: 'order-39' });
check('contents', r.text.includes('cpc/order-39/rule-1'));

// The special Acts.
r = await call('list_acts', {});
check('list_acts: the special Acts', r.text.includes('मोटर यान अधिनियम, 1988') && r.text.includes('विशेष अधिनियम'));
r = await call('fetch', { id: 'NDPS 37' });
check('fetch a special Act', r.result.structuredContent?.id === 'ndps/37' && r.text.includes('संस्करण:'));
r = await call('search', { query: 'NI Act 138' });
check('search a special Act', r.result.structuredContent?.results?.[0]?.id === 'nia/138', r.result.structuredContent?.results?.slice(0, 3).map((x) => x.id).join(' '));
r = await call('contents', { act: 'uapa', part: 'schedules' });
check('contents: Schedules', r.text.includes('uapa/schedule-1'));
r = await call('compare', { act: 'mva', section: '185' });
check('compare: no counterpart', r.text.includes('कोई जोड़ीदार नहीं'));

await client.close();
if (fail.length) {
  console.error(`${fail.length} failed`);
  process.exit(1);
}
