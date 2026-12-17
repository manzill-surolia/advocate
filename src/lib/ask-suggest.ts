/**
 * What the AI सहायक's box suggests as the reader types (src/scripts/assistant.ts), from the same index
 * as the topbar's box (/suggest.json, src/lib/suggest-query.ts). Plain TypeScript, tested by
 * src/lib/ask-suggest.test.ts. Three kinds of row:
 * - a phrase: the words being typed, completed with a title, term or phrase of the index ("दहे" →
 *   "दहेज मृत्यु"); picking one replaces only those words;
 * - a question: a whole sentence about the best match of what is typed, by its Act and kind ("दहेज
 *   मृत्यु की सज़ा क्या है?"); picking one replaces the box's text;
 * - a starter, when the box is empty: about the page being read, and three questions people often ask;
 *   once there is an answer, the questions that usually come next (FOLLOW_UPS).
 */
import { topicsFor } from '../../ask/src/topics.ts';
import { isEnglishSentence, SENTENCE_END } from '../transliterate/english.ts';
import { KIND, type Suggester, type Suggestion } from './suggest-query.ts';

export type CompletionKind = 'phrase' | 'question' | 'starter';

export interface Completion {
  kind: CompletionKind;
  /** What the row shows, and what goes into the box. */
  text: string;
  /** The row's second line: where the phrase comes from ("बीएनएस धारा 80"). */
  sub?: string;
  /** The part of the box's text it replaces: the words being typed, or all of it. */
  from: number;
  to: number;
}

/** The page being read, when it is an item of the index (a section, rule, form or Act's home). */
export interface PageItem {
  suggestion: Suggestion;
  actId: string;
  era: string;
}

const MAX = 8;
const MAX_PHRASES = 4;
const MAX_QUESTIONS = 4;
/** Questions people often ask, for the empty box. */
export const COMMON = ['पुलिस FIR दर्ज न करे तो क्या करें?', 'अग्रिम जमानत कैसे मिलती है?', 'मुफ़्त सरकारी वकील कैसे मिलता है?'];
/** For the empty box once there is an answer: what is usually asked next. Each is read with the
 * conversation by the Worker (ask/src/retrieve.ts): "इसमें", "उसे" point back at it. */
export const FOLLOW_UPS = ['इसमें सज़ा कितनी है?', 'क्या उसे जमानत मिलेगी?', 'पुलिस न सुने तो क्या करें?', 'कौन-से कागज़ संभालकर रखूं?'];
const PUNISHING = new Set(['bns', 'ipc']);
const PROCEDURE = new Set(['bnss', 'crpc']);
const EVIDENCE = new Set(['bsa', 'iea']);
/** Kinds a phrase row may come from: not forms or Orders, whose titles aren't words one writes. */
const PHRASE_KINDS = new Set<number>([KIND.term, KIND.phrase, KIND.section, KIND.act]);
const WORD = /[\p{L}\p{M}\p{N}]+$/u;
/** Words of everyday speech that say nothing about the law: a question is looked up without them,
 * or "पुलिस ने मेरी शिकायत नहीं लिखी" finds "साबित नहीं हुआ" by its "नहीं". */
const EVERYDAY = new Set(
  (
    'मैं मैंने मुझे मुझसे मेरा मेरी मेरे हम हमें हमने हमारा हमारी हमारे आप आपका आपकी आपके तुम तुम्हारा ' +
    'वह वो वे उस उसे उसने उसका उसकी उसके उन उन्हें उन्होंने इस इसे इसमें यह ये जो जब तब तक ' +
    'ने को का की के में से पर तो भी ही कि और या न ना नहीं नही मत ' +
    'क्या कैसे कब कहां कहाँ क्यों कौन कितना कितनी ' +
    'है हैं था थी थे हो होगा होगी होता होती हुआ हुई हुए गया गई गए कर करें करे करना करूं करूँ किया की दी दिया ' +
    'दे देना ले लिया रहा रही रहे सकता सकती सकते चाहिए वाले वाला वाली साथ लिए बात कोई कुछ अब अभी एक बहुत'
  ).split(' '),
);

