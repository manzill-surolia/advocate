/**
 * Google's transliteration engine (inputtools.google.com): Roman letters in, Hindi out. It is the
 * engine behind Google Input Tools and Google's old transliteration widget; it needs no key and answers
 * any site (its answers carry `Access-Control-Allow-Origin: *`).
 *
 * It is not a published API: it has no terms of its own and can change or stop without notice. So the
 * engine (engine.ts) waits for it only briefly and always has the site's own converter to fall back on,
 * and a failure keeps it aside for a while (`PAUSE`).
 *
 * What is sent: the Roman words of the sentence being typed, at most five at a time, never a word with a
 * digit (src/scripts/hinglish.ts only hands over words of letters). No cookie and no referrer go with it.
 */

export const GOOGLE_URL = 'https://inputtools.google.com/request';

/** How long a word waits for Google before the site's converter writes it. */
export const TIMEOUT = 1200;
/** After a failure or a timeout, how long Google is left aside. */
export const PAUSE = 30_000;

/** Readings of some Roman words, the likeliest first, each as words; null when there is no answer. */
export type Remote = (words: string[]) => Promise<string[][] | null>;

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** The request for some Roman words: Hindi (`hi-t-i0-und`), a few candidates, UTF-8 both ways. */
export function googleUrl(words: string[], num = 6): string {
  const text = encodeURIComponent(words.join(' '));
  return `${GOOGLE_URL}?text=${text}&itc=hi-t-i0-und&num=${num}&cp=0&cs=1&ie=utf-8&oe=utf-8`;
}

const DEVANAGARI_WORD = /^[\u0900-\u097F\u200C\u200D]+$/;

/** Google's answer, `["SUCCESS", [[typed, [candidate, …], …]]]`, as candidates split into words; only
 * candidates that are all Hindi words. Null for anything else. */
export function parseGoogle(json: unknown): string[][] | null {
  if (!Array.isArray(json) || json[0] !== 'SUCCESS') return null;
  const first = (json[1] as unknown[] | undefined)?.[0];
  const candidates = Array.isArray(first) ? first[1] : undefined;
  if (!Array.isArray(candidates)) return null;
  const out = candidates
    .filter((c): c is string => typeof c === 'string')
    .map((c) => c.normalize('NFC').trim().split(/\s+/))
    .filter((ws) => ws.length && ws.every((w) => DEVANAGARI_WORD.test(w)));
  return out.length ? out : null;
}

/** Google as a source: answers kept for the page's life, a failure or a slow answer puts it aside for
 * `PAUSE`, and nothing waits more than `timeout`. `fetchFn` is for the tests. */
export function googleSource(fetchFn: Fetch = (url, init) => fetch(url, init), timeout = TIMEOUT, now = () => Date.now()): Remote {
  const cache = new Map<string, Promise<string[][] | null>>();
  let asideUntil = 0;
  return (words) => {
    const key = words.join(' ').toLowerCase();
    const known = cache.get(key);
    if (known) return known;
    if (now() < asideUntil) return Promise.resolve(null);
    const controller = typeof AbortController === 'function' ? new AbortController() : undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // `failed`: no answer at all (offline, blocked, an error, too slow), as against an answer with no
    // Hindi in it, which is kept like any other.
    const answer = new Promise<{ failed: boolean; result: string[][] | null }>((resolve) => {
      timer = setTimeout(() => {
        controller?.abort();
        resolve({ failed: true, result: null });
      }, timeout);
      fetchFn(googleUrl(words), { signal: controller?.signal, credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'cors' })
        .then((response) => {
          if (!response.ok) throw new Error(`${response.status}`);
          return response.json();
        })
        .then((json) => resolve({ failed: false, result: parseGoogle(json) }), () => resolve({ failed: true, result: null }));
    }).then(({ failed, result }) => {
      clearTimeout(timer);
      if (failed) {
        cache.delete(key);
        asideUntil = now() + PAUSE;
      }
      return result;
    });
    cache.set(key, answer);
    return answer;
  };
}
