/**
 * The AI सहायक's ready questions, written into each page at build time (AssistantPanel.astro), so they
 * show under the empty box before any tap (the user's ask, 2026-12-19: on a phone they came only once
 * the box was tapped). The same questions the box's list offered when empty: `starters()` of
 * lib/ask-suggest.ts for the page, from the same index (/suggest.json, lib/suggest.ts), so a page's own
 * questions come first ("बीएनएस धारा 80 आसान भाषा में समझाएं।"), then the common ones; and the
 * follow-ups (FOLLOW_UPS) for after an answer. Build only: the index is built once and kept.
 */
import { FOLLOW_UPS, starters, type PageItem } from './ask-suggest.ts';
import { buildSuggest } from './suggest.ts';
import { KIND, Suggester } from './suggest-query.ts';

/** How many questions show at a time: enough for the page's own and a common one, short on a phone. */
export const READY_MAX = 4;

let cache: { s: Suggester; pages: Map<string, PageItem> } | undefined;

/** The index, and every page of it by its path: the first item with that path, as pageItem() finds it. */
function index() {
  if (cache) return cache;
  const s = new Suggester(buildSuggest());
  const pages = new Map<string, PageItem>();
  for (let e = 0; e < s.data.e.length; e++) {
    const [kind, a] = s.data.e[e]!;
    if (kind === KIND.term || kind === KIND.phrase) continue;
    const suggestion = s.suggestion(e);
    if (pages.has(suggestion.path)) continue;
    const act = s.data.acts[a]!;
    pages.set(suggestion.path, { suggestion, actId: act.id, era: act.era });
  }
  cache = { s, pages };
  return cache;
}

/** The ready questions for a page, by its path within the site ("/bns/80/"). */
export function readyQuestions(path: string): string[] {
  const { s, pages } = index();
  const clean = path.replace(/#.*$/, '').replace(/\/?$/, '/');
  return starters(s, pages.get(clean)).slice(0, READY_MAX);
}

/** After an answer: what is usually asked next. */
export const readyFollowUps = (): string[] => FOLLOW_UPS.slice(0, READY_MAX);
