/**
 * The suggestions' index (सुझाव), built with the site into one static file, /suggest.json
 * (src/pages/suggest.json.ts), and read by the topbar's box (src/scripts/suggest.ts) through
 * src/lib/suggest-query.ts.
 *
 * What it holds, for all the Acts on the site:
 * - the Acts, by every name they go by: name, short name, popular names (acts/*.json `aka_hi`), the
 *   English name, the connector's aliases ("ipc", "भारतीय दंड संहिता": mcp/src/law.ts `ALIASES`);
 * - the terms each Act defines (src/lib/terms.ts `definitionsOf`), linked to their clause;
 * - the legal phrases of content/terms/phrases.csv, linked to the section that sets each out, on the
 *   new law with the old one beside it ("दुष्प्रेरण · बीएनएस 45 (आईपीसी 107)");
 * - every section's, Order's, rule's and form's title;
 * - three tries: the entries' words (`w`), those words' Roman spellings (`r`, src/lib/roman.ts), and
 *   the English words people search with (`en`, content/terms/english.csv), each mapped to the
 *   statute's own Hindi words.
 */
import englishCsv from '../../content/terms/english.csv?raw';
import hindiWordsTxt from '../../content/terms/hindi-words.txt?raw';
import { ALIASES, FILLER } from '../../mcp/src/law.ts';
import { normalize, words } from '../../mcp/src/words.ts';
import * as codes from './data';
import { coarseKey, hindiToRoman } from './roman.ts';
import * as special from './special/data';
import { NICKNAMES } from './special/nicknames';
import { allActs, definitionsOf, phraseRows, phraseTarget, termKey, type Definition } from './terms';
import { fold, KIND, type Entry, type SuggestData, type Trie } from './suggest-query.ts';

const ERA_ORDER = { new: 0, unchanged: 1, special: 2, old: 3 } as const;

/**
 * content/terms/english.csv: `english,hindi,written`.
 * - `english`: a word or phrase typed in Roman letters: English ("murder"), or a Hindi word the statute
 *   doesn't use ("balatkar");
 * - `hindi`: how the statute says it, one or more ways separated by "|", each one or more words; empty
 *   for a word to drop ("section", "the", "kab");
 * - `written`: for a Hindi word, how it is written ("बलात्कार", "कब"): the box shows it, and typed in
 *   Hindi it finds the statute's word too (or is dropped).
 */
function englishRows(): { english: string; hindi: string[][]; written: string }[] {
  const rows: { english: string; hindi: string[][]; written: string }[] = [];
  for (const line of englishCsv.trim().split(/\r?\n/).slice(1)) {
    if (!line.trim()) continue;
    const [english = '', hindi = '', written = ''] = line.split(',');
    const alternatives = hindi
      .split('|')
      .map((alt) => words(alt))
      .filter((alt) => alt.length);
    rows.push({ english: english.trim().toLowerCase().replace(/\s+/g, ' '), hindi: alternatives, written: written.trim() });
  }
  return rows;
}

/** content/terms/hindi-words.txt: everyday words no title uses, one a line, as usually written; after a
 * word, the slips to fix to it ("नहीं नही"). */
function hindiWords(): string[] {
  const seen = new Map<string, string>();
  for (const line of hindiWordsTxt.split(/\r?\n/)) {
    const text = line.trim().normalize('NFC').replace(/\s+/g, ' ');
    if (!text || text.startsWith('#')) continue;
    const word = text.split(' ')[0]!;
    if (!seen.has(word) || text.length > seen.get(word)!.length) seen.set(word, text);
  }
  return [...seen.values()].sort();
}

/** How often an everyday word counts in the Roman trie: below the statute's common words. */
const EVERYDAY_COUNT = 50;

function addToTrie(trie: Trie, key: string, value: unknown) {
  let node = trie;
  for (const ch of key) node = (node[ch] ??= {}) as Trie;
  ((node.$ ??= []) as unknown[]).push(value);
}

/** A title's words, as the index compares them. */
const titleKey = (title: string) => words(title).join(' ');
/** A section's title without its footnote markers, brackets and closing danda. */
const bareTitle = (title: string) => title.replace(/\[\^\d+\]/g, '').replace(/[[\]]/g, '').replace(/\s*।\s*$/, '').trim();

