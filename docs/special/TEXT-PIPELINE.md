# The text pipeline: from the official PDF to `content/`

> **The special Acts** (`acts/*.json`: the MV Act, NDPS, POCSO and 30 more), brought in from advocate1 (विशेष अधिनियम) in December 2026. Their text is rebuilt from the PDFs' own text layer, not by OCR; their gate is `sh scripts/gate_special.sh`. The seven codes' pipeline is in [../TEXT-PIPELINE.md](../TEXT-PIPELINE.md) and [../ADDING-AN-ACT.md](../ADDING-AN-ACT.md).

```sh
python3 scripts/build_text.py <act>   # seconds; then read extracted/<act>/split-report.txt
sh scripts/gate_special.sh                    # every Act, and content/ + extracted/ must come out as committed
```

## Why not OCR

advocate rebuilds its text with Tesseract, because its PDFs' text layers look broken: copied out of the PDF, "अधिनियम" comes out as "अिधिनयम", "द्वारा" as "ारा", "में" as "म".

That layer is not lost; it is in the order the glyphs are drawn. The Legislative Department makes its Hindi Acts in Word, with Acrobat PDFMaker, in Arial Unicode MS. The PDF keeps every glyph, by its id in the font, in drawing order:

- **ि** is drawn before the consonant it follows in Unicode, and the **reph** (र्) after its syllable.
- **Conjuncts** (प्र, द्व, क्ष, ट्ट …) and **half forms** (क्, ग्) are glyphs of their own. Word puts a zero-width space after some half forms and halants ("संलग् न", "पश्चात् वर्ती").
- **Some glyphs have no Unicode** in the font's ToUnicode map, and pdftotext drops them: 25 in the MV Act (ें, ों, ीं, ैं, द्व, व्य, द्य, त्त …).
- **Some glyphs carry more than their Unicode says.** The font maps them to ि, but they are िं (रनिंग), ि with a reph (वर्णित), or िं with a reph (पार्किंग).

So the text is rebuilt glyph by glyph. Each glyph id gets its Unicode and its kind from a table checked by eye, and the glyphs are put back in Unicode order. Nothing is guessed, so every run gives the same text, and no word needs a second reading.

## The steps (`scripts/build_text.py`, `scripts/pdftext.py`)

1. **Read every glyph** with pdfminer: its id, font, size, position, and whether it is bold. Bold is text render mode 2 for the Devanagari font, or a Bold font for the digits.
2. **Look up each Devanagari glyph** in `scripts/glyphs/ArialUnicodeMS.tsv`, and each symbol glyph in its own table (`Wingdings2.tsv`: the × in धारा 105). The kinds are:

   | Kind | What it is |
   |---|---|
   | `cons` | a consonant or a whole conjunct |
   | `half` | a half form |
   | `halant` | a visible ् |
   | `imatra` | ि or िं |
   | `imatra+reph` | ि with a reph on the same consonant |
   | `reph` | र् |
   | `mark` | a vowel sign or a run of them |
   | `mark+reph` | ी, े, ो, ें or ों with a reph |
   | `reph+mark` | र्ं |
   | `char` | a vowel, digit or punctuation mark |
   | `space` | a space |

   **A glyph id not in the table stops the run** (see "A new glyph" below).
3. **Drop the spaces that aren't word breaks.** A space glyph that leaves no visible gap (under 0.12 em) is dropped: "पश्चात् वर्ती" is printed पश्चात्वर्ती.
   Such a space can be the word's own, misplaced after a half form. Then the word ends a letter or two later in a gap wider than a quarter em with no space glyph, and the space moves there: the PDP Act's "संक्षिप्त नाम" (धारा 1).
   Text under 2 pt is left out: it can't be seen (the DV Act's PDF has 1 pt digits beside some footnote markers).
