// One answer from Gemini (generativelanguage.googleapis.com, the Gemini API's generateContent),
// trying each model of the list in turn. A quota (429), a server error or a location refusal moves to
// the next; when none answers, the reason goes back and the reader gets the sections alone.
import type { Turn } from './prompt.ts';

export type Reason = 'nokey' | 'quota' | 'location' | 'blocked' | 'error';

export interface Answer {
  text?: string;
  model?: string;
  reason?: Reason;
}

export interface Options {
  key?: string;
  models: string[];
  /** The API's address; a local stub under `wrangler dev` (GEMINI_BASE in .dev.vars). */
  base?: string;
  fetcher?: typeof fetch;
  timeoutMs?: number;
}

const BASE = 'https://generativelanguage.googleapis.com';

interface Content {
  role: 'user' | 'model';
  parts: { text: string }[];
}

export async function generate(rules: string, turns: Turn[], question: string, options: Options): Promise<Answer> {
  if (!options.key) return { reason: 'nokey' };
  const fetcher = options.fetcher ?? fetch;
  let reason: Reason = 'error';
  for (const model of options.models) {
    // Gemma takes no system instruction: its rules go before the first turn.
    const gemma = model.startsWith('gemma');
    const contents: Content[] = mergeTurns([
      ...(gemma ? [{ role: 'user' as const, parts: [{ text: rules }] }] : []),
      ...turns.map(toContent),
      { role: 'user', parts: [{ text: question }] },
    ]);
    const body = {
      ...(gemma ? {} : { systemInstruction: { parts: [{ text: rules }] } }),
      contents,
      generationConfig: { temperature: 0.2, maxOutputTokens: 2048 },
    };
    let response: Response;
    try {
      response = await fetcher(`${options.base ?? BASE}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': options.key },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(options.timeoutMs ?? 25_000),
      });
    } catch {
      reason = 'error';
      continue;
    }
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      reason = response.status === 429 ? 'quota' : /location/i.test(detail) ? 'location' : 'error';
      // A key Google refuses won't work with the next model either.
      if (response.status === 401 || response.status === 403) return { reason: 'error' };
      continue;
    }
    const data = (await response.json().catch(() => undefined)) as GenerateResponse | undefined;
    const candidate = data?.candidates?.[0];
    const text = (candidate?.content?.parts ?? [])
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('')
      .trim();
    if (text) return { text, model };
    reason = data?.promptFeedback?.blockReason || candidate?.finishReason === 'SAFETY' ? 'blocked' : 'error';
  }
  return { reason };
}

interface GenerateResponse {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
}

const toContent = (turn: Turn): Content => ({ role: turn.role === 'bot' ? 'model' : 'user', parts: [{ text: turn.text }] });

/** Two turns of the same role in a row become one: the API wants them alternating. */
function mergeTurns(contents: Content[]): Content[] {
  const out: Content[] = [];
  for (const c of contents) {
    const last = out.at(-1);
    if (last && last.role === c.role) last.parts = [{ text: `${last.parts[0]!.text}\n\n${c.parts[0]!.text}` }];
    else out.push({ role: c.role, parts: [...c.parts] });
  }
  return out;
}
