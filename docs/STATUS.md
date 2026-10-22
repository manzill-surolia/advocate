# Status: what is done, what is pending

This is the project checklist. **Keep it current:**
- every session and every PR updates it (✅ done · 🔄 in progress · ⬜ pending · ⚠️ needs a decision);
- every plan carries a copy of it, showing the state the change will leave.

Where work stands right now (branch, PR, next step) is in [HANDOVER.md](HANDOVER.md).

The official PDFs are in `Indian Laws/`. The six that are also in `source/` are byte-for-byte the same files, so git stores them once.

| Old law | New law | On the site |
|---|---|---|
| भारतीय दंड संहिता, 1860 (IPC) | भारतीय न्याय संहिता, 2023 (BNS) | ✅ Both on the site, paired, with change lines |
| दंड प्रक्रिया संहिता, 1973 (CrPC) | भारतीय नागरिक सुरक्षा संहिता, 2023 (BNSS) | ✅ |
| भारतीय साक्ष्य अधिनियम, 1872 (IEA) | भारतीय साक्ष्य अधिनियम, 2023 (BSA) | ✅ Both on the site, paired, with change lines |
| सिविल प्रक्रिया संहिता, 1908 (CPC) | No change | ⬜ |
| आयकर अधिनियम, मोटर यान अधिनियम, आदि | No change (but see Income Tax below) | ⬜ |

## CrPC 1973 → BNSS 2023: on the site

