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
| `src/transliterate/english.ts` | English left as typed (PR J): a hand-written list of about 180 common English words that are never Hinglish (`ENGLISH`), `isEnglishWord`, `isEnglishSentence`. |
| `src/transliterate/sentences.tsv` | The yardstick: 62 everyday sentences in Roman, each with the Hindi it should become, written by hand. |
| `src/transliterate/english.tsv` | 56 English sentences that must come out exactly as typed (PR J, PR K, PR S). |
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
- `/privacy/#typing` and `/about/` say so (the assistant's one-time notice said so too, until PR T removed it).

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
- **A word ends** with a space, a line break or a mark, and the mark is kept: "likhi," and "karu?" are
  written with it, and a mark ends the run of words Google reads together. Not every mark ends a word
  wherever it is typed (from the review of PR J):
  - , ? ! ; । and an ellipsis (".." or "…") end a word only when it stands on its own (after a space, a
    quote, a bracket or an ellipsis), so "a,b" and "x?y" are left alone, and "kya karu... koi" and
    "sir...mujhe...bail" are written;
  - "." and ":" end it only once a space or a new line follows, so "www.google.com", "3:30" and
    "Rs. 5000" stay as typed; nor after an abbreviation (Mr, Dr, Rs, Smt, Shri, no, sec, etc …), before
    "." or an ellipsis ("etc..."), also when it is the last word of a question sent;
  - a word glued to a digit, ".", ":", "@", "/", "_" or "-" stays as typed ("498A", "a@b.in",
    "e-mail"), but not after the dots of an ellipsis ("nahi...kya" is written); a single "." with no
    space after it ("hai.ab") is read as part of an address, and stays;
  - a word with an apostrophe, straight or curly as iOS types it ("don't", "ma’am"), stays as typed.
- **A pasted sentence** is written word by word, as if typed, from where the paste went in: the text
  before it isn't touched again. That place moves with the words written before it, so a paste right
  after a word still waiting for Google is written whole.
- **English stays as typed** (PR J; the user typed "also when typing in english it is not translating in
  hindi" and got "अल्सो व्हेन ट्यपिंग in एंग्लिश …"):
  - a word on the list (`english.ts`) is never converted;
  - a sentence is never English when it begins in Devanagari ("मेरे पति ने कहा that …") or has a Roman
    word that is Hindi only (`HINGLISH` in `english.ts`: hai, ne, ko, mera, meri, kya, nahi, kar, diya
    … about 100 function words and common verb forms): "mera husband … hai and … what to do", "kya koi
    solution hai for this", "meri will kaise banaye" are Hinglish, whatever English they mix in. Not
    "ji", which follows names and titles in English sentences too ("Sir ji how can I get bail for my
    son"), nor words that are names as well (abhi, diya, gaya, mila, mili, rahi: "Abhi was arrested
    yesterday", "I live in gaya"), nor a capitalised word after a clause's first, a name; "mere" after
    "a", "the", "for" … is the English word ("for mere possession of ganja") (PR K);
  - else it is English when:
    - its first word is a strong word of the list (a question word, a pronoun, an auxiliary or a verb:
      "how", "my", "can"; not a connector Hinglish mixes in, such as "and", "but", "also", "already");
    - or its second word is an auxiliary ("we have …", "my husband is …");
    - or a subject and an auxiliary ("will", "is", "are", "has" …) open it, or follow one English word
      or "so", "sir", "please" ("He will kill me", "it is my land", "Now he will kill me", "So he will
      kill me"); later in a sentence "he is" is Hinglish (है इस: "maine complaint di he is baare me
      batao"). "will" alone is weak (PR K): "Papa will likh kar gaye the", "police will case darj
      karegi kya" are Hinglish, "will" there the document;
    - or two of its words are on the list, one of them strong ("But my husband hit me", "Today police
      arrested my son"; not two connectors, "but already …");
    - or it is a question opening on "is", "are", "am", "has" or "had" (PR S, 2026-12-13; इस, अरे, आम,
      हँस, हद in Hinglish, so each needs more):
      - with a word English puts next (`AFTER_OPEN`): "Is it legal to record a call", "Is there any
        law …", "Are you a lawyer", "Am I allowed …", "Has anyone filed …"; not "are he", "had he"
        (अरे है, हद है: "are he bhagwan …", "had he yaar");
      - or, opening on "is" or "are", with a word saying what is allowed, true or an offence (`VERDICT`:
        legal, valid, mandatory, possible, crime, offence, replaced …) after an English signal (an
        acronym, a section number, "a", "the", a word of the list) and with no "me", "par", "ko" …
        before it, and with "in", "under", "against" … after it, "or not", "to" after allowed or
        required, an English word, or a "?" on it: "Is section 498A still valid under BNS?", "Is live in
        relationship legal in India", "Is FIR mandatory?", "Is dowry a crime in India?"; while "is case
        me kya hoga", "is marriage legal hai kya", "is baar bail possible?", "is shaadi legal and valid
        hai?", "is baar FIR mandatory to hai?" stay Hinglish at every word;
      - known gaps: a "?" typed after a space ("Is FIR mandatory ?") or a question sent without one
        decides nothing, and the verdict word is written in Hindi; "is shaadi valid?" (a Hindi noun
        before it) stays Hinglish; a sentence that opens on a section number ("498A can be quashed?")
        is read by its other words, as before;
      - not after a Hindi word second (`HINDI_AFTER_OPEN`: "is baar FIR possible?", "are bhai 498A
        bailable?"); a list leaves gaps, and such a sentence stays in Roman letters, not garbled;
      - checked against two blind sets of 80 sentences written without the code (40 English questions,
        40 Hinglish ones opening on "is" or "are"): 75 and 74 right, against 56 and 53 before, none
        worse; and five review rounds, each of the last fix commit;
  - a sentence that started English and then gets a Hindi word ("my husband ne mujhe ghar se nikal
    diya") is Hinglish from that word on; the words before it stay as typed ("my husband ने मुझे …"):
    an English word garbled is worse than a Hindi word left in Roman, which the AI सहायक reads as well
    (PR K tried writing them in Hindi after all; its review found English garbled: "I don't know kya
    karu" → "I don'त know …", "My husband beats me daily, kya karu" → "My पति बेअत्स में …");
  - clauses (after ",", ";", ":", PR K): a clause with a Hindi word ends what an English one before it
    decided, and the next starts afresh (`englishFrom`): "police ne meri complaint nahi likhi, what
    should I do" keeps its Hindi and its English; "I don't know, kya karu" its English and its Hindi;
    "Please help, my husband beats me" is English from "my";
  - after a Hindi word, in the same clause or the next, the English is the words after the last Hindi
    word, from the first English word or subject among them, and only when they are clearly English:
    two strong words of the list, one strong and one weak in three words or more ("kya karu what to
    do now"), or a subject and an auxiliary, though not "he is" first (है इस: "complaint di he is baare
    me"; "diye but he is not returning" is English) (PR K's sixth and seventh reviews): "police ne FIR
    nahi likhi so what should I do" keeps "so what should I do"; "mujhe divorce chahiye how can I file
    the case" keeps "how can I file the case"; but "pati ne mara, my saas bhi …" and "kya koi solution
    hai for this" stay Hinglish ("my" and "for this" are never converted, being on the list);
  - "jab" and "tab" are not on `HINGLISH` (a jab, a tab);
  - a sentence clearly English whose only Hindi words are particles (ka, ki, ke, ko, se, mera, meri,
    mere …: `PARTICLES`), with two strong words of the list and twice as many of its words as Hindi
    ones, stays as typed, all of it, as on the live site: "my wife ke parents are threatening me, what
    should I do", "meri mother passed away last month how can I get her pension" (PR K's tenth review);
  - the last clause alone, after one that isn't English, by the same stricter form: "Sir, my husband
    roz maarpeet karta hai" and "please help, my bhai jail me hai" are Hinglish (PR K's ninth review);
  - "hai" opening a clause is "hi" ("hai sir how can i get bail"); "mere" after "due to", "reduced
    to", "upon", "under", "as" … is English ("due to mere suspicion", "upon mere suspicion"), and so is
    "Mere" opening a clause that is English after it ("Mere suspicion cannot be ground for arrest");
    not after "in" or "to" alone (इन मेरे, तो मेरे); "karun" (a name too) is off `HINGLISH`;
  - not Hindi, though on `HINGLISH`: "mere" after an English word ("Can mere suspicion"), "se" in "per
    se", "Hai" opening a clause ("Hai sir, …": hi); a comma between digits ("50,000") ends no clause;
  - the rule is checked on a labelled set of mixed sentences from PR J's reviews (`engine.test.ts`);
  - the box then puts back, as typed, every word it wrote in that sentence, and converts nothing more
    until the sentence ends (". ? ! ।", a new line) or the box is emptied;
  - words that are also Hinglish stay off the list: the (थे), to (तो), is (इस), in, me (में), he (है),
    do (दो), or, our (और), we (वे), main, par, per, sir, pet, us, use, so, and the everyday English
    words readers mix into Hindi (police, case, complaint, court, hit, bail, wife, and the family and
    people nouns: brother, mother, father, daughter, neighbour, people, house …): "mere father ne
    meri mother ko mara" becomes "मेरे पिता ने मेरी मां को मारा";
  - so "my brother hit me on the head" and "police is not registering my complaint" stay as typed, and
    "mere bhai ne mujhe hit kiya" becomes "मेरे भाई ने मुझे हिट किया";
  - the AI सहायक answers an English question in Hindi, its first line giving the question in Hindi
    ([ASSISTANT.md](ASSISTANT.md)).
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
| The engine (lists → Google → converter) | 464/466 (99.6%) | 62/64 |
| Google alone | 442/466 (94.8%) | 44/64 |
| The site's converter alone, as improved in PR I | 435/466 (93.3%) | 42/64 |
| The site's converter before PR I (the first 60 sentences) | 371/439 (84.5%) | 18/60 |

The engine's two slips: "tana" → तना (ताना), "ki" → की (कि). PR J added four sentences ("mere bhai ne
mujhe hit kiya"; "police ne fir nahi likhi, ab kya karu?", with its marks; "mere father ne meri mother
ko mara" and "meri daughter ko pareshan karte hain", nouns Hinglish borrows) and the English set:
`english.tsv`'s sentences come out exactly as typed (28/28 since PR K), and no Hinglish sentence holds
a word of the English list.

The test fails if the engine falls below 97% or below either source alone, if the reader's
sentence of 2026-12-11 isn't exact, or if an English sentence is changed.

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
