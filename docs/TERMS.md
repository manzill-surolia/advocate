# Word and phrase links (शब्द और पद)

Inside a section's text, a word or phrase an Act defines links to its definition, as BNSS 113's
"दस्तावेज" links to BNS 2(8). The links are made when the site is built, from the Acts' own text:
nothing is guessed, and the official text is unchanged (only how the linked words look).

## What is linked (PR A: defined terms)

- **Definitions:** the quoted terms of every Act's definitions sections ("“अन्वेषण” के अंतर्गत …"),
  terms defined together ("“मोटर यान” या “यान” से …"), sections that are one definition (IPC 29
  “दस्तावेज”), and offences a section defines by its title without quotes ("वह चोरी करता है, यह कहा
  जाता है": BNS 303, IPC 378). 985 definitions in 39 Acts.
- **Where a definition applies:**
  - its Act, or only its chapter, Part or section where the text says so ("इस अध्याय में", BNSS 301;
    "खंड (क) के प्रयोजन के लिए", CPC 35's “खर्चे”);
  - then the Acts its own clause sends undefined words to, in `content/terms/fallback.csv` (BNSS
    2(2) → the BNS; CrPC 2(म) → the IPC; BSA 2(2) → the BNSS and BNS), then the General Clauses Act,
    1897 for the Acts after it.
- **Not linked:** words on most pages (व्यक्ति, न्यायालय, अपराध, सरकार …), listed with the reason in
  `content/terms/skip.csv` (`term,acts,why`; `acts` empty for every Act, or the Act ids it applies
  to, space-separated).

## What is linked (PR B: citations)

- **"धारा N" in every Act's text** → that section: lists and ranges each number ("धाराएं 59, 107 और
  123", "धारा 262 से धारा 265"), lettered numbers ("धारा 354क" → `/ipc/354A/`; the CrPC's "376ड" is
  read as 376ङ: ड is never a section letter).
- **Which law a citation is of:**
  - a law named just before it, with "की/के" (also "की, यथास्थिति,", "की निम्नलिखित धाराओं,
    अर्थात्—"): "भारतीय न्याय संहिता, 2023 की धारा 64, धारा 65 …" (BNSS 21) → `/bns/64/` …;
  - the run goes on through joiners (", ", "या", "से", "तक", "(दोनों सहित)", "की उपधारा (2) और", "के
    साथ पठित)") and ends at any other words;
  - "उक्त संहिता", "उस अधिनियम", "उसी संहिता" → the law last named in the paragraph;
  - a bare "धारा N" is the citing Act's own, unless another law was named earlier in the paragraph:
    then it is left unlinked rather than guessed.
- **Names:** a law's name must match an Act on the site with its year ("दहेज प्रतिषेध अधिनियम, 1961",
  "दंड प्रक्रिया संहिता, 1973 (1974 का 2)": the Act number's year may be one later); a name without a
  year means the latest Act of that name no newer than the citing Act. A named law with no section after
  it links to the Act's home page, once a page. Names are never term-linked.
- **Hover:** "बीएनएस, धारा 64: बलात्संग के लिए दंड" (the Act's short name left out for the citing Act's
  own sections).
- 4,730 links; per Act, by target, with samples, in `extracted/terms/citations.txt`. The special
  Acts' right rail ("इसका उल्लेख करने वाली धाराएं") uses the same reader, so it now lists every number
  of a list and leaves out other laws' sections (EA 185's "1910 … की धारा 12 से धारा 18 तक").

## What is linked (PR C1: legal phrases in the criminal codes)

- **`content/terms/phrases.csv`** (`phrase,on,target,not,why`): a legal phrase no section defines in
  quotes, and the section that sets it out. 46 phrases in 82 rows for the six criminal codes, each
  read in every place it links, then reviewed again link by link (the follow-up to PR #37):
  - `phrase`: the phrase as the suggestions show it; other spellings the text prints follow it after
    a "|", and are matched as the phrase: "दुष्प्रेरण|दुप्रेरण" (the CrPC prints दुप्रेरण 16 times,
    and §306's दुप्रेरक), "बलवा|बलवे" (the oblique form: only the plural "ों" is matched on its own);
  - `on`: the Acts whose pages link it, space-separated; a phrase usually has two rows, one per law:
    दुष्प्रेरण → BNS 45 on the BNS, BNSS and BSA, → IPC 107 on the IPC, CrPC and IEA;
  - `target`: "bns 45", or a clause, "bns 3(5)" (सामान्य आशय): the clause gets an id (`#clause-5`)
    and the link lands on it;
  - `not`: pages where the words mean something else, "bsa 63, bsa 169" (स्वीकृति there is admitting
    into evidence, not an admission). The others: BNS 61's सामान्य उद्देश्य (the conspirators'
    object, not an unlawful assembly's); BNS 228 / IPC 192's मिथ्या साक्ष्य (fabricating, not giving,
    false evidence); BNS 111, 179 / IPC 489B's दुर्व्यापार (of goods and currency notes); BNSS 115, 116
    / CrPC 105C, 105D, 105K's अनुरोध पत्र (for an attachment order, not an investigation abroad); BSA
    77, 88 / IEA 78, 86's प्रमाणित प्रति (a foreign copy, certified by that country's seal or way);
  - `why`: in Hindi, what the section sets out, and why a row is narrower than it could be.
- **Where a phrase comes:** after the Act's own definition, before the laws of `fallback.csv`: दुष्प्रेरण
  on the CrPC now goes to IPC 107, not the General Clauses Act's 3(1) (which only says "as in the
  IPC"), and the new codes link it at all (it was in `skip.csv` until this list).
- **Left out, after reading their places:** words with more than one sense on these pages (उद्घोषणा:
  BNSS 153, 218, 503 aren't the absconder's proclamation; कुर्की; बल; डायरी alone, as BNSS 174's
  "दैनिक डायरी" isn't the case diary: "केस डायरी" and "पुलिस डायरी" are linked instead; संगठित
  अपराध on the BNS, whose §112 sets out "छोटा संगठित अपराध", another offence); phrases used only in
  their own section (आत्महत्या का दुष्प्रेरण, पीछा करना, साक्षी संरक्षण स्कीम …); words already defined
  (दहेज मृत्यु, सूचक प्रश्न); words on most pages (सेशन न्यायालय, समन).
- **On a page:** a phrase counts toward the 8 links; two phrases that lead to one section (मुख्य
  परीक्षा, प्रतिपरीक्षा, पुनःपरीक्षा → BSA 142) link it once, and a phrase isn't linked where one of
  the page's citations already links its section ("धारा 142 … मुख्य परीक्षा", BNSS 183; `places` in
  `termLinker()`, filled by `pageLinker()`). About 580 links; each row's count per Act is in
  `extracted/terms/report.txt`, "Phrases", and its links, marked "(पद)", in "Links by Act".
- **The hint:** the section's title and first paragraph, as for any section; where neither names the
  phrase (or its last word), the first paragraph that does: प्रतिपरीक्षा → BSA 142(2), not the मुख्य
  परीक्षा of 142(1).
- **Checked by the report** (it fails): a target not on the site, a clause the section doesn't have, an
  Act in `on` that defines the phrase itself, a `not` page the row doesn't link on, a phrase `skip.csv`
  skips on one of its Acts.
- **Suggestions:** each phrase is a row of its own in the topbar box ("दुष्प्रेरण · पद · बीएनएस धारा 45
  (आईपीसी 107)"), unless it is its section's whole title (बलात्संग, BNS 63; compared as the links
  compare, so "आपराधिक न्यास-भंग" is BNS 316's "आपराधिक न्यासभंग"). It is found by its words, by its
  spellings written as one word (भरणपोषण, मुख्यपरीक्षा) and by its other forms (दुप्रेरण). A phrase
  only the old law's rows give goes on its section's new pair ("न्यायिक अवेक्षा · पद · बीएसए धारा 52
  (आईईए 57)"), and one only the new law's give gets its old pair beside it ("बलवा · … (आईपीसी 146)").

## What is linked (PR C2: the CPC)

- **"आदेश N नियम M" citations** (`src/lib/cites.ts`) → the rule's page; "आदेश N" alone → the Order's:
  - in the CPC's sections and rules: "आदेश 21 के नियम 50" (CPC 42), "आदेश 6, नियम 15क" (CPC 26),
    "आदेश 9" (CPC 141), and lists of rules ("नियम 101 या नियम 103", "नियम 6, 7");
  - a bare "नियम M" on a rule's page is that Order's; after "उस आदेश के" / "उसी आदेश के" it is the Order
    named last in the paragraph (Order 1 rule 8's "उस आदेश के नियम 1" → Order 23), and it stays
    unlinked when none was named;
  - in other Acts only right after the CPC is named ("सिविल प्रक्रिया संहिता, 1908 की प्रथम अनुसूची के
    आदेश 21": PA 44, LA 5 and 14, TPA 103);
  - hover: "सीपीसी, आदेश 21 नियम 58: …"; never to the page itself.
  - Left: "आदेश 6 और 7" (Order 8 rule 9) links Order 6 only: the one list of Orders in the text.
  - 331 links in the CPC, 4 from other Acts; 5,061 citations in all.
- **Phrases with `on` = cpc**, in `phrases.csv`: 35 rows (अस्थायी व्यादेश → आदेश 39 नियम 1, लिखित कथन
  → आदेश 8 नियम 1, वाद-मित्र → आदेश 32 नियम 1, पुनर्विलोकन → धारा 114, प्रारम्भिक डिक्री → धारा 2(2)
  …; प्रतिदावा with its oblique प्रतिदावे as one row, `प्रतिदावा|प्रतिदावे`), about 350 links. A
  target can be an Order or a rule: "cpc order-39", "cpc order-39/rule-1"; so can a `not` page ("cpc
  order-21/rule-69": the adjournment of a sale, not of a hearing). A rule's page never links its own
  Order.
- **Left out, after reading their places:** phrases used only in their own section or rule (पूर्व-न्याय,
  केवियट, अन्तर्निहित शक्ति, एकपक्षीय डिक्री, प्रत्याक्षेप, संक्षिप्त निर्णय inside Order 13A); words with
  no section that sets them out (वाद-हेतुक, सिविल कारागार); शपथपत्र, which the General Clauses Act
  defines (its link stays); सारवान् विधि-प्रश्न, which §109 uses of appeals to the Supreme Court.
- **Candidates:** `node scripts/phrase_candidates.mjs <name> <act…>` lists every 1–5-word run of the
  section, Order and rule titles that another page's text uses, with samples
  (`extracted/terms/phrase-candidates-<name>.txt`; read only). The CPC's 1,370 were mostly plain words;
  the rows above were read one by one.

## What is linked (PR C3: the special Acts)

- **284 rows with `on` = the special Acts**, in `phrases.csv` after the codes' rows: 267 phrases on 31
  of the 33 Acts, 954 more phrase links (2,415 in all). Each row was proposed by reading every place it
  would link, then checked by a second reader told to refute it (keep, change or drop; 30 dropped, 11
  changed).
- **An Act's own concepts → the section that sets them out:** दिवाला वृत्तिक → IBC 3(19), लेनदारों की
  समिति → IBC 21, दावा अधिकरण → MV Act 165(1), धन-शोधन का अपराध → PMLA 3, न्यायिक पृथक्करण → HMA 10
  (SMA 23 on the SMA), बंधक → TPA 58(क), पट्टा → TPA 105, विशेष न्यायालय → each Act's own (IBC 236,
  EA 153, FSSA 74, NDPS 36).
- **The criminal codes' phrases where a special Act uses them**, to the IPC and CrPC, which those Acts
  name: दुष्प्रेरण → IPC 107 (on 13 Acts; POCSO's own → POCSO 16), लोक सेवक → IPC 21, घोर उपहति →
  IPC 320, संज्ञेय अपराध and संज्ञेय → CrPC 2(ग), अजमानतीय → CrPC 2(क), संक्षिप्त विचारण → CrPC 260.
- **One row a target**: printed variants of one phrase are its `|` forms (दुष्प्रेरण|दुष्प्रेरित|दुष्प्ररेण|दुष्प्रेरणा;
  नए सिरे से आरम्भ|प्रारम्भ). A phrase the codes also have (दुष्प्रेरण → IPC 107) keeps a row of its own
  for the special Acts, so the codes' rows, their forms and their pages stay as they were.
- **What gave way:** with the links masked, no page differs from the base but `/suggest.json`; no page
  of the seven codes changes at all. On the special Acts' pages 182 term links gave way, mostly to a
  longer phrase holding them (पुस्तक → "पुस्तक संख्यांक 1", उपहति → "घोर उपहति") or to a better
  target (दुष्प्रेरण: GCA 3(1) → IPC 107), and a few on pages already at 8 links.
- **Suggestions:** a special Act's phrase is a row of its own, named by its Act ("विशेष न्यायालय · पद ·
  एनडीपीएस अधिनियम धारा 36"); it is never shown as a code's pair.

## What is linked (PR C1b: more phrases in the criminal codes)

- **87 more rows** in `phrases.csv` with `on` = the six criminal codes, 54 phrases, and 9 rows widened
  (सबूत का भार|साबित करने का भार on the BNS, BNSS, IPC and CrPC too; गिरफ्तारी का वारंट's printed forms;
  संक्षिप्त विचारण|संक्षेपतः विचारित; स्वीकृति|स्वीकृतियां): 630 more phrase links (3,045 in all).
- **Offences → the section that defines them, not the one that punishes:** उद्दापन → BNS 308(1) / IPC
  383, रिष्टि → BNS 324(1), स्वेच्छया उपहति → BNS 115(1) / IPC 321, स्वेच्छया घोर उपहति → BNS 117(1) /
  IPC 322, चुराई हुई संपत्ति → IPC 410, लोक न्यूसेंस → BNS 270 / IPC 268, प्रच्छन्न गृह-अतिचार, गृह-भेदन,
  दंगा, सिक्का, बैंक नोट, कूटरचित दस्तावेज, सम्पत्ति-चिह्न, रिश्वत का अपराध (elections).
- **Offices and procedure:** मुख्य न्यायिक मजिस्ट्रेट → BNSS 10 / CrPC 12, अपर सेशन न्यायाधीश → BNSS
  8(3) / CrPC 9(3), कार्यपालक मजिस्ट्रेट → BNSS 14 / CrPC 20, उपखंड मजिस्ट्रेट → 14(4) / 20(4), सहायक
  लोक अभियोजक, उद्घोषित अपराधी → BNSS 84(4) / CrPC 82(4), वारंट के बिना गिरफ्तारी → BNSS 35 / CrPC 41,
  अजमानतीय अपराध, समन की तामील, अभियुक्त की परीक्षा, क्षमा-दान, लघुकरण → BNSS 474 / CrPC 433, परिहार,
  मृत्यु दंडादेश की पुष्टि; मृत्युकालिक कथन → BSA 26(क) / IEA 32(1).
- **How the rows were made:** 85 phrases that three readers had each let through in C1's candidate pass;
  per slice, one reader wrote the rows after reading every place (both code families, clause targets,
  `|` forms, the 8-link budget run with the site's own linker), and a second, told to refute, kept,
  changed or dropped each (9 changed, 1 dropped). Hand decision: लघुकरण on the new codes → BNSS 474,
  as the old → CrPC 433 (BNS 5 itself sends the reader to 474).
- **Printed forms kept as printed:** "उद्दीपन" for उद्दापन (CrPC 181, 211; BNSS 246), "न्यूसेन्स".
- **What gave way:** with the links masked, no page differs from C3's build but `/suggest.json`; 530
  pages of the codes gain links. 130 links gave way, nearly all to the longer phrase that holds them
  (स्वेच्छया and उपहति inside "स्वेच्छया उपहति"), the rest on pages already at 8 links, where one
  offence in a list replaces another (CrPC 39, 110; BNSS 129). The skeptics added `not` pages where a
  better link would go (CrPC 39 for सबूत का भार, BNSS 129 and CrPC 110 for कार्यपालक मजिस्ट्रेट, IPC
  311's stray sub-heading for गर्भपात).

## Rules on every page

- Longest match first ("संज्ञेय अपराध" before "अपराध"); every spelling (दण्ड/दंड, a hyphen or a space,
  the plural "दस्तावेजों").
- Each term once a page, where it first appears; at most 8 term links a page (`MAX_LINKS`). Citations
  are all linked (the text names them), before the terms; a term inside a citation or a name isn't.
- No link to the page itself.
- The link's `title` shows the Act, the section and the definition's first words; a link to a clause
  lands on it (`#clause-l` for (ठ), `#para-3` where a paragraph has no label), highlighted.

## Where things are

| Path | What |
|---|---|
| `src/lib/terms.ts` | The matcher: definitions, scopes, fallbacks, `termLinker()`, `anchorsOf()` |
| `src/lib/cites.ts` | Citations: law names (`resolveName()`), `sectionId()`, `citeLinker()` |
| `src/lib/links.ts` | `pageLinker()`: a paragraph cut into text, footnote markers, citations, then terms; what both components render |
| `src/components/LawText.astro`, `src/components/special/LawText.astro` | Render the links and the clause ids |
| `content/terms/fallback.csv`, `skip.csv`, `phrases.csv` | The hand-written lists |
| `scripts/terms_report.mjs` → `extracted/terms/report.txt`, `citations.txt` | Every definition and every link per Act, with samples; the checks rerun it and fail if it differs |
| `scripts/check_term_links.mjs` | After a build: every term and "धारा N" link in the text leads to a page and id that exist |

## Changing it

1. Edit `skip.csv`, `fallback.csv` or `phrases.csv` (or `terms.ts`). A new phrase: read every place
   it would link first (its senses, and whether the Act defines it), and keep `on` to the Acts where it
   means the one thing.
2. `node scripts/terms_report.mjs`, and read what changed in `extracted/terms/report.txt` (`git diff`).
3. `npm run build && node scripts/check_term_links.mjs && npm run check:html`.
4. Prove the text unchanged against a build of the base:
   `python3 scripts/dist_diff.py ../base/dist dist --mask '<a class="(?:term|law)-ref"[^>]*>|</a>| id="(?:clause|para)-[^"]*"'`
   lists only pages whose right rail changed (PR B: 122 special-Act pages, each read); without the mask,
   read the differing pages.

## Next

- **Later:** the legal team's spot-check of the targets and `phrases.csv`.
