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
| `content/terms/fallback.csv`, `skip.csv` | The hand-written lists |
| `scripts/terms_report.mjs` → `extracted/terms/report.txt`, `citations.txt` | Every definition and every link per Act, with samples; the checks rerun it and fail if it differs |
| `scripts/check_term_links.mjs` | After a build: every term and "धारा N" link in the text leads to a page and id that exist |

## Changing it

1. Edit `skip.csv` or `fallback.csv` (or `terms.ts`).
2. `node scripts/terms_report.mjs`, and read what changed in `extracted/terms/report.txt` (`git diff`).
3. `npm run build && node scripts/check_term_links.mjs && npm run check:html`.
4. Prove the text unchanged against a build of the base:
   `python3 scripts/dist_diff.py ../base/dist dist --mask '<a class="(?:term|law)-ref"[^>]*>|</a>| id="(?:clause|para)-[^"]*"'`
   lists only pages whose right rail changed (PR B: 122 special-Act pages, each read); without the mask,
   read the differing pages.

## Next

- **PR B extra, if wanted:** the CPC's "आदेश N नियम M" → its rule page.
- **PR C, legal phrases:** a curated `content/terms/phrases.csv` (phrase, Acts, target, why): अनुरोध
  पत्र → BNSS 112, दुष्प्रेरण → BNS 45 / IPC 107, आपराधिक अभित्रास → BNS 351 … Three batches: the
  criminal codes, the CPC, the special Acts.
- **Suggestions as you type** (PR #35, [SUGGEST.md](SUGGEST.md)) use `definitionsOf()`'s terms; once
  `phrases.csv` exists, add its rows to `src/lib/suggest.ts` as a kind of their own.
- **Later:** the legal team's spot-check of the targets.
