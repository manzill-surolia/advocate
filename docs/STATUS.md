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
  - ✅ PDF uploaded (`Indian Laws/`).
  - ⬜ Text: damaged layer, so OCR.
  - ⬜ Check the edition includes the 2019 amendments.
  - ⬜ Site pages, in the switcher's "बदले नहीं" group.
- **Income Tax:**
  - ⬜ No PDF.
  - ⚠️ The sheet's "No Change" is out of date: the Income-tax Act, 2025 replaced the 1961 Act from 1 April 2026.

## Site-wide

- ✅ The legal team's review (2026-12-07, PR #27): every section, rule, form and Schedule page of the seven Acts is "सत्यापित"; the change chip reads "बदलाव का सार जांचा गया"; `/about/`, `/connector/`, the MCP connector's instructions and answers say the team proofread the text and reviewed the change lines and pairings.
- ⬜ The Claude directory listing's description still says "not yet proofread by a person": the user edits it (claude.ai/directory/manage/indian-bare-acts). The new wording is in [MCP.md](MCP.md).
- 🔄 advocate1 (विशेष अधिनियम, 33 special Acts) merging into this site: pretty-printed HTML (PR E), the import (PR B), the special Acts' pages (PR C), the switcher and `/acts/` (PR D); then advocate1.manzill.com redirects here. Plan in [HANDOVER.md](HANDOVER.md).
- 🔄 Every page pretty-printed line by line and valid, as advocate1's (PR #28): `formatHtml` in `astro.config.mjs` (`src/lib/format-html.mjs`), JS unminified, `npm run check:html` (html-validate) in the checks and the deploy. A base build formatted the same way (`scripts/format_dist.mjs`) differs from it in no page; 30 screenshots (15 pages, desktop and phone) are pixel-identical. The validator's findings fixed: the topbar button's `type`, the counterpart card's duplicate landmark name, the forms' blanks (`role="img"`), two inline margins (`.group--first`).
- ✅ Session handover: [CLAUDE.md](../CLAUDE.md), loaded at the start of every session, and [HANDOVER.md](HANDOVER.md), the live state.
- ✅ This checklist is in every session's context: CLAUDE.md imports it (`@docs/STATUS.md`), and every plan ends with a full copy of it (PR #6).
- ✅ Rules for adding an Act (PR #9): [ADDING-AN-ACT.md](ADDING-AN-ACT.md), linked from CLAUDE.md. It covers the stages (text, pairing, change lines), the records never to touch, consistency with the BNSS/BNS work, and the sample and sanity checks before every PR.
- ✅ ADDING-AN-ACT has a part on an Act with no pair (no pairing or change-line stages, the card, the switcher group) and one on checking one copy against another (PR #16), and one on a schedule of rules (PR #17).
- ✅ ADDING-AN-ACT: forms grouped in Appendices, pages printed sideways, tables from ruling lines (PR #18).
- ⬜ AI assistant backend:
  - Claude API behind a Cloudflare Worker, key kept server-side;
  - answers that link to sections (the panel already renders links);
  - rate limits;
  - "not legal advice" notice;
  - privacy (DPDP Act, 2023);
  - then in-page navigation (Astro's `ClientRouter`), so an answer still being written survives a click.
  - The MCP connector's lookup and search code (`mcp/src/law.ts`) can serve as its tools.
- ✅ MCP connector ([MCP.md](MCP.md), PR #20), live at https://advocate-mcp.manzill-surolia.workers.dev/mcp since 2026-11-06:
  - ✅ a Cloudflare Worker, `advocate-mcp` on workers.dev, open to anyone without sign-in (the user's choice), stateless (`createMcpHandler`, MCP SDK v2);
  - ✅ five read-only tools: `list_acts`, `contents`, `search`, `fetch`, `compare`; one item per call, at most 20 search results, 300 requests a minute per IP;
  - ✅ its data exported from `src/lib/data.ts` by `scripts/export_mcp.mjs` (through Vite), so it matches the site: 3,692 items; a word index built ahead of time (the IPC's "दण्ड" matches "दंड"), so a search stays within the Free plan's CPU (about 4 ms at worst); 1.9 MB gzipped, under the 3 MB limit;
  - ✅ tested in every PR's checks (`mcp/test`; every item's page in the sitemap; the bundle by a dry run), and locally over HTTP (`mcp/test/smoke.mjs`, an older protocol version, the 429);
  - ✅ deployed on every merge that touches its data or code (`.github/workflows/deploy-mcp.yml`);
  - ✅ the deploy token (a custom token: Workers Scripts Edit, Account Settings Read, User Memberships and Details Read, one account, no IP filter) and the Account ID are repo secrets; the first deploy ran green on PR #20's merge, and `mcp/test/smoke.mjs` passes against the live URL;
  - ✅ the connector added in claude.ai (2026-11-06); a call through Claude's own connector (`search` "IPC 420") returns IPC 420, then BNS 318, with links;
  - ⬜ the token's expiry date noted in HANDOVER.md;
  - 🔄 the Claude directory listing, **in review** (PR #23; [MCP.md](MCP.md), "The Claude directory listing"):
    - ✅ `/connector/` (documentation) and `/privacy/` (privacy policy), in Hindi and English, linked from `/about/` and in the sitemap;
    - ✅ the connector's own icon (`/favicon.ico`, `/favicon.svg`), and `icon-512.png` on the site;
    - ✅ tool descriptions that name no other tool, checked by the smoke test;
    - ✅ live since PR #23's merge (2026-11-06; deploy runs green): the four listing URLs answer 200, and `mcp/test/smoke.mjs` passes against the live Worker;
    - 🔄 the support email: `support@manzill.com`, the listing's public support contact. It is set for `/connector/` and `/privacy/` (`SUPPORT_EMAIL` in `src/lib/site.mjs`, PR #25), and live once a Pages deploy after #25 succeeds: run #39 stalled (PR #26);
    - ✅ submitted by the user on 2026-11-06 as **Indian-Bare-Acts-in-Hindi** (slug `indian-bare-acts`, by Manzill.com); in review, and Anthropic emails the primary contact if it needs anything;
    - ⬜ the review's outcome. The listing's icon shows a placeholder "I"; the user chose to leave it as it is;
    - ⚠️ "the MCP server domain should match your service": workers.dev vs manzill.com. Submit as is; move to `mcp.manzill.com` (DNS on Cloudflare) if review asks.
  - ⬜ later, if wanted: ChatGPT's app directory (a verified OpenAI account) and the official MCP Registry (`server.json`).
- ✅ Going live (PR #15):
  - the repo is private, on GitHub Pro, so GitHub Pages serves it (CLAUDE.md, [GOING-LIVE.md](GOING-LIVE.md));
  - the sitemap lists every page and rebuilds on each deploy; Search Console is verified, by the user;
  - `robots.txt`: AI training crawlers (GPTBot, ClaudeBot, CCBot, Google-Extended …) blocked; search engines and the agents AI assistants use to answer a reader open;
  - not chosen: Cloudflare in front of the domain (it needs the nameservers moved), crawler detection, a copyright notice.
- 🔄 Pages deploys can stall in `syncing_files`: run #39 (PR #25) timed out and was cancelled on both attempts, like run #35. PR #26 raises `deploy-pages`' timeout to 30 minutes, and its merge deploys a new commit.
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
- ✅ A third switcher group, "बदले नहीं", for the CPC (PR #16).
- ⬜ Show the "भाग" (Part) headings and the chapter sub-headings on the site. They are kept in `chapters.json` (the BNS and IPC sub-headings, and the BSA's and IEA's Parts), but no page shows them yet: that needs a layout change. The CPC's Parts are its groups, so they show; its 30 sub-headings don't yet. The Orders' 33 sub-headings show on the Order pages (PR #17).
