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
| सिविल प्रक्रिया संहिता, 1908 (CPC) | No change | ✅ Sections (PR #16), Orders and Rules (PR #17), Appendices and the उपाबंध (PR #18) on the site |
| 33 special Acts (मोटर यान अधिनियम, NDPS, POCSO, PMLA …) | No change | ✅ From advocate1 (see Special Acts below): their pages as on advocate1 (PR #30), in every page's switcher and on `/acts/` (PR #31) |
| आयकर अधिनियम | No change (but see Income Tax below) | ⬜ |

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
- ✅ ह्य that OCR dropped (PR #15): BNSS §70 "ग्राहय", §369 "बाहय" and First Schedule p. 243 now ग्राह्य, बाह्य (the Gazette prints ह्य with a visible halant); the same in BNS §§234, 237.
- ✅ Compounds broken at a line end keep their hyphen (PR #15, `keep_line_hyphens`): BNSS 15 places (§63 "समय-समय", §§148–149 "तितर-बितर" …), CrPC 8, and the BNS and IPC below. Forms and the First Schedules are split by their own scripts and keep theirs as before.
- ✅ Clause letter (ञ) shown as (ज) after (झ) (PR #15): BNSS §§2, 243, 286, 507, and BNS §§2, 303, 335.
- ✅ Stray punctuation (PR #15): BNSS §§147, 171, 331's leading "."; CrPC §196's "पूर्व,.]".
- ✅ Found by the sanity check (PR #15), each checked against a crop of the PDF:
  - clause labels: BNSS §110 "(गो" → (ग), §94 "(को" → (क), First Schedule p. 247 "(को" → (क); roman numerals read as letters in BNSS §§2, 84, 152, 215 ("(फ)", "(व)"); CrPC §39 "[(४क)" → [(vक), "(४0" → (ix); BNSS §§158, 374 "(खो" → (ख), which had also joined the clause to the one before;
  - CrPC §330: one printed line read twice, garbled;
  - quotes: BNSS §§2, 51, 298, 183, 497 and form 33;
  - CrPC: 32 footnote markers read as quotes ("“[" → "["), §326's "[न्यायाधीश या मजिस्ट्रेट]" three times, §228's marker read as ”.
- ✅ Proofreading: all 534 / 531 sections, the Schedules' pages and forms, proofread by the user's legal team (2026-12-07; `extracted/<act>/verified.csv`, PR #27).
- ✅ The 541 change lines checked by the legal team (2026-12-07, PR #27). BPRD's table misses BNSS 242 (three → five offences charged together).
- ⬜ A newer official CrPC Hindi copy with the 2018 amendment (§154, 173(1A), 309, 374, 438(4), 439) and the 2019 §1(2) change.
- ✅ The space before "।" (PR #15): CrPC 215 places put back from the text layer (a "।" beside a digit is left: OCR reads the digit 1 as "।" there).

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
- ✅ Line-end hyphens (PR #15): BNS §3 "छोटी-छोटी", "बारी-बारी", §330 "गृह-अतिचार" and 7 more places; IPC §37 "संरक्षण-भार", §445 "गृह-भेदन".
- ✅ BNS §§2, 303 and 335: (ञ) (PR #15).
- ✅ BNS §§234, 237: ग्राह्य, अग्राह्य (PR #15).
- ✅ IPC §4 listed two footnotes that belong elsewhere (fixed in PR #12): PDF page 1's footnote 1 (on the Act's title "(1860 का अधिनियम संख्यांक 45)": its extent) and footnote 2 (on the preamble's "[भारत]"); §4's own markers there are 9–11. Found while planning the Evidence Acts. As the user decided, footnote 1 is now on §1 and footnote 2 is dropped (the preamble isn't on the site).
- ✅ Five IPC footnotes whose number is printed at the markers' size (5.8 pt, not 4.5) ran into the footnote before them: on §1 the 2019 J&K footnote is glued to footnote 3; on §376 two footnotes merged, one with a garbled citation ("2018 के अधिनियम सं० 2018 की धारा 22"); one more on PDF p. 74 (§§376–377). Found while planning stage B′, by counting every margin number below the footnote rule. Crops shown to the user, then fixed with their OK (PR #12): each is now its own footnote on the section with its marker: §1, §376 (p. 72's footnote 2 as printed, "सं० 22 की धारा 4 … “खंड (i)”"), §376कख, §376घक, §376ङ; §377 keeps only its own.
- ✅ IPC §§197, 200: ग्राह्य, अग्राह्य (PR #15; this type's ह्य, read ह्म as in the IEA).
- ✅ IPC §53 and §376(2)(क) get the rows of asterisks the PDF prints for an omitted item (PR #15): OCR read neither line, so a new `add_lines` option puts a lost line back at the text layer's position.
- ✅ Spacing (PR #15): IPC §§194, 195 "[[भारत]"; the space before "।" put back from the text layer in 119 IPC places.
- ✅ IPC §99 "किए गए, या" and §370A "होगा ।]" (PR #15). §40's "223,," and §403's "2—-" are printed so.
- ✅ Found by the sanity check (PR #15): BNS §59's second "(क)" read "(को" (and joined to the paragraph before); quotes in BNS §§28, 113, 169, 178, 223, 238, 335, 356 ("*" for “, " for ”, ” for —).
- ✅ Proofreading: BNS 358, IPC 570, by the legal team (2026-12-07, PR #27).
- ✅ Section pairing (PR #6), built by comparing the two official Hindi texts (BPRD's table isn't available: the user doesn't have it, and bprd.nic.in is blocked here). See [TEXT-PIPELINE.md](TEXT-PIPELINE.md), "Section pairing from the texts".
  - `scripts/pair_sections.py bns ipc` → `content/mapping/bns-ipc.csv`; hand decisions in `extracted/mapping/bns-ipc-decisions.csv` (96, each with its reason).
  - 543 pairs. All 358 BNS sections are listed, 9 of them new (48, 69, 95, 111, 112, 113, 226, 304, 358). 540 of 570 IPC entries are paired: 16 of the other 30 were repealed inside the IPC long before, and 14 the BNS doesn't keep (14, 18, 50, 53A, 153AA, 264–267, 309, 310, 311, 377, 497).
  - Every weak or missing match was settled by reading both texts, and the result was cross-checked against a list of about 480 well-known pairs.
- ✅ The pairing checked by the legal team (2026-12-07, PR #27).
- ✅ Change lines (`content/mapping/changes.csv`, PR #7): 358 BNS lines (179 "कोई सारभूत बदलाव नहीं") and 30 lines for the IPC sections the BNS dropped, saying why. Written from word diffs of the two texts (`scripts/diff_pair.py`), every number checked in both. Printed slips of meaning are named in the lines (BNS §§48, 105).
- ✅ The BNS change lines checked by the legal team (2026-12-07, PR #27).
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
- ✅ BSA §95: the opening “ OCR lost in an illustration (PR #15, the sanity check).
- ✅ BSA Schedule on the site (PR #15): the certificate under §63(4)(ग), Parts क and ख, as one form page, `/bsa/forms/1/`. `split_forms.py` has a "single" option for a Schedule that is one form; the checkboxes OCR garbled are the empty boxes the PDF prints (☐). The site names an Act's forms through `formsSchedule`/`formsHeading`/`formSerial` in `src/lib/data.ts`: "अनुसूची — प्रमाणपत्र" for the BSA, "द्वितीय अनुसूची — प्ररूप" as before for the BNSS and CrPC.
- ✅ IEA §34 showed the PDF's footnote marker ² as a digit, "प्रविष्टियां2,": now "प्रविष्टियां," through `extracted/iea/decisions.csv`, on the user's word (PR #19). A scan of every Act for such digits found no other (CPC Order 27 r.8क's "में9" is printed so in both copies).
- ⬜ The IEA's source URL, for its "स्रोत ↗" link: none is shown until the user sends it.
- ✅ The `/iea/` home page's "आधिकारिक पाठ ↗" button had no link (`OFFICIAL_SOURCES` has no `iea`): an Act's home page now shows the button only when it has a URL, on the user's word (PR #19). It comes back once the user sends the IEA's source URL.
- ⬜ The IEA copy predates the Criminal Law (Amendment) Act, 2018 (§§53A, 146) and the 2019 change to §1 (Jammu and Kashmir): a newer official Hindi copy. Those sections will carry a note meanwhile.
- ✅ Proofreading: BSA 170 (and its Schedule), IEA 185, by the legal team (2026-12-07, PR #27).
- ✅ The pairing and the change lines checked by the legal team (2026-12-07, PR #27).

## CPC 1908: unchanged

- ✅ Copies uploaded to `Indian Laws/` and surveyed (PR #15, and while planning; see [TEXT-PIPELINE.md](TEXT-PIPELINE.md)):
  - `CPC_wipo_lex.pdf` (WIPO Lex, made from Word in 2023, 297 pp.): the Legislative Department's Hindi text, amended up to the J&K Reorganisation Act, 2019 (Act 34 of 2019). **The site's text.**
    - pp. 1–43 §§1–158 (167 entries in "प्रारम्भिक" and 11 Parts);
    - pp. 43–69 the First Schedule's rule list;
    - pp. 70–198 its text (57 Orders, 700 rules);
    - pp. 198–294 Appendices क–ज (about 212 forms) and the repealed Second–Fifth Schedules;
    - pp. 294–297 the उपाबन्ध (1976 Amendment Act §97).
    - Its text layer is garbled, so it is read with OCR, numbers from the layer, as the IPC was (same type sizes).
  - `सिविल प्रक्रिया संहिता, 1908.pdf` (September 2018, 304 pp.): the same edition before the 2019 change, with a contents list. The second reading and the sections' check list.
  - `CPC_hindi_1.pdf` + `CPC_hindi_2.pdf`: scans of "भारत संहिता, जिल्द 5" as on 1 July 1995. Older; reference only.
  - The two copies used are in `source/cpc/` (PR #16), byte for byte: `cpc-1908-hindi.pdf` (WIPO) and `cpc-1908-hindi-2018.pdf`.
- ✅ A plan, by [ADDING-AN-ACT.md](ADDING-AN-ACT.md): three stages, one PR each, merged by the user before the next.
- ✅ Source link, for "स्रोत ↗" and "आधिकारिक पाठ ↗" (PR #16): India Code's Hindi PDF, https://www.indiacode.nic.in/bitstream/123456789/2191/2/hH190805.pdf (the user's choice). India Code is blocked here, so it isn't confirmed to be the same file as the WIPO copy.
- ✅ The edition prints the Commercial Courts Act's changes into every suit's text, though they apply only to commercial disputes of a specified value:
  - §35, §35A(2), Order 5 r.1, Order 8 r.1, Order 20 r.1;
  - Order 11 replaced, Order 15 left out.

  Shown as printed, with a caution note on each place, as its own footnote says: §§26, 35, 35A (PR #16); 37 rules and Orders 11, 13क, 15 and 15क (PR #17). The pages of Orders 11 and 15 list the ordinary rules' titles from the edition's own rule list.
- ✅ Two slips the WIPO copy prints and the 2018 copy doesn't (PR #16): §33's sub-heading "निर्णय और कुर्की" for "निर्णय और डिक्री", and §148क's title "केविटर" for "केवियट". The site shows the 2018 reading; both are listed in [TEXT-PIPELINE.md](TEXT-PIPELINE.md).
- ✅ A. Sections (PR #16):
  - OCR of both copies, numbers from the text layer; 910 numbers corrected and 35 put in;
  - 167 entries (§§1–158, 13 lettered, 68–72 one entry; 9 repealed, §§66 and 110 printed only as asterisk rows) in "प्रारम्भिक" and 11 Parts, with 30 sub-headings;
  - 105 decisions by eye (72 corrections);
  - both copies compared word for word (`scripts/compare_copies.py`): 66 differences left, each decided; 1 is real (§1(3)(क), omitted in 2019), 65 are slips in the 2018 reading;
  - every entry and title checked against the 2018 copy's contents list; 241 footnotes counted against the layer page by page; layer rows matched to OCR lines (§35(4)'s lost "को,—" put back) and brackets counted per line; 17 asterisk rows taken from the layer;
  - the scans, and 15 sections read against the PDF;
  - printed slips kept as printed and listed in [TEXT-PIPELINE.md](TEXT-PIPELINE.md);
  - pages `/cpc/` and `/cpc/<section>/`; the PDF at `/pdf/cpc.pdf`.
- ✅ A. The site's support for an Act with no pair (PR #16): the "बदले नहीं" group in the switcher, the card "यह कानून बदला नहीं है", "भाग" for its groups.
- ✅ B. The First Schedule (PR #17, merged):
  - 57 Orders (56 printed; Order 15 left out by the edition) and 700 rules, a page for each (`/cpc/order-N/`, `/cpc/order-N/rule-M/`); in the rail (one group per Order), the filter ("आदेश 21 नियम 58", "21/58"), the home page's Order cards and the sitemap;
  - split by `split_orders()` in `split_sections.py`; `--part rules` in the review scripts: 236 items, 285 decisions (188 corrections);
  - checked against the edition's own rule list (`scripts/check_rules.py`): every rule found; the only differences are the edition's own (Orders 11 and 15, 13क and 15क, the commercial rules, Order 13 r.2, the list's "आदेश 35" for 34);
  - both copies compared word for word (`compare_copies.py cpc --part rules`): 216 differences, each decided;
  - 397 footnotes counted against the layer; brackets per line (16 fixed); lost rows; words in no other Act (599 read, ~75 cropped); the scans; 18 rules read against the PDF;
  - printed slips kept as printed and listed in [TEXT-PIPELINE.md](TEXT-PIPELINE.md); Order 5's heading printed "अध्याय 5".
- ✅ C. The Appendices and the उपाबंध (PR #18):
  - परिशिष्ट क–ज, 212 forms (क 65: वादपत्र 1–49 and लिखित कथन 1–16, and pages for its divisions (1), (2), (4); ख 20; ग 12; घ 31; ङ 43; च 10; छ 14; ज 17), a page each at `/cpc/forms/<id>/` (`A3-12`, `B-4A`, `D-7F` …), and a page per Appendix (`/cpc/appendix-A/` … `/cpc/appendix-H/`); the उपाबंध (1976 Amendment Act §97) at `/cpc/annex/`;
  - OCR of both copies (the two sideways registers turned upright, `--rotate`; table cells read one by one from the PDF's ruling lines, `--cells-only`); split by `split_forms.py`'s `appendices` mode; `--part forms` review: 225 decisions (156 corrections), 53 line fixes, 16 word fixes;
  - the 2018 copy compared word for word (`compare_copies.py cpc --part forms`): 344 differences, each decided; one real (the उपाबंध's "पहली"/"प्रथम अनुसूची");
  - each form linked to the rules and sections it is made under (Appendix ग's to Order 11's page, which lists the ordinary rules; ङ 42's §72 to the entry 68–72), and each rule and section lists its forms;
  - 12 tables (costs, the application for execution, side tables, the two registers);
  - 45 footnote lines counted against the layer, all placed; printed "*" alternatives kept; brackets, rare words (party letters "ङच" read "डच" …), the scans; 15 forms and the उपाबंध read against the PDF;
  - printed slips kept as printed and listed in [TEXT-PIPELINE.md](TEXT-PIPELINE.md).
- ✅ Proofreading: CPC 167 sections, 700 rules, 215 form pages and the उपाबंध, by the legal team (2026-12-07, PR #27). The split scripts read rules, forms, Schedule pages and the annex from `verified.csv` by kind (`rule:21-58`, `form:B-4A`, `schedule-1:223`, `annex`).

## Special and local laws

- **MV Act 1988:**
  - ✅ PDF uploaded (`Indian Laws/`; the same file as `source/mva/`, md5 `1ebaa096…`).
  - ✅ Text: advocate1 rebuilt it from the text layer, glyph by glyph (no OCR needed): 223 sections, 14 chapters, 97 footnotes (imported, PR B).
  - ✅ Edition checked: amended up to 2015, without the 2019 amendment; every page says so (`edition_hi`).
  - ✅ Site pages, with the other special Acts (PR C): `/mva/`, `/mva/<section>/`, as on advocate1.
- **Income Tax:**
  - ⬜ No PDF.
  - ⚠️ The sheet's "No Change" is out of date: the Income-tax Act, 2025 replaced the 1961 Act from 1 April 2026.

## Special Acts (from advocate1, विशेष अधिनियम)

Brought in from advocate1@af54c57 (PR B of the merge plan): `acts/<id>.json`, `source/<id>/`, `content/<id>/`, `extracted/<id>/`; text from the PDFs' text layer (`scripts/build_text.py`, gate `scripts/gate_special.sh`; [special/TEXT-PIPELINE.md](special/TEXT-PIPELINE.md)). Proofread by the user's legal team (2026-12-07): every section listed in `extracted/<id>/verified.csv`. On the site from PR C (`src/lib/special/`, `src/components/special/`, `src/styles/site.css` scoped to `.special`).

### advocate1's site items

- ✅ Repo, CI (text gate, build, HTML check), Pages deploy, CLAUDE.md + HANDOVER.md (PR #1)
- ✅ advocate's design, layout, mobile, SEO and URLs; formatted HTML (PR #1)
- ✅ CSS minified again; HTML stays formatted, JS unminified (PR #2)
- ✅ Act registry `acts/*.json`, catalogue home, switcher by category (PR #1)
- ✅ Landing page in advocate's three columns: Acts by category in the left rail with a filter, the site's counts and the assistant in the right rail (advocate1 PR #12); here it is `/acts/` (PR D), and `/about/#special` says how their text was made
- ✅ Text from the PDF's text layer (glyph table) (PR #1)
- ✅ Right rail: cited sections, amendments, AI placeholder (PR #1)
- ✅ Cross-law links (PR B of the word and phrase links, PR #34): a citation of another law by name links to its section on this site (NDPS → CrPC, POCSO → IPC, BNSS 21 → BNS 64); the old codes' pages carry their counterpart card
- ✅ Official-source links: direct Hindi PDFs for 46 of the 52 pending Acts in [SOURCES.md](SOURCES.md); the 34 on the Legislative Department's server download and are checked, India Code's don't download from here
- ✅ Network: the owner set this environment's network access to Full; the Legislative Department's server is reachable, India Code's PDFs are not
- ✅ Acts without chapters: their sections form one group ("धाराएं"), and the chapter count is left out when it is 0 (PR #4)
- ✅ Schedules: the text after a heading "अनुसूची" goes to `act.json` (`schedules_hi`), and the Act's home page shows it after the chapters (PR #4); a page of their own, as on advocate, later
- ✅ A Schedule that is a long table is left to the PDF: the home page shows its title and links to its pages (`source.schedule_pages`, PMLA) (PR #5)
- ✅ Acts in Parts with chapters inside them (Arbitration, Specific Relief): a Part heading above its chapters, "भाग 1, अध्याय 3" labels, Part and chapter counts; chapters repealed whole shown as notes (Contract Act); repealed section ranges as one section ("86–90", TPA) (PR #8)
- ⬜ Going live: Pages, DNS for advocate1.manzill.com, Search Console (user)
- 🔄 AI assistant backend (the AI सहायक, see Site-wide) · ⬜ OCR reader for scanned PDFs · Schedule/forms pages (when needed)

### Acts

An Act moves to its own line once its PDF is uploaded.

- ✅ मोटर यान अधिनियम, 1988: PDF ✅ · text ✅ · site ✅ (PR #1) · proofread ✅ (legal team) · post-2019 PDF ⬜ · source URL ✅ (the Legislative Department's copy, same md5)
- ✅ दहेज प्रतिषेध अधिनियम, 1961: PDF ✅ · text ✅ (all 13 sections checked against the page images) · site ✅ (PR #4) · proofread ✅ (legal team)
- ✅ घरेलू हिंसा से महिला संरक्षण अधिनियम, 2005: PDF ✅ · text ✅ (22 of 37 sections checked against the page images) · site ✅ (PR #4) · proofread ✅ (legal team)
- ✅ लैंगिक अपराधों से बालकों का संरक्षण अधिनियम, 2012: PDF ✅ (2015 text, without the 2019 amendment) · text ✅ (16 of 47 sections checked against the page images) · site ✅ (PR #4) · proofread ✅ (legal team)
- ✅ अनुसूचित जाति और अनुसूचित जनजाति (अत्याचार निवारण) अधिनियम, 1989: PDF ✅ (the original 1989 text, without the 2015 and 2018 amendments; the edition note says so) · text ✅ (15 of 23 sections checked against the page images) · site ✅ (PR #4) · proofread ✅ (legal team)
- ✅ आयुध अधिनियम, 1959: PDF ✅ (2017 text, amended up to 1988; without the 2019 amendment) · text ✅ (15 of 48 sections checked against the page images) · site ✅ (PR #4) · proofread ✅ (legal team)
- ✅ हिंदू विवाह अधिनियम, 1955: PDF ✅ (2017 text, amended up to 2007; without the 2019 amendment) · text ✅ (15 of 37 sections checked against the page images) · site ✅ (PR #4) · proofread ✅ (legal team)
- ✅ स्वापक ओषधि और मन:प्रभावी पदार्थ अधिनियम, 1985: PDF ✅ (2016 text, amended up to 2014; without the 2021 correction to धारा 27क) · text ✅ (15 of 114 sections checked against the page images; the Schedule left to the PDF) · site ✅ (PR #6) · proofread ✅ (legal team)
- ✅ परक्राम्य लिखत अधिनियम, 1881: PDF ✅ (amended up to 2015; without the 2018 amendment, धारा 143क and 148) · text ✅ (Foxit PDF: its own glyph table, matched by outline; 15 of 153 sections checked against the page images) · site ✅ (PR #9) · proofread ✅ (legal team)
- ⬜ Next 10: उपभोक्ता संरक्षण 2019 (no Hindi PDF) · सूचना का अधिकार 2005 (India Code only)
- ✅ भ्रष्टाचार निवारण अधिनियम, 1988: PDF ✅ (2016 text, amended up to 2014; without the 2018 amendment) · text ✅ (15 of 31 sections checked against the page images) · site ✅ (PR #4) · proofread ✅ (legal team)
- ✅ अपराधी परिवीक्षा अधिनियम, 1958: PDF ✅ (2017 text, amended up to 1978) · text ✅ (17 of 19 sections checked against the page images) · site ✅ (PR #4) · proofread ✅ (legal team)
- ✅ विस्फोटक पदार्थ अधिनियम, 1908: PDF ✅ (2018 text, amended up to 2001) · text ✅ (all 7 sections checked against the page images) · site ✅ (PR #5) · proofread ✅ (legal team)
- ✅ लोक संपत्ति नुकसान निवारण अधिनियम, 1984: PDF ✅ (2016 text, the original Act) · text ✅ (all 7 sections checked against the page images) · site ✅ (PR #5) · proofread ✅ (legal team)
- ✅ विद्युत अधिनियम, 2003: PDF ✅ (2016 text, amended up to 2010; without the 2017 and 2021 tribunal changes) · text ✅ (24 of 187 sections checked against the page images) · site ✅ (PR #5) · proofread ✅ (legal team)
- ✅ धन-शोधन निवारण अधिनियम, 2002: PDF ✅ (2016 text, amended up to 2013; without the 2018 and 2019 changes to धारा 3 and 45) · text ✅ (15 of 76 sections checked against the page images; the Schedule left to the PDF) · site ✅ (PR #5) · proofread ✅ (legal team)
- ✅ विधिविरुद्ध क्रिया-कलाप (निवारण) अधिनियम, 1967: PDF ✅ (2017 text, amended up to 2013; without the 2019 amendment) · text ✅ (16 of 66 sections and the three Schedules checked against the page images) · site ✅ (PR #5) · proofread ✅ (legal team)
- ✅ किशोर न्याय (बालकों की देखरेख और संरक्षण) अधिनियम, 2015: PDF ✅ (amended up to 2018; without the 2021 amendment) · text ✅ (set in Mangal: its own glyph table, checked by eye; 17 of 112 sections checked against the page images) · site ✅ (PR #10) · proofread ✅ (legal team)
- ⬜ Special criminal: IT 2000 · अनैतिक व्यापार 1956 (India Code only)
- ✅ बाल-विवाह प्रतिषेध अधिनियम, 2006: PDF ✅ (2015 text, the original Act) · text ✅ (all 21 sections checked against the page images) · site ✅ (PR #6) · proofread ✅ (legal team)
- ✅ माता-पिता और वरिष्ठ नागरिकों का भरणपोषण तथा कल्याण अधिनियम, 2007: PDF ✅ (2015 text, the original Act) · text ✅ (17 of 32 sections checked against the page images) · site ✅ (PR #6) · proofread ✅ (legal team)
- ✅ संरक्षक और प्रतिपाल्य अधिनियम, 1890: PDF ✅ (2018 text, amended up to 2010) · text ✅ (18 of 55 sections checked against the page images) · site ✅ (PR #6) · proofread ✅ (legal team)
- ✅ विशेष विवाह अधिनियम, 1954: PDF ✅ (2017 text, amended up to 2003; without the 2019 amendment) · text ✅ (15 of 57 sections checked against the page images) · site ✅ (PR #6) · proofread ✅ (legal team)
- ⬜ Family and welfare: हिंदू उत्तराधिकार 1956 (India Code only) · हिंदू दत्तक तथा भरण-पोषण 1956 (India Code only) · POSH 2013 (no Hindi PDF)
- ✅ कर्मचारी प्रतिकर अधिनियम, 1923: PDF ✅ (2018 text, amended up to 2017; the note says the Code on Social Security, 2020 repeals it) · text ✅ (15 of 46 sections checked against the page images; the four Schedules left to the PDF) · site ✅ (PR #7) · proofread ✅ (legal team)
- ⬜ Labour: वेतन संहिता 2019 (India Code only) · औद्योगिक संबंध 2020 · सामाजिक सुरक्षा 2020 · OSH संहिता 2020 (2020 Codes: no Hindi PDF)
- ✅ माध्यस्थम् और सुलह अधिनियम, 1996: PDF ✅ (2016 text, the original 1996 Act; without the 2015, 2019 and 2021 amendments, which the edition note names) · text ✅ (24 of 86 sections checked against the page images; Parts with chapters inside them) · site ✅ (PR #8) · proofread ✅ (legal team)
- ✅ भारतीय भागीदारी अधिनियम, 1932: PDF ✅ (2018 text, amended up to 1983) · text ✅ (28 of 74 sections checked against the page images; अनुसूची 1's fee table as lines) · site ✅ (PR #8) · proofread ✅ (legal team)
- ✅ दिवाला और शोधन अक्षमता संहिता, 2016: PDF ✅ (the original 2016 Code; without the 2017–2021 amendments, which the edition note names) · text ✅ (Foxit PDF, its own glyph table; 23 of 255 sections checked against the page images) · site ✅ (PR #9) · proofread ✅ (legal team)
- ⬜ Commerce: SARFAESI 2002 · माल-विक्रय 1930 (India Code only) · वाणिज्यिक न्यायालय 2015 (no Hindi PDF)
- ✅ साधारण खण्ड अधिनियम, 1897: PDF ✅ (2018 text, amended up to 1996) · text ✅ (19 of 36 sections checked against the page images) · site ✅ (PR #8) · proofread ✅ (legal team)
- ⬜ Courts: अधिवक्ता 1961 · न्यायालय अवमान 1971 (India Code only)
- ⚠️ Court-site copies: कुटुंब न्यायालय 1984 and विधिक सेवा प्राधिकरण 1987 have Hindi PDFs only on court websites (SOURCES.md ‡); use them or wait
- ✅ भारतीय संविदा अधिनियम, 1872: PDF ✅ (2018 text, amended up to 2013) · text ✅ (22 of 192 sections checked against the page images; अध्याय 7 and 11, repealed, shown as notes) · site ✅ (PR #8) · proofread ✅ (legal team)
- ✅ संपत्ति-अंतरण अधिनियम, 1882: PDF ✅ (2018 text, amended up to 2003) · text ✅ (20 of 144 sections checked against the page images; the Schedule left to the PDF) · site ✅ (PR #8) · proofread ✅ (legal team)
- ✅ विनिर्दिष्ट अनुतोष अधिनियम, 1963: PDF ✅ (2017 text, amended up to 1974; without the 2018 amendment) · text ✅ (18 of 42 sections checked against the page images) · site ✅ (PR #8) · proofread ✅ (legal team)
- ✅ परिसीमा अधिनियम, 1963: PDF ✅ (2017 text, amended up to 1999) · text ✅ (17 of 32 sections checked against the page images; the Schedule left to the PDF) · site ✅ (PR #8) · proofread ✅ (legal team)
- ✅ रजिस्ट्रीकरण अधिनियम, 1908: PDF ✅ (2018 text, amended up to 2001) · text ✅ (15 of 95 sections checked against the page images) · site ✅ (PR #8) · proofread ✅ (legal team)
- ⬜ General civil: स्टाम्प 1899 · भारतीय उत्तराधिकार 1925 (both India Code only)
- ✅ पर्यावरण (संरक्षण) अधिनियम, 1986: PDF ✅ (2016 text, amended up to 2010; without the 2023 Jan Vishwas changes) · text ✅ (15 of 27 sections checked against the page images) · site ✅ (PR #8) · proofread ✅ (legal team)
- ✅ खाद्य सुरक्षा और मानक अधिनियम, 2006: PDF ✅ (2015 text, amended up to 2008) · text ✅ (15 of 101 sections checked against the page images) · site ✅ (PR #8) · proofread ✅ (legal team)
- ⚠️ State laws: which state first

**Where to get the official Hindi PDFs:** each pending Act's direct links are in [SOURCES.md](SOURCES.md):
- the Legislative Department's file server (cdnbbsr.s3waas.gov.in), where legislative.gov.in keeps its Hindi texts;
- indiacode.nic.in;
- egazette.gov.in, for Acts from 2019 on.

Use the latest updated copy.

### Findings

- **MV Act edition:** the PDF is the Legislative Department's 2017 Hindi text. Its last amendment footnote cites Act 3 of 2015, so it doesn't include the MV (Amendment) Act, 2019. Every page says so.
- **MV Act Schedules:** धारा 163क cites the दूसरी अनुसूची, but this PDF prints no Schedules.
- **MV Act printed slips:** two are fixed in `extracted/mva/fixes.csv`, because a web page can't show them as printed: the धारा 105 formula and a doubled ि in धारा 213. The others stay as printed; see [TEXT-PIPELINE.md](special/TEXT-PIPELINE.md).
- **MV Act source:** the Legislative Department's copy on its file server is byte for byte ours (md5 `1ebaa096…`), so it is the same 2015-amended edition. India Code (handle 1798) has another Hindi PDF that may be newer, and an English text as on 21 May 2025 with the 2019 amendments; neither downloads from here.
- **Network:** with access set to Full, the Legislative Department's server (cdnbbsr.s3waas.gov.in) downloads; India Code's PDFs time out or reset the connection. Twelve pending Acts are on India Code only: RTI, IT, अनैतिक व्यापार, हिंदू उत्तराधिकार, हिंदू दत्तक, वेतन संहिता, SARFAESI, माल-विक्रय, अधिवक्ता, न्यायालय अवमान, स्टाम्प, भारतीय उत्तराधिकार. They wait until the owner uploads them.
- **Foxit-printed PDFs:** the NI Act's and the IBC's PDFs were printed through Foxit, which renumbers the font's glyphs in each of its subsets. `scripts/glyph_match.py` builds their tables by matching every glyph's outline against the reviewed table's (the NI Act: all but the space and one dotted circle matched exactly).
- **Newer PDFs draw some signs twice:** the DV Act's 2021 PDF (Adobe PDF Library) draws ं and र् both inside the ि glyph and on their own, one over the other (हिंसा, आर्थिक). The pipeline keeps one, and three new checks catch a doubled sign, र्र्, and a halant after a vowel sign.
- **Fonts in the new PDFs:** almost all draw Devanagari in ArialUnicodeMS, as the MV Act does; many add Mangal (in NDPS only a no-break space, a comma and a hyphen), JJ 2015 uses Mangal and Nirmala UI only (its own table, `Mangal-jj.tsv`), and NDPS's KrutiDev010 draws a single space.
- **Old editions (the owner's decision, 2026-10-30):** an Act whose Hindi PDF misses later amendments is published with an edition note naming them, as the MV Act was. SC/ST's PDF is the original 1989 text; POCSO's misses 2019; many others are 2016–2017 editions.
- **Pages drawn in pieces:** the Electricity Act's p. 50 draws 11 lines out of order (a line's last words first). The pipeline puts such a line in order across the page; no other Act has one.
- **Tables:** the site has no table rendering yet. The Electricity Act's one table (धारा 152) is shown as lines through `fixes.csv`. PMLA's Schedule (about 450 offences over 18 pages) is left to the PDF with a link. The Limitation Act's and NDPS's Schedules are tables too: a table reader and renderer would bring all three onto the site.
- **Fixes to Acts already on `main` (PR #6):** the Electricity Act's seven chapter titles had swallowed their first sub-heading ("विद्युत का पारेषण अंतरराज्यिक पारेषण"); a heading line now joins only a line of its own size. And NDPS धारा 31क had lost two paragraphs under its table, whose cell-by-cell bottom border was taken for the footnote rule; the rule is now recognised as the 72–216 pt segment it always is.
- **Hindi texts not found:** the Consumer Protection Act 2019, POSH 2013, the three Labour Codes of 2020 and the Commercial Courts Act have no Hindi PDF in search results; the Hindi texts may not be published yet.

## Word and phrase links (शब्द और पद) inside the text

How it works: [TERMS.md](TERMS.md).

- ✅ PR A: defined terms → their definition (PR #33):
  - 985 definitions in 39 Acts, found in the Acts' definitions sections, terms defined together, one-definition sections (IPC 29 “दस्तावेज”) and offences defined by their title (BNS 303 चोरी);
  - which Act's meaning applies follows each Act's own clause (`content/terms/fallback.csv`), then the General Clauses Act; chapter-, Part- and section-only definitions stay there;
  - very common words skipped (`content/terms/skip.csv`, 61);
  - 9,434 links on 3,933 of 5,710 pages, at most 8 a page; a hover shows the definition, and links land on the clause (`#clause-…`), highlighted;
  - the report (`extracted/terms/report.txt`) and a link check (`scripts/check_term_links.mjs`) run in the checks; with the links masked, no page differs from the base.
- ✅ PR B: citations (PR #34; `src/lib/cites.ts`, `src/lib/links.ts`):
  - "धारा N" in every Act's text → that section, every number of a list or range ("धाराएं 59, 107 और 123");
  - citations of other laws by name (BNS 80 → दहेज प्रतिषेध अधिनियम धारा 2, BNSS 21 → BNS 64–71, CrPC 154 → IPC 354–509), "उक्त संहिता" → the law last named; a bare "धारा N" after another law's name is left unlinked, not guessed;
  - a named law with no section → the Act's home page, once a page; a hover names the Act, section and title;
  - 4,730 links (`extracted/terms/citations.txt`); with the links masked, only 122 special-Act pages differ from the base, each in its right rail (the same reader: lists read in full, other laws' sections left out).
- ✅ PR C1: legal phrases in the criminal codes → the section that sets them out (PR #37; `content/terms/phrases.csv`, [TERMS.md](TERMS.md)):
  - 46 phrases in 81 rows, one row per law: दुष्प्रेरण → BNS 45 / IPC 107, अनुरोध पत्र → BNSS 112 / CrPC 166A, सामान्य आशय → BNS 3(5) / IPC 34, प्रतिपरीक्षा → BSA 142 / IEA 137 …;
  - candidates from the six codes' section titles; every place each would link read, and rows kept to the Acts where it means one thing (उद्घोषणा, कुर्की, डायरी alone left out; "मानव दुर्व्यापार" on the BNS); a `not` column for other senses (BSA 63, 169's स्वीकृति);
  - a phrase comes after the Act's own definition and before the fallback laws (दुष्प्रेरण on the CrPC → IPC 107, not GCA 3(1)); it counts toward the 8 links; a section two phrases lead to is linked once;
  - 568 links on 468 pages of the six codes; with the links masked, no page differs from the base;
  - the report checks every row (target, clause, Acts, an Act that defines the phrase itself).
- ✅ PR C1's follow-up, from a review of #37 (PR #39):
  - `not` pages where a phrase means something else (BNS 61's सामान्य उद्देश्य, BNS 228 / IPC 192's मिथ्या साक्ष्य, BNSS 115, 116 and CrPC 105C, 105D, 105K's अनुरोध पत्र, BSA 77, 88 / IEA 78, 86's प्रमाणित प्रति, IPC 489B's दुर्व्यापार); BNS "दुर्व्यापार" → 143; संगठित अपराध left off the BNS (BNS 112 is another offence);
  - spellings the Acts print, as "|" forms in `phrases.csv`: दुप्रेरण, दुप्रेरक (CrPC), बलवे, बल्वा / बल्वे (IPC, CrPC, IEA); भरणपोषण as the statute spells it;
  - a section a citation already links on the page isn't linked again by a phrase;
  - a phrase's hover, when it has no clause, shows the paragraph that uses it if neither the title nor the first paragraph names it (प्रतिपरीक्षा, पुनःपरीक्षा: BSA 142, IEA 137);
  - BNSS 115 and 116: "धारा 46"/"धारा 45" were OCR slips for 116 and 115 (checked on a crop of the Gazette page; `extracted/bnss/decisions.csv`);
  - the report flags a phrase that `skip.csv` keeps off an Act;
  - 576 phrase links; with the links masked, only `/bnss/115/`, `/bnss/116/` and `/suggest.json` differ from the base.
- ✅ PR C2: the CPC (PR #38, [TERMS.md](TERMS.md)):
  - "आदेश N नियम M" citations → the rule's page, "आदेश N" → the Order's (`src/lib/cites.ts`): in the CPC's sections and rules ("आदेश 21 के नियम 50", a bare "नियम M" on a rule's page, "उस आदेश के नियम" → the Order named last), and in other Acts right after the CPC is named (PA 44, LA 5 and 14, TPA 103); 335 links, 5,061 citations in all;
  - 35 CPC phrase rows (अस्थायी व्यादेश → आदेश 39 नियम 1, लिखित कथन → आदेश 8 नियम 1, वाद-मित्र → आदेश 32 नियम 1, पुनर्विलोकन → धारा 114, प्रारम्भिक डिक्री → धारा 2(2) …), about 350 links; a target or a `not` page can be an Order or a rule (`cpc order-39/rule-1`), and a rule's page never links its own Order;
  - the suggestions show a CPC phrase with its rule ("अस्थायी व्यादेश · पद · सीपीसी आदेश 39 नियम 1");
  - `scripts/phrase_candidates.mjs` lists candidates from an Act's titles (read only).
- ✅ PR C3: the special Acts' phrases (PR #42, [TERMS.md](TERMS.md)):
  - 284 rows, 267 phrases on 31 of the 33 Acts, 954 more phrase links (2,415 in all); each proposed by reading every place it would link, then checked by a second reader told to refute it (30 dropped, 11 changed);
  - an Act's own concepts → the section that sets them out: दिवाला वृत्तिक → IBC 3(19), लेनदारों की समिति → IBC 21, दावा अधिकरण → MV Act 165(1), धन-शोधन का अपराध → PMLA 3, बंधक → TPA 58(क), विशेष न्यायालय → each Act's own (IBC 236, EA 153, FSSA 74, NDPS 36);
  - the criminal codes' phrases where a special Act uses them: दुष्प्रेरण → IPC 107 (POCSO's own → POCSO 16), लोक सेवक → IPC 21, घोर उपहति → IPC 320, संज्ञेय → CrPC 2(ग), संक्षिप्त विचारण → CrPC 260;
  - no page of the seven codes changes; with the links masked, no page differs from the base but `/suggest.json`; 182 term links on the special Acts' pages gave way, mostly to a longer phrase or a better target;
  - suggestions: a special Act's phrase is a row of its own, named by its Act, never a code's pair.
- ✅ PR C1b: more phrases in the criminal codes (PR #44, [TERMS.md](TERMS.md)): 87 rows, 54 phrases, 9 rows widened; 630 more phrase links (3,045 in all):
  - offences → the section that defines them, not the punishment: उद्दापन → BNS 308(1) / IPC 383, रिष्टि → BNS 324(1), स्वेच्छया घोर उपहति → BNS 117(1) / IPC 322, चुराई हुई संपत्ति → IPC 410, लोक न्यूसेंस → BNS 270 / IPC 268 …;
  - offices and procedure: अपर सेशन न्यायाधीश → BNSS 8(3) / CrPC 9(3), उद्घोषित अपराधी → BNSS 84(4) / CrPC 82(4), वारंट के बिना गिरफ्तारी → BNSS 35 / CrPC 41, लघुकरण → BNSS 474 / CrPC 433; मृत्युकालिक कथन → BSA 26(क) / IEA 32(1);
  - each row written after reading every place and checked by a second reader told to refute it (9 changed, 1 dropped); with the links masked, only `/suggest.json` differs from C3's build.
- ⬜ The legal team's spot-check of the term targets and phrases.
- ✅ Suggestions as you type, from the same term index, Act names and section titles (PR #35; see Site-wide).

## Site-wide

- ✅ Open-source licence (2026-12-17): MIT for the code (`LICENSE`); the Acts' text is government work (Copyright Act s.52(1)(q)); our change lines, pairings, glossary and descriptions under CC BY 4.0 (README, "Licence"). ⬜ The user: the repo's About box (it says "Indian Penal Code"; a session can't write repo settings). ⬜ The user: the Claude for Open Source application (claude.com/contact-sales/claude-for-oss), with the answers drafted in this session.
- ✅ Outreach: one list of 21,702 Jaipur advocates and firms with their published phone numbers, 21,512 with a mobile of their own (moved on 2026-12-16 to the private `manzill-surolia/Whatsapp` repo, `outreach/`, when this repo went public; built there by `outreach/build.py` from `outreach/raw/` and `outreach/sources/`: firm sites, MeraJaipur pages 1–56, FreeLaw, jaipuradvocates.com and the High Court Bar Association's Members Directory; not on the site; the user's asks, 2026-12-13, to share the site with them, "at least 1000", "merge in one"). MeraJaipur pages 57–80, read afterwards, gave 157 more in a file of their own (`outreach/jaipur-advocates-more.csv`). Not collected: jaipur.idbf.in (it turns scripts away).
- ✅ The name "Advocate" in place of "नई–पुरानी धारा" (PR N, #66, merged and checked live 2026-12-12; the user's ask, 2026-12-12: Google's AI Overview didn't find the site by "advocate manzill.com"): `SITE_NAME`, every title and `og:site_name`, the topbar's brand, `WebSite` JSON-LD on `/` with `alternateName` (`SITE_ALT_NAMES`: advocate.manzill.com, Advocate Manzill, नई–पुरानी धारा); `/connector/`, `/privacy/`, `/about/`, the MCP connector's title and instructions, the AI सहायक's rules and info page, the pamphlets (rebuilt), README and CLAUDE.md. The Claude directory listing keeps its name.
- ✅ An acts strip in the header's right side, over the AI सहायक's pane, desktop only (from 1281 px; PR N, #66, checked live; `src/components/ActStrip.astro`): all 40 Acts by short name in the switcher's order, ‹ › buttons that grey out at the ends, a vertical wheel scrolling it sideways, the page's Act highlighted and in view; the search box no further off centre than before (a long Act name on the left still moves it, as before).
- ✅ The acts strip moves by itself (PR O, #68, merged and checked live 2026-12-12): one chip every 3 s, back to the start at the end; still under the pointer, with focus, after a scroll, in a hidden tab and under `prefers-reduced-motion`; a ⏸/▶ button (WCAG 2.2.2).
- ✅ All 40 Acts in the left rail on every page (PR O, #68, checked live, `src/components/ActsNav.astro`; the user's ask, 2026-12-12: "so users know how rich the site is"): by group (new, old, unchanged, the special Acts' categories), each with its size, the current Act marked; a filter by any name; the same list in the phone ☰ drawer; the rail 10% narrower (394 px; the user's ask).
- ✅ The front page's title "Advocate Manzill | हिंदी में सभी धाराएं" (PR O, `HOME_TITLE` in `site.mjs`; the user's ask, 2026-12-12).
- ✅ The Act's chapters and sections in the middle pane (PR O, `src/components/ActBar.astro`): a bar at the top of every page of an Act, its search box and an "अध्याय और धाराएं ▾" dropdown (the old left rail's groups, loaded lazily, the current section marked).
- ✅ A two-line description of each of the 40 Acts (PR O, `about_hi`): under each Act's title, in its meta description, `/acts/`'s cards and the connector's `list_acts` (not as tooltips in the rail: 20 KB on each of 6,000 pages); written from the Acts' own text, checked by a refuting reviewer (21 corrected).
- ✅ The two search boxes under the topbar slimmed to the topbar's own look (PR P, #70, merged and checked live 2026-12-12; the user's ask, 2026-12-12: "should give vibe of Google search"): the left rail's filter and the Act's bar 34–36 px, sunken, with a search icon; the Act names in the left rail dark and bold ("they look faded").
- ✅ The Act switcher moved from the header to the middle pane (PR Q, #72, merged and checked live 2026-12-12; the user's ask, 2026-12-12): a line of its own above the Act's bar on every page of an Act; on its home page the title's ▾ does it.
- ✅ The left rail's and the Act bar's search boxes read Hindi typed in Roman letters and English, as the topbar's box does (PR Q, #72, checked live; the Act bar's box removed in PR R, the left rail's kept; `src/scripts/filter-hinglish.ts`, `Suggester.readings`): "bhar" → भार…, "dahej" and "dowry" → दहेज प्रतिषेध अधिनियम, "sakshya" → both Evidence Acts; the reading shown ("खोजा: …"); in the Act bar a Roman word turns Hindi as it ends; fillers and धारा dropped, "धारा 3", "section 498a", "376ab", "धारा ३०२" exact, "order 39 rule 2a", "O.39 R.2A" → that rule, दण्ड = दंड, "तलाक" → विवाह-विच्छेद, "naya kanoon", "old" → the new or old codes (four review rounds, each finding fixed).
- ✅ Dark theme by default (PR Q, #72, checked live; the user's ask, 2026-12-12); a reader's choice of light is kept.
- ✅ The middle pane's search box removed (PR R, #74, merged and checked live 2026-12-12; the user's ask, 2026-12-12, after "dahej" on `/cpc/1/` left only grey lines: "Should we get rid of middle pane search as top header is aldry doing search within act"): the topbar's box is the one search, the page's Act's sections before other Acts' for words as for numbers, a definition's or an Act's row keeping its place ("dahej" on `/bsa/118/` → the definition, then BSA 118; "chori" on the Electricity Act → EA 135, 136), and "order 39 rule 1" read after the box writes रूल (ओ, आर्डर … an Order only with a rule after them); the reordering is the topbar box's alone (`ownFirst`), the AI सहायक's panel reads the list as before; the bar keeps the "अध्याय और धाराएं ▾" dropdown. The left rail's filter keeps its Hinglish reading.
- ✅ An Act's home page shows its two-line description (`about_hi`) alone under the title; the second line ("… की हर धारा का हिंदी पाठ …") is now only in the meta description (PR R, #74, checked live; the user's ask, 2026-12-12: "why additional description for each, get rid of it").
- ✅ PR T, the phone and the home page (PR #81, merged 2026-12-16; the user's asks, 2026-12-16: most visitors on phones, a WhatsApp message to advocates coming):
  - ✅ the red header of news.manzill.com (#b71c1c, a gold line under it), in both themes; the body dark by default as before; the desktop search box white on it, the phone's "खोजें" a search icon;
  - ✅ PR Z (#91, merged and live 2026-12-17, the live UAT group 8 68 of 68; the user's ask on PR Y's live site: "in mobile … remove blue corners in voice, and elsewhere down such as around bnss … merge with theme"; desktop as it is, "no further work"): up to 980 px every accent (indigo) border and fill gives way to the theme's greys, dark or light: the AI सहायक's बोलें, सुनें, "did you mean" buttons, अ/A, its dot, badge and the reader's question bubble; the mics; the बड़े बदलाव tabs and rows; the Act homes' and stats' primary buttons (the theme's text colour, inverted, so पूछें and "धारा 1 से पढ़ें" still read as the one to press); the ☰ drawer's and the dropdown's current row, the switcher's current Act, the section-number pills, the selected suggestion, a highlighted clause, the boxes while typing; a selected tab and a pressed अ/A keep a grey ring of 3:1 or more; focus-visible rings keep the accent; links stay blue; a review (workflow `wf_57d9ae99-eb1`, 15 confirmed: the first commit had missed most of these, and its grey पूछें looked disabled on the light page), all fixed; a second review (`wf_d0cb1ef6-4db`, 6 confirmed: a special Act's highlighted footnote, the cited-section chips that had lost their link blue, the switcher's current Act and the selected suggestion without a ring, a check reading the box before its transition, a dead rule), all fixed; a third review (`wf_1f8cafcd-195`, 3 confirmed, all in the checks: the footnote read could pass with no highlight, the two new rings went untested, the link blue accepted either theme's), all fixed; UAT group 8 68 checks (each phone check in both themes, on `/`, `/bnss/`, `/bns/103/` with its drawer, dropdown and switcher open, `/mva/10/#fn-1` and `/ndps/3/`, a missing element failing; the rings, the footnote's grey and the link's blue asserted exactly), 68 of 68 locally;
  - ✅ PR Y (#89, merged and live 2026-12-17, the live UAT group 8 56 of 56, "did you mean" checked live on `/bns/24/` with the user's garbled question; the user's asks on PR X's live site): a plain header, as on manzill.com ("I don't like the header's scroll dance"): it scrolls away with the page and stays away, the rails stick at the screen's top, `bar.ts` gone (PRs V–X's header moving away and back, its rail tracking and review fixes, all replaced); `--head-bottom` (ui.ts) for what opens under the header on a phone; "क्या आप यह पूछना चाहते थे?" under an AI answer that cites no section ("AI should suggest the closest suggestion based on the opened page, or similar queries"): the everyday situations' questions closest to what was asked, then the page's own ("बीएनएस धारा 24 आसान भाषा में समझाएं।"), then common ones, a tap asking it (`didYouMean`, ask-suggest.ts; `meantBlock`, assistant.ts); the copper a step darker at the user's word (#cd8a5e, the logo's gradient #e3a47a → #a4653d), and the header's and the panes' lines' alone (the header's search mic copper too; the बड़े बदलाव tabs, the AI mic and सुनें, the "did you mean" buttons and the phone's in-page mic in the theme's accent, dark or light: the user's word); a review (a workflow, 6 confirmed, all fixed: the page's questions by the section's name, not "इसमें …", which after a conversation points at the earlier topic; none under an error reply; never the question itself, whatever its last mark; the header's list closes when its box scrolls away at 601–980 px; the AI card's height under the header; two stale comments); UAT group 8 56 checks;
  - ✅ PR X (#88, merged and live 2026-12-17, the live UAT group 8 58 of 58), the review of PR W (a workflow, a finder and a refuting verifier per area; 13 confirmed), fixed: the rails move the header by the reader's own wheel, not their scroll position (the bar had flickered and stayed shown on the 8 Acts whose entry sits at the list's end: a rail grown by the bar's hiding is pulled back by the browser; and the AI pane's own scroll to an answer hid it); at the page's top the list's scroll moves the page up with the bar (no empty band); the Act strip's focus ring inside its chip again (the scrolling list had clipped it); the mic's and सुनें's focus ring the site's own colour on the light page; listening on a phone of 420 px or less, the mic says "रोकें" alone (the row had overflowed); the mic named by its visible words (WCAG 2.5.3), सुनें without aria-pressed (its words change); spoken "धारा N" opens the page's own Act's section only (on `/` the list), "article", "नियम", "आदेश" no reference words, "आईईए" a code; UAT group 8 58 checks;
  - ✅ PR W (#87, merged and live 2026-12-17, the live UAT group 8 49 of 49; the user's asks after PR V went live): the copper as in the logo image the user sent, sampled from it (#e8ac8c, #b88870 on warm black #0b0705), only for lettering, icons and thin lines, no filled copper pills ("copper color didn't come up well"); the logo with the image's gradient; the header moves away when the left list (or the right pane) scrolls too ("in left scroll, header sticks still"); the AI सहायक's mic a labelled "बोलें" button in the row under the box (red "सुन रहा है… रोकें" while it listens), "सुनें" a button with a speaker icon, both copper on warm black, and the box's placeholder naming the mic ("the mic / speaker doesn't stand out, it is the core feature"); the review of PR V's second commit (a workflow, a finder and a refuting verifier per area; 12 confirmed, 1 refuted), all fixed: spoken search opens a page only for a section word or a code's name beside the top row's own number, or the top row's exact title (not "5 साल की सजा", "चेक बाउंस 138", "धारा 498 ए", "पति"), and a cancel clears its status; a header button clicked and then keys scrolling no longer pins the header, which stays while its mic listens; the pause line's पूछें opens no keyboard on a phone, no line while the question is being written in Hindi, the line scrolled into sight; two UAT checks that could not fail now can; UAT group 8 (49 checks);
  - ✅ PR V (#86, merged and live 2026-12-17, the live UAT 197 of 207: the 10 misses live AI answers come back empty while the review's agents asked the Worker too, likely its 6-a-minute limit; the user's asks after PR U went live): the header black with the name, an emblem (scales of justice in a laurel, `Logo.astro`, drawn after the image the user sent) and a thin line in copper, in both themes ("white header doesn't look good"); a thin copper line between the three panes; the header moves away on a scroll down and comes back on a scroll up (`src/scripts/bar.ts`; "when I scroll down, it sticks"); on a phone's `/` the topbar's own search box is moved into the page, typed in place, its list under it ("another search box opens above"); the बड़े बदलाव before मुख्य कानून on phones too; spoken search opens the top row as Enter does; in the AI सहायक a pause in speech asks "और कुछ जोड़ना है?" (आगे बोलें / पूछें); a review round (8 findings, all fixed: spoken search opens a page only on a clear match, a short reference or a row's own title, never a sentence; the phone box's focus ring; the phone mic red while listening; the phone list under the header; a tapped header button no longer pins it; no pause line while an answer is coming; the focus kept in the panel; the header mic's contrast); UAT group 8 (31 checks); the local UAT 185 of 185;
  - ✅ PR U (#83, merged and checked live 2026-12-16; the user's asks after PR T went live): the header white with black text and a black line under it, "as advocates wear white and black" (the red didn't look good); the बड़े बदलाव tabs and rows black and white too (inverted in the dark theme); the front page `/` a page of its own (`src/pages/index.astro`), not the BNSS's home ("why this section is there"): the landing's title (the page's h1), its box and AI सहायक on phones, the बड़े बदलाव, then "मुख्य कानून" and the counts, in one order at every width; the BNSS's home is `/bnss/` (its own canonical, in the sitemap; every link to the BNSS's home, `overviewPath`, goes there; `LANDING_ACT` gone); a review round (7 findings, all fixed: BNSS links to a page that hid it, the strip's focus ring on its black chip, no h1, keyboard order, the description);
  - ✅ PR U, the live UAT's AI-answer misses (`ask/src/topics.ts`, `retrieve.ts`): a topic can keep its top-up search to its Act (`act`) and leave out named special cases (`skip`): a stolen phone → BNS 303 first, not 305; theft from a house, shop or vehicle a topic of its own (305 first); bail searches the BNSS only (no JJ 12); child custody the GWA, with HMA 26 (no JJ 2, CPC O.1 r.10A); from the reviews: a theft topic's places whole words (not कार्रवाई, कारण, gharelu, shopping, दुकानदार), its score capped (`cap`) so bail sections stay, only the first topic's `skip`; three small topics, kept to words that can mean nothing else: a household servant's theft → BNS 306 (नौकर, कामवाली, maid), a child's bail → JJ 12 ("juvenile", "किशोर न्याय बोर्ड", "नाबालिग बेटे", "minor son"), a remand → BNSS 187; child custody never reads police custody (`Topic.unless`); four review rounds; ⬜ what they left (ages, how long custody lasts, employees) is in HANDOVER's backlog; the FIR miss was the check's wording (asked again live: "सबसे पहले …");
  - ✅ the phone pages checked at 360–412 px (`/`, a section, the open search box): no overflow;
  - ✅ a mic in the topbar box, the phone home's big box and the AI सहायक (`src/scripts/voice.ts`, Hindi speech recognition; hidden where the browser has none; the browser asks for the microphone itself, once);
  - ✅ "नए आपराधिक कानूनों के बड़े बदलाव": ten changes each of the BNSS, BNS and BSA in three tabs (`content/mapping/highlights.csv`, `Highlights.astro`), only those three Acts (the user's word); on `/` in the desktop middle pane (right under the title since PR U), and on phones after the search box and the AI सहायक, before "मुख्य कानून" since PR V (the user's word, 2026-12-17; the grid kept);
  - ✅ the Gemini notice before the first AI question removed (the user's word); `/privacy/`, ASSISTANT.md and the UAT say so;
  - ✅ a review round (a reviewer, every headline read against its change line and the section's text): 3 mic bugs (a late result refilled a sent question; Escape didn't stop the topbar's mic; a tap-stop lost the final words), the tab panels' 10 px shift, the open phone box's contrast, a fixed button name with `aria-pressed`, a refused mic now said in the box, stale lines on `/privacy/` (its date, the summary's mic) and in ASSISTANT.md and TRANSLITERATE.md, all fixed; four headlines corrected: BNSS 176 (from the date the state notifies), 479 (undertrials, on a bond), BNS 103 (a group of five or more on grounds of caste, community …), and BNS 106 replaced by 112;
  - ✅ a second review round (of that fix commit): a refused mic now said in a note at the foot of the screen (the box and its placeholder kept), per-error words (no permission, no mic, no network, nothing heard, not offered by the browser); a second tap while stopping listens again; words typed after a stop are not overwritten by a late result; speech no longer dropped while an answer is coming; the phone home's mic keeps focus on the topbar's mic (no keyboard popping up); each tested with the fake recognizer;
  - ✅ a third review round (of that commit): a picked AI suggestion no longer overwritten by a late spoken result; the note in the page from the start, only visually hidden, so a screen reader reads each message; no note after the reader's own stop; tested (`fix.cjs` 14 of 14);
  - ✅ GitHub Actions was blocked on the account (the included 3,000 minutes a month used up, the Actions budget $0); this repo used about 1,340 of them in December (the checks about 1,180, the deploys about 160), the News repo about 1,300 (its hourly fetch and a Pages build on each commit), and its runs are blocked too: the user made this repo and News public (free minutes); the outreach list moved to the private `manzill-surolia/Whatsapp` repo and every branch's history here rewritten without it (17 commits from the first outreach commit on; the other branches untouched); the repo's visibility since then the owner's call (private on 2026-12-17, public again the same day for the minutes); while it is public, PRs #79–#81's old commits can be opened by their SHA, a known trade-off; a GitHub Support purge stays the owner's option; sessions don't prompt about either (the user's word, 2026-12-17);
  - 🔄 BNS 106(2) (hit-and-run, ten years) was left out of the notification that brought the BNS into force on 1 July 2024 (S.O. 850(E)): since PR AA a caution note on `/bns/106/` and its change line say so; ⬜ the legal team's sign-off on the rewritten `bns,106` and `bnss,187` lines (their chip reads "टीम की जांच बाकी") and a Gazette check that it is still not notified;
  - ✅ live (2026-12-16): the Pages deploy green, the live UAT 172 of 176 (the 4 misses are AI answers, the Worker unchanged: JJ 12 beside the bail sections, BNS 305 for a stolen phone, JJ 2 and CPC O.1 r.10A beside the custody sections, a "no first step" wording rule); ✅ those AI-answer misses fixed in PR U (#83): live UAT 175 of 176 (2026-12-16; a stolen phone → BNS 303 first, bail → the BNSS only, custody → GWA and HMA 26; the one miss the "no first step" wording rule again, BNSS 173 and 175 cited: ⬜ look at that rule in `scripts/uat/uat.cjs`, it fails on answers whose steps are clear);
  - ⬜ the legal team's look at the 30 headlines;
  - ⬜ the user: Search Console's device report (Performance → Devices), to see the phone share and the phone pages readers land on;
  - ⬜ ideas for the WhatsApp rollout, for the user to pick: an old→new section finder on the phone home ("IPC 302" → BNS 103), "WhatsApp पर भेजें" on section pages, a bottom bar on phones, install as an app, `?utm_source=whatsapp` on the message's link.
- ✅ PR AA, phones without a header and the gap hunt before the WhatsApp launch (merged as #94 and checked live, 2026-12-17; the user's asks; [GAPS.md](GAPS.md)):
  - ✅ phones (≤ 980 px): no header; a 🔍 and an AI button at the right of each page's first line (`PageTools.astro`); the way home, every Act, परिचय, गोपनीयता, AI कनेक्टर, संपर्क and the theme at the page's foot (`PageFoot.astro`); Back closes a drawer, the search or the dropdown before it leaves (`back.ts`); the AI drawer's × and a strip of the page beside it;
  - ✅ `/acts/` lists all 40 Acts ("सभी कानून", the codes then the special Acts at `#special`); the front page's links fixed;
  - ✅ the search box: अ/A inside, the mic outside (desktop and phone);
  - ✅ the gap hunt (8 finders, 8 refuting verifiers, workflow `wf_2ada1d6d-38e`): 72 findings confirmed (16 blockers); fixed: search (what was typed, famous numbers, lettered sections, sub-sections, FIR, glossary rows, phrase pairs, chips, highlights, Enter), the AI सहायक's three wrong answers and its rendering, India Code's dead links, BNS 106(2) and IPC 376 notes, 25 OCR slips, BNSS 187's line, 404 redirects, the counter, the dropped-section card, the share image and manifest, previews, contrast, the danda, the connector's address, the slow-phone box and the jumping home page;
  - ✅ `docs/GAPS.md`: every known gap and caveat in one place; UAT group 9, the phone sweep, run on every PR that touches a page;
  - ✅ the PR's own review (4 reviewers, 4 refuting verifiers): 28 confirmed findings in the fixes, all fixed before the merge; live: the deploys green, the UAT 230 of 231 and the answers 16 of 22 (GAPS.md, "Live after the merge"); a follow-up PR for the one race;
  - ⬜ open (GAPS.md, "Still open"): the legal team's look at BNSS 482 / CrPC 438 (the 2005 amendment), the new notes and lines, the AI's new rules and topics; the BNSS First Schedule's 106(2) row; polish (the meta row's size, Act homes' length on phones, CPC tables, fonts, sub-section links);
  - ⬜ the user's 2-minute check on a real phone (GAPS.md): the mic, the AI's बोलें, the WhatsApp preview, an iPhone.
- ✅ PR AB, the phone's top row and the logo (merged as #97 and checked live 2026-12-18, the live UAT groups 8 and 9 99 of 99; the user's asks):
  - ✅ phones: a row at the top of every page, ☰ (the list of all 40 Acts as a drawer, with its ×; `/acts/` on pages with no rail) and the Advocate logo (home) at the left, 🔍 and AI at the right; on `/` only ☰ and the logo (the box and the AI सहायक are right below);
  - ✅ phones: the title's ▾ on an Act's pages opens that Act's chapters and sections (☰ has the Acts); the separate "अध्याय और धाराएं ▾" button goes there; desktop kept both (until PR AE);
  - ✅ the logo: the advocate's bands in a ring, after the user's image, traced as a vector with no background, in the theme's colour (`Logo.astro`); the share image and the app icons drawn from it (`scripts/make_icons.mjs`); the favicon kept (the Claude directory listing's);
  - ✅ desktop: the left list of every Act scrolls with the page, with no scroll of its own (the user: "it would stop header dance"); the special Acts' categories folded there (the page's own open), so the list is no longer than a section page;
  - ✅ a review round (2 reviewers, 2 refuting verifiers): 9 findings confirmed, all fixed (the empty page ends, the drawer's head and focus, a real button for the title's ▾ on phones, Escape);
  - ✅ UAT groups 8 and 9 check each of these.
- ⬜ The legal team's look at the 40 descriptions.
- ✅ The phone front page (`/`, up to 980 px) shortened (PR N, #66, checked live): the search box, the AI सहायक, "मुख्य कानून" (15 Acts, `MAJOR_ACTS` in `site.mjs`, the codes linked at `/<id>/`, and "सभी 33 विशेष अधिनियम →") and the counts; the BNSS home's hero, counts and chapter cards hidden there (`.home--front`; still in the HTML, at `/bnss/` and in the ☰ drawer). 2.2 screens tall on a Galaxy S8, from about 40.
- ⬜ The user: Search Console → request indexing of `/` and resubmit the sitemap, so Google picks up the new name; then check `site:advocate.manzill.com`.
- ✅ The legal team's review (2026-12-07, PR #27): every section, rule, form and Schedule page of the seven Acts is "सत्यापित"; the change chip reads "बदलाव का सार जांचा गया"; `/about/`, `/connector/`, the MCP connector's instructions and answers say the team proofread the text and reviewed the change lines and pairings.
- ✅ The Claude directory listing's description: the new wording (40 Acts, proofread by the legal team) saved by the user on 2026-12-18 with the logo ([MCP.md](MCP.md)).
- ✅ advocate1 (विशेष अधिनियम, 33 special Acts) merged into this site (2026-12-09): pretty-printed HTML (PR #28), the import (PR #29), the special Acts' pages (PR #30: matched to advocate1's own build by the visible text of all 2,528 pages and by screenshots, desktop, phone and dark), the switcher, `/acts/` and `/about/#special` (PR #31). advocate1.manzill.com redirects every page to the same page here (advocate1 PR #13).
- 🔄 The user: Search Console's change of address from advocate1.manzill.com to advocate.manzill.com ✅ (validated and confirmed 2026-12-18; "This site is currently moving"); ⬜ Removals for its prefix (Google still lists its addresses, 2026-12-18); keep advocate1's redirects and DNS until Google drops them; then archive advocate1 (HANDOVER, "For the user", 13–14).
- ✅ PR AC (#99, merged and checked live 2026-12-18, the live phone sweep 24 of 24; the user's asks on Google's results and the phone home): "हिंदी या अंग्रेज़ी में" for "हिंदी, रोमन या अंग्रेज़ी में" (the home's line, the search box's label; अ/A's name "अंग्रेज़ी अक्षरों में लिखे शब्द …"); the site's chrome `data-nosnippet`, so Google's snippet comes from the page's own text ([GAPS.md](GAPS.md)).
- ✅ PR AD (#105, merged and checked live 2026-12-18, the live phone sweep 24 of 24; the user's Google screenshot): Google's AI Overview called the site "Advocatemanzill.com": the topbar's "Advocate" and "manzill.com" links had no space between them in the page's text; now they do (`Shell.astro`, nothing changes on screen). robots.txt and every page are open to Google and the major AI crawlers (checked live). ⬜ The user: Search Console → URL inspection → `/` → Request indexing ([GAPS.md](GAPS.md)).
- ✅ PR AE, the title's ▾ on desktop (merged as #108 and checked live 2026-12-18: the Pages deploy green, the live UAT groups 8 and 9 109 of 109, live screenshots of `/ipc/5/` and `/crpc/1/` sent; the user's ask, 2026-12-18, with `/ipc/5/` and `/crpc/1/` screenshots: "when I am on a specific Act, the drop down should show that Act's sections"; PR AB had done it on phones only): on every Act page, at every width, the ▾ of the Act's title opens that Act's chapters and sections (`ActSwitcher.astro` a real button, server-rendered; `nav.ts` no longer phone-only); the list of 40 Acts gone from the title (the left rail, the header strip and ☰ have them; about 50 MB off the built site) and the second button "अध्याय और धाराएं ▾" gone; UAT group 9's desktop check flipped (5 pages, Escape and focus); local UAT groups 8 and 9 109 of 109.
- 🔄 PR AF, the AI सहायक (the user's asks, 2026-12-19, with desktop and phone screenshots of `/`; [ASSISTANT.md](ASSISTANT.md), "The panel"):
  - ✅ its answers in the front page's lede's colour, font and size (`--text-soft`, 14.5 px, line-height 1.6, the `.landing-lede`'s), desktop and phone, both themes; their links grey too and underlined (the user's choice); an error reply as before;
  - ✅ ready questions under the empty box, before any tap (the user's choice): the page's own and common ones, written into each page at build time (`src/lib/ask-ready.ts`, the box's own starters; a test checks they match); the follow-ups after an answer; a tap fills the box to send or change, nothing is sent; an empty box opens no list; the phone home's reserved card height re-measured;
  - ✅ checks: build, `check:html`, both gates, the suggestion, Worker, connector and link tests; with the new block masked no page differs from the base; UAT group 3 92 of 92 locally (the ready questions, the answer's look against the lede in four layouts);
  - ✅ the review round (a reviewer refuting its own findings): 2 confirmed in the phone home's reserved room (it never applied at first paint; blank bands after a tap), 1 minor ("FIR" written in Hindi once the word list loads), all fixed ([GAPS.md](GAPS.md)); the local UAT groups 3, 8 and 9 201 of 201, the whole UAT's other groups clean, group 4's misses the Worker's rate limit;
  - ⬜ the merge and the live checks (HANDOVER).
- 🔄 advocate1.manzill.com → advocate.manzill.com by real 301s (PR AG, in the same PR; the user's ask, 2026-12-19, with Google's AI Overview still naming advocate1; [GOING-LIVE.md](GOING-LIVE.md), "advocate1's 301"): ✅ the Cloudflare Pages project `advocate1-redirect` serving `redirects/advocate1/_redirects` (every address 301 to its page here; `/` → `/acts/`, `/about/` → `/about/#special`), deployed and checked on advocate1-redirect.pages.dev, every one of advocate1's 2,530 sitemap addresses with its page here; `advocate1.manzill.com` attached, pending; the GoDaddy CNAME `advocate1` → `advocate1-redirect.pages.dev` not planned (the user, 2026-12-19: "I wouldn't do GoDaddy", keep the project): advocate1 keeps its instant meta-refresh redirects, which Google treats as permanent, with the change of address.
- ✅ README.md rewritten for the public (2026-12-18; the user's ask before making the repo public: "fix readme", "it should explain the repo clearly"): what the site is, what's on it, how the text is made, the repo's folders, build and run, the data format, licence and disclaimer; no dates, PR numbers or links to the work logs. ⬜ The rest of the repo (code comments with "the user's ask", these work logs) left as they are, at the user's word.
- ✅ The MCP connector serves the special Acts too (PR #45, deployed 2026-12-10; the smoke test passes against the live URL; Pages green, `/connector/` live):
  - their 2,495 sections and 41 Schedules, each with its edition note;
  - the Acts' names and nicknames as references ("NDPS 37", "NI Act 138", "UAPA पहली अनुसूची");
  - `list_acts` by category; `/connector/` and [MCP.md](MCP.md) updated.
  - Cloudflare dropped the 3 MB compressed limit on 2026-09-04 (now 64 MiB uncompressed, 1 s startup), so the data stays in the bundle.
- ✅ Every page pretty-printed line by line and valid, as advocate1's (PR #28): `formatHtml` in `astro.config.mjs` (`src/lib/format-html.mjs`), JS unminified, `npm run check:html` (html-validate) in the checks and the deploy. A base build formatted the same way (`scripts/format_dist.mjs`) differs from it in no page; 30 screenshots (15 pages, desktop and phone) are pixel-identical. The validator's findings fixed: the topbar button's `type`, the counterpart card's duplicate landmark name, the forms' blanks (`role="img"`), two inline margins (`.group--first`).
- ✅ Session handover: [CLAUDE.md](../CLAUDE.md), loaded at the start of every session, and [HANDOVER.md](HANDOVER.md), the live state. Every session ends with a summary for the user in three parts: done, pending on the session's side, pending for the user (PR #43). Since 2026-12-12, HANDOVER.md's "Next" is the one backlog of everything open, in order (for a session, waiting on a PDF or a decision, for the user, for the legal team, every session's checks): the user's ask, an accumulator to take over from.
- ✅ This checklist is in every session's context: CLAUDE.md imports it (`@docs/STATUS.md`), and every plan ends with a full copy of it (PR #6).
- ✅ Rules for adding an Act (PR #9): [ADDING-AN-ACT.md](ADDING-AN-ACT.md), linked from CLAUDE.md. It covers the stages (text, pairing, change lines), the records never to touch, consistency with the BNSS/BNS work, and the sample and sanity checks before every PR.
- ✅ ADDING-AN-ACT has a part on an Act with no pair (no pairing or change-line stages, the card, the switcher group) and one on checking one copy against another (PR #16), and one on a schedule of rules (PR #17).
- ✅ ADDING-AN-ACT: forms grouped in Appendices, pages printed sideways, tables from ruling lines (PR #18).
- 🔄 Hindi typed in Roman letters, a feature of its own (PR I, #59, merged and checked live 2026-12-11; `src/transliterate/`, [TRANSLITERATE.md](TRANSLITERATE.md); the user's ask after "mera bhai ne mujh per jan leva hamla kiya" became "मुज पेर जंलेवा हंला", 2026-12-11):
  - ✅ both boxes (the topbar search and the AI सहायक): the site's own lists first (complaint → शिकायत, thane → थाने, beta → बेटा, ipc → आईपीसी), nothing sent; then Google's engine (`inputtools.google.com`, unofficial, no key) with up to four earlier words as context ("mujh per" → मुझ पर), its second look at the last two words; then the site's own converter, after 1.2 s or on any error, so a word never stays Roman;
  - ✅ the converter fixed (`src/lib/roman.ts`: हमला, मार, चाकू, गांव, संहिता, बच्चे) and attack and everyday words added (`hindi-words.txt`: जानलेवा, चाकू, लाठी, गोली …);
  - ✅ "did you mean" chips under the box ("पर की जगह: पैर · per"); Backspace brings the Roman word back; the question is settled before it is sent;
  - ✅ a yardstick in the checks: 62 everyday sentences, Google's answers saved: the engine 99.6% of words (60/62 sentences exact), Google alone 95.6%, the converter alone 93.2%, the old converter 84.5% (18 of the first 60);
  - ✅ PR J (#60, merged 2026-12-11): a sentence typed in English stays as typed (`english.ts`: about 180 English words never Hinglish; the box puts an English sentence back as typed; `english.tsv`, 22 sentences kept exactly in the checks; the nouns Hinglish borrows, father, mother, daughter …, still Hindi: "mere father ne" → "मेरे पिता ने"); marks end words ("likhi,"), but not inside "www.google.com", "3:30" or "Rs. 5000"; a pasted sentence written word by word from where it went in; the suggestions read an English sentence by the words the index knows in English; the yardstick now 64 sentences, 99.6% of words (62/64 exact);
  - ✅ PR K (#61, merged 2026-12-12, `e72872a`), a third review (of PR J's second fix commit, a reviewer and a refuting verifier): "He will kill me" kept as typed again ("will" an auxiliary as well as a weak word); a sentence with a Hinglish word (hai, ne, ko, kya, nahi, mera …, `HINGLISH` in `english.ts`) never put back as English, so "… hai and … what to do" stays Hindi; "etc..." and chained ellipses ("karu...koi…") end a word without converting an abbreviation; `english.tsv` 24 sentences; a labelled set of English and Hinglish sentences from the reviews in the engine's tests;
    - ✅ a fourth review (of PR K's own diff): "will" alone weak again ("Papa will likh kar gaye the" is Hinglish), a subject and an auxiliary opening a sentence English ("Now he will kill me"); "ji" and names no longer veto English ("Sir ji how can I get bail for my son", "Abhi was arrested yesterday"); `english.tsv` 28 sentences, 28/28;
    - ✅ a fifth review (of PR K's final commit, 7 typing findings confirmed): words before a Hindi word stay as typed, never written in Hindi after the fact ("I don't know kya karu" had become "I don'त know …"); clauses: "police ne … likhi, what should I do" keeps both halves; "mere" after "for", "a" … is English; "he is" later in a sentence is है इस;
    - ✅ a sixth review (of the fifth's fix, 5 typing findings): an English question after Hindi words, with no comma, stays English ("police ne FIR nahi likhi so what should I do", "mujhe divorce chahiye how can I file the case"); after Hindi words English needs two strong words or a subject and an auxiliary ("pati ne mara, my saas bhi …" stays Hinglish); "Can mere suspicion", "per se", "Hai sir" stay English; "50,000" ends no clause;
    - ✅ a seventh to tenth review (each of the last fix commit): "he is" after Hindi words is है इस, "jab" and "tab" in English stay; a greeting then "my …", "due to mere", a lowercase "hai" opening English; "upon/under/as mere …" and "Mere suspicion …" stay English, "karun" off the Hindi list; English with Hindi particles stays English ("my wife ke parents are …", "meri mother passed away …"), while "Mere pati roz marte hai" stays Hindi;
    - ✅ a blind evaluation before the merge (80 typed sentences labelled without the code): 69 as wanted, against 67 live, none worse;
    - ✅ PR S (#77, merged and checked live 2026-12-13: the live typing UAT 57 of 57): English questions opening with "Is", "Are", "Am", "Has", "Had" stay as typed ("Is section 498A still valid under BNS?", "Is it legal to record a call", "Is FIR mandatory?", "Are police allowed to …"), by the word after the opening one or a verdict word (legal, valid, mandatory, crime …) after an English signal; Hinglish "is case me …", "is marriage legal hai kya", "is baar bail possible?", "are he bhagwan …" stay Hindi at every word ([TRANSLITERATE.md](TRANSLITERATE.md)); two blind sets of 80: 75 and 74 right, 56 and 53 before, none worse; five review rounds; known gaps: a "?" after a space, a question sent without one;
  - ✅ privacy: nothing with a digit, no cookie, no page address; the अ/A switch off sends nothing (`/privacy/#typing`, `/about/`, the assistant's notice);
  - not used: Google's Transliterate API (dead since 2011), its Input Tools widget (heavier, wrote "मुझ पैर"), Bharati (unreachable from here, no typing API); a new source can be added to `engine.ts`;
  - ⬜ the legal team's look at the yardstick's sentences and the glossary rows that decide a word.
- ✅ Suggestions as you type (सुझाव, PR #35, [SUGGEST.md](SUGGEST.md); live and checked on the site 2026-12-10):
  - ✅ the topbar box on every page suggests from all 40 Acts: Act names and popular names, section, Order, rule and form titles, and 865 defined terms (each opening at its clause); "दहे" → दहेज, दहेज मृत्यु (बीएनएस 80), दहेज प्रतिषेध अधिनियम;
  - ✅ references: "ipc 302", "302 ipc", "धारा 302" (the page's Act first), "आदेश 39 नियम 1", "o39 r1", "ni act 138";
  - ✅ one static file, `/suggest.json` (a trie; 257 KB gzipped at zlib's default, budget 300; GitHub Pages serves it at 293 KB, its lighter compression), fetched as the reader comes to the box; built by `src/lib/suggest.ts`, read by `src/lib/suggest-query.ts`, tested in the checks (`src/lib/suggest.test.ts`);
  - ✅ Hinglish: "dahej ki dhara" becomes "दहेज की धारा" in the box, word by word (a Roman trie of every index word; Backspace brings a word back; an "अ/A" switch turns it off; phone keyboards' composition left alone);
  - ✅ English: "attempt to murder section" → हत्या करने का प्रयत्न (BNS 109), through `content/terms/english.csv` (318 rows → the statute's own Hindi; also Hindi words the statute doesn't use: बलात्कार → बलात्संग, अग्रिम जमानत → BNSS 482);
  - ✅ the Act's own filter in the left rail on desktop (later in the middle pane's bar; removed in PR R, the topbar's box ranking the page's Act first); on phones a "खोजें" button opens the box full width;
  - ✅ the box in the middle of the top bar and wider, as the user asked on seeing it at the far right (PR #40, checked live 2026-12-10): up to 560 px with a search icon, at the page's centre from 1281 px where the Act's name leaves room, and giving way before the name is cut; the list opens under it; phones unchanged;
  - ✅ phrases as a kind of their own (PR C1, #37): 33 rows, "दुष्प्रेरण · पद · बीएनएस धारा 45 (आईपीसी 107)", each on the new law with its old pair (बल्वा → बीएनएस 191 (आईपीसी 146)); the printed spellings and the words joined (भरणपोषण, मुख्यपरीक्षा) find it; a phrase that is its section's whole title is left to the section's row;
  - ✅ the special Acts' phrases (PR C3, #42): each a row of its own, on its own section and named by its Act ("विशेष न्यायालय · पद · एनडीपीएस अधिनियम धारा 36");
  - ✅ C1b's criminal-code phrases, each on the new law with its old pair (मृत्युकालिक कथन → बीएसए 26(क) (आईईए 32)); 308 phrase rows, `/suggest.json` 270 KB gzipped;
  - ✅ the same typing in the AI सहायक's box (PR #48): the Hinglish code shared (`src/scripts/hinglish.ts`), the topbar box unchanged;
  - ✅ PR G, typing in both boxes (PR #56, merged 2026-12-11) ([SUGGEST.md](SUGGEST.md)): everyday English words in everyday Hindi as they end ("police ne meri complaint nahi likhi" → "पुलिस ने मेरी शिकायत नहीं लिखी"); about 400 everyday Hindi words for Hinglish ("beti" → बेटी, not "बेती"); Hindi slips fixed as a word ends ("शिक्यायत" → शिकायत, "नही" → नहीं), Backspace undoing it, never a word the Acts use (`/hindi-words.txt`, 31 KB gzipped, fetched with the first Hindi word);
  - ⬜ English section titles from the official English texts ("Attempt to murder"), so English search is exact: needs the 40 Acts' English PDFs (own PR);
  - ⬜ a search results page on the same index, if wanted;
  - ⬜ the legal team's look at the English glossary (a search aid, the site's own list).
- 🔄 The AI सहायक (the right rail's assistant), on Gemini's free tier (the user's decision, 2026-12-10; [ASSISTANT.md](ASSISTANT.md)):
  - ✅ PR A, the Worker `advocate-ask` (`ask/`, PR #47; live, in `sections` mode until the key):
    - the law comes only through the MCP connector's `search` and `fetch`, over a service binding;
    - one Gemini request a question, with a model fallback (`MODELS`);
    - links only to the sections the connector gave;
    - the matching sections alone when the day's free quota is used up, Gemini fails, there is no key yet, or the reader is in the EEA, UK or Switzerland (the free tier's terms);
    - a rate limit of 6 a minute per IP; phone, Aadhaar, PAN and other long numbers masked;
    - `placement.region` so Gemini sees a supported location;
    - deployed by `deploy-ask.yml`, tested in the checks; tried end to end locally through the real connector, and live;
  - ✅ PR B, the panel (PR #48; [ASSISTANT.md](ASSISTANT.md), "The panel"):
    - a taller card in the rail, with the box turned on;
    - the topbar box's Hindi, Hinglish and English typing, with suggestions of phrases and whole questions;
    - answers in simple Hindi with links;
    - "सुनें" (read aloud, on the device) and a mic;
    - a one-time notice (DPDP Act);
    - `/privacy/` and `/about/` updated;
    - `robots.txt`: the major AI companies' crawlers welcome (GPTBot, ClaudeBot, anthropic-ai, Google-Extended, Applebot-Extended, meta-externalagent); Bytespider, PanguBot, ChatGLM-Spider and CCBot still blocked;
  - ✅ the Gemini API key as the repo secret `GEMINI_API_KEY` (the user, 2026-12-11); the Worker redeployed with it: the live smoke test's 6 questions all answered by `gemini-3.5-flash-lite` (`mode: "ai"`), in simple Hindi, with section links and the 15100 helpline;
  - ✅ everyday questions find the right sections (PR #50, its deploy fixed in #51, a topic's sections kept to 6,000 characters in #52; [ASSISTANT.md](ASSISTANT.md), "Topics"; checked live: the screenshot's question answered by AI from BNSS 173 and 174): a reader's "पोलिक्के ने मेरी शिक्यायत नही लिखी" found BSA 2 and Contract Act 185 by their "नहीं"; now:
    - a hand-written table of 41 situations readers ask about (`ask/src/topics.ts`: FIR not registered → BNSS 173, 175; bail, arrest, dowry, domestic violence, cheque bounce, maintenance, land disputes …), matched loosely (typos one letter away), read first by the Worker, and searched in the statute's words; every id checked against the connector's data;
    - the panel suggests the topic's question first, and leaves everyday words (नहीं, मेरी, क्या …) out of its hints;
    - everyday Hinglish words spelled right (shikayat → शिकायत, nahi → नहीं, police → पुलिस, case → केस, vakil → वकील …); "fir" narrowed to the cognizable-information sections;
  - ✅ a failed Gemini call no longer goes unexplained (the user's "AI not working", 2026-12-11: one of their questions was answered with the sections alone, `reason: error`, and the same question asked again was answered): a server error or a timeout gets a second try on the same model; every failed attempt is logged with Gemini's status and message (never the question); the deploy lists the models the key can call and warns for a wrong id in `MODELS` (PR #53; [ASSISTANT.md](ASSISTANT.md), "When an answer fails"); its first run found the fallback `gemma-4` was no model at all: `MODELS` now `gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemma-4-26b-a4b-it` (PR #54);
  - ✅ a whole Act's questions on its home page, and advice on the reader's side (PR #55, checked live, the user's ask after a wrong answer on `/bnss/`, 2026-12-11): a question about the Act's reach reads its section 1 (BNSS, CrPC also 4), a search there keeps to that Act; the rules now say what to do first and next, on the reader's side, without hedging, never a verdict or a promised result, with a warning about false promises and the helpline 15100 to call ([ASSISTANT.md](ASSISTANT.md));
  - ✅ attacks and the answer's links (PR I, #59, checked live; the user's "jan leva hamla" on `/bnss/14/`, 2026-12-11: the answer cited nothing and listed six unrelated sections): topics जानलेवा हमला (BNS 109, 118, 117) and हथियार से हमला (BNS 118, 109, 115), मारपीट and धमकी widened ("मुझे सिर पर मारा", "थप्पड़ मारा" → BNS 115, 117, 118; "मार डाला" → हत्या), the best topic's sections first; the page's own section read only when no topic matched or the question points at it ("इस धारा"), the panel's hints only when no topic matched, and none from a Hindi word of three letters or fewer; an AI answer that cites no section lists none;
  - ✅ PR J, a conversation (PR #60, merged 2026-12-11, `2e3f6f1`; the Pages, MCP and ask deploys green) (the user's screenshots of 2026-12-11: an answer in a small scrolling box; "in the box below output, it should continue the conversation"):
    - ✅ every answer whole, the pane scrolling as one column; the question scrolled to the top of the pane;
    - ✅ after an answer the box continues the conversation: 3 lines, "आगे पूछें… जैसे: इसमें सज़ा कितनी है?", follow-up suggestions; "बातचीत मिटाएं" brings the first box back;
    - ✅ the Worker reads a follow-up with the last answer's cited sections and the earlier question's topic ("इसमें सज़ा कितनी है?" after the hitting question → BNS 115, 118, 117, checked against the live connector); a new situation starts afresh;
    - ✅ an English question answered in Hindi, opening on the question in Hindi ("आपका प्रश्न: …", the user's choice); the hitting topic's English words;
    - ✅ the suggestions open under the buttons, never over the box or पूछें; in an English sentence only the glossary's matches;
    - ✅ the introduction and privacy lines above the box removed, desktop and phone (the user's word); the one-time notice keeps the advice;
    - ✅ threats also cite BNSS 126 (a bond to keep the peace), found by the UAT: an answer had cited 125, the same after a conviction;
    - ✅ a review of the PR (four reviewers, each finding checked by a second agent told to refute it): 14 findings confirmed, all fixed: the focus not taken back from another field after an answer, and "उत्तर आ गया" kept for a screen reader; English detection kept off Hinglish sentences with a borrowed noun or "we"/"our", and off sentences begun in Hindi; marks inside "www.google.com", "Rs. 5000", "don't" left alone; a paste written from where it went in; the English hitting words no longer matching "picked", "lunch", "sitting", "slipped"; "a truck hit me" → the accident topic; "पुलिस न सुने" → the FIR topic; "use" no longer a word pointing back; a long new question with "उसके" not read as a follow-up; a question on a section page that doesn't point back keeps its page first;
    - ✅ a second review, of the fixes alone (a reviewer and a refuting verifier for the typing and for the panel and Worker): 11 findings confirmed, 1 refuted (a stated trade-off), all fixed: ellipses ("karu... koi") end a word; an English sentence begun by "But", "Today" … with one strong word stays as typed; "will" (वसीयत) no longer makes a Hinglish sentence English; a paste right after a word waiting for Google is written whole; the curly apostrophe iOS types; "etc." at the end of a question sent; the FIR trigger kept off सुनवाई and सुनील; "my husband hit me in the car" an assault, not a road accident; "he kicked my chest" मारपीट, not fraud; a first question with "इसमें" reads its page; "इस मामले में …" a follow-up however long;
    - ✅ the acceptance test (`scripts/uat/uat.cjs`, [UAT.md](UAT.md)): the reader's cases, typing, the conversation at four sizes, 22 live answers judged, failures, layout, basics; run on the local build until clean, and live after the merge: 149 of 151 live (the two failures are PR K's last item);
  - ✅ PR K (#61, merged 2026-12-12, `e72872a`), a third review of PR J's second fix commit (a reviewer and a refuting verifier for the typing and for the Worker; 8 findings confirmed, 1 refuted, all fixed):
    - ✅ road accidents told from assaults by the words around "hit": "a truck hit me on the road", "a bus hit my father while he was crossing the road" → the accident topic; "I was hit by my husband in the car" → घरेलू हिंसा;
    - ✅ short English and Roman trigger words matched whole (a trailing "$" in `topics.ts`): "Marital dispute … months", "marijuana", "puncture", "kickbacks" no longer read as an assault, "Suneel" no longer as the FIR topic;
    - ✅ a long new story that names "this case" or "इस मामले" starts afresh; only a question of ten words or fewer reads the conversation ("इस मामले में आगे क्या करना चाहिए?" still does);
    - ✅ the UAT's typing group with the review's cases ("He will kill me", a mixed Hinglish sentence, "etc...", chained ellipses);
    - ✅ a fourth review, of PR K's own diff (a reviewer and a refuting verifier; 9 findings confirmed, 2 refuted and fixed anyway):
      - Roman and English triggers match whole or with an ending ("hitted", "slaped", "complaints"), never as a prefix of a longer word nor one letter away (a scan of 25,000 common English words: "punishment" had read as pulis, "chest" as cheat, "career" as care);
      - the Roman verb forms listed whole ("usne mujhe chaku maar diya", "padosi mujhe roz maarta hai", "police nahi sunegi" had matched nothing);
      - road accidents in English by the word order ("a car hit my son", "my son was hit by a car", "hit and run"), so "the bus driver hit me" and "my husband hit me while driving" are assaults again; family members among whom a blow lands; hitting with a weapon ("stick", "rod") is हथियार से हमला; "time limit for filing a case" the limitation topic;
      - follow-ups: a question opening on "इस मामले", "in this case" … reads the conversation at any length; a pronoun (उसे, him …) only in a question of six words or fewer;
      - tested on a labelled set of the reviews' questions (`ask/test/ask.test.ts`);
    - ✅ a fifth review, of PR K's final commit (10 Worker findings confirmed): the ending-only matching lost Roman stems and derived words ("likhi", "bachche", "cruelty", "injured", "collision", "cybercrime"), so Latin triggers match as prefixes again, with an English stop list (`NOT_A_TRIGGER`: gujarat, patient, policies, facebook …) from a scan of 25,000 common words; "मारा गया" (died) is no blow; "hurt by the bus driver" no accident; the limitation topic after any particular one (`generic`); "इस मामले" anywhere in a question of 14 words or fewer reads the conversation;
    - ✅ a sixth review (of the fifth's fix, 5 Worker findings): "मुझे सिर पर मारा गया", "मेरे भाई को चाकू मारा गया" are hitting again, not dying; "a man in the bus hit me" is an assault, not an accident; "hit by my neighbour's car" an accident; "filing a divorce case" no FIR question; the time-limit section keeps a place beside a case's own;
    - ✅ found by PR J's live UAT (149 of 151, 2026-12-11; the screenshots sent to the user): the model opened most Hindi questions' answers with "आपका प्रश्न: …" (16 of 20): that line is now asked for only in a question typed in Roman letters, and dropped from a Hindi question's answer; a stolen phone was answered from BNS 305 (theft in a house or vehicle) though 303 was given: the rules now put the section that applies directly first, a special case's after it with "अगर …"; the UAT checks a Hindi answer has no such line, and its topbar check waits for the word's rows;
    - ✅ a seventh to tenth review (each of the last fix commit): deaths are not beatings (dowry, road and custody deaths); "hit from behind by a truck", "hit badly by a car", "gaadi" and plural vehicles are road accidents; hitting on a body part ("sir par maara"), "usko maara", "truck ne maar diya", "ko … mara gaya"; "the car driver hit me" an assault unless a road is named; where a question reads two ways both topics are kept ("a man driving a car hit me": accident and hurt; "killed for dowry": dowry death, then hurt); "ghuskhor" and "ghus maangi" bribery, "ghus kar" not; a beating beside a theft keeps the assault;
    - ✅ a blind evaluation before the merge (80 questions labelled without the code): the right topic first in 62, against 58 live, and among the first three in 63 (59 live), none worse;
    - ✅ after the merge, live (2026-12-12): Pages and the AI सहायक deployed green; the smoke test 6 of 6 by AI; the live UAT 162 of 164 (the two misses are the check's wording rule, "no first step", on answers that give clear steps from the right sections: BNSS 482; BNS 85, 86 and DV Act 12); live screenshots sent;
  - ✅ PR L (2026-12-12): a citation marker the model wrote a bracket short and with a clause, "[[bnss/173(4)],", showed raw in a live answer and lost its link (seen in PR K's live screenshots): `cite()` now reads one or two brackets either side and a clause suffix as the section, and drops the stray comma;
  - ✅ PR M (2026-12-12), from a review of PR L: a bracketed pair the answer writes ("[IPC/BNS]", "[FIR/शिकायत]") had been taken for a marker and deleted; a loose marker naming no section given now stays as written; the comma rule only after a marker; "bnss/173 (4)", a third "[" and a markdown link "[bns/80](…)" read as the section; its own review (`wf_5613b785-983`): a pair linked in markdown ("[IPC/BNS](url)") keeps its words, an aside keeps its closing "]", a comma after a dropped marker goes too, a raw site id not given ("[ipc/304B]") is dropped, no slow backtracking on long runs of spaces;
  - ⬜ the legal team's look at the topics table;
  - ⬜ the legal team's look at the assistant's rules (advice on the reader's side, PR F) and a sample of its answers;
  - ⬜ watch for a word Gemini garbles ("पर्ा९एं" for पर्चियां, seen once in the user's live check, 2026-12-12); a check in `ask.ts` if it recurs;
  - ✅ the user's own live check (2026-12-12): "working fine" (a Hindi question, a Hindi follow-up, an English question, all from the right sections);
  - ⬜ later:
    - billing on, for higher limits (Google then no longer uses the questions);
    - an answer cache for suggested questions;
    - in-page navigation (Astro's `ClientRouter`), so an answer still being written survives a click;
    - a vector search ("describe your problem → the sections") on the Worker.
- ✅ Layout for the AI सहायक and phones (PR H, #57, merged and checked live 2026-12-11; the user's ask):
  - the right pane is the AI सहायक's alone, filling its height; every page's own cards (पुराना कानून, an Act's counts, a special Act's cited sections and amendments, the CPC's "unchanged" card, the Schedule's card) are in the middle pane, after the text, at every width (before: in the rail on wide screens, repeated in the page below 1280 px);
  - on phones, `/` opens on "हर कानून, हिंदी में", the site's counts (40 कानून · 5,010 धाराएं · 700 नियम · 331 प्ररूप, a link to `/acts/`), a big Google-style search box (it opens the topbar's own box) and the AI सहायक open in the page (`src/components/Landing.astro`); desktop `/` unchanged;
  - checked: `check:html`; every page against the base with the moved cards masked: none differs; screenshots at 1440 and 1100 px and on a Galaxy S8; a throttled phone (4× CPU, 400 kbps): 72 KB to load `/`, no errors, typing converted once the suggestions arrive;
- 🔄 Pamphlets (red and black, Hindi, a QR code to the site; `print/`, [PRINT.md](PRINT.md)):
  - ✅ drafts built and checked (page sizes with 3 mm bleed, every QR code read back): an A4 handout for lawyers (features; 17 everyday old → new sections), a 12 × 36 inch pole poster and an A5 flyer for the public, with the free legal aid helpline 15100;
  - ✅ each piece says what 15100 is: "मुफ़्त वकील और कानूनी सहायता, फ़ोन करें", NALSA's helpline (PR F; the PDFs at `print/out/`, sent to the user 2026-12-11);
  - ⬜ a proof from the print shop (the red in CMYK).
- ✅ MCP connector ([MCP.md](MCP.md), PR #20), live at https://advocate-mcp.manzill-surolia.workers.dev/mcp since 2026-11-06:
  - ✅ a Cloudflare Worker, `advocate-mcp` on workers.dev, open to anyone without sign-in (the user's choice), stateless (`createMcpHandler`, MCP SDK v2);
  - ✅ five read-only tools: `list_acts`, `contents`, `search`, `fetch`, `compare`; one item per call, at most 20 search results, 300 requests a minute per IP;
  - ✅ its data exported by `scripts/export_mcp.mjs` (through Vite), so it matches the site: `src/lib/data.ts`'s seven codes (3,692 items) and, since PR #45, `src/lib/special/data.ts`'s 33 Acts (6,228 items in all). A word index is built ahead of time (the IPC's "दण्ड" matches "दंड"), so a search stays within the Free plan's CPU: 1–3 ms, about 5.4 ms at worst. 21.4 MB uncompressed, under Cloudflare's 64 MiB; startup 185 ms deployed (limit 1 s);
  - ✅ tested in every PR's checks (`mcp/test`; every item's page in the sitemap; the bundle by a dry run), and locally over HTTP (`mcp/test/smoke.mjs`, an older protocol version, the 429);
  - ✅ deployed on every merge that touches its data or code (`.github/workflows/deploy-mcp.yml`);
  - ✅ the deploy token (a custom token: Workers Scripts Edit, Account Settings Read, User Memberships and Details Read, one account, no IP filter) and the Account ID are repo secrets; the first deploy ran green on PR #20's merge, and `mcp/test/smoke.mjs` passes against the live URL;
  - ✅ the connector added in claude.ai (2026-11-06); a call through Claude's own connector (`search` "IPC 420") returns IPC 420, then BNS 318, with links;
  - ⬜ the token's expiry date noted in HANDOVER.md;
  - ✅ the Claude directory listing, **live**: approved and published 2026-12-18 (PR #23; [MCP.md](MCP.md), "The Claude directory listing"):
    - ✅ `/connector/` (documentation) and `/privacy/` (privacy policy), in Hindi and English, linked from `/about/` and in the sitemap;
    - ✅ the connector's own icon (`/favicon.ico`, `/favicon.svg`), and `icon-512.png` on the site;
    - ✅ tool descriptions that name no other tool, checked by the smoke test;
    - ✅ live since PR #23's merge (2026-11-06; deploy runs green): the four listing URLs answer 200, and `mcp/test/smoke.mjs` passes against the live Worker;
    - ✅ the support email: `support@manzill.com`, the listing's public support contact. It is set for `/connector/` and `/privacy/` (`SUPPORT_EMAIL` in `src/lib/site.mjs`, PR #25), and live (checked 2026-12-09);
    - ✅ submitted by the user on 2026-11-06 as **Indian-Bare-Acts-in-Hindi** (slug `indian-bare-acts`, by Manzill.com); in review, and Anthropic emails the primary contact if it needs anything;
    - ⚠️ changes requested (decided automatically, about 2026-12-12): "no logo, or only a placeholder". The connector is on workers.dev, whose favicon is Cloudflare's, and the Icon URL was empty, so the listing showed a placeholder "I". The connector itself works (a live `search` "IPC 420" answered, 2026-12-18);
    - ✅ the user (2026-12-18): the Icon URL set to the new logo, `https://advocate.manzill.com/app-icon.png` (renamed from `app-icon-512.png` at the user's ask, 2026-12-18), the new one-liner (144 characters), description (1,872) and integration snippets (Claude API, Claude Code) pasted, then saved with "Save and update submission": back in review ("Reviewers see what you save here") ([MCP.md](MCP.md), "Changes requested: the logo");
    - ✅ **approved** (2026-12-18, the same day): "Publish when you're ready. Most edits before publishing return it to draft for another review." The workers.dev domain was not raised;
    - ✅ published by the user (2026-12-18): Live in Claude's directory as Indian-Bare-Acts-in-Hindi; the Usage tab now fills;
    - ✅ found in Claude's connector search (claude.ai/plugins, "indian-ba" → "Indian-Bare-Acts-in-Hindi · By Manzill.com" first; checked by the user 2026-12-18, two hours after publishing);
    - ⬜ optional: the logo in Claude's own lists. The search row shows a generic glyph: the custom icon replaces the favicon "in the directory listing only", and elsewhere Claude shows the favicon of the server's domain (workers.dev, not ours). A custom domain for the Worker (e.g. `mcp.manzill.com`, its domain's favicon our logo) would bring it there; cosmetic.
    - ⬜ optional, once published: a Verified review (email directory@anthropic.com), which also allows declaring Enterprise auto-connect (EMA).
  - ⬜ later, if wanted: ChatGPT's app directory (a verified OpenAI account) and the official MCP Registry (`server.json`).
  - ⬜ later, if wanted: the citations each item makes (NDPS 36A → CrPC 439), as a special Act's page lists them under its text, in `fetch`'s answer.
- ✅ Going live (PR #15):
  - the repo was private on GitHub Pro until 2026-12-16, then public, private and public again on 2026-12-17: its visibility is the owner's call, and sessions don't prompt about it (CLAUDE.md, [GOING-LIVE.md](GOING-LIVE.md)); the site stays public on Pages;
  - ✅ docs-only PRs and merges run no Actions (`paths-ignore` in `checks.yml` and `deploy.yml`: `docs/`, `CLAUDE.md`, `README.md`), to save the private repo's minutes; the stray screenshot `fix-phone-voice.png` removed from the root;
  - ✅ a scan of every branch, PR and comment (2026-12-17): no keys or tokens, no real personal data (only the tests' made-up numbers and `support@manzill.com`); the outreach list was reachable only through PRs #79 and #80's old commits, now private;
  - the sitemap lists every page and rebuilds on each deploy; Search Console is verified, by the user;
  - `robots.txt`: until 2026-12-10, AI training crawlers (GPTBot, ClaudeBot, CCBot, Google-Extended …) blocked; ✅ since PR #48, the major AI companies' crawlers welcome, the low-cost Chinese ones and CCBot still blocked ([GOING-LIVE.md](GOING-LIVE.md)); search engines and the agents AI assistants use to answer a reader open;
  - not chosen: Cloudflare in front of the domain (it needs the nameservers moved), crawler detection, a copyright notice.
- ✅ Pages deploys can stall in `syncing_files`: run #39 (PR #25) timed out and was cancelled on both attempts, like run #35. PR #26 raises `deploy-pages`' timeout to 30 minutes, and its merge deploys a new commit.
- ✅ The Pages deploy of PR #21's merge failed on GitHub's side (stuck in `syncing_files`, then "Deployment cancelled" on re-run); the live site was unaffected, as #21 changed only `docs/`. PR #22 moved `deploy.yml` to `actions/deploy-pages@v5` (Node 24), and its merge deployed green (run #36).
- ✅ Regression checks in the repo (PR #19), run by a GitHub check on every PR (`.github/workflows/checks.yml`):
  - `scripts/gate.sh`: reruns every split and review step for all seven Acts (sections, Schedules, forms, rules, Appendices, the CPC's copy comparisons and rule list) and fails if `content/` or `extracted/` differs from what is committed;
  - `scripts/dist_diff.py`: builds the site before and after, and lists every page that differs, grouped by Act (`--allow` fails on a page outside the expected ones);
  - `scripts/requirements.txt`: the pipeline's Python packages, pinned.
- ✅ Sanity check of the whole site (PR #15): text scans of all six Acts (labels, quotes, brackets, marks), the mapping data, and the built site (links, sitemap ↔ pages ↔ canonical URLs, PDF page links, titles and descriptions). Every OCR slip it found is fixed; what is printed so is listed in [TEXT-PIPELINE.md](TEXT-PIPELINE.md).
- ✅ Any number of Acts (`src/lib/data.ts`):
  - a catalogue of seven: BNSS, BNS, BSA; CrPC, IPC, Evidence Act, each with its pair; the CPC, with none (PR #16);
  - an Act is on the site once `content/<id>/chapters.json` exists;
  - pairs are read from `content/mapping/<new>-<old>.csv`; an Act without one shows "… से मिलान जल्द";
  - Schedules and forms only where an Act has them.
- ✅ The catalogue takes an Act with no pair (`era: 'unchanged'`, optional `pair`, `unchanged_hi`) and its own word for its groups (`unit_hi`: "भाग") (PR #16), and Orders and rules (`orders.json`, `rules/`, `/cpc/order-N/rule-M/`) (PR #17).
- ✅ Forms in Appendices (`appendices.json`; a form's `appendix`, `rules`, `provision_hi` and `tables`), Appendix pages, forms listed on the rules and sections they are made under, and an annex page (PR #18).
- ✅ Act switcher in two groups, "नया" and "पुराना". Acts not on the site yet are greyed, with "जल्द".
- ✅ The special Acts in every page's switcher, by category, after the seven codes (PR D). `scripts/dist_diff.py --mask` sets the switcher's list aside when comparing two builds.
- ✅ A third switcher group, "बदले नहीं", for the CPC (PR #16).
- ⬜ Show the "भाग" (Part) headings and the chapter sub-headings on the site. They are kept in `chapters.json` (the BNS and IPC sub-headings, and the BSA's and IEA's Parts), but no page shows them yet: that needs a layout change. The CPC's Parts are its groups, so they show; its 30 sub-headings don't yet. The Orders' 33 sub-headings show on the Order pages (PR #17).
