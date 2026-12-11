import type { APIRoute } from 'astro';
import { buildHindiWords } from '../lib/suggest';

// The words the Hindi autocorrect leaves as typed (src/lib/suggest.ts `buildHindiWords`): fetched once
// the reader types a Hindi word in a box.
export const GET: APIRoute = () => new Response(buildHindiWords(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
