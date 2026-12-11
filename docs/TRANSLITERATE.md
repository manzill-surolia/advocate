# Hindi typed in Roman letters (`src/transliterate/`)

A reader types Hindi in Roman letters in either box, the topbar's search or the AI सहायक's question.
Each word turns into Devanagari as it ends: "mera bhai ne mujh per jan leva hamla kiya" becomes
"मेरा भाई ने मुझ पर जान लेवा हमला किया". This is the site's own feature, in its own folder: the boxes
call it, and the yardstick tests it.

It came from a reader's question of 2026-12-11. The site's converter alone wrote "मुज पेर जंलेवा हंला",
and the AI सहायक then found no section for the garbled words (PR I).

## The files

| File | What |
|---|---|
| `src/transliterate/engine.ts` | `transliterate(words, sources)`: a finished Roman word, with the sentence's earlier Roman words, becomes `{ hindi, source, choices, context }`. Plain TypeScript, no DOM. |
| `src/transliterate/google.ts` | Google's engine: the request, the parsing, the cache, the timeout, the pause after a failure. The feature's only network code. |
| `src/transliterate/local.ts` | The site's own sources: its lists (`Suggester.ownWord`) and its converter (`Suggester.convertWord`, `src/lib/roman.ts`). |
| `src/transliterate/chips.ts` | "did you mean": a row of the word's other forms under the box. |
| `src/transliterate/sentences.tsv` | The yardstick: 60 everyday sentences in Roman, each with the Hindi it should become, written by hand. |
| `src/transliterate/google-fixture.json` | Google's saved answers for every request the yardstick makes, so the checks run offline. |
| `src/transliterate/yardstick.ts`, `engine.test.ts` | The scoring and the tests (in the checks' Suggestions step). |
| `src/transliterate/refresh.mjs` | Refreshes the fixture from the live endpoint. |
| `src/scripts/hinglish.ts` | The box: when a word ends, what is written where, Backspace, the chips, the अ/A switch. |

## The order of sources

1. **The site's own lists decide first, and nothing is sent** (`Suggester.ownWord`):
   - the glossary's written rows in `content/terms/english.csv`: complaint → शिकायत, fir → एफआईआर,
     thane → थाने, beta → बेटा, gaon → गांव, per → पर;
   - an Act's name or reference word: ipc → आईपीसी, dhara → धारा;
   - words that stay as typed: "section", an Act's English name, the stop words of the glossary's
     English phrases.

   "to", "is", "in" and "the" are English after an English word but Hindi after a Hindi one ("aaye
   the" → आए थे): after a Hindi word they are left to Google.
2. **Google's engine** (`inputtools.google.com/request?itc=hi-t-i0-und`), with up to four earlier
   Roman words as context: "mujh per" → मुझ पर, where "per" alone is पेर. If Google's reading has
   the wrong number of words, the word is asked alone. Google's words are spelled as the site spells
   them (`Suggester.siteSpelling`): a nukta that no known spelling of the word has is dropped
   ("dahej" → दहेज़ → दहेज, as the Acts print it), one the everyday list writes is kept (ज़मीन).
3. **The site's own converter**, when Google doesn't answer within 1.2 s, fails, or is turned off.
   A word never stays in Roman.

Google's reading of the earlier words, in the new context, comes back too (`context`). The box takes
it for a word Google wrote, up to two words back (`REVISE`), that the reader hasn't touched ("nikal
diya": निकल → निकाल). A word the site's lists wrote is never revised.

## What is sent, and what isn't

- Each finished Roman word, with up to four Roman words before it, goes from the reader's browser to
  Google: `credentials: 'omit'` (no cookie), `referrerPolicy: 'no-referrer'` (not the page's address).
- Never sent:
  - a word with a digit; it also starts a new run of context, so it never goes as context either
    ("ipc 420 kya hai" sends nothing);
  - a word the site's lists decide;
  - anything at all with the अ/A switch off.
- Answers are cached for the page's life. After a failure or a timeout, Google is put aside for 30
  seconds, and the converter writes the words meanwhile.
- `/privacy/#typing`, `/about/` and the assistant's one-time notice say so.

## The box

- **A queue:** words are written in the order they ended, each where it now is, however the reader
  typed on meanwhile.
- **Backspace** right after a word brings back what was typed, after a picked chip too.
- **The chips:** after a word turns Hindi, a row under the box shows "सिर की जगह:" and up to three
  other forms (Google's other readings, or for a word the lists wrote, the converter's: "fir" →
  एफआईआर, with फिर), then the word as typed; never a form ending in a halant. No other form, no
  row. A tap swaps the word in; Escape or typing on closes the row.
  They are 34 px buttons, 44 px on touch screens.
- **On "पूछें" or Enter:** the last word is written first (`settle()`, at most 2.6 s), so the
  question sent is the Hindi the reader sees.
- **Words typed before `/suggest.json` arrived** (a slow phone) are written when it does, one after
  another, with their context.
- **Phone keyboards** that compose words themselves are left alone, as before; the Devanagari
  autocorrect (PR G) is unchanged.

## Checked in a browser (PR I)

On the built site, served locally, with real Google and the Worker faked (Playwright, 25 checks): the
reader's sentence exact in both boxes, on a desktop and a Galaxy S8; no request with a digit, a
cookie or a referrer, and at most five words in one; the question sent as the Hindi, with no hints;
a chip swapping a word and Backspace bringing the Roman back; "dahej" → दहेज; Google blocked: the
sentence still exact, Google asked once; the अ/A switch off: nothing sent; a throttled phone (4× CPU,
400 kbps): every word Hindi 4.6 s after the last one, typed before the data arrived; no console
errors.

## The yardstick

`node --test src/transliterate/engine.test.ts` (after a build; `SITE_DIST` names the build's folder)
types each sentence of `sentences.tsv` word by word through three sources, with Google's saved
answers:

| Source | Words right | Sentences exact |
|---|---|---|
| The engine (lists → Google → converter) | 437/439 (99.5%) | 58/60 |
| Google alone | 420/439 (95.7%) | 43/60 |
| The site's converter alone, as improved in PR I | 409/439 (93.2%) | 39/60 |
| The site's converter before PR I | 371/439 (84.5%) | 18/60 |

The test fails if the engine falls below 97% or below either source alone, or if the reader's
sentence of 2026-12-11 isn't exact.

- **Adding a sentence:** add a line to `sentences.tsv`: the Roman, a tab, the Hindi, one Hindi word
  for each Roman word, with "|" between the forms of a word that are both right ("गई|गयी").
- **Refreshing the fixture:** after a build, with the network, run `node src/transliterate/refresh.mjs`,
  then the test, and read the diff.
- **A word written wrong:**
  - if Google gets it wrong, add a written row to `content/terms/english.csv` (`thane,थाने,थाने`);
  - if the converter gets it wrong, add the Hindi word to `content/terms/hindi-words.txt`, or fix
    `romanToHindi` in `src/lib/roman.ts`.

  Then rebuild and run the yardstick. A row in the lists decides the word for every reader, so add
  one only when the word means one thing in the site's questions.

## The catch, and what else was tried

- **Google's endpoint is unofficial:** it has no published terms and no key, and it can change or
  close. That is why the converter stays behind it, and why the yardstick also scores the converter
  alone.
- **Google's Transliterate API** (developers.google.com/transliterate) was deprecated in 2011, and
  its loader no longer loads it.
- **Google's Input Tools widget** works, but it is heavier (+119 KB gzipped, one request per key),
  wrote "मुझ पैर", and draws its own popup over the site's suggestions.
- **Bharati** (bharati.rajbhasha.gov.in) couldn't be reached from the build machine, and publishes
  no typing API.

A new source (Bharati, AI4Bharat's IndicXlit if hosted) can be added to `Sources` in `engine.ts`
without touching the boxes.