4. **Put the glyphs in Unicode order:**
   - a nukta goes straight after its consonant;
   - ि moves after the consonant cluster that follows it (half forms + consonant + nukta);
   - a reph moves to the front of the cluster before it.
   - **A half form followed by ा is the full consonant.** Word completes some conjuncts with the stem glyph: पक्ष्+ा is पक्षकार's क्ष, म्भ्+ा प्रारम्भ's म्भ (the Dowry Act, HMA). Half form + ा is never valid Unicode, so nothing else is lost.
   - **A sign drawn twice is kept once.** Newer PDFs (the DV Act's, 2021) draw ं or र् inside the ि glyph and again on its own, one over the other: हिंसा, आर्थिक.
5. **Group glyphs into lines** by baseline.
   - A line keeps the page's drawing order, unless that order jumps back by more than 15 pt: then the page drew the line in pieces (the Electricity Act's p. 50 draws a line's last words first), and the line is put in order across the page. Each glyph keeps the signs drawn over it; a sign drawn after a piece from elsewhere on the line goes with the glyph it stands over (the Employee's Compensation Act's p. 6, where के's े followed "दु"), or is a piece of its own when that glyph comes later (p. 6's reph of "पूर्ण", drawn before "पूण").
   - Footnote markers are latin digits under `marker_max` pt, raised above the line; they join the line below them.
   - The page number (above 780 pt) is dropped, and so is a number alone on a line near the top centre of the page (the Explosive Substances Act prints its "2" a little lower).
   - The footnotes are what stands below the short rule at the foot of the page. Each starts at a number under `footnote_number_max` pt.
     The rule is the segment from the left margin, 72–216 pt, or a full-width rule with only footnote text (under 9 pt) below it: Word's continuation separator, over footnotes carried from the page before (the Employee's Compensation Act's p. 8); above long footnotes it can stand as high as 231 pt (the Guardians and Wards Act's p. 1). A table's borders are drawn cell by cell, so a segment of one can be as short, but none runs from 72 to 216.
6. **Join lines into paragraphs and headings.** The left edge is measured over the whole Act (72 pt): a page of definitions has no line at the edge. A paragraph's first line is indented, and its other lines hang 36 pt to the left of it. A line starts a new paragraph when:
   - the line before ends short of the right edge; or
   - it starts a section; or
   - it, or the line before it, is a line of omission stars ("* * *"); or
   - it moves left of the hanging edge (the closing words after a list of clauses); or
   - it opens with a label ("(क)", "(2)", "(iv)", "परन्तु", "स्पष्टीकरण", "* * *") and either stands right of the hanging edge or follows a line ending in । ; or :.

   A wrapped "उपधारा\n(2) के अधीन" stays one paragraph.
7. **Find the structure:**
   - **chapters:** "अध्याय N" (or "भाग N": the Arms Act prints its chapter 3 so), with the line after it as its title. An inserted chapter's heading may open with a marker and "[" (UAPA's "²[अध्याय 4"); the marker's footnote is then listed in the report as having no marker. A raised marker can space a two-line title 22 pt apart, which still joins. A heading joins only a line of its own size: a smaller bold line under a chapter's title is the chapter's first sub-heading (the Guardians and Wards Act's "साधारण", the Electricity Act's "अंतरराज्यिक पारेषण");
   - **sections:** a paragraph opening with a bold "N." or "Nक.", after an optional footnote marker and "[" (inside or before the bold: "¹[24क."), or a repeal's "*" ("*31.", the PC Act). The bold may end before the dot ("**151ख**.", the Electricity Act). A repealed section's bracketed bold title with no dash ("5. [यूरोपीय ब्रिटिश प्रजा … ।]") ends where the bold ends. Only digits make a footnote marker: a small "*" stays in the text. The title is the bold run up to the dash ("—", "––");
   - **centred bold lines** inside a chapter are its sub-headings (none in the MV Act), except a table's title "सारणी", which stays in its section's text. A lettered one ("क.––प्रवेशन लैंगिक हमला और उसके लिए दंड", POCSO) is never joined to the line above it;
   - **schedules:** ordinals may be Sanskrit ("प्रथम अनुसूची" … "पंचम अनुसूची", the Special Marriage Act), and once a Schedule has begun, its "भाग 1" is its text, not a chapter. A paragraph opening "अनुसूची—" after the sections (a repealed Schedule, the Guardians and Wards Act) is a Schedule of its own; a one-line block "अनुसूची" (or "पहली अनुसूची", "अनुसूची 1", or bracketed after a marker: "⁴[पहली अनुसूची]"; not a clause like "(ग) अनुसूची के,—") after the sections ends the last section; it and the lines after it go to `act.json` as `schedules_hi`, which the Act's home page shows after its chapters; A Schedule that is a long table is left to the PDF when `acts/<act>.json` names its pages (`source.schedule_pages`): only its title is kept, with those pages, and the report says so;
   - **the title block:** the lines before the first chapter go to `content/<act>/act.json`. A footnote marker on the Act's title is printed large and reads as a line of its own; it is left out, and its footnote is listed in the report as having no marker;
   - **an Act with no chapters** (the Dowry Act): its sections go in one group numbered 0, titled "धाराएं". The site shows that group by its title, and leaves out the chapter count.