export function buildSuggest(): SuggestData {
  const english = englishRows();
  // Words to drop: the connector's ("की", "धारा", "section"), and the glossary's rows with no Hindi word
  // ("the", "kab"), with their Hindi spelling ("कब").
  const stopWords = new Set([
    ...FILLER,
    ...english.filter((row) => !row.hindi.length).flatMap((row) => [normalize(row.english), ...words(row.written)]),
  ]);

  // The Acts.
  const actRows: SuggestData['acts'] = [];
  const actIndex = new Map<string, number>();
  const aliasesOf = (id: string) => ALIASES.filter(([, ids]) => ids.length === 1 && ids[0] === id).map(([alias]) => alias);
  for (const act of codes.actList) {
    actIndex.set(act.id, actRows.length);
    actRows.push({
      id: act.id,
      s: act.short_hi,
      name: act.name_hi,
      era: act.era,
      path: codes.overviewPath(act.id),
      keys: [...new Set([act.name_hi.replace(/,\s*\d{4}$/, ''), act.short_hi, act.id, ...aliasesOf(act.id)].map((key) => words(key).join(' ')))],
    });
  }
  for (const act of special.actList) {
    actIndex.set(act.id, actRows.length);
    actRows.push({
      id: act.id,
      s: act.short_hi,
      name: act.name_hi,
      era: 'special',
      path: special.overviewPath(act.id),
      keys: [
        ...new Set(
          [
            act.name_hi.replace(/,\s*\d{4}$/, ''),
            act.short_hi,
            ...(act.aka_hi ?? []),
            act.name_en?.replace(/,\s*\d{4}$/, '') ?? '',
            act.id,
            ...(NICKNAMES[act.id] ?? []),
          ]
            .map((key) => words(key).join(' '))
            .filter(Boolean),
        ),
      ],
    });
  }

  const entries: Entry[] = [];
  const indexWords: string[][] = [];
  const add = (entry: Entry, extra: string[] = []) => {
    entries.push((entry[4] === undefined ? entry.slice(0, 4) : entry) as Entry);
    indexWords.push([...new Set([...words(entry[3]), ...extra.flatMap(words)])].filter((w) => !stopWords.has(w)));
    return entries.length - 1;
  };

  // Acts first, then each Act's terms and pages.
  for (const [a, act] of actRows.entries()) {
    add([KIND.act, a, '', act.era === 'special' ? act.s : act.name], [act.name, act.s, ...act.keys]);
  }

  const sectionEntry = new Map<string, number>();
  for (const act of codes.actList) {
    const a = actIndex.get(act.id)!;
    for (const n of codes.readingOrder(act.id)) {
      const section = act.sections.get(n)!;
      const printed = codes.labelOf(act.id, n);
      sectionEntry.set(`${act.id}/${n}`, add([KIND.section, a, n, section.title_hi, printed !== hindiId(n) ? { p: printed } : undefined]));
    }
    for (const order of act.orders) {
      add([KIND.order, a, order.number, order.title_hi, { p: codes.orderName(order) }]);
      for (const rule of codes.rulesOf(act, order)) {
        add([KIND.rule, a, rule.number, rule.title_hi, { p: codes.ruleName(act, rule) }]);
      }
    }
    for (const form of act.forms) {
      const printed = form.appendix ? codes.appendixFormName(act, form) : codes.formSerial(act.id, form);
      add([KIND.form, a, form.number, form.title_hi, { p: printed }]);
    }
  }
  for (const act of special.actList) {
    const a = actIndex.get(act.id)!;
    for (const n of special.readingOrder(act.id)) {
      const section = act.sections.get(n)!;
      const printed = special.labelOf(act.id, n);
      sectionEntry.set(`${act.id}/${n}`, add([KIND.section, a, n, section.title_hi, printed !== hindiId(n) ? { p: printed } : undefined]));
    }
  }

  // The terms the Acts define, each once an Act, linked to its clause. A term that is its section's
  // whole title (IPC 29 “दस्तावेज”, BNS 303 चोरी) is left to the section's own entry. A definition that
  // only sends the reader elsewhere ("“दहेज” का वही अर्थ है जो दहेज प्रतिषेध अधिनियम … में है", BNS 80)
  // is marked `r`, and ranks after the one it sends to.
  let termCount = 0;
  for (const id of allActs().keys()) {
    const seen = new Set<string>();
    for (const def of definitionsOf(id)) {
      const key = titleKey(def.term);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const section = allActs().get(id)!.sections.get(def.section);
      if (section && titleKey(section.title_hi) === key) continue;
      const printed = allActs().get(id)!.label(def.section);
      const refers = /वही\s+अर्थ/.test(section?.text_hi[def.para] ?? '');
      add([
        KIND.term,
        actIndex.get(id)!,
        def.section,
        def.term,
        { ...(def.anchor ? { h: def.anchor } : {}), ...(printed !== hindiId(def.section) ? { p: printed } : {}), ...(refers ? { r: 1 } : {}) },
      ]);
      termCount++;
    }
  }

  // The phrases, once each: on the new law's section, the old law's beside it; a phrase only the old
  // law's rows have (न्यायिक अवेक्षा on the IEA) goes on its section's new pair. A
  // phrase that is its section's whole title (बलात्संग, BNS 63) is left to the section's own entry. Each
  // is found by its words and by its spellings written as one word, as the Acts print them (भरणपोषण,
  // मुख्यपरीक्षा), and by the other forms phrases.csv gives (दुप्रेरण).
  let phraseCount = 0;
  const targets = new Map<string, Definition[]>();
  for (const row of phraseRows) {
    const def = phraseTarget(row);
    if (typeof def === 'string') continue;
    const list = targets.get(def.key) ?? [];
    if (!list.some((d) => d.act === def.act && d.section === def.section)) list.push(def);
    targets.set(def.key, list);
  }
  const spellings = new Map<string, Set<string>>();
  for (const row of phraseRows) {
    const key = termKey(row.phrase);
    const set = spellings.get(key) ?? new Set<string>();
    for (const spelling of [row.phrase, ...row.forms]) set.add(spelling).add(spelling.replace(/[\s\-‐–]+/g, ''));
    spellings.set(key, set);
  }
  const eraOf = (id: string) => ERA_ORDER[codes.actList.find((a) => a.id === id)?.era ?? 'special'];
  // The codes' targets are one entry, the new law's section with its old pair; a special Act's own
  // target is an entry of its own, named by its Act (विशेष न्यायालय: IBC 236, NDPS 36 …), and never
  // shown as a code's pair (दुष्प्रेरण: BNS 45 (IPC 107), and POCSO 16 apart).
  const isCode = (id: string) => codes.actList.some((a) => a.id === id);
  const groups: [string, Definition[]][] = [];
  // The CPC (unchanged, no pair) is a row of its own too: पुनरीक्षण is BNSS 438 (CrPC 397) and, apart,
  // CPC 115.
  const paired = (id: string) => isCode(id) && codes.actList.find((a) => a.id === id)?.era !== 'unchanged';
  for (const [key, list] of targets) {
    const inCodes = list.filter((d) => paired(d.act));
    if (inCodes.length) groups.push([key, inCodes]);
    for (const d of list) if (!paired(d.act)) groups.push([key, [d]]);
  }
  for (const [key, list] of groups) {
    const [first, ...others] = [...list].sort((x, y) => eraOf(x.act) - eraOf(y.act));
    let at = { act: first!.act, section: first!.section, anchor: first!.anchor };
    const code = codes.actList.find((a) => a.id === first!.act);
    // The old law beside a new code's section is its own pair's (the CrPC's for the BNSS), never another
    // code that shares the phrase (the gap hunt, 2026-12-17: पुनरीक्षण had read "बीएनएसएस 438 (सीपीसी 115)",
    // अनुरोध पत्र "बीएनएसएस 112 (सीपीसी 77)"); the CPC's own row stays an entry of its own.
    const oldRows = code?.era === 'new' && code.pair ? others.filter((d) => d.act === code.pair) : others;
    let old = oldRows.map((d) => sectionEntry.get(`${d.act}/${d.section}`)).find((e) => e !== undefined);
    const pair = code?.era === 'old' && code.pair ? codes.counterparts(code.id, first!.section)[0] : undefined;
    if (pair !== undefined) {
      old = sectionEntry.get(`${first!.act}/${first!.section}`);
      at = { act: code!.pair!, section: pair, anchor: '' };
    } else if (old === undefined && code?.era === 'new' && code.pair) {
      // A phrase only the new law's rows give: its section's old pair beside it (बलवा, BNS 191 (IPC 146)).
      const was = codes.counterparts(code.id, first!.section)[0];
      if (was !== undefined) old = sectionEntry.get(`${code.pair}/${was}`);
    }
    const act = allActs().get(at.act)!;
    // A CPC Order or rule ("order-39/rule-1"): its title and printed name from the Act's Orders.
    const place = /^order-([^/]+)(?:\/rule-(.+))?$/.exec(at.section);
    const full = place ? codes.actOf(at.act as codes.ActId) : undefined;
    const order = place ? full!.orders.find((o) => o.number === place[1]) : undefined;
    const rule = place?.[2] !== undefined ? full!.rules.get(`${place[1]}-${place[2]}`) : undefined;
    const title = rule?.title_hi ?? order?.title_hi ?? act.sections.get(at.section)!.title_hi;
    if (termKey(bareTitle(title)) === key) continue;
    const printed = rule ? codes.ruleName(full!, rule) : order ? codes.orderName(order) : act.label(at.section);
    add(
      [
        KIND.phrase,
        actIndex.get(at.act)!,
        at.section,
        first!.term,
        { ...(at.anchor ? { h: at.anchor } : {}), ...(printed !== hindiId(at.section) ? { p: printed } : {}), ...(old !== undefined ? { o: old } : {}) },
      ],
      [...spellings.get(key)!],
    );
    phraseCount++;
  }

  // Paired sections: each lists the other's, for a reference ("IPC 302" → BNS 103 next); an old section
  // whose title is its new one's is shown as one row, on the new law ("दहेज मृत्यु · बीएनएस 80 (आईपीसी 304ख)").
  for (const act of codes.actList) {
    if (!act.pair || !codes.isPaired(act.id)) continue;
    for (const n of codes.readingOrder(act.id)) {
      const e = sectionEntry.get(`${act.id}/${n}`)!;
      const others = codes.counterparts(act.id, n).flatMap((m) => sectionEntry.get(`${act.pair}/${m}`) ?? []);
      if (!others.length) continue;
      const entry = entries[e]!;
      entry[4] = { ...entry[4], c: others };
      if (act.era !== 'old') continue;
      const same = others.find((o) => titleKey(entries[o]![3]) === titleKey(entry[3]));
      if (same === undefined) continue;
      entry[4] = { ...entry[4], m: same };
      const target = entries[same]!;
      if (!target[4]?.o) target[4] = { ...target[4], o: e };
    }
  }

  // The words' trie.
  const w: Trie = {};
  const postings = new Map<string, number[]>();
  indexWords.forEach((list, e) => {
    for (const word of list) {
      const ids = postings.get(word) ?? [];
      ids.push(e);
      postings.set(word, ids);
    }
  });
  for (const [word, ids] of [...postings].sort(([a], [b]) => (a < b ? -1 : 1))) {
    let node = w;
    for (const ch of word) node = (node[ch] ??= {}) as Trie;
    // Each id as its distance from the one before: smaller numbers, a smaller file.
    node.$ = ids.map((id, i) => id - (ids[i - 1] ?? 0));
  }

  // The Roman trie: every Devanagari word the index has, and the small words a query carries ("की",
  // "धारा"), under the coarse key of its Roman spelling, with how often it occurs.
  const r: Trie = {};
  const vocabulary = new Map<string, number>();
  for (const [word, ids] of postings) if (/[ऀ-ॿ]/.test(word)) vocabulary.set(word, ids.length);
  for (const word of FILLER) if (/[ऀ-ॿ]/.test(word)) vocabulary.set(word, Math.max(vocabulary.get(word) ?? 0, 1000));
  // Everyday words (content/terms/hindi-words.txt), as they are written: "beti" → बेटी, "meri" → मेरी.
  const everyday = hindiWords();
  for (const line of everyday) {
    const word = line.split(' ')[0]!;
    if (!vocabulary.has(normalize(word))) vocabulary.set(word, EVERYDAY_COUNT);
  }
  for (const [word, count] of [...vocabulary].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const key = coarseKey(hindiToRoman(word));
    if (key) addToTrie(r, key, [word, count]);
  }

  // English words and phrases → the statute's Hindi.
  const en: SuggestData['en'] = english
    .filter((row) => row.hindi.length || row.written)
    .map((row) => (row.written ? [row.english, row.hindi, row.written] : [row.english, row.hindi]) as SuggestData['en'][number])
    .sort(([a], [b]) => (a < b ? -1 : 1));

  // Roman words that are English, and stay as typed in the box: the special Acts' English names, and
  // the English words of the codes' aliases ("indian penal code").
  const latinWords = new Set<string>();
  for (const act of special.actList) for (const word of words(act.name_en ?? '')) latinWords.add(word);
  for (const [alias] of ALIASES) if (/^[a-z ]+$/.test(alias) && / /.test(alias)) for (const word of words(alias)) latinWords.add(word);
  for (const word of stopWords) latinWords.delete(word);

  return {
    v: 1,
    counts: { entries: entries.length, terms: termCount, phrases: phraseCount, words: postings.size, roman: vocabulary.size, english: en.length },
    era: ERA_ORDER,
    acts: actRows,
    e: entries,
    w,
    r,
    en,
    stop: [...stopWords].sort(),
    latin: [...latinWords].sort(),
    k: everyday,
  };
}