- ✅ Both official Hindi PDFs (`source/crpc/`, `source/bnss/`).
- ✅ Text rebuilt with OCR, two models, doubtful words checked against the PDF ([TEXT-PIPELINE.md](TEXT-PIPELINE.md)).
- ✅ All sections split (534 CrPC / 531 BNSS) and chapters.
- ✅ First Schedule; Second Schedule forms (57 / 58) with form pairing.
- ✅ Section pairing: 524 pairs (BPRD).
- ✅ Site live: search, dark mode, PDF page links, verified badges.
- ✅ Right rail (PR #2):
  - counterpart card;
  - 541 change lines (`content/mapping/changes.csv`);
  - AI assistant placeholder;
  - rails 1.5× CCAF's width.
- ✅ The four OCR slips found while writing the change lines, each checked against the PDF page:
  - BNSS 530, 146 and 155 titles, fixed through `extracted/bnss/decisions.csv`;
  - CrPC 41D's stray old §41(2): the PDF itself prints it there, so it stays as printed, with a caution note (`NOTE_41D` in `scripts/split_sections.py`).
- ✅ BNSS §216's title, which the splitter cut short ("धमकी देने, आदि की दशा"), now reads in full: a heading without its "।" goes on across a wider gap. Found while splitting the BNS.
- ✅ Found while splitting the IPC (PR #5):
  - CrPC §344 read "जुमनि" for जुर्माने; now corrected.
  - CrPC §218's illustration was split mid-sentence, and §437's two provisos ran together.
  - BNSS §110's clause (ग) was joined to (ख), and §334's closing words to clause (ख).
- ✅ CrPC: "कया" for क्या in §§173, 330 and 465 was an OCR slip both readings shared. The PDF prints क्या in all three; corrected through `extracted/crpc/decisions.csv` (PR #8).
- ⚠️ BNSS §70 shows "ग्राहय" and §369 "बाहय": the Gazette prints ग्राह्य and बाह्य, its ह्य with a visible halant, which OCR dropped (found while reading the BSA, which prints it the same way; the same slip in BNS §§234, 237). Not fixed: the user's call, in its own PR.
- ⚠️ A hyphenated compound broken at a line end loses its hyphen: BNSS §63 "समयसमय", §§148–149 "तितरबितर" and 13 more places; CrPC §22 "समयसमय" and 7 more (the splitter joins "समय-" / "समय" without it; these Word-made PDFs never hyphenate a word at a line end). The same in the BNS and IPC, below. Found while reading the BSA, whose text keeps them. Not fixed: the user's call, in its own PR.
- ⚠️ BNSS §§2, 243, 286 and 507 show the clause letter "(ज)" where the Gazette prints (ञ), the letter after (झ) (found while reading the BSA; the same in BNS §§2, 303, 335). Not fixed: the user's call, in its own PR.
- ⚠️ BNSS §§147, 171 and 331 begin with a stray "." ("147.." read for the PDF's "147."); CrPC §196 shows "पूर्व,.]" where the PDF prints "पूर्व,]". OCR slips, found while writing the BSA lines (crops shown). Not fixed: the user's call, in its own PR.
- ⬜ Proofreading: 0 of 534 / 0 of 531 checked by a person.
- ⬜ Checking the 541 change lines. BPRD's table misses BNSS 242 (three → five offences charged together).
- ⬜ A newer official CrPC Hindi copy with the 2018 amendment (§154, 173(1A), 309, 374, 438(4), 439) and the 2019 §1(2) change.

## IPC 1860 → BNS 2023

- ✅ Both PDFs uploaded.
  - **BNS:** `source/bns/H2023-45.pdf`, the Gazette text (145 pages, Gazette pp. 9–153), same layout as the BNSS.
  - **IPC:** `Indian Laws/भारतीय दंड संहिता, 1860.pdf`, uploaded 2026-10-21. It is the Legislative Department's official Hindi text (100 pages, August 2023): §§1–511 with the amendment footnotes, up to the 2018 and 2019 Acts.
  - The IPC PDF uploaded first was a Rajasthan Police Academy training compilation, which abridges the sections (§300 keeps 2 of its 4 illustrations). It has been replaced, and nothing was taken from it.
- ✅ BNS text: no text layer, so OCR as for the BNSS (`--layout gazette --columns 134 508`: its margins are set wider). 358 sections, 20 chapters and 25 chapter sub-headings; doubtful words checked against the PDF (256 decisions); all 358 titles checked by eye (27 corrected). See [TEXT-PIPELINE.md](TEXT-PIPELINE.md).
- ✅ BNS on the site (`/bns/`), in the switcher under "नया".
- ✅ BNS illustrations (PR #5): a "दृष्टांत" was glued to the end of the clause before it (§2(ग), §§101, 208, 212, 335), and several were split mid-sentence (§§27, 58, 59, 210, 238). §251's "अपवाद" is now its own paragraph.
- ✅ IPC text (PR #5): `source/ipc/ipc-1860-hindi.pdf`, read with OCR. Numbers come from the PDF's text layer, placed by position; footnote markers are erased before reading. 570 sections (§§1–511 and 63 lettered; 161–165क repealed as one entry), 26 chapters, 19 sub-headings, 395 amendment footnotes (392 until PR #12 sorted out §§1, 4 and 376–377's). Doubtful words checked against the PDF (181 decisions), and every title word found in no Act's text. See [TEXT-PIPELINE.md](TEXT-PIPELINE.md).
- ✅ IPC on the site (`/ipc/`), in the switcher under "पुराना". Its card gives BNS §358: offences committed before 1 July 2024 are still punished, investigated and tried under the IPC.
- ✅ BNS §2's "(42) “सरकार"" is (12), and two straight quotes are ” (checked against the PDF; found while pairing).
- ✅ OCR slips found while writing the change lines, each checked against the PDF: 16 BNS sections (mostly section references with "1" read as "4": §§42, 155, 199, 212, 249, 2) and IPC §§124, 222, 225 ("***" read as "कक कक"). See [TEXT-PIPELINE.md](TEXT-PIPELINE.md).
- ⚠️ Line-end hyphens lost in compounds (see the CrPC/BNSS line above): BNS §3 "छोटीछोटी", "बारीबारी", §330 "गृहअतिचार" and 7 more places; IPC §37 "संरक्षणभार", §445 "गृहभेदन". Not fixed: the user's call, in its own PR.
- ⚠️ BNS §§2, 303 and 335 show "(ज)" for the clause letter (ञ) (see the BNSS line above). Not fixed: the user's call, in its own PR.
- ⚠️ BNS §234 shows "ग्राहय" and §237 "अग्राहय": the Gazette prints ग्राह्य and अग्राह्य (see the same slip under the BNSS above). Not fixed: the user's call, in its own PR.
- ✅ IPC §4 listed two footnotes that belong elsewhere (fixed in PR #12): PDF page 1's footnote 1 (on the Act's title "(1860 का अधिनियम संख्यांक 45)": its extent) and footnote 2 (on the preamble's "[भारत]"); §4's own markers there are 9–11. Found while planning the Evidence Acts. As the user decided, footnote 1 is now on §1 and footnote 2 is dropped (the preamble isn't on the site).
- ✅ Five IPC footnotes whose number is printed at the markers' size (5.8 pt, not 4.5) ran into the footnote before them: on §1 the 2019 J&K footnote is glued to footnote 3; on §376 two footnotes merged, one with a garbled citation ("2018 के अधिनियम सं० 2018 की धारा 22"); one more on PDF p. 74 (§§376–377). Found while planning stage B′, by counting every margin number below the footnote rule. Crops shown to the user, then fixed with their OK (PR #12): each is now its own footnote on the section with its marker: §1, §376 (p. 72's footnote 2 as printed, "सं० 22 की धारा 4 … “खंड (i)”"), §376कख, §376घक, §376ङ; §377 keeps only its own.
- ⚠️ IPC §197 shows "ग्राह्म" and §200 "अग्राह्म": the PDF prints ग्राह्य and अग्राह्य (this type's ह्य, which OCR reads as ह्म; found while reading the IEA, set in the same type). Not fixed: the user's call, in its own PR.
- ⚠️ IPC §53 and §376(2)(क) lack the row of asterisks the PDF prints for an omitted item (§53's "तीसरा", between "दूसरा" and "चौथा"; §376(2)(क)'s (i)). OCR read neither row; found by matching every text-layer row to an OCR line while reading the IEA. Not fixed: the user's call, in its own PR.
- ⚠️ Spacing slips: IPC §§194, 195 show "[ [भारत]" for [[भारत] (the space left where a footnote marker was erased); the space before "।" that the CrPC and IPC PDFs print is lost in 221 CrPC and 135 IPC places ("है।"). The IEA puts both back from its text layer; the same could be done for these two, if the user wants it.
- ⚠️ IPC §99 shows "किए गए,, या" where the PDF prints one comma, and §370A ends "होगा । ।" where the PDF prints "होगा ।]". OCR slips, found while writing the BSA lines (crops shown). Not fixed: the user's call, in its own PR. (§40's "223,," is printed so.)
- ⬜ Proofreading: BNS 0 of 358, IPC 0 of 570 checked by a person.
- ✅ Section pairing (PR #6), built by comparing the two official Hindi texts (BPRD's table isn't available: the user doesn't have it, and bprd.nic.in is blocked here). See [TEXT-PIPELINE.md](TEXT-PIPELINE.md), "Section pairing from the texts".
  - `scripts/pair_sections.py bns ipc` → `content/mapping/bns-ipc.csv`; hand decisions in `extracted/mapping/bns-ipc-decisions.csv` (96, each with its reason).
  - 543 pairs. All 358 BNS sections are listed, 9 of them new (48, 69, 95, 111, 112, 113, 226, 304, 358). 540 of 570 IPC entries are paired: 16 of the other 30 were repealed inside the IPC long before, and 14 the BNS doesn't keep (14, 18, 50, 53A, 153AA, 264–267, 309, 310, 311, 377, 497).
  - Every weak or missing match was settled by reading both texts, and the result was cross-checked against a list of about 480 well-known pairs.
- ⬜ The pairing checked by a person.
- ✅ Change lines (`content/mapping/changes.csv`, PR #7): 358 BNS lines (179 "कोई सारभूत बदलाव नहीं") and 30 lines for the IPC sections the BNS dropped, saying why. Written from word diffs of the two texts (`scripts/diff_pair.py`), every number checked in both. Printed slips of meaning are named in the lines (BNS §§48, 105).
- ⬜ Checking the BNS change lines by a person.
- ⬜ Link the BNSS/CrPC First Schedule's offence rows to their BNS/IPC sections.

## Indian Evidence Act 1872 → BSA 2023

Four stages, one PR each; the user merges each before the next starts.

- ✅ Both PDFs uploaded.
  - **BSA:** `source/bsa/H2023-47.pdf`, the Gazette text (61 pages, Gazette pp. 475–535), no text layer, same layout as the BNS: pages 1–59 the sections, 60–61 the Schedule.
  - **IEA:** `Indian Laws/भारतीय सा᭯ य अिधिनयम, 1872.pdf` (46 pages, made from Word, June 2018), the Legislative Department's Hindi text with the amendment footnotes. Its text layer is damaged like the CrPC's.
- ✅ A. BSA text and pages (PR #10): OCR with `--layout gazette --columns 128 491` (its body runs 139–481 pt). 170 sections, 12 chapters, 4 Parts, 10 sub-headings. 255 words flagged by the two readings, 10 corrected automatically, 179 decisions by eye (105 corrections); slips both readings share found by listing the words no other Act has; all 170 titles checked by eye (18 corrected); 15 sections read against the PDF. On the site (`/bsa/`). See [TEXT-PIPELINE.md](TEXT-PIPELINE.md).
- ✅ B. IEA text and pages (PR #11): copied byte for byte to `source/iea/iea-1872-hindi.pdf`; OCR as the IPC (numbers from the text layer, placed by position; footnote markers erased). 185 entries (§§1–167 and 18 lettered; §2 repealed), 11 chapters, 3 Parts, 9 sub-headings. 234 words flagged, 92 decisions by eye (48 corrections); words no other Act has cropped (ग्राह्य read "ग्राह्म" in 31 places); all titles checked by eye; 137 footnotes, counted against the text layer page by page, each on the section with its marker (the Act-title one on §1); every layer row matched to an OCR line (one lost line put back); 15 sections read against the PDF. Edition notes on §§1, 53A, 146. On the site (`/iea/`) with BSA §170's savings line. See [TEXT-PIPELINE.md](TEXT-PIPELINE.md).
- ✅ C. Pairing (PR #13, merged): `scripts/pair_sections.py bsa iea` → `content/mapping/bsa-iea.csv`, 180 pairs; 13 hand decisions in `extracted/mapping/bsa-iea-decisions.csv`, each with its reason; "open flags: none". All 170 BSA sections listed, 2 new (61, 170); 180 of 185 IEA entries paired, 5 not kept (2, 82, 88, 113, 166). Cross-checked against 174 well-known pairs written down first (`extracted/mapping/bsa-iea-known.csv`, general knowledge, not a source); every difference was the list's. See [TEXT-PIPELINE.md](TEXT-PIPELINE.md).
- ✅ D. Change lines (PR #14, merged): 170 `bsa` lines (114 "कोई सारभूत बदलाव नहीं।", 25 more with a note) and 5 `iea` lines for the IEA sections the BSA dropped (2, 82, 88, 113, 166), written from `scripts/diff_pair.py bsa iea`, every number checked in both texts. The BSA re-translated the IEA's Hindi, so `diff_pair.py` hides a table of its wording swaps for that pair only (the bns-ipc output is unchanged). Slips of meaning in the printed Hindi are named in the lines (BSA §§118, 131; IEA §53क's "376ग"). `/about/` says how the lines were made and that the IEA copy predates the 2018 and 2019 changes. See [TEXT-PIPELINE.md](TEXT-PIPELINE.md), "Change lines for the BSA".
- ✅ Five BSA OCR slips found while writing the lines, each checked against a crop of the Gazette page (PR #14): §17's stray ".", §52's stray "।", §58's "(ii)" read "ही)" (which joined it to (i)), §86's "कि,.—", §132's "में" for मैं.
- 🔄 BSA Schedule (the certificate under §63(4)(c), Parts क and ख) on the site: read with OCR in stage A, kept off the site until the form pages' "द्वितीय अनुसूची" label can say "अनुसूची" (a component change, the user's call).
- ⬜ The IEA's source URL, for its "स्रोत ↗" link: none is shown until the user sends it.
- ⬜ The IEA copy predates the Criminal Law (Amendment) Act, 2018 (§§53A, 146) and the 2019 change to §1 (Jammu and Kashmir): a newer official Hindi copy. Those sections will carry a note meanwhile.
- ⬜ Proofreading: BSA 0 of 170, IEA 0 of 185 checked by a person.
- ⬜ The pairing and the change lines checked by a person.

## CPC 1908: unchanged

- ✅ PDF uploaded (`Indian Laws/`).
- ⬜ Text: damaged layer, so OCR.
- ⬜ Sections, plus the First Schedule (Orders and Rules), which is most of the Code.
- ⬜ Site pages. The card says "यह कानून बदला नहीं है".

## Special and local laws

- **MV Act 1988:**
  - ✅ PDF uploaded (`Indian Laws/`).
  - ⬜ Text: damaged layer, so OCR.
  - ⬜ Check the edition includes the 2019 amendments.
  - ⬜ Site pages.
- **Income Tax:**
  - ⬜ No PDF.
  - ⚠️ The sheet's "No Change" is out of date: the Income-tax Act, 2025 replaced the 1961 Act from 1 April 2026.

## Site-wide

- ✅ Session handover: [CLAUDE.md](../CLAUDE.md), loaded at the start of every session, and [HANDOVER.md](HANDOVER.md), the live state.
- ✅ This checklist is in every session's context: CLAUDE.md imports it (`@docs/STATUS.md`), and every plan ends with a full copy of it (PR #6).
- ✅ Rules for adding an Act (PR #9): [ADDING-AN-ACT.md](ADDING-AN-ACT.md), linked from CLAUDE.md. It covers the stages (text, pairing, change lines), the records never to touch, consistency with the BNSS/BNS work, and the sample and sanity checks before every PR.
- ⬜ AI assistant backend:
  - Claude API behind a Cloudflare Worker, key kept server-side;
  - answers that link to sections (the panel already renders links);
  - rate limits;
  - "not legal advice" notice;
  - privacy (DPDP Act, 2023);
  - then in-page navigation (Astro's `ClientRouter`), so an answer still being written survives a click.
- ✅ Any number of Acts (`src/lib/data.ts`):
  - a catalogue of six (BNSS, BNS, BSA; CrPC, IPC, Evidence Act), each with its pair;
  - an Act is on the site once `content/<id>/chapters.json` exists;
  - pairs are read from `content/mapping/<new>-<old>.csv`; an Act without one shows "… से मिलान जल्द";
  - Schedules and forms only where an Act has them.
- ✅ Act switcher in two groups, "नया" and "पुराना". Acts not on the site yet are greyed, with "जल्द".
- ⬜ Show the "भाग" (Part) headings and the chapter sub-headings on the site. They are kept in `chapters.json` (the BNS and IPC sub-headings, and the BSA's and IEA's Parts), but no page shows them yet: that needs a layout change.