8. **Footnotes:** each marker is replaced by `[^n]`, n counting the section's own notes from 1. The note's text goes in the section's `footnotes`. The same note marked twice is one note.
9. **Fixes:** `extracted/<act>/fixes.csv` (`section,find,replace,reason`). `find` is looked for in the title, and in the text with its paragraphs joined by "¶", so a fix can join paragraphs.
10. **The report:** `extracted/<act>/split-report.txt` gives the counts, missing numbers, and footnotes with no marker. Its checks must all be 0:
    - a glyph with no Unicode left;
    - ि at the start of a word, or a sign at the start of a word;
    - र् before a space;
    - two vowel signs in a row;
    - a halant before a vowel sign;
    - a nukta not after a consonant;
    - the same sign twice in a row;
    - र् twice in a row;
    - a halant after a vowel sign.

## A new glyph

`build_text.py` stops with "page N: glyph id G … is not in ArialUnicodeMS.tsv". Then:

1. Run `python3 scripts/glyph_sheet.py <act>`. It writes `build/glyphs/<act>-NN.png`: each unknown glyph cropped from the page with its neighbours, with a red mark under it. It also prints each glyph's line as the table reads it now, with the unknown glyph as `{G}`.
2. Read the crop against the line and decide what the glyph is. A glyph that is two things (ि with a reph) gets the kind that says so.
3. Add its row to the table with "checked by eye (an example word)". Run `build_text.py` again, and check the report.

## A new font

For a PDF not set in Arial Unicode MS, its table is new:

1. Add `"font_table": "<FontName>"` to `acts/<id>.json`.
2. Run `python3 scripts/glyph_sheet.py <act> --seed`. It writes a row for every glyph the font gives Unicode, with a guessed kind, and lists the glyphs it gives none.
3. Run `glyph_sheet.py <act> --all` and check every row on the sheets. The ि variants are where the font's Unicode is most often incomplete.