/** "41A" → "41क", as src/lib/data.ts prints an id. */
const hindiId = (id: string) => id.replace(/[A-L]/g, (ch) => 'कखगघङचछजझञटठ'[ch.charCodeAt(0) - 65]!);

/**
 * /hindi-words.txt: every Hindi word the Acts' text uses at least twice, with the everyday words and the
 * glossary's written forms, one a line. The autocorrect (src/lib/suggest-query.ts `correctWord`) leaves
 * these as typed; fetched only once the reader types a Hindi word. A word spelled as a much commoner word
 * but for its signs ("दवारा", 44 times, beside द्वारा) is a slip of the printed text or of OCR, and left
 * out, so typed it is fixed; so are the slips content/terms/hindi-words.txt lists.
 */
export function buildHindiWords(): string {
  const counts = new Map<string, number>();
  for (const act of allActs().values()) {
    const text = JSON.stringify([...act.sections.values()]);
    for (const word of text.match(/[\u0900-\u0963\u0970-\u097F]+/g) ?? []) {
      const n = word.normalize('NFC');
      counts.set(n, (counts.get(n) ?? 0) + 1);
    }
  }
  const everyday = new Set<string>();
  const slips = new Set<string>();
  for (const line of hindiWords()) {
    const [word, ...wrong] = line.split(' ');
    everyday.add(word!);
    for (const slip of wrong) slips.add(normalize(slip));
  }
  for (const row of englishRows()) for (const word of row.written.split(/\s+/)) if (/[ऀ-ॿ]/.test(word)) everyday.add(word);
  const commonest = new Map<string, number>();
  for (const [word, n] of counts) commonest.set(fold(word), Math.max(commonest.get(fold(word)) ?? 0, n));
  const out = new Set<string>(everyday);
  for (const [word, n] of counts) {
    if (n < 2 || [...word].length < 2 || slips.has(normalize(word))) continue;
    // … but a form ending in a nasal sign is another form of the word (थीं, करें, जातीं), not a slip.
    if (commonest.get(fold(word))! >= n * VARIANT_RATIO && !/[ंँ]$/.test(word)) continue;
    out.add(word);
  }
  return [...out].sort().join('\n') + '\n';
}

/** How much commoner a word must be for a variant of its spelling to count as a slip. */
const VARIANT_RATIO = 20;
