/**
 * The yardstick: sentences.tsv's everyday questions, typed word by word into the engine as the box does
 * (src/scripts/hinglish.ts), and the result compared with the Hindi each should become. Used by
 * engine.test.ts (Google's answers from google-fixture.json, so the checks run offline) and by
 * refresh.ts (Google live, to refresh that file).
 */
import { CONTEXT, REVISE, transliterate, type Source, type Sources } from './engine.ts';
import { isEnglishSentence, isEnglishWord } from './english.ts';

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
 * new run of context; Google's second look at a word is taken when Google wrote it, up to `REVISE` back.
 * `english`: as the box does (english.ts), an English sentence goes back to what was typed. */
export async function typeSentence(roman: string[], sources: Sources, english = true): Promise<string[]> {
  const out: string[] = [];
  const from: (Source | undefined)[] = [];
  let run: string[] = [];
  /** Words left as typed while the sentence looked English. */
  let left = 0;
  const letters = (w: string) => w.replace(/[,.?!;:।]+$/, '');
  for (const [i, typed] of roman.entries()) {
    if (english && isEnglishSentence(roman.slice(0, i + 1).map(letters))) {
      out.splice(0, out.length, ...roman.slice(0, i));
      out.push(typed);
      from.splice(0, from.length, ...out.map(() => undefined));
      run = [];
      left = out.length;
      continue;
    }
    // As the box does: a sentence that looked English shows itself Hinglish ("my husband ne …"), and
    // the words left as typed are written, but those of the English list.
    for (let k = 0; k < left; k++) {
      const word = letters(out[k]!);
      if (!/^[A-Za-z]+$/.test(word) || isEnglishWord(word)) continue;
      const context = roman.slice(0, k).map(letters).filter((w) => /^[A-Za-z]+$/.test(w)).slice(-CONTEXT);
      const again = await transliterate([...context, word], sources, false);
      if (again.hindi) {
        out[k] = again.hindi + out[k]!.slice(word.length);
        from[k] = again.source;
      }
    }
    left = 0;
    // A word ends at its mark too ("karu?"): the word is written, the mark kept.
    const word = letters(typed);
    const mark = typed.slice(word.length);
    if (!/^[A-Za-z]+$/.test(word)) {
      out.push(typed);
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
    out.push((written.hindi ?? word) + mark);
    from.push(written.source);
    // As in the box, a mark ends the run: the next word has no context and no second look back.
    if (mark) run = [];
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
