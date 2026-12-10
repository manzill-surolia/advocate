// A stand-in for the Gemini API under `wrangler dev` (GEMINI_BASE=http://127.0.0.1:8799 in .dev.vars):
// it answers every generateContent with a short Hindi line citing the first section it was given,
// so the Worker can be tried end to end without a key or the free quota. Models named "quota-*"
// answer 429, so the fallback can be seen.
import { createServer } from 'node:http';

const port = Number(process.env.PORT ?? 8799);
createServer((req, res) => {
  let body = '';
  req.on('data', (chunk) => (body += chunk));
  req.on('end', () => {
    const model = /models\/([^:]+):/.exec(req.url ?? '')?.[1] ?? '';
    if (model.startsWith('quota')) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { code: 429, status: 'RESOURCE_EXHAUSTED' } }));
      return;
    }
    const prompt = JSON.parse(body || '{}').contents?.at(-1)?.parts?.[0]?.text ?? '';
    const ids = [...prompt.matchAll(/### \[\[([^\]]+)\]\]/g)].map((m) => m[1]);
    const text = ids.length
      ? `यह बात [[${ids[0]}]] में है। • एक बनाई हुई धारा [[ipc/9999]] हटनी चाहिए। अपने मामले के लिए किसी वकील से सलाह लें।`
      : 'यहां दी गई धाराओं में यह नहीं मिला।';
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }] }));
  });
}).listen(port, '127.0.0.1', () => console.log(`stub Gemini on ${port}`));