A scanned PDF has no text layer at all: it needs OCR (advocate's Tesseract pipeline).

## The MV Act's printed slips

The PDF's own slips stay as printed. Each one below was checked against the page:

- **In section titles:** "चालन-अनुप्ति" (धारा 3), "चालन-अनुज्ञाप्तियां" (17), "परिवतर्न" (191).
- **In the text:**
  - अस्तिस्वशील, दस्तवेजों, परिर्वतन, प्रमाणत्र, प्राधिकरी, रजिस्ट्रकर्ता, सदंर्भ, प्रयोजानार्थ, दोषिसिद्ध, न्यायनिर्णन, दुर्व्यपेदशन, विरूद्ध, दुर्घनाग्रस्त;
  - "सम्पर्ण" (धारा 1, 2);
  - "समाप्ति को तारीख" (15);
  - "रुपए रुपए" (185);
  - "व्यक्त" for व्यक्ति (183(4)).
- **Fixed in `fixes.csv`, because a web page can't show them as printed:**
  - धारा 105(5)'s formula is printed as a fraction (य×र over म). It reads "(य × र) / म".
  - धारा 213 prints a doubled ि in "सुनिश्िचित". It reads सुनिश्चित.

## The Dowry Act's printed slips

All 13 sections were read against the page images. Kept as printed: "मुत्यु" (धारा 6(3)), "वारियों" (6(3क), once of three), "यह वह दहेज" for यदि वह (6(1)(ख)), "भेटों" (3(2)(क)), "बादे के सत्र" (9(3)), and "19-11-1985" for 1986 in धारा 6's seventh footnote.

धारा 2(क) draws "पक्षकार" as half क्ष plus a stem; the pipeline reads that as क्ष (see step 4).

## The DV Act's printed slips

22 of the 37 sections were read against the page images: 1–10, 14–17 and 31–37, covering every chapter, the definitions, the footnotes and the rule-making power. Kept as printed:
- ")1(" for (1), in धारा 1 and 2: Word drew the brackets mirrored, and the page shows them so;
- "संहिसा" (2(झ)), "केद्रीय" (1(3)), "खंढ" (3(ग)), "पंहुच" (3), "सद्भाविक रूप दे" (4(2)), "1860 का45" (5(ङ));
- "शाक्तियां" in अध्याय 3's title and "नियुक्त" in धारा 8's;
- "अरोपों" (31(3)), "दंड प्रकिया" (32(1)).

Fixed in `fixes.csv`: धारा 2(ध) has a stray zero-width ् between ृ and ह ("गृ्हस्थी"); it reads गृहस्थी.

## POCSO's printed slips

16 of the 47 sections were read against the page images (1, 3, 4, 28–32, 41–45 with 42क, and the definitions on page 2). Kept as printed: "दुष्प्ररेण" (धारा 29, drawn प्र + र + े), "न्यायामूर्ति" (28(1)), and "(विशष शक्तियां)" in the Schedule.

## The SC/ST Act's printed slips

15 of the 23 sections were read against the page images (1–3 and 12–23). Kept as printed: "रापजत्र" (धारा 15, drawn र ा प ज त्र), "सराकर" (21(1)), "जनजाजि" (21(2)(vii)), "सरंक्षण" (धारा 22's title), "जहां तक हों सके" (17(2)), and "“ संहिता”" with its space (2(ख)).

## The Arms Act's printed slips

15 of the 48 sections were read against the page images (13, 14, 26–31 and 37–43). Kept as printed: "भाग 3" for अध्याय 3 (the site shows it as अध्याय 3, like the other chapters), "तोअनुदत्त" (13(2क)), "उपेयाग" and "लानेका" (28), "सद्भावूपर्वक" (40), and "अधिनियमसं०" without a space in several footnotes.

## The Hindu Marriage Act's printed slips

15 of the 37 sections were read against the page images (1, 2, 13, 20–21ग, 22, 24–28क). It prints no chapter numbers: its headings (प्रारम्भिक, हिन्दू विवाह …) are sub-headings of one group. Kept as printed: "उम्र और असाध्य कुष्ठ" for उग्र (13(1)(iv), checked at 400 dpi), "संपरवर्तित" (13(1)(ii)), "अनुयागी" (2(1)(क)), "अप्राप्तव" (26), "बारे से" (21ख(1)).

## The PC Act's printed slips

15 of the 31 sections were read against the page images (8–16 and 26–31). Kept as printed: "बेइमानी" (13(1)(ग)), "सम्मिलत" (31). धारा 31 was repealed in 2001; the PDF marks it "*31." with a footnote numbered "*", which the site shows as footnote 1, with the "*" at the start of the text.

## The Probation of Offenders Act's printed slips

17 of the 19 sections were read against the page images (1–17). Kept as printed: "अधिनियमों द्वारा विहित" for नियमों (2(ग)), "का गोपनीय होगा" in धारा 7's title, "अपलभ्य" (17(2)(घ)).

## The Explosive Substances Act's printed slips

All 7 sections were read against the page images. Kept as printed: "काई भाग" (2(क)), "सपत्ति" (4(ख)), "विद्वेषत :—" with its space (3), and धारा 5's paragraph break after "अपने पास रखता है", mid-sentence.

## The PDP Act's printed slips

All 7 sections were read against the page images. Kept as printed: "जांएगे" (3(2)'s proviso).

## The Electricity Act's printed slips

24 of the 187 sections were read against the page images: 1, 2 (start), 135 (end) to 152 with 151क and 151ख, 184, 185 and the Schedule. Kept as printed: "जुर्मान से" and "पाचं सौ" (धारा 138).

Fixed in `fixes.csv`: धारा 152 prints its सारणी as a table of two columns. The site shows each row as a line, its columns joined by "—".

The Act is in Parts ("भाग"), and `unit_hi` says so.

## PMLA's printed slips

15 of the 76 sections were read against the page images: 2 (end), 3–5, 44 (end) to 46, 57 to 59 with 58क and 58ख, and 73 (end) to 75. Kept as printed: "संबधित" (धारा 3), "अतंर्वलित" (4), "दंड प्रकिया" and "अतिरक्ति" (45), "न्यायायल" (57(iii)), "निर्मक्ति" in धारा 58ख's title, and "अंत:स्थपित" in a footnote of धारा 73.

धारा 29 was omitted in 2005; the PDF prints only a line of stars, with its footnote, after धारा 28, and it stays there. The Schedule (pages 31–48) is left to the PDF: its six footnotes are listed in the report as having no marker.

## UAPA's printed slips

16 of the 66 sections and the three Schedules were read against the page images: 13 (end) to 21 with 18क and 18ख, 43ख (end) to 43ङ (start), and 53 (end). Kept as printed: "उपातंरित" in धारा 43घ's title, "कृटकृत" (15's स्पष्टीकरण), and the marker "³[" before 15(1)(iiiक), which points to the 2008 footnote although the clause was inserted in 2013.

Its headings' footnote markers are 8 pt, so `marker_max` is 8.5 for this Act (its body text is 10 pt). The Schedules' headings are printed bracketed ("⁴[पहली अनुसूची]", "²[दूसरी अनुसूची"), and their titles keep the brackets.

## The NDPS Act's printed slips

15 of the 114 sections were read against the page images: 1, 36क (end) to 38 (start) and 42 (end) to 49 (start). Kept as printed:
- "नियुक्ति" for निर्मुक्ति (37(1)(ख)(i)) and the doubled "।]]" closing धारा 36घ;
- "साक्ष्य नहीं है" for साध्य in धारा 45's title, and "हटाऐगा" (45);
- "कैनेविस" (44);
- "नियत की जा सकेंगी । और" (1(3)).

The Act's title is printed "स्वापक ओषधि", and the site uses that spelling. धारा 65 was omitted in 1989: the PDF prints only a line of stars after धारा 64क, and it stays there. Its heading markers are 8 pt, so `marker_max` is 8.5, as for UAPA. The Schedule (pages 39–42, four columns of substances) is left to the PDF.

## The Child Marriage Act's printed slips

All 21 sections were read against the page images. Kept as printed: "सरंक्षक" (3(2), 4(1)), "निदिष्ट करेगा" (10), "स्वप्ररेणा" (13(3)) and "निवर्हन" (16(3)(छ)). The Act prints its name with a hyphen, "बाल-विवाह प्रतिषेध अधिनियम", and the site uses that spelling.

## The Senior Citizens Act's printed slips

17 of the 32 sections were read against the page images: 9 (end) to 16 and 21 (end) to 29. Kept as printed: "अभिकरण" for अधिकरण (14's proviso), "आरक्षित छोड़ना" for अरक्षित in धारा 24's title, "सरंक्षण" in धारा 28's title, and "सद्भावर्पूक" (28). The Act prints "भरणपोषण" without a hyphen in its name, and the site uses that spelling.

Fixed in `fixes.csv`: धारा 31क prints its सारणी (substances and quantities) as a table of two columns with wrapped entries. The site shows each row as a line, its columns joined by "—", as for the Electricity Act's धारा 152.

## The Guardians and Wards Act's printed slips

18 of the 55 sections were read against the page images: 1–4, 19 (end) to 26, and 48–53. Kept as printed: "सरंक्षक" (20(1)), and "कोड आफ सिविल प्रोसीजर" and "आफिसर" in their old forms. The repealed sections 2, 5, 52 and 53 keep their bracketed titles. The repealed Schedule ("अनुसूची—[निरसित अधिनियमितियां ।]—…") is shown on the Act's home page.

## The Special Marriage Act's printed slips

15 of the 57 sections were read against the page images: 9 (end) to 15 and 43 (end) to 50. Kept as printed: "विवाह अधिकारिता का कार्यालय" (9(2)), "पूरी हों जाएं" and "विवाह को चुका है" (15), "भारतीय दंण्ड संहिता" (45), "(1)इस" with no space (47), and "भार 2" in a footnote of धारा 50.

Its one SymbolMT glyph is the asterisk that marks a footnote in the चतुर्थ अनुसूची (p. 18); `scripts/glyphs/SymbolMT.tsv` maps it.

## The Employee's Compensation Act's printed slips

15 of the 46 sections were read against the page images: 4(1), 15ख to 18, 25क to 29, and 32 (end) to 35. Kept as printed: "मतृ" for मृत (4(1)(ख)), and धारा 35's "अन्तरित को क्रियान्वित करने के लिए नियम अंतरित करने के लिए" (p. 22, an editing slip on the page itself).

Fixed in `fixes.csv`:
- धारा 4(1) is printed in two columns, the case on the left and the compensation on the right, and their lines interleave. Each case and its compensation is one paragraph, joined by "—".
- धारा 8's "विस्तारपू्र्वक": the PDF draws a stray zero-width ् after ू that the page doesn't show; it reads विस्तारपूर्वक.

Its heading markers are 8 pt, so `marker_max` is 8.5. Its four Schedules (pages 22–32) are tables of injuries, persons, diseases and factors, and are left to the PDF. A Schedule left to the PDF isn't on the site, so warnings on its lines are counted in the report's schedules line, not listed as problems (one here, on p. 23).

## The Arbitration Act's printed slips

24 of the 86 sections were read against the page images: 1, 2, 4, 7, 8, 17–19, 31, 34–37, 43–46, 53, 54, 61, 62, 82, 85 and 86, one or more from every chapter and Part except भाग 1, अध्याय 3. Kept as printed: "अभिद्यान" for अभिधान (28(1)(ख)(ii)), "सोहार्द्रपूर्ण" (67(1)), and "सामाधान" (44(ख)).

The PDF is the original 1996 text, with no footnotes. Its three Schedules (the New York Convention, the Geneva Protocol and the Geneva Convention) are text, and show on the Act's home page.

The Act is printed in Parts, and its chapters are numbered again in each Part. `build_text.py` (`group_parts`) gives such a chapter the id "1-3" and the label "भाग 1, अध्याय 3", and a Part printed without chapters (भाग 3, भाग 4) is a group of its own, "P3". The Part's heading goes on its first chapter (`part_hi`), and the Act's home page shows it above that chapter. An Act whose Parts hold sections directly, like the Electricity Act, keeps `unit_hi` instead.

## The Partnership Act's printed slips

28 of the 74 sections were read against the page images: 1–13, 17–19, 31, 32, 36, 39–41, 56–58 and 72–74. Kept as printed: "न्यायनिर्णित" (34(2)), "गनर्वर" in a footnote of धारा 56, and "प्रसंगतियों" (17(ख)).

Fixed in `fixes.csv`:
- धारा 11, 17 and 36 print a second heading after a dash in their bold titles ("…द्वारा होगा—व्यापार अवरोधी करार"). The pipeline ends a title at its first dash, so the rest goes back into the title.
- अनुसूची 1 is a table of fees over two pages. The site shows each row as a line, its columns joined by "—". A fix names a Schedule by its title ("अनुसूची 1").

The repealed अनुसूची 2 is printed as one paragraph after अनुसूची 1 ("अनुसूची 2—[अधिनियमितियां निरसित ।]—…"), and is a Schedule of its own.

## The General Clauses Act's printed slips

19 of the 36 sections were read against the page images: 1, 2, 3 (start), 5क to 14 with 6क and 13क, and 29 to 31 with 30क. Kept as printed: धारा 12's clause printed twice ("वहां किसी अधिक या न्यून परिमाण पर … उद्ग्रहणीय होगा"), "जएगा" (13(1)), "हों,]" (14(1)), "गर्वनर-जनरल" and "ब्रिटिश वर्मा" (3), "अतिष्ठित" (24), and the citation "24 और 25 विक्ट सी० 67.5 और 6 जी० ओ० 5, सी० 61, 26 जी० ओ० 5, सी० 2." at the end of धारा 30, which the PDF prints in the text.

The Act has no chapters: its sub-headings (प्रारम्भिक, साधारण परिभाषाएं, …) are the group's sub-headings. The PDF prints one footnote number for every "केन्द्रीय अधिनियम" substitution on a page, so the report counts more footnotes on sections (75) than are printed (54). The title's long footnote (the Act's extension to territories) has no marker in a section, as for other Acts.

## The Contract Act's printed slips

22 of the 192 sections were read against the page images: 1, 2, 9–11, 31, 32, 35, 37, 38, 68, 69, 75, 124–128, 178क, 179, 236 and 238, one or more from every chapter. Kept as printed: "दस्तोवजों" (10), "क्षतिपूर्ति को संविदा" (125), "विकृतचिन्त्त" (12, its last glyph is त्त), "अपुपस्थित", "तत्प्रतिकल", "सृर्जित", "आनग्रहिक", "बाध्याताओं", "।तद्नुसार" with no space, "अप्राप्तवर्यों" in a footnote of धारा 70, and "दष्टांत" for दृष्टांत.

Fixed in `fixes.csv`: "स्न्ेह" (25(ख)), printed with its े over a half न्, which Unicode can't show.

Three rules came with this Act:
- **Illustrations.** The centred bold "दृष्टांत" over a section's illustrations is part of the section, not a sub-heading (`ILLUSTRATIONS`).
- **Chapters repealed whole.** अध्याय 7 and 11 are each printed as one line among the sections ("अध्याय 7—धाराएं 76—123. [माल का विक्रय]—…निरसित ।"). Each becomes a group with no sections and a `note_hi`. The home page shows the note, and the navigation leaves the group out.
- **Signs in lines drawn in pieces.** Many lines here are drawn out of order. A zero-width sign stands at the right edge of the glyph it belongs to, which is where the next glyph starts. So a piece that opens with one sorts before a piece that starts at that x ("भूलों", "देता", "संविदा"). This also cleared one warning in the Employee's Compensation Act's Schedules, which are left to the PDF; no section text changed.

## The Transfer of Property Act's printed slips

20 of the 144 sections were read against the page images: 1, 35, 36, 54, 55, 85, 86–90, 117–125, 135क, 136 and 137, one or more from every chapter. Kept as printed: "वर्पानुवर्षी" (107), "उपबिन्धत" (93), "पट्टेद्वार" (108), "विनियम" for विनिमय (121), "संव्यहार" (35) and "पेशन" (36).

Three rules came with this Act:
- **A fourth dash.** Some titles end with "―" (U+2015, a horizontal bar), which is now in `DASHES`.
- **Repealed ranges.** Sections 86 to 90 are printed as one line after धारा 85 ("86—90—सिविल प्रक्रिया संहिता, 1908 … द्वारा निरसित ।"). They are one section, numbered 86 and labelled "86–90".
- **Markers on sub-headings.** A sub-heading's marker is left out, as a chapter heading's is. Two sub-headings over the repealed sections (pages 27 and 28) carry footnotes pointing to the Code of Civil Procedure's Order 34; the report lists them as having no marker in a section.

The Schedule (enactments repealed in 1882, a table of three columns, pages 37–38) is left to the PDF.

## The Specific Relief Act's printed slips

18 of the 42 sections were read against the page images: 1–5, 24–26, and 31–40, one or more from every chapter but अध्याय 4. Kept as printed: "बिल" for विल (2(ख)), "अभिप्रापत" (13), "विद्वत्त" (14), "निर्हकित" (41), and "प्रात्याख्यान" (37(2)).

The Act is in Parts, as the Arbitration Act is, but its chapters run on across them (1–8). So भाग 1 is a group of its own ("P1"), and the labels read "भाग 2, अध्याय 1" … "भाग 3, अध्याय 8". The PDF is the 2017 text, amended up to 1974, so the edition note names the 2018 amendment.

## The Limitation Act's printed slips

17 of the 32 sections were read against the page images: 6–10 and 21–32, from भाग 2 to भाग 5. Kept as printed: "अप्राप्तव्य" (6(1)), "नियोग्यता" (6(4)), "वे वह नहीं रुकता" (9), and "ख)" with no opening bracket (30).

The Act is in Parts ("भाग") that hold sections directly, and `unit_hi` says so, as for the Electricity Act. Its Schedule (the periods of limitation, a table of three columns, pages 9–20) is left to the PDF. The Schedule's three footnotes are listed in the report as having no marker.

## The Registration Act's printed slips

15 of the 95 sections were read against the page images: 8–16 and 83–88. Fixed in `fixes.csv`: "है्" (33(1)), printed with a halant under है, which Unicode can't show after a vowel sign.

The PDF opens with a list of contents (pages 1–5), so `pages` starts at 6. धारा 67 was omitted in 2001: the PDF prints only a line of stars, with its footnote, after धारा 66, and it stays there. The Act is in Parts ("भाग") that hold sections directly (`unit_hi`).

## The Environment Act's printed slips

15 of the 27 sections were read against the page images: 5 to 11 with 5क, and 17–23.

Fixed in `fixes.csv`: "सद्भावपूर्वक" (धारा 18, title and text). The PDF sets its "द्भा" in Mangal-Bold, whose द् glyph (217) has no Unicode, so the text layer reads "सभावपूर्वक". No other Act sets Devanagari in Mangal: theirs is spaces and punctuation.

New rule: a title's dash may be split by the end of the bold ("—" bold, "–" not, धारा 7). Both halves end the title, so the text no longer starts with a dash.

## The Food Safety Act's printed slips

15 of the 101 sections were read against the page images: 38 (end) to 40, 57–64, and 76–79. Kept as printed: "अधीनस्थ्य" (38(6)), "उच्च न्यायाल" (76(1)'s proviso). धारा 80 prints a bold sub-heading after its title's dash ("(अ) विज्ञापनों के प्रकाशन से संबंधित प्रतिरक्षा—"); it opens the text, as धारा 35's does in the Contract Act. Its two Schedules are short lists, shown on the Act's home page.

## Foxit-printed PDFs (the NI Act, the IBC)

These PDFs were printed through Foxit, which embeds ArialUnicodeMS as subsets that number their glyphs afresh (क is not 1399). The NI Act has two such subsets under one name, one for its bold text and one for the rest. So:
- **Which subset a glyph is from.** `pdftext` records it: `Glyph.subset` is the object number of the embedded font file. A table row may give its id as "19:117", font file and glyph.
- **Building the table.** `scripts/glyph_match.py <act>` draws each glyph the Act uses from its subset, with fontTools. It matches the glyph, outline for outline, against the reviewed table's glyphs, drawn from the PDFs of the Acts that use `ArialUnicodeMS.tsv`. The NI Act's 236 glyph ids all matched exactly, with no outline matching two glyphs, except the space (blank, the space's width) and one glyph checked by eye. The table is `scripts/glyphs/ArialUnicodeMS-nia.tsv`, and `font_table` names it.
- **The dash.** Foxit draws the dash after a section title with Symbol's horizontal bar (U+F0BE), glyph 1 in both its Symbol subsets: `scripts/glyphs/Symbol.tsv`.
- **Scale.** The pages are printed at 94% and centred: the body is 9.4 pt and the left margin 93.6 pt. So the Act's `body_size` starts at 9.0, and the footnote rule is found at the page's own left edge as well as at 72 pt.

## The NI Act's printed slips

15 of the 153 sections were read against the page images: 5, 6, 60–64, 136–142 and 142क. Kept as printed: "कराकर" and "करने करने" (138).

Fixed in `fixes.csv`: "एतस्मिन्पश्चात्" (64(1), p. 10). The PDF prints a ि typed after a half स्, which Word draws on a dotted circle (glyph 19:117, read as an empty base). The marker on अध्याय 17's heading (inserted in 1988) is left out, as every chapter heading's is.

## The IBC's printed slips

23 of the 255 sections were read against the page images: 1–3 (start), 17, 18, 68–70 (start), 217–220 and 245–255, from भाग 1, 2, 3 and 5.

Its table (`ArialUnicodeMS-ibc.tsv`) was built as the NI Act's was. 250 glyph ids matched by outline. Two were checked by eye: 13:121, the conjunct म्न (निम्नलिखित), and 13:125, ि with a reph (कंसोर्टियम).

Kept as printed:
- "वृत्तिकअ" (17(1)(ग)), "करावास है" (69(क)), "विनिदिष्ट" (248), "संशांधित" (249);
- "दिर्शित", "नर्णीत", "अंतगर्त", "वृत्त्विक".

Fixed in `fixes.csv`: "अनुक्रम" (68) and "वृत्तिक" (217), each printed with a stray halant under its vowel sign.

The PDF is the original 2016 Code: it has no footnotes, and the edition note names what came after. It is in Parts with chapters numbered again in each, like the Arbitration Act. Its eleven Schedules amend other Acts, and are text. The Schedule names now include "नवीं" and "ग्यारहवीं".

## JJ 2015: an Act set in Mangal

The किशोर न्याय Act's PDF (Word through PScript5 and Distiller, May 2020) sets its Devanagari in Mangal, in two font files (230 and 232), with a few letters in Nirmala UI. None of it is in ArialUnicodeMS. So:
- **Its table, `scripts/glyphs/Mangal-jj.tsv`, is keyed by font file** (`pipeline.keyed_by_file`). 125 rows came from the fonts' own Unicode (`glyph_sheet.py jj --seed`). The 45 glyphs with none were checked by eye on glyph sheets, as were all 12 ि variants (none carries a reph or ं). Three readings needed the page:
  - 440 is स्त्र, not स्र;
  - 622 is द with a visible halant, a whole glyph (संसद्), so a space after it is a word break;
  - 568 is ी with a reph.
- **`pipeline.dev_fonts`** names the fonts read through the table (["Mangal", "Nirmala"]). Other Acts' Mangal glyphs are spaces and punctuation, and they stay Latin.
- **`pipeline.y_from_origin`.** Mangal's glyph boxes sit 2.2 pt lower than Times's and Arial's on the same line. So each glyph's y0 is taken from its origin (the baseline) less Times's descent.
- **`pipeline.drop_small_devanagari`.** p. 11 has 8 pt letters and invisible text-less Latin glyphs printed over its text, left from an editing layer. Above the footnotes, both are left out.
- **General rules, each checked to leave every other Act unchanged:**
  - a sign set within 2.5 pt right of the glyph drawn before it stays with it (पश्चात्);
  - a zero-width sign set up to 5 pt below its line joins the line above (हुई), and starts no line;
  - a line that is only "(" or ")" is skipped;
  - a title may end at "--" or "–-".
  - For Mangal only, a space's gap is measured from the last glyph with width, because Mangal sets a word-final halant inside the space after it. Applied to ArialUnicodeMS, the same rule would split "आड्मान" in the MV Act, but would also correct "पृथक् करण" in the Hindu Marriage Act and "पृथक् तया" in the Transfer of Property Act. Those two are a fix for later.

17 of the 112 sections were read against the page images: 1, 3, 4, 8–10, 25–27, 38, 39, 55, 56, 73, 74, 89 and 90, from all ten chapters.

Kept as printed:
- "नियम करे" for नियत करे (1(3)), and "त्तसमय प्रव़त" (1(4));
- "उपंबध" (25), "अन्तविष्टि" (38), "दूरे देश" (56(5));
- "राष्ट" and "विशिष्ठ" in a few places, "विरूद्द्व", and "संरक्ष्ण".

Fixed in `fixes.csv`:
- "राष्ट्रिक" and "अधिकारियों", where a े is typed after the ि and hidden under its arc;
- "उल्लंघन" twice, printed with a halant before ं.

