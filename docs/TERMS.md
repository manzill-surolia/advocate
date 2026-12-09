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

## Rules on every page

- Longest match first ("संज्ञेय अपराध" before "अपराध"); every spelling (दण्ड/दंड, a hyphen or a space,
  the plural "दस्तावेजों").
- Each term once a page, where it first appears; at most 8 term links a page (`MAX_LINKS`).
- No link to the page itself.
- The link's `title` shows the Act, the section and the definition's first words; a link to a clause
  lands on it (`#clause-l` for (ठ), `#para-3` where a paragraph has no label), highlighted.

## Where things are

| Path | What |
|---|---|
| `src/lib/terms.ts` | The matcher: definitions, scopes, fallbacks, `termLinker()`, `anchorsOf()` |
| `src/components/LawText.astro`, `src/components/special/LawText.astro` | Render the links and the clause ids |
| `content/terms/fallback.csv`, `skip.csv` | The hand-written lists |
| `scripts/terms_report.mjs` → `extracted/terms/report.txt` | Every definition and every link per Act, with samples; the checks rerun it and fail if it differs |
| `scripts/check_term_links.mjs` | After a build: every term and "धारा N" link in the text leads to a page and id that exist |

## Changing it

1. Edit `skip.csv` or `fallback.csv` (or `terms.ts`).
2. `node scripts/terms_report.mjs`, and read what changed in `extracted/terms/report.txt` (`git diff`).
3. `npm run build && node scripts/check_term_links.mjs && npm run check:html`.
4. Prove the text unchanged against a build of the base:
   `python3 scripts/dist_diff.py ../base/dist dist --mask '<a class="term-ref"[^>]*>|</a>| id="(?:clause|para)-[^"]*"'`
   must say "No page differs" (when the base has no term links yet; afterwards, compare without the mask
   and read the differing pages).

## Next

- **PR B, citations:** "धारा N" in the seven codes' text, and citations of other laws by name ("दहेज
  प्रतिषेध अधिनियम, 1961 की धारा 2" → `/dpa/2/`).
- **PR C, legal phrases:** a curated `content/terms/phrases.csv` (phrase, Acts, target, why): अनुरोध
  पत्र → BNSS 112, दुष्प्रेरण → BNS 45 / IPC 107, आपराधिक अभित्रास → BNS 351 … Three batches: the
  criminal codes, the CPC, the special Acts.
- **Later:** autocomplete in the search box, a trie built from the same index; the legal team's
  spot-check of the targets.
