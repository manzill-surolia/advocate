# Suggestions as you type (सुझाव)

The topbar's box, on every page, suggests from all 40 Acts as the reader types: Google-style, from one static file. It is not a full-text search: it knows titles, names and defined terms. PR #35.

## The parts

| File | What |
|---|---|
| `src/lib/suggest.ts` | `buildSuggest()`, at build time: the entries, the words' trie, the Roman trie, the glossary rows |
| `src/pages/suggest.json.ts` | Writes it to `/suggest.json` (1.5 MB, 275 KB gzipped at zlib's default level; the test fails over 300 KB. GitHub Pages compresses more lightly and serves it at 293 KB) |
| `src/lib/suggest-query.ts` | `Suggester`: `query()`, `convertWord()`, `convertPhrase()`, `correctWord()`. Plain TypeScript, used by the browser and the tests |
| `content/terms/hindi-words.txt` | Everyday Hindi words no title uses (मेरी, बेटी, झगड़ा, ज़मीन …), and slips to fix ("नहीं नही"): in the Roman trie and the autocorrect (below) |
| `src/pages/hindi-words.txt.ts` | `/hindi-words.txt` (`buildHindiWords()`): every word the Acts' text uses twice or more, with the everyday list; 31 KB gzipped, fetched only once a Hindi word is typed (`loadWords`, `src/scripts/suggest-data.ts`) |
| `src/lib/roman.ts` | Hindi ↔ Roman spellings: `hindiToRoman`, `fineKey`, `coarseKey`, `romanToHindi` |
| `content/terms/english.csv` | The glossary: `english,hindi,written` (below) |
| `src/components/SiteSearch.astro`, `src/scripts/suggest.ts` | The box (ARIA combobox and listbox), the "अ/A" switch, the phone button; the script fetches the file when the reader comes to the box |
| `src/layouts/Shell.astro` (`.topbar-side`), `src/styles/advocate.css` ("the topbar's box") | Where the box sits: between the topbar's two sides. From 1281 px the sides share the free space equally, so the box (up to 560 px) is at the page's centre (the Act's name left the topbar in PR Q: its switcher is the line above the Act's bar). Narrower, the sides are `display: contents` and the box takes the middle of the free space, shrinking to 240 px before the Act's name is cut. Up to 600 px it opens from the "खोजें" button |
| `src/lib/suggest.test.ts` | `node --test src/lib/suggest.test.ts` after a build (`SITE_DIST`, default `dist`); in the checks |

## What it holds

- **Acts:** 40. Their names: `name_hi` without the year, `short_hi`, `aka_hi` and `name_en` for the special Acts, the codes' `ALIASES` from `mcp/src/law.ts` ("ipc", "indian penal code"), and `NICKNAMES` in `suggest.ts` ("ni act", "posco", "dowry act").
- **Sections, Orders, rules, forms:** by title. A new section and its old one with the same title are one row ("दहेज मृत्यु · बीएनएस 80 (आईपीसी 304ख)"); each section lists its pair's entries, so "ipc 302" gives BNS 103 next.
- **Defined terms:** 865, from `src/lib/terms.ts` (`definitionsOf`). Each is kept once per Act, linked to its clause (`#clause-q`, `#para-1`).
  - A term that is its section's whole title (IPC 29 "दस्तावेज") is left to the section.
  - A definition that only sends the reader to another Act ("का वही अर्थ", BNS 80's दहेज) is marked `r` and ranks below the one it sends to.
- **Phrases:** the legal phrases of `content/terms/phrases.csv` ([TERMS.md](TERMS.md), PR C1), a kind of their own (`KIND.phrase`, ranked with the terms): one row a phrase, on the new law's section with the old one's beside it ("दुष्प्रेरण · पद · बीएनएस धारा 45 (आईपीसी 107)"), unless the phrase is its section's whole title (बलात्संग, BNS 63, which the section's own row stands for). A phrase only the old law's rows give goes on its section's new pair (न्यायिक अवेक्षा → BSA 52 (IEA 57)). Each is also found by its spellings in one word (भरणपोषण, मुख्यपरीक्षा) and its printed forms (दुप्रेरण), and a title counts as starting with the query when its words run together do ("भरणपोषण" ranks "भरण-पोषण"). A CPC phrase can lead to an Order or a rule (PR C2): its row names it ("अस्थायी व्यादेश · पद · सीपीसी आदेश 39 नियम 1"), and one that is its rule's whole title (लिखित कथन, आदेश 8 नियम 1) is left to the rule's row. A special Act's phrase (PR C3) is a row of its own, on its own section, named by its Act ("विशेष न्यायालय · पद · एनडीपीएस अधिनियम धारा 36"); it is never shown as a code's pair (POCSO 16's दुष्प्रेरण apart from BNS 45 (IPC 107)). With C1b's criminal-code phrases (उद्दापन → बीएनएस 308 (आईपीसी 383), मृत्युकालिक कथन → बीएसए 26(क) (आईईए 32)), 308 rows; `/suggest.json` is 270 KB gzipped.

## How a query is read

1. **Act names** narrow to that Act ("ipc chori").
2. **References:**
   - a number with an Act ("302 ipc", "ni act 138") is that section, then its pair;
   - a bare number ("धारा 302", "dhara 302") is the page's own Act first, then the catalogue's order;
   - "आदेश 39 नियम 1", "order 39 rule 1" and "o39 r1" are the CPC's rule.
3. **Hindi words:** each is a prefix in the words' trie ("दहे" → दहेज). The words are normalized as the MCP connector does (`mcp/src/words.ts`: दण्ड = दंड, nukta, ँ).
4. **An English sentence** (`isEnglishSentence`, [TRANSLITERATE.md](TRANSLITERATE.md), PR J): only its words the index knows in English are read (a glossary key's words, an English phrase's, an Act's Latin name, a reference word such as "section"); "my brother hit me on the head" no longer looks for "हित" or "हेड". The AI सहायक's box then suggests only the glossary's matches.
5. **Roman words, in this order:**
   1. a word to drop ("the", "section", "kab");
   2. an English phrase ("breach of trust"; one still being typed, "breach of tr", too);
   3. an English word ("murder"; while typing, the words it begins);
   4. Hindi in Roman letters, through the Roman trie;
   5. a Latin word of the index (an Act's English name).
6. **Ranking:** the entries that the most words find (all of them, if any entry has them all). Within those:
   - a title starting with the first word;
   - a shorter title (counted as the index spells it);
   - Act, then term, then section or Order, then rule, then form;
   - new, then unchanged, then special, then old.
7. **What is shown:** at most 8 rows.
   - Each place once.
   - A title at most twice; a defined term once.
   - A section that only defines a term already shown ("“दहेज” की परिभाषा") is left out.
   - One letter still being typed shows nothing yet.

## The left rail's filter (PR Q)

The left rail's filter ("40 कानूनों में खोजें…", `scripts/catalog.ts`, also `/acts/`'s cards) reads Roman letters and English through the same index, `src/scripts/filter-hinglish.ts`. The Act bar had a box of its own ("531 धाराओं में खोजें…") from PR O; PR R removed it (the user's ask, 2026-12-12: a word its Act didn't have, "dahej" on `/cpc/1/`, left only grey lines), so the topbar's box is the one search: it puts the page's own Act's sections before other Acts' for words too, three at most, in the slots sections already hold (`Suggester.query`, over `collect()`): a definition's, a phrase's or an Act's row keeps its place ("dahej" on `/bsa/118/` → the definition, then BSA 118), and reads "order 39 rule 1" after the box has written "rule" as रूल (`ORDER_WORDS`, `RULE_WORDS`).

- `/suggest.json` is fetched on the first letter typed there (a Hindi word the statute says otherwise reads through it: "बलात्कार" → बलात्संग, "बच्चा" → बालक, शिशु);
- words to drop are dropped: fillers in Roman letters or Hindi ("ki", "of", की, में), धारा and the words for "law" (kanoon, अधिनियम); an Act's abbreviation ("mva") is found as typed; "order"/"rule" are read आदेश/नियम;
- when no item has every word, those with the most are shown ("chori ki saza" → the theft sections);
- each word is found by itself (a Roman word only at a word's start: "ni" finds "ni act", not "laundering") or by any of its Hindi words, `Suggester.readings(token, prefix)`: the query's own per-word reading (`romanUnit`), so the boxes read a word as the topbar's does ("bhar" → भार, भारत, भारतीय; "dowry" → दहेज; "murder" → हत्या); a word of an Act's English name falls back to its Hindi spellings ("sakshya" → साक्ष्य); words to drop ("ki", "section") are dropped; one or two Roman letters are not read;
- "खोजा: …" under the box, as the topbar shows it;
- the box is left as typed, as Acts are typed there by abbreviation ("ni " would become नई); the era words ("naya", "purana", "new", "old") are matched as typed against `all-acts.ts`' find text.

## Hinglish

- **The Roman trie:** every Hindi word of the index, plus the filler words (की, धारा …), sits under a loose key of its Roman spelling (`coarseKey(hindiToRoman(word))`), with how often it occurs.
- **The loose key:**
  - vowel length dropped;
  - w/v, z/j, q/k, c/k, ph/f made one;
  - doubled letters made single;
  - no "a" after the first letter;
  - "chh" kept apart from "ch" until the last step.
- **Picking the word:** a typed word's candidates are ranked:
  1. the same spelling (`fineKey`);
  2. then, by frequency, the same loose key and the longer words it begins;
  3. the rest only if nothing else.
  - So "dhara" → धारा, "nyay" → न्याय (not नया), "apradh" → अपराध.
- **In the box:** a Roman word turns Hindi when a space ends it, not letter by letter, because phone keyboards compose a word and break if it changes under them. Since PR I the word goes through `src/transliterate/` ([TRANSLITERATE.md](TRANSLITERATE.md)): the site's lists below decide first, then Google's engine with the sentence as context, then `convertWord` as the fallback.
  - English words, English phrase words and the special Acts' English names stay as typed.
  - A word nothing knows is written by plain rules (`romanToHindi`).
  - Two words that are one Hindi phrase become it ("gujara bhatta" → गुजारा भत्ता, `convertPhrase`).
  - Backspace right after a conversion brings the Roman word back, and that word then stays Roman.
  - Words typed before the file arrived are converted when it does.
- **Everyday words** (`content/terms/hindi-words.txt`, PR G): the Roman trie also holds about 400 everyday words no title uses, as people write them, so "meri" → मेरी, "beti" → बेटी, "marta" → मारता, "jhagda" → झगड़ा, "zameen" → ज़मीन (before: "मर्ता", "झग्दा", "बेती").
- **English in mixed typing** (PR G): an everyday English word turns into its everyday Hindi as it ends, through the glossary's `written` column: "police ne meri complaint nahi likhi" → "पुलिस ने मेरी शिकायत नहीं लिखी", "court me case" → "अदालत में केस". English words with several everyday meanings ("fine", "charge", "sentence", "attempt", "record" …: 42 of them) have no `written` form and stay as typed.
- **The switch:** "अ/A" turns conversion off, and the autocorrect with it. It is remembered in `localStorage` (`suggest-hindi`).

## Hindi autocorrect (PR G, the user's choice: fixed automatically)

- **When:** a Hindi word ends (a space or a line break), in both boxes (`src/scripts/hinglish.ts`), as a Roman word is converted; Backspace right after brings back what was typed, and that word is then left alone. A word being composed (IME) is left until it is done.
- **What is fixed** (`Suggester.correctWord`):
  - the same letters but for a nukta, a halant, a nasal sign or a vowel's length, when only one known word is spelled so: "नही" → नहीं, "गिरफतारी" → गिरफ्तारी, "पुलीस" → पुलिस, "मे" → में, "दवारा" → द्वारा;
  - in a word of 5 letters and signs or more (once folded), one letter added, dropped or changed, when only one known word is so near: "शिक्यायत" → शिकायत, "अदालात" → अदालत, "कबजा" → कब्ज़ा.
- **What is never fixed:**
  - a word of `/hindi-words.txt`: every word the Acts use twice or more (a much rarer spelling of a commoner word, 20 times rarer, is taken as a slip, unless it ends in a nasal sign: थीं, करें), the everyday list and the glossary's written forms. The test checks that none of them changes;
  - names ("रमेश"), and a word two known words are equally near;
  - another form of a word: an ending added or changed ("शिकायतें", "लड़को").
- **Known words, the targets:** the index's words, the everyday list and the glossary's written forms; a slip the index itself prints ("नही", "मे", "सरंक्षक") is listed after its word in `hindi-words.txt`, and fixed.
- **Before `/hindi-words.txt` arrives, nothing is fixed;** once it does, the words typed so far are. Without it, edit distance alone "fixed" 11% of the Acts' own words (परंतु → "परतर").
- **To change:** a word wrongly fixed → add it to `hindi-words.txt`; a slip not fixed → add it after its word there. Then `npm run build && node --test src/lib/suggest.test.ts`.

## The glossary (`content/terms/english.csv`)

`english,hindi,written`, one row a word or phrase.

- **`english`:** what is typed in Roman letters: English ("murder", "attempt to murder") or a Hindi word the statute doesn't use ("balatkar").
- **`hindi`:** the statute's own words, not a dictionary's. One or more ways separated by "|", each one or more words, all of which an entry must have ("हत्या प्रयत्न" → हत्या करने का प्रयत्न). Empty: a word to drop.
- **`written`:** for a Hindi word, how it is written ("बलात्कार", "कब").
  - The box shows it.
  - Typed in Hindi, it finds the statute's word.
  - With an empty `hindi`, it is dropped too.
- **Everyday English** (PR G): about 280 rows have a `written` form in everyday Hindi (complaint → शिकायत, court → अदालत, bail → जमानत, evidence → सबूत, land → ज़मीन, dying declaration → मृत्युकालिक कथन); the box shows it, the search still uses `hindi`. A few with nothing in the index to find have an empty `hindi` and are dropped from the query (daughter → बेटी, rent → किराया).
- **Everyday words** (2026-12-11, for the AI सहायक's box): "shikayat" → शिकायत (finds परिवाद), "nahi" → नहीं, "police" → पुलिस, "case" → केस (not "कसे"), "vakil" → वकील, "adalat" → अदालत, "gujara" → गुजारा, "sasural" → ससुराल, "naukri" → नौकरी, "chahiye" → चाहिए … Their `hindi` is never empty, so none becomes a word the index drops. "fir" finds the cognizable-information sections ("संज्ञेय सूचना|संज्ञेय इत्तिला"), not every "सूचना" (CPC notices).
- **Rules:**
  - Every row must find something (the test).
  - It is the site's own list, a search aid, not a statement of law, and it can be shown to the legal team like the change lines.
  - Act nicknames belong in `NICKNAMES`, not here.

## Changing it

- **A wrong or missing suggestion:** add a glossary row, a nickname, or a ranking case to `suggest.test.ts`. Then run `npm run build && node --test src/lib/suggest.test.ts`.
- **Quicker, without a full build:** run `buildSuggest()` through Vite's `runnerImport` (as `scripts/export_mcp.mjs` loads `data.ts`), write the JSON, and query it with `Suggester` in Node.
- **Size:** the entries are about 150 KB gzipped, the words' trie 68 KB, the Roman trie 30 KB. The words' postings are stored as distances from the id before; `under()` adds them back.
