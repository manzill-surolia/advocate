// The MCP connector for नई–पुरानी धारा (advocate.manzill.com): a stateless Cloudflare Worker
// (createMcpHandler, MCP SDK v2) with five read-only tools over the site's data. The data is
// build/mcp/data.txt, made by scripts/export_mcp.mjs from the same files the site is built from;
// it is bundled into the Worker, so a deploy carries the content of its commit. See docs/MCP.md.
import { McpServer } from '@modelcontextprotocol/server';
import { createMcpHandler } from 'agents/mcp/server';
import { z } from 'zod';
import raw from '../../build/mcp/data.txt';
import faviconSvg from '../../public/favicon.svg';
import faviconPng from './favicon-32.png';
import { Law, type Data, type Item } from './law.ts';

interface Env {
  /** Requests per IP per minute (wrangler.jsonc). Claude.ai and ChatGPT call from their own servers,
   * so many readers share an IP: the limit only stops runaway scripts. */
  RATE_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

// Parsed once per isolate, at startup.
const law = new Law(JSON.parse(raw) as Data);

// Every Act's id: the seven codes, then the special Acts (acts/<id>.json on the site).
const ACTS = law.acts.map((a) => a.id) as [string, ...string[]];
const act = z.enum(ACTS);
const SPECIAL = law.acts.filter((a) => a.era === 'special');

const INSTRUCTIONS = `नई–पुरानी धारा (${law.site}) has the official Hindi text of India's new criminal laws, in force from 1 July 2024 — the Bharatiya Nagarik Suraksha Sanhita (bnss), Bharatiya Nyaya Sanhita (bns) and Bharatiya Sakshya Adhiniyam (bsa), all of 2023 — and of the laws they replaced: the Code of Criminal Procedure 1973 (crpc), Indian Penal Code 1860 (ipc) and Indian Evidence Act 1872 (iea). Each section is linked to its counterpart in the other law, with a line on what changed. It also has the Code of Civil Procedure 1908 (cpc), which the 2023 laws left unchanged: its sections, the First Schedule's Orders and rules, and its Appendices' forms.

It also has ${SPECIAL.length} special and civil Acts, section by section, with their Schedules; the 2023 laws did not replace them, so they have no counterpart: ${SPECIAL.map((a) => `${a.name_en ?? a.name} (${a.id})`).join('; ')}.

- The text is Hindi. Search matches the statute's own Hindi words (छल rather than धोखाधड़ी; हत्या; जमानत; अस्थायी व्यादेश; चेक अनादरण) and references such as "IPC 302", "BNSS 173", "आदेश 39 नियम 1", "NDPS 37" or "NI Act 138".
- Each result gives its page on advocate.manzill.com and, for exact wording, its page in the official PDF.
- The text was read from the official PDFs (by OCR for the seven codes, from the PDF's own text layer for the special Acts), checked by scripts, and proofread against the PDF by a legal team: every section, rule and form is marked "सत्यापित". The "what changed" lines (क्या बदला) and the section pairings are the site's own, written by comparing the two texts, and also reviewed by that team.
- Matters from before 1 July 2024 can still fall under the old law, as each new law's savings section says (BNSS 531, BNS 358, BSA 170).
- The CrPC copy predates its 2018 amendment, and the Evidence Act copy its 2018 and 2019 changes.
- Many special Acts' copies are older editions that leave out later amendments (the Motor Vehicles Act's of 2019, POCSO's of 2019 …). Each of their items gives its edition (संस्करण): say so when an answer depends on a later amendment.
- The content is legal information, not legal advice; the text published in the Gazette of India prevails.`;

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

const text = (t: string) => ({ content: [{ type: 'text' as const, text: t }] });
const failure = (t: string) => ({ ...text(t), isError: true });

/** "Several items match": the choices, with their ids. */
const choices = (items: Item[]) =>
  `कई मिले; id से पूछें:\n${items.map((i) => `- ${law.label(i)} — ${i.title} (${i.id})`).join('\n')}`;

function createServer() {
  const server = new McpServer(
    { name: 'advocate-manzill', title: 'नई–पुरानी धारा', version: law.built, websiteUrl: law.site },
    { instructions: INSTRUCTIONS },
  );

  server.registerTool(
    'list_acts',
    {
      title: 'The Acts',
      description: `List the Acts: the new criminal laws of 2023 (bnss, bns, bsa), the old laws they replaced (crpc, ipc, iea), the Code of Civil Procedure (cpc), which they left unchanged, and ${SPECIAL.length} special and civil Acts by subject (ndps, pocso, pmla, mva, nia, ica, tpa …). Gives each Act's id, its pair if it has one, its counts and its page.`,
      annotations: READ_ONLY,
    },
    async () => text(law.listActs()),
  );

  server.registerTool(
    'contents',
    {
      title: 'Table of contents',
      description:
        'An Act\'s table of contents, titles and ids only. Without `part`: its chapters (the CPC\'s Parts; a special Act\'s Parts and chapters) with their section ranges, and what else it has; for a special Act, also its edition and Schedules. With `part`: one chapter\'s sections ("16", "1-3"), the CPC\'s Orders ("orders"), one Order\'s rules ("order-21"), its Appendices ("appendices", "appendix-B"), a Second Schedule\'s forms ("forms"), the pages of the First Schedule, the classification of offences ("schedule-1"), or a special Act\'s Schedules ("schedules").',
      inputSchema: z.object({
        act: act.describe('The Act\'s id'),
        part: z.string().max(40).optional().describe('A chapter number, "orders", "order-21", "appendices", "appendix-B", "forms", "schedule-1" or "schedules"'),
      }),
      annotations: READ_ONLY,
    },
    async ({ act, part }) => text(law.contents(act, part)),
  );

  server.registerTool(
    'search',
    {
      title: 'Search',
      description:
        'Find sections, CPC rules, forms, Schedules and First Schedule pages, in every Act or one. The text is the official Hindi, so search with the statute\'s Hindi words (हत्या, छल, जमानत, गिरफ्तारी, अस्थायी व्यादेश, चेक अनादरण), not English or everyday words; a word also finds its longer forms. A query that names an Act ("NDPS जमानत") looks in that Act only. A query can instead be a reference: "IPC 302", "धारा 173 BNSS", "CrPC 41A", "NDPS 37", "NI Act 138", "POCSO धारा 4", "Order 39 Rule 1", "आदेश 21 नियम 58", "प्ररूप 2", "परिशिष्ट ख 4क", "UAPA पहली अनुसूची". A section found by reference comes first, then its counterpart in the other Act. Returns each result\'s id, title, page link and a snippet.',
      inputSchema: z.object({
        query: z.string().min(1).max(300).describe('Hindi words, or a reference'),
        act: act.optional().describe('Only this Act'),
        limit: z.number().int().min(1).max(20).optional().describe('At most this many results (10 if not given)'),
      }),
      outputSchema: z.object({
        results: z.array(z.object({ id: z.string(), title: z.string(), url: z.string(), snippet: z.string() })),
      }),
      annotations: READ_ONLY,
    },
    async ({ query, act, limit }) => {
      const results = law.search(query, act, limit ?? 10);
      const lines = results.map((r) => `- ${r.title} (id: ${r.id})\n  ${r.url}${r.snippet ? `\n  ${r.snippet}` : ''}`);
      const none = `"${query}" से कुछ नहीं मिला। कानून की हिंदी के शब्द आज़माएं (जैसे "धोखाधड़ी" के लिए "छल"), कम शब्द, या धारा का संदर्भ ("IPC 420")।`;
      return { ...text(lines.length ? lines.join('\n') : none), structuredContent: { results } };
    },
  );

  server.registerTool(
    'fetch',
    {
      title: 'Read an item',
      description:
        'Read one item in full, by its id ("bns/103", "ipc/302", "crpc/41A", "cpc/order-21/rule-58", "bnss/forms/2", "cpc/forms/B-4A", "bnss/schedule-1/223", "ndps/37", "uapa/schedule-1") or by a reference ("IPC 302", "NDPS 37"). Gives the official Hindi text with its footnotes; its counterpart in the other Act (the new section that replaced an old one, or the old ones a new section replaced) and what changed; for a special Act, what its edition leaves out; the page on advocate.manzill.com and in the official PDF; and whether a person has proofread it.',
      inputSchema: z.object({ id: z.string().min(1).max(200).describe('An id, or a reference') }),
      outputSchema: z.object({
        id: z.string(),
        title: z.string(),
        text: z.string(),
        url: z.string(),
        metadata: z.object({
          act: z.string(),
          kind: z.string(),
          verified: z.boolean().optional(),
          pdf: z.string().optional(),
          counterparts: z.array(z.string()),
          change: z.string().optional(),
        }),
      }),
      annotations: READ_ONLY,
    },
    async ({ id }) => {
      const found = law.resolve(id);
      if (!found.length) return failure(`"${id}" नहीं मिला। id \`search\` या \`contents\` से लें, जैसे "ipc/302", "cpc/order-21/rule-58"।`);
      if (found.length > 1) return failure(choices(found));
      const item = found[0]!;
      const body = law.render(item);
      return {
        ...text(body),
        structuredContent: {
          id: item.id,
          title: `${law.label(item)} — ${item.title}`,
          text: body,
          url: law.url(item),
          metadata: { act: item.act, kind: item.kind, verified: item.verified, pdf: law.pdfUrl(item), counterparts: item.pair ?? [], change: item.change },
        },
      };
    },
  );

  server.registerTool(
    'compare',
    {
      title: 'Compare with the counterpart',
      description:
        'A section beside its counterparts in the other Act, each in full, with what changed: act "ipc", section "420" gives IPC 420 and BNS 318, which merged it with 415, 417 and 418. Works from either side: a new section (bnss, bns, bsa) with the old ones it replaced, or an old one (crpc, ipc, iea) with the new ones that replaced it. An Act with no counterpart (the CPC, the special Acts) gives the section alone.',
      inputSchema: z.object({
        act: act.describe('The Act\'s id'),
        section: z.string().min(1).max(20).describe('The section number as printed or as an id: "302", "41A", "41क"'),
      }),
      annotations: READ_ONLY,
    },
    async ({ act, section }) => {
      const found = law.resolve(`${act}/${section}`).concat(law.resolve(section, act)).filter((i) => i.kind === 'section' && i.act === act);
      if (!found.length) return failure(`${act} में धारा "${section}" नहीं मिली।`);
      return text(law.compare(found[0]!));
    },
  );

  return server;
}

const mcp = createMcpHandler(createServer, { route: '/mcp' });

const HOME = `<!doctype html><html lang="hi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>नई–पुरानी धारा — MCP</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.png" type="image/png">
<body style="font:16px/1.6 system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 1rem">
<h1>नई–पुरानी धारा — MCP कनेक्टर</h1>
<p>यह <a href="${law.site}">${law.site.replace('https://', '')}</a> का MCP सर्वर है: Claude या किसी दूसरे AI सहायक में इसे जोड़ें, तो वह ${law.acts.length} कानूनों में खोज सकता है, धारा पढ़ सकता है, और उसकी नई या पुरानी जोड़ीदार धारा और क्या बदला, बता सकता है।</p>
<p>पता: <code>https://&lt;यह-पता&gt;/mcp</code></p>
<p>This is the MCP server for ${law.site}. Add <code>/mcp</code> on this host as a custom connector (Streamable HTTP, no sign-in).</p>
<p><a href="${law.site}/connector/">जोड़ने का तरीका / How to add it</a> · <a href="${law.site}/privacy/">गोपनीयता नीति / Privacy policy</a></p>
<p>डेटा: ${law.built}</p>`;

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/favicon.svg') return new Response(faviconSvg, { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' } });
    if (pathname === '/favicon.ico' || pathname === '/favicon.png') {
      return new Response(faviconPng, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' } });
    }
    if (pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'Content-Type': 'text/plain' } });
    if (pathname === '/' && request.method === 'GET') return new Response(HOME, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    if (pathname !== '/mcp') return new Response('Not found', { status: 404 });
    const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
    if (env.RATE_LIMITER && !(await env.RATE_LIMITER.limit({ key: ip })).success) {
      return new Response('Too many requests: try again in a minute.', { status: 429, headers: { 'Retry-After': '60' } });
    }
    return mcp(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
