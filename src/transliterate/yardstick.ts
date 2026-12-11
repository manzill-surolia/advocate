/**
 * The yardstick: sentences.tsv's everyday questions, typed word by word into the engine as the box does
 * (src/scripts/hinglish.ts), and the result compared with the Hindi each should become. Used by
 * engine.test.ts (Google's answers from google-fixture.json, so the checks run offline) and by
 * refresh.ts (Google live, to refresh that file).
 */
import { REVISE, transliterate, type Source, type Sources } from './engine.ts';

export interface Sentence {
  roman: string[];
  /** Each word's right Hindi, one or more ways. */
  hindi: string[][];
}

export function readSentences(tsv: string): Sentence[] {
  return tsv
    .split('\n')
    .filter((line) => line.trim() && !line.startsWith('#'))
    .map((line) => {
      const [roman = '', hindi = ''] = line.split('\t');
      const sentence = { roman: roman.trim().split(/\s+/), hindi: hindi.trim().split(/\s+/).map((w) => w.split('|')) };
      if (sentence.roman.length !== sentence.hindi.length) throw new Error(`words don't line up: ${line}`);
      return sentence;
    });
}

/** Two spellings search reads as one: nukta and chandrabindu aside (ज़मीन = जमीन, गाँव = गांव). */
export const sameWord = (a: string, b: string) => {
  const loose = (w: string) => w.normalize('NFC').replace(/\u093C/g, '').replace(/\u0901/g, '\u0902');
  return loose(a) === loose(b);
};

/** A sentence typed word by word, as the box writes it: a word with a digit stays as typed and starts a
 * new run of context; Google's second look at a word is taken when Google wrote it, up to `REVISE` back. */
export async function typeSentence(roman: string[], sources: Sources): Promise<string[]> {
  const out: string[] = [];
  const from: (Source | undefined)[] = [];
  let run: string[] = [];
  for (const word of roman) {
    if (!/^[A-Za-z]+$/.test(word)) {
      out.push(word);
      from.push(undefined);
      run = [];
      continue;
    }
    run.push(word);
    const before = out.at(-1);
    const written = await transliterate(run, sources, !!before && /[\u0900-\u097F]/.test(before));
    // The words before it, as the box takes Google's second look at them (engine.ts `REVISE`).
    const seen = written.context ?? [];
    for (let back = 1; back <= Math.min(REVISE, seen.length); back++) {
      const i = out.length - back;
      if (from[i] === 'google') out[i] = seen[seen.length - back]!;
    }
    out.push(written.hindi ?? word);
    from.push(written.source);
  }
  return out;
}

export interface Score {
  words: number;
  right: number;
  sentences: number;
  exact: number;
  /** Each word written wrong: the sentence's Roman, the word, what it became, what it should be. */
  wrong: string[];
}

export async function score(sentences: Sentence[], sources: Sources): Promise<Score> {
  const result: Score = { words: 0, right: 0, sentences: sentences.length, exact: 0, wrong: [] };
  for (const s of sentences) {
    const out = await typeSentence(s.roman, sources);
    let all = true;
    out.forEach((word, i) => {
      result.words++;
      if (s.hindi[i]!.some((h) => sameWord(h, word))) result.right++;
      else {
        all = false;
        result.wrong.push(`${s.roman[i]} → ${word} (${s.hindi[i]!.join('|')})`);
      }
    });
    if (all) result.exact++;
  }
  return result;
}

export const percent = (s: Score) => `${s.right}/${s.words} words (${((100 * s.right) / s.words).toFixed(1)}%), ${s.exact}/${s.sentences} sentences exact`;
