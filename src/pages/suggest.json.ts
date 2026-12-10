import type { APIRoute } from 'astro';
import { buildSuggest } from '../lib/suggest';

// The topbar box's suggestions (src/lib/suggest.ts): one static file, fetched when the box is first used.
export const GET: APIRoute = () =>
  new Response(JSON.stringify(buildSuggest()), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