/** Family words, Hindi and Roman: they name who did it, not the law, and alone they find the one title
 * that has them ("मेरे पति मुझे मारते हैं" found BNS 82, remarriage in a spouse's lifetime, by its
 * "पति"; the live audit, 2026-12-17). */
const KIN = new Set(
  (
    'पति पत्नी बीवी बेटा बेटे बेटी बच्चा बच्चे बच्ची भाई बहन मां माँ बाप पिता पापा माता सास ससुर ससुराल देवर जेठ ननद ' +
    'भाभी चाचा चाची मामा मामी दादा दादी नाना नानी पड़ोसी पड़ोसन ' +
    'pati patni biwi beta bete beti bachcha bachche bacche bachi bhai behen bahan maa baap pita papa mata saas sasur ' +
    'sasural devar jeth nanad bhabhi chacha chachi mama mami dada dadi nana nani padosi ' +
    'mere meri mera mujhe mujhko ne ko ka ki ke me mein se par hai hain tha thi the'
  ).split(' '),
);

/** The words of a text that may name the law: without EVERYDAY's and KIN's. */
function lawWords(text: string): string {
  return (text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).filter((w) => !EVERYDAY.has(w) && !KIN.has(w.toLowerCase())).join(' ');
}

/** The index's entry for a path on the site ("/bns/80/"), if it has one. */
export function pageItem(s: Suggester, path: string): PageItem | undefined {
  const clean = path.replace(/#.*$/, '').replace(/\/?$/, '/');
  for (let e = 0; e < s.data.e.length; e++) {
    const [kind] = s.data.e[e]!;
    if (kind === KIND.term || kind === KIND.phrase) continue;
    const suggestion = s.suggestion(e);
    if (suggestion.path === clean) {
      const act = s.data.acts[s.data.e[e]![1]]!;
      return { suggestion, actId: act.id, era: act.era };
    }
  }
  return undefined;
}

/** "बीएनएस धारा 80", from a row's second line ("बीएनएस धारा 80 (आईपीसी 304ख)", "परिभाषा · …"). */
function labelOf(sub: string): string {
  return sub
    .replace(/^(परिभाषा|पद) · /, '')
    .replace(/ \([^)]*\)$/, '')
    .trim();
}

/** The old section a new one replaced, from its second line: "आईपीसी 304ख". */
function pairOf(sub: string): string | undefined {
  return /\(([^)]+)\)$/.exec(sub)?.[1];
}

/** A title short enough to put in a question ("दहेज मृत्यु"), or nothing. */
function shortTitle(title: string): string | undefined {
  const t = title.replace(/[।.]$/, '');
  return t.split(/\s+/).length <= 4 && !/[,;:—]/.test(t) ? t : undefined;
}

/** Whole questions about an entry of the index. A long title is named by its section instead. */
export function questionsFor(s: Suggester, x: Suggestion): string[] {
  const [, a] = s.data.e[x.entry]!;
  const act = s.data.acts[a]!;
  const title = shortTitle(x.title);
  const label = labelOf(x.sub);
  const explain = `${label} आसान भाषा में समझाएं।`;
  const out: string[] = [];
  switch (x.kind) {
    case KIND.act:
      return [`${x.title} किन मामलों पर लागू होता है?`, `${x.title} में शिकायत कैसे करें?`];
    case KIND.term:
    case KIND.phrase:
      return title ? [`${title} का मतलब क्या है?`, `${title} के बारे में आसान भाषा में बताएं।`] : [explain];
    case KIND.rule:
    case KIND.order:
      if (title) out.push(`${title} के लिए आवेदन कैसे करें?`);
      return [...out, explain];
    case KIND.form:
      return title ? [`${title} कैसे भरें?`] : [`${label} कैसे भरें?`];
  }
  if (act.era === 'old') out.push(`${label} अब नए कानून में कौन-सी धारा है?`);
  if (PUNISHING.has(act.id)) {
    out.push(title ? `${title} की सज़ा क्या है?` : `${label} में सज़ा क्या है?`);
    out.push(title ? `${title} में जमानत मिलती है या नहीं?` : `${label} में जमानत मिलती है या नहीं?`);
  } else if (PROCEDURE.has(act.id) && title) out.push(`${title} के लिए क्या करना होगा?`, explain);
  else if (EVIDENCE.has(act.id) && title) out.push(explain, `${title} कब साबित माना जाता है?`);
  else if (title) out.push(explain, `${title} के लिए क्या करना होगा?`);
  else out.push(explain);
  if (act.era === 'new' && pairOf(x.sub)) out.push(`${label} में पुराने कानून से क्या बदला?`);
  return out;
}

