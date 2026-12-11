// /suggest.json, fetched once a page and shared by the topbar's box (scripts/suggest.ts) and the AI
// सहायक's box (scripts/assistant.ts). A failed fetch is forgotten, so the next call tries again.
import { Suggester, type SuggestData } from '../lib/suggest-query';

const loading = new Map<string, Promise<Suggester>>();

export function loadSuggester(src: string): Promise<Suggester> {
  let promise = loading.get(src);
  if (!promise) {
    promise = fetch(src)
      .then((response) => {
        if (!response.ok) throw new Error(`${response.status}`);
        return response.json() as Promise<SuggestData>;
      })
      .then((data) => new Suggester(data));
    promise.catch(() => loading.delete(src));
    loading.set(src, promise);
  }
  return promise;
}
