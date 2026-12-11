// Refreshes google-fixture.json: Google's answers for every request the yardstick makes (sentences.tsv,
// typed through the engine and through Google alone, and english.tsv through the engine), so the checks
// (engine.test.ts) run offline.
// After a build (it reads the site's /suggest.json), with the network:
//   node src/transliterate/refresh.mjs        (SITE_DIST sets the build's folder, `dist` by default)
// Then run the yardstick (`node --test src/transliterate/engine.test.ts`) and read the diff.
import { readFileSync, writeFileSync } from 'node:fs';
import { Suggester } from '../lib/suggest-query.ts';
import { googleSource } from './google.ts';
import { localSources } from './local.ts';
import { percent, readSentences, score, typeSentence } from './yardstick.ts';

const here = new URL('.', import.meta.url);
const dist = process.env.SITE_DIST ?? 'dist';
const suggester = new Suggester(JSON.parse(readFileSync(`${dist}/suggest.json`, 'utf8')));
suggester.addWords(readFileSync(`${dist}/hindi-words.txt`, 'utf8'));
const sentences = readSentences(readFileSync(new URL('sentences.tsv', here), 'utf8'));
const english = readFileSync(new URL('english.tsv', here), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#'));

const live = googleSource(undefined, 10_000);
const answers = {};
const remote = async (words) => {
  const result = await live(words);
  if (!result) throw new Error(`no answer from Google for "${words.join(' ')}": try again later`);
  answers[words.join(' ').toLowerCase()] = result.map((r) => r.join(' '));
  return result;
};

const engine = await score(sentences, localSources(suggester, remote));
const google = await score(sentences, { own: () => undefined, remote, local: () => null });
// English sentences: the words typed before each shows itself English are asked for too.
let kept = 0;
for (const line of english) {
  const roman = line.split(/\s+/);
  if ((await typeSentence(roman, localSources(suggester, remote))).join(' ') === roman.join(' ')) kept++;
}
const sorted = Object.fromEntries(Object.entries(answers).sort(([a], [b]) => (a < b ? -1 : 1)));
writeFileSync(new URL('google-fixture.json', here), `${JSON.stringify(sorted, null, 1)}\n`);
console.log(`${Object.keys(sorted).length} answers saved.\nengine: ${percent(engine)}\nGoogle alone: ${percent(google)}\nEnglish kept as typed: ${kept}/${english.length}`);
