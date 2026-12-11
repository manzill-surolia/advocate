// The AI सहायक (docs/ASSISTANT.md): POST /ask from the site's right rail, handled by handle(). It reads the
// sections a question needs through the MCP connector (Worker to Worker), asks Gemini once, and
// answers in simple Hindi with links to those sections. When Gemini can't answer (the free quota is
// used up, no key, an error, or a reader where the free tier may not serve), the sections alone.
// It keeps nothing: no question or answer is stored or logged.
import { generate, type Reason } from './gemini.ts';
import { cite, linkOf, type Link } from './links.ts';
import { mask } from './mask.ts';
import type { Fetcher } from './mcp.ts';
import { history, opening, questionTurn, RULES, type Turn } from './prompt.ts';
import { retrieve } from './retrieve.ts';

export interface Env {
  MCP: Fetcher;
  ASK_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  GEMINI_API_KEY?: string;
  MODELS?: string;
  ALLOWED_ORIGINS?: string;
  GEMINI_BASE?: string;
}

export interface AskResponse {
  answer: string;
  links: Link[];
  /** "ai": Gemini's answer; "sections": the sections alone, `reason` says why. */
  mode: 'ai' | 'sections';
  reason?: Reason | 'region' | 'none';
  model?: string;
}

/** Gemini's free tier may not serve readers in the EEA, Switzerland or the UK (its terms). */
const NO_AI = new Set(
  'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH GB'.split(' '),
);

const SECTIONS_ONLY: Record<NonNullable<AskResponse['reason']>, string> = {
  quota: 'आज AI सहायक की मुफ़्त सीमा पूरी हो गई है; कल फिर पूछें। तब तक ये धाराएं आपके प्रश्न से जुड़ी लगती हैं:',
  region: 'आपके देश में AI उत्तर उपलब्ध नहीं है। ये धाराएं आपके प्रश्न से जुड़ी लगती हैं:',
  nokey: 'AI सहायक अभी शुरू हो रहा है। तब तक ये धाराएं आपके प्रश्न से जुड़ी लगती हैं:',
  location: 'AI सहायक अभी उत्तर नहीं दे पा रहा। ये धाराएं आपके प्रश्न से जुड़ी लगती हैं:',
  blocked: 'इस प्रश्न का AI उत्तर नहीं बन सका। ये धाराएं आपके प्रश्न से जुड़ी लगती हैं:',
  error: 'AI सहायक अभी उत्तर नहीं दे पा रहा। ये धाराएं आपके प्रश्न से जुड़ी लगती हैं:',
  none: 'इस प्रश्न से जुड़ी धारा नहीं मिली। कानून के शब्दों में पूछकर देखें, जैसे “दहेज मृत्यु”, “अग्रिम जमानत” या “IPC 420”।',
};

/** Limits on what a reader can send. */
export const MAX_BODY = 32_000;
export const MAX_QUESTION = 1000;
const MAX_HINTS = 5;

const HOME = `<!doctype html><html lang="hi"><meta charset="utf-8"><meta name="robots" content="noindex"><title>नई–पुरानी धारा — AI सहायक</title>
<body style="font:16px/1.6 system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 1rem">
<h1>नई–पुरानी धारा — AI सहायक</h1>
<p>यह <a href="https://advocate.manzill.com/">advocate.manzill.com</a> के AI सहायक का सर्वर है; सहायक साइट के हर पृष्ठ पर दाईं ओर है। <a href="https://advocate.manzill.com/privacy/#assistant">गोपनीयता</a></p>`;

export async function handle(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'Content-Type': 'text/plain' } });
  if (pathname === '/' && request.method === 'GET') return new Response(HOME, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  if (pathname !== '/ask') return new Response('Not found', { status: 404 });

  const headers = corsHeaders(request.headers.get('Origin'), env);
  if (!headers) return json({ error: 'origin' }, 403);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return json({ error: 'method' }, 405, { ...headers, Allow: 'POST, OPTIONS' });

  const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
  if (env.ASK_LIMITER && !(await env.ASK_LIMITER.limit({ key: ip })).success) {
    return json({ error: 'rate', answer: 'बहुत सारे प्रश्न एक साथ आए। एक मिनट बाद फिर पूछें।' }, 429, { ...headers, 'Retry-After': '60' });
  }
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ error: 'size' }, 413, headers);
  const body = parse(raw);
  if (typeof body === 'string') return json({ error: body }, 400, headers);

  const started = Date.now();
  const country = (request as Request & { cf?: { country?: string } }).cf?.country;
  const answer = await ask(body, env, ip, country);
  console.log(JSON.stringify({ mode: answer.mode, reason: answer.reason, model: answer.model, links: answer.links.length, ms: Date.now() - started }));
  return json(answer, 200, headers);
}

interface Body {
  q: string;
  page?: string;
  hints: string[];
  history: Turn[];
}

export async function ask(body: Body, env: Env, ip: string, country?: string): Promise<AskResponse> {
  const q = mask(body.q);
  const turns = history(body.history).map((t) => ({ role: t.role, text: mask(t.text) }));
  const sources = await retrieve(env.MCP, { q, page: body.page, hints: body.hints, history: turns }, ip);
  const sectionsOnly = (reason: NonNullable<AskResponse['reason']>): AskResponse => ({
    answer: SECTIONS_ONLY[reason],
    links: sources.map(linkOf),
    mode: 'sections',
    reason,
  });
  if (!sources.length) return sectionsOnly('none');
  if (country && NO_AI.has(country)) return sectionsOnly('region');
  const result = await generate(RULES, turns, questionTurn(q, sources, body.page), {
    key: env.GEMINI_API_KEY,
    models: (env.MODELS ?? '').split(',').map((m) => m.trim()).filter(Boolean),
    base: env.GEMINI_BASE,
  });
  if (!result.text) return sectionsOnly(result.reason ?? 'error');
  return { ...cite(opening(result.text, q), sources), mode: 'ai', model: result.model };
}

/** The request's JSON, or what is wrong with it. */
export function parse(raw: string): Body | string {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return 'json';
  }
  if (!data || typeof data !== 'object') return 'json';
  const { q, page, hints, history: turns } = data as Record<string, unknown>;
  if (typeof q !== 'string' || !q.trim()) return 'q';
  if (q.length > MAX_QUESTION) return 'q-length';
  const path = (p: unknown): p is string => typeof p === 'string' && p.length <= 200 && p.startsWith('/');
  if (page !== undefined && !path(page)) return 'page';
  if (hints !== undefined && (!Array.isArray(hints) || !hints.every(path))) return 'hints';
  if (turns !== undefined && !Array.isArray(turns)) return 'history';
  const good = ((turns as unknown[] | undefined) ?? []).filter(
    (t): t is Turn => !!t && typeof t === 'object' && ((t as Turn).role === 'user' || (t as Turn).role === 'bot') && typeof (t as Turn).text === 'string',
  );
  return { q: q.trim(), page: page as string | undefined, hints: ((hints as string[] | undefined) ?? []).slice(0, MAX_HINTS), history: good };
}

function corsHeaders(origin: string | null, env: Env): Record<string, string> | undefined {
  const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return undefined;
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

const json = (data: unknown, status: number, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
