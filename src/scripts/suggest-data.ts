// /suggest.json, fetched once a page and shared by the topbar's box (scripts/suggest.ts) and the AI
// सहायक's box (scripts/assistant.ts). A failed fetch is forgotten, so the next call tries again.
import { Suggester, type SuggestData } from '../lib/suggest-query';

const loading = new Map<string, Promise<Suggester>>();
const sources = new WeakMap<Suggester, string>();
const words = new WeakMap<Suggester, Promise<void>>();

export function loadSuggester(src: string): Promise<Suggester> {
  let promise = loading.get(src);
  if (!promise) {
    promise = fetch(src)
      .then((response) => {
        if (!response.ok) throw new Error(`${response.status}`);
        return response.json() as Promise<SuggestData>;
      })
      .then((data) => {
        const suggester = new Suggester(data);
        sources.set(suggester, src);
        return suggester;
      });
    promise.catch(() => loading.delete(src));
    loading.set(src, promise);
  }
  return promise;
}

/** The Hindi autocorrect's words (/hindi-words.txt, beside /suggest.json), fetched the first time a
 * Hindi word is typed; until then no word is fixed. A failed fetch is forgotten too. */
export function loadWords(suggester: Suggester): Promise<void> {
  let promise = words.get(suggester);
  const src = sources.get(suggester);
  if (!promise && src) {
    promise = fetch(src.replace(/suggest\.json$/, 'hindi-words.txt'))
      .then((response) => {
        if (!response.ok) throw new Error(`${response.status}`);
        return response.text();
      })
      .then((text) => suggester.addWords(text));
    promise.catch(() => words.delete(suggester));
    words.set(suggester, promise);
  }
  return promise ?? Promise.resolve();
}