/** For the empty box: about the page, then the common questions. */
export function starters(s: Suggester, page?: PageItem): string[] {
  const out: string[] = [];
  const x = page?.suggestion;
  if (x && x.kind === KIND.act) out.push(`${x.title} किन मामलों पर लागू होता है?`);
  else if (x && x.kind !== KIND.form) {
    const label = labelOf(x.sub);
    out.push(`${label} आसान भाषा में समझाएं।`);
    if (PUNISHING.has(page!.actId) && x.kind === KIND.section) out.push('इसमें सज़ा क्या है?');
    if (page!.era === 'new' && pairOf(x.sub)) out.push('पुराने कानून से क्या बदला?');
    if (page!.era === 'old') out.push(`${label} अब नए कानून में कौन-सी धारा है?`);
  }
  return [...out, ...COMMON];
}

/** The words typed just before the caret, and where they start: at most three, within the sentence. */
function tail(text: string, caret: number, n: number): { from: number; words: string } | undefined {
  const before = text.slice(0, caret);
  if (!WORD.test(before)) return undefined;
  const sentence = before.slice(Math.max(...['।', '?', '.', '!', '\n', ','].map((p) => before.lastIndexOf(p))) + 1);
  const offset = before.length - sentence.length;
  const parts = [...sentence.matchAll(/[\p{L}\p{M}\p{N}]+/gu)];
  if (parts.length < n) return undefined;
  const first = parts[parts.length - n]!;
  return { from: offset + first.index!, words: sentence.slice(first.index!) };
}

/** Phrase rows: the last word (or two) being typed, completed with a title from the index. */
function phrases(s: Suggester, text: string, caret: number, act?: string): Completion[] {
  const out: Completion[] = [];
  const seen = new Set<string>();
  for (const n of [2, 1]) {
    const t = tail(text, caret, n);
    if (!t) continue;
    const typed = t.words.trim();
    if ([...typed].length < 2 || /^\d/.test(typed)) continue;
    const result = s.query(typed, act, 12);
    const reading = (result.reading ?? typed).split(/\s+/);
    if (reading.length !== n) continue;
    for (const x of result.suggestions) {
      if (!PHRASE_KINDS.has(x.kind) || seen.has(x.title)) continue;
      const title = x.title.replace(/[।.]$/, '');
      // The title must go on from what was typed: each word begins with the word typed there.
      const words = title.split(/\s+/);
      if (!reading.every((w, i) => words[i]?.startsWith(w))) continue;
      if (title === typed || title.length > 60) continue;
      seen.add(x.title);
      out.push({ kind: 'phrase', text: title, sub: x.kind === KIND.act ? 'अधिनियम' : labelOf(x.sub), from: t.from, to: caret });
      if (out.length >= MAX_PHRASES) return out;
    }
  }
  return out;
}

/** The rows for the box's text and caret. `page`: the page being read, which also narrows a bare
 * "धारा 302" to its Act. `followUp`: there is an answer above the box. */
export function completions(s: Suggester, text: string, caret = text.length, page?: PageItem, followUp = false): Completion[] {
  if (!text.trim()) return (followUp ? FOLLOW_UPS : starters(s, page)).slice(0, MAX).map((q) => ({ kind: 'starter', text: q, from: 0, to: text.length }));
  // The last word still being typed: complete it. A word just ended: suggest questions only. In an
  // English sentence, questions only: a phrase would put Hindi in place of an English word (the
  // index reads an English sentence by the words it knows in English, suggest-query.ts).
  const before = text.slice(0, caret);
  const sentence = before.slice(Math.max(...[...before].map((ch, i) => (SENTENCE_END.test(ch) ? i : -1))) + 1);
  const english = isEnglishSentence(sentence.match(/[A-Za-z0-9'’]+|[^\sA-Za-z0-9'’]+/g) ?? []);
  const typing = !english && WORD.test(before);
  const rows: Completion[] = typing ? phrases(s, text, caret, page?.actId) : [];
  const words = lawWords(text);
  // When an everyday situation matched, the index's questions only about its own sections, or about a
  // section the reader named by number ("ipc 498a"): a word match beside a situation is noise ("पति
  // दहेज के लिए मारता है" → "बीएनएस धारा 82 में सज़ा क्या है?", bigamy).
  const topics = topicsFor(text);
  const theirs = new Set(topics.flatMap((t) => t.ids.map((id) => `/${id}/`)));
  const best = words
    ? s
        .query(words, page?.actId, 4)
        .suggestions.filter((x) => x.kind !== KIND.form || text.includes('प्ररूप'))
        .filter((x) => !topics.length || /\d/.test(text) || theirs.has(x.path.replace(/#.*$/, '')))
        .slice(0, 2)
    : [];
  // An everyday situation's own question first ("पुलिस ने शिकायत नहीं लिखी" → "पुलिस FIR दर्ज न करे
  // तो क्या करें?"), then the index's.
  const questions = new Set<string>(topics.map((t) => t.question).slice(0, 2));
  for (const x of best) for (const q of questionsFor(s, x)) questions.add(q);
  for (const q of [...questions].slice(0, MAX_QUESTIONS)) {
    if (q !== text.trim()) rows.push({ kind: 'question', text: q, from: 0, to: text.length });
  }
  return rows.slice(0, MAX);
}

/** The pages most likely meant, sent with the question so the Worker reads them too (an English
 * question reaches the statute's Hindi through the glossary: "attempt to murder" → BNS 109). The
 * everyday situations' sections the Worker finds itself (ask/src/topics.ts). */
export function hintsFor(s: Suggester, text: string, act?: string): string[] {
  // A Hindi word of three letters or fewer is left out: as a prefix it finds too much ("मुज", a
  // slip for मुझ, found मुजरा in the CPC); the Worker's own search still reads the whole question.
  const words = lawWords(text)
    .split(' ')
    .filter((w) => !(/^[\u0900-\u097F]+$/.test(w) && [...w].length <= 3))
    .join(' ');
  if (!words || topicsFor(text).length) return [];
  return s
    .query(words, act, 6)
    .suggestions.filter((x) => x.kind === KIND.section || x.kind === KIND.rule || x.kind === KIND.phrase || x.kind === KIND.term)
    .map((x) => x.path.replace(/#.*$/, ''))
    .filter((p, i, all) => all.indexOf(p) === i)
    .slice(0, 3);
}

/** "क्या आप यह पूछना चाहते थे?" (the user's ask, 2026-12-17), under an answer that cites no section: the
 * everyday situations' questions closest to what was asked (ask/src/topics.ts, matched loosely), then the
 * questions about the page being read, then common ones; at most `max`, none the question itself. Not the
 * index's best word match: for a garbled question it is noise ("देश …" → "व्यतिकारी देश का मतलब …"). */
export function didYouMean(s: Suggester, asked: string, page?: PageItem, max = 4): string[] {
  const said = asked.trim();
  const out = new Set<string>();
  for (const t of said ? topicsFor(said).slice(0, 2) : []) out.add(t.question);
  // The page's questions by its own name ("बीएनएस धारा 24 में सज़ा क्या है?"), not the empty box's
  // "इसमें …": after a conversation the Worker reads "इसमें" as the earlier topic (the review of PR Y).
  const x = page?.suggestion;
  // Its plain explanation first ("बीएनएस धारा 24 आसान भाषा में समझाएं।"), then the rest (punishment, bail …).
  const start = starters(s, page).filter((q) => !/^(?:इसमें|पुराने कानून से)/.test(q));
  for (const q of start.filter((q) => q.endsWith('समझाएं।'))) out.add(q);
  if (x && x.kind === KIND.section) for (const q of questionsFor(s, x)) out.add(q);
  for (const q of start) out.add(q);
  // Never the question itself, whatever mark it ended on.
  const bare = (q: string) => q.replace(/[\s?।.!]+$/u, '');
  return [...out].filter((q) => bare(q) !== bare(said)).slice(0, max);
}
