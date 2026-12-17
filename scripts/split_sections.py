"""Split the OCR'd pages of an Act into one JSON file per section, for the website.

Reads extracted/<act>/pages/page-NNN.json (from scripts/ocr_pages.py) and writes
content/<act>/sections/<number>.json and content/<act>/chapters.json. Nothing is
invented: a section that can't be found is reported, not filled in.

BNSS, BNS and BSA (Gazette layout): a section starts with a line "N." (or ". " when OCR lost the
number, which the expected sequence then fills in); its title is the margin heading printed at
the same height. Chapters are "अध्याय N" followed by the centred chapter title. A chapter's
sub-headings are kept as its "parts": lettered ones ("क—समन", BNSS), the BNS's centred
"… के विषय में" headings ("उपहति के विषय में") and the BSA's other centred ones ("निकटता से संबद्ध
तथ्य"). The BSA's Parts ("भाग 2") are kept as the "division" of the chapter they open.

CrPC and IPC (one column): a section starts with "N. शीर्षक—(1) …", the title being the bold
text before the em dash. Lettered sections ("41क") get a Latin id ("41A") to match the BNSS ↔
CrPC mapping, with the Hindi label kept for display. Footnotes (the amending Acts, below
the rule at the foot of the page) are attached to the section they appear with.

Every section gets "flags": the words where the second OCR reading (Tesseract's other Hindi
model) differs from the first, for proofreading. "verified" is true only for the sections
listed in extracted/<act>/verified.csv (section,checked_by,date): those a person has read
against the PDF. The list is kept apart from content/, which this script rewrites.

Usage: python3 scripts/split_sections.py bnss|bns|bsa|crpc|ipc|iea
"""

import csv
import difflib
import json
import re
import sys
from pathlib import Path

from ocr_pages import pdf_text_layer

ACTS = {
    "bnss": {
        "pages": range(1, 222),
        "pdf": "source/bnss/H2023-46.pdf",
        "label": "भारतीय नागरिक सुरक्षा संहिता, 2023 (2023 का 46) — राजपत्र का हिंदी पाठ, BPRD",
        "url": "https://bprd.mha.gov.in/page/new_criminal_laws",
        "last": 531,
        # Gazette page numbers run on from the Hindi Gazette issue: PDF page 1 is page 155.
        "page_offset": 154,
        # A section's first line is indented past this (points); its other lines start at 128.
        "start_x": 140,
        # Its type prints ह्य with a visible halant (ग्राह्‌य), which both OCR models drop (§§70, 369).
        "word_fixes": {"ग्राहय": "ग्राह्य", "बाहय": "बाह्य"},
        # A compound broken at its hyphen keeps it ("समय-" / "समय"): the type never breaks a word.
        "keep_line_hyphens": True,
        # OCR lines a step garbled, read by eye from a crop of the PDF: (page, as read, as printed).
        # Pages 66 and 165: §§158 and 374's clause label "(ख)" read as "(खो", which joined it to (क).
        "line_fixes": [(66, "(खो किसी विशेषज्ञ", "(ख) किसी विशेषज्ञ"), (165, "(खो सौंपा गया", "(ख) सौंपा गया")],
    },
    "bns": {
        "pages": range(1, 146),
        "pdf": "source/bns/H2023-45.pdf",
        "label": "भारतीय न्याय संहिता, 2023 (2023 का 45) — राजपत्र का हिंदी पाठ, BPRD",
        "url": "https://bprd.mha.gov.in/page/new_criminal_laws",
        "last": 358,
        # PDF page 1 is Gazette page 9.
        "page_offset": 8,
        # Set wider than the BNSS (scripts/ocr_pages.py --columns 134 508): lines start at 144,
        # a section's first line at 168.
        "start_x": 156,
        # Its type prints ह्य with a visible halant (ग्राह्‌य), which both OCR models drop (§§234, 237).
        "word_fixes": {"ग्राहय": "ग्राह्य"},
        "keep_line_hyphens": True,
        # OCR lines a step garbled, read by eye from a crop of the PDF: (page, as read, as printed).
        # Page 29: §59's second "(क)" read as "(को", which joined that clause to the paragraph before.
        "line_fixes": [(29, "(को यदि ऐसा अपराध", "(क) यदि ऐसा अपराध")],
    },
    "bsa": {
        # PDF pages 60-61 are the Schedule (a certificate form), not read here.
        "pages": range(1, 60),
        "pdf": "source/bsa/H2023-47.pdf",
        "label": "भारतीय साक्ष्य अधिनियम, 2023 (2023 का 47) — राजपत्र का हिंदी पाठ, BPRD",
        "url": "https://bprd.mha.gov.in/page/new_criminal_laws",
        "last": 170,
        # PDF page 1 is Gazette page 475.
        "page_offset": 474,
        # Its body runs 139-481 (scripts/ocr_pages.py --columns 128 491): lines start at 139.5, a
        # section's first line at 162.
        "start_x": 150,
        # "भाग N" lines above chapters (see DIVISION), and centred sub-headings that don't end
        # "… के विषय में" ("निकटता से संबद्ध तथ्य").
        "divisions": True,
        "any_subheading": True,
        # Margin headings printed in so light a grey that OCR sees nothing (PDF page 12; a scan of
        # every page for such ink found no other), read by eye from a zoomed crop.
        "faint_titles": {"16": "कार्यवाही के पक्षकार या उसके अभिकर्ता द्वारा स्वीकृति"},
        # Its type prints ह्य with a visible halant (ग्राह्‌य), which both OCR models drop.
        "word_fixes": {"ग्राहय": "ग्राह्य"},
        # OCR lines a step garbled, read by eye from a crop of the PDF: (page, as read, as printed).
        # Page 26: §58's clause label "(ii)" read as "ही)", which joined the clause to (i).
        "line_fixes": [(26, "ही) मूल से", "(ii) मूल से")],
        "keep_line_hyphens": True,
    },
    "crpc": {
        "layout": "plain",
        "pages": range(1, 137),
        "pdf": "source/crpc/crpc_1973_in_hindi.pdf",
        "label": "दंड प्रक्रिया संहिता, 1973 (1974 का 2) — हिंदी पाठ, CRPF (गृह मंत्रालय)",
        "url": "https://crpf.mha.gov.in/writereaddata/images/pdf/crpc_1973_in_hindi.pdf",
        "last": 484,
        "page_offset": 0,
        # Text-layer heights (points) of the footnote numbers: a marker in the text, a footnote's
        # own number at the margin, and the numbers inside a footnote (its year, Act, section).
        "footnote_sizes": {"mark": (6.5, 8), "number": 6.5, "row": 8},
        # A compound broken at its hyphen keeps it: this Word-made PDF never breaks a word.
        "keep_line_hyphens": True,
        # The space the type sets before "।", which OCR drops in places, put back from the text layer.
        # Not beside a digit or after "(" or "[": OCR also reads the digit 1 as "।" ("(।872 का ।)",
        # "धारा ।6।"), which the layer's numbers and the decisions put right later.
        "danda_space_from_layer": "not_by_digits",
        # A footnote marker before an amendment bracket, read as a quote: "जब किसी “[कार्यपालक
        # मजिस्ट्रेट]" (32 places, none a real quotation; "“”[" first, in §173).
        "word_fixes": {"“”[": "[", "“[": "[", '"[': "["},
    },
    "ipc": {
        "layout": "plain",
        "pages": range(1, 101),
        "pdf": "source/ipc/ipc-1860-hindi.pdf",
        "label": "भारतीय दंड संहिता, 1860 (1860 का 45) — हिंदी पाठ, विधायी विभाग (इंडिया कोड)",
        "url": "https://www.indiacode.nic.in/handle/123456789/4219",
        "last": 511,
        "page_offset": 0,
        # Set smaller than the CrPC's: markers 5.8pt, footnote numbers 4.5pt, footnotes 7.2pt. Five
        # footnote numbers are set at the markers' 5.8pt (pp. 1, 72, 73, 74): numbers up to 6.5pt at
        # the margin below the rule count, and a marker must stand 4pt above the first footnote line.
        "footnote_sizes": {"mark": (5.2, 6.5), "number": 6.5, "row": 7, "rule_gap": 4},
        # Page 1: footnote 1 is on the Act's title (its extent; the marker is set in the title's
        # size, so none is found): it goes to §1. Footnote 2 is on the preamble's "[भारत]": left out.
        "title_notes_to_first": True,
        "drop_preamble_notes": True,
        # OCR lines a step garbled, read by eye from a crop of the PDF: (page, as read, as printed).
        # Page 72's footnote 2: the layer joins its words, and its numbers were put back out of place.
        "line_fixes": [(72, "सं ० 2018 की धारा 22 द्वारा “खंड (4)”", "सं ० 22 की धारा 4 द्वारा “खंड (i)”")],
        # Lines OCR lost entirely, put back at the text layer's position: (page, y, x, text).
        # Rows of asterisks marking an omitted item: §53's "तीसरा" (p. 8) and §376(2)(क)'s (i) (p. 72).
        "add_lines": [(8, 430.3, 123.3, "* * * * *"), (72, 381.4, 183.3, "* * * * *")],
        # Its type's ह्य is read as ह्म, as in the IEA, which is set in the same type (§§197, 200).
        # And the space left between two brackets once their markers are erased (§§194, 195).
        "word_fixes": {"ग्राह्म": "ग्राह्य", "[ [": "[["},
        "keep_line_hyphens": True,
        # The space the type sets before "।", which OCR drops in places, put back from the text layer.
        "danda_space_from_layer": True,
    },
    "iea": {
        "layout": "plain",
        "pages": range(1, 47),
        "pdf": "source/iea/iea-1872-hindi.pdf",
        # No source URL yet: the user will send the page it was downloaded from.
        "label": "भारतीय साक्ष्य अधिनियम, 1872 (1872 का 1) — हिंदी पाठ, विधायी विभाग",
        "last": 167,
        "page_offset": 0,
        # Markers 7.2pt, footnotes 8.8pt; a footnote's own number is 5.5pt on most pages but 7.2pt
        # on some (pp. 13, 16–18, 27), so up to 8pt (only those at the margin, below the rule, count).
        # Set that size, a footnote's number stands 2.2pt above its line: a marker must be 4pt above.
        "footnote_sizes": {"mark": (6.5, 8), "number": 8, "row": 8, "rule_gap": 4},
        # p. 29's footnote 7 cites "1951 के अधिनियम सं० 3" in its second sentence (plain_footnotes).
        "citation_first": True,
        # Page 15: §34's marker 2 ("प्रविष्टियां²") is in the layer at body size: {page: {number: [y]}}.
        "extra_marks": {15: {"2": [249.0]}},
        # Parts with titles ("भाग 2" / "सबूत के विषय में"), centred sub-headings ("स्वीकृतियां"),
        # line-end hyphens kept, as for the BSA.
        "divisions": True,
        "any_subheading": True,
        "keep_line_hyphens": True,
        "relative_indent": True,
        "danda_space_from_layer": True,
        # The Act's title carries a footnote (its extent) whose marker is set in the title's size:
        # on the first page, a footnote with no marker found goes to the first section, not the last.
        "title_notes_to_first": True,
        # After §167 the PDF prints the repealed Schedule in one line: not part of §167.
        "end_at": r"^अनुसूची\s*[—–-]",
        # A section's first line starts at the margin (x 100-115); the Act's date "[15 मार्च, 1872]",
        # set at the right, must not be read as section 15.
        "start_x_max": 160,
        # OCR lines a step garbled, read by eye from a crop of the PDF: (page, as read, as printed).
        # Page 35: OCR read "[111क." as "[क," and the text layer's 111 was put in after it.
        # Pages 15 and 44: a row of asterisks marking omitted text (§§37, 155), read as letters.
        # Page 23: OCR read §65ख(3)'s last two lines as one and dropped the second, "चाहे यह—".
        "line_fixes": [(35, "[क, 111 कुछ अपराधों", "[111क. कुछ अपराधों"),
                       (23, "नियमित रूप से निष्पादित किया गया था,", "नियमित रूप से निष्पादित किया गया था, चाहे यह—"),
                       (15, "ने ने ने ने", "* * * * *"),
                       (44, "के जह जह जह जह जह जह", "* * * * *")],
        # §18's bold heading is "स्वीकृति—कार्यवाही के पक्षकार या उसके अभिकर्ता द्वारा": it ends at its second dash.
        "title_dashes": {"18": 2},
        # Its type's ह्य (ग्राह्य, ग्राह्यता, अग्राह्य) is read as ह्म by both OCR models: all 31 checked.
        # The sub-heading above §74 "लोक दस्तावेजें" is read "दस्तायेजें", and three words in footnotes
        # (§§3, 45, 25) are misread: headings and footnotes take no decisions.
        "word_fixes": {"ग्राह्म": "ग्राह्य", "दस्तायेजें": "दस्तावेजें",
                       "स्थिरी करण": "स्थिरीकरण", "चिह्ननों": "चिह्नों", "अन्वेष्ण": "अन्वेषण",
                       # The text layer's "1" put back before the dash with a space (§§8, 14, 54, 62, 91, 117,
                       # 153), and the space left between two brackets once their markers are erased (§§57, 91).
                       "स्पष्टीकरण 1 —": "स्पष्टीकरण 1—", "अपवाद 1 —": "अपवाद 1—", "[ [": "[[",
                       # Page 1's footnotes 1 and 7: the layer's "1" put back beside the comma OCR read for it.
                       "अनुसूची 1, ,": "अनुसूची 1,"},
    },
    "cpc": {
        # The 2019 copy of the Legislative Department's Hindi text (WIPO Lex; India Code's Hindi PDF),
        # pages 1-43 the sections. The September 2018 copy of the same edition is read too, as a
        # second reading (scripts/compare_copies.py), not split here.
        "layout": "plain",
        "pages": range(1, 44),
        "pdf": "source/cpc/cpc-1908-hindi.pdf",
        "label": "सिविल प्रक्रिया संहिता, 1908 (1908 का 5) — हिंदी पाठ, विधायी विभाग (इंडिया कोड)",
        "url": "https://www.indiacode.nic.in/bitstream/123456789/2191/2/hH190805.pdf",
        "last": 158,
        "page_offset": 0,
        # Set as the IPC copy (also a 2023 India Code file): markers 5.8pt, footnote rows 7.2pt,
        # a footnote's own number 4.5pt at the margin.
        "footnote_sizes": {"mark": (5.2, 6.5), "number": 6.5, "row": 7, "rule_gap": 4},
        # No chapters: "प्रारम्भिक" (§§1-8), then Parts ("भाग 1" with its title), each a group.
        "parts_as_chapters": "प्रारम्भिक",
        # §§68-72 are repealed as one entry, printed "68—72. … निरसित ।".
        "dash_ranges": True,
        # §§66 and 110 were omitted later: the text prints only a row of asterisks where each was,
        # its footnote saying so, and the 2018 copy's contents list them "[निरसित ।]". The row is
        # the section: {section: (page, y of the row)}.
        "omitted_sections": {"66": (22, 363), "110": (34, 113)},
        # Rows of asterisks marking omitted text: OCR reads them as "न न न न न" or loses them.
        "asterisk_rows": True,
        "any_subheading": True,
        "keep_line_hyphens": True,
        "relative_indent": True,
        "danda_space_from_layer": True,
        # The Act's title carries a footnote (where it extends), its marker set in the title's size.
        "title_notes_to_first": True,
        # Page 1's footnotes start above the middle of the page, where scripts/ocr_pages.py doesn't
        # look for them: the footnote rule's place, from the text layer (the first row is at 392).
        "footnote_tops": {1: 389.0},
        # Page 1's footnote cites Acts in its later lines ("(1-10-1967 से) … लक्षद्वीप पर; 1965 के
        # अधिनियम सं० 30 …"): the layer's numbers replace a citation only when it opens the line.
        "citation_first": True,
        # The sections end where the First Schedule's rule list starts (page 43).
        "end_at": r"^पहली\s+अनुसूची",
        # The Act's date "[21 मार्च, 1908]", set at the right, must not be read as section 21.
        "start_x_max": 160,
        # OCR lines a step garbled, read by eye from a crop of the PDF: (page, as read, as printed).
        # Page 22: §§68-72's number. Page 35: Part 9's title, its footnote markers (set in the
        # title's size, so not erased) read as digits and a quote.
        "line_fixes": [(22, "68-68. 72 सिविल", "68—72. सिविल"),
                       (35, "2 [ऐसे उच्च न्यायालयों] के सम्बन्ध में विशेष जो 4 “न्यायिक आयुक्त के न्यायालय नहीं] हैं",
                        "[ऐसे उच्च न्यायालयों] के सम्बन्ध में विशेष जो [न्यायिक आयुक्त के न्यायालय नहीं] हैं"),
                       (36, "का एक न्यायाधीश, “*", "का एक न्यायाधीश, ***"),
                       # Page 34: §111क's start, read "[क 111 [फिडरल".
                       (34, "[क 111 [फिडरल न्यायालयों को अपीलें]", "[111क. [फेडरल न्यायालयों को अपीलें]")],
        # Lines OCR lost entirely, put back at the text layer's position: (page, y, x, text).
        # Page 12: §35(4)'s "को,—", a short line at the margin (the 2018 copy's OCR lost it too).
        "add_lines": [(12, 437.5, 72.0, "को,—")],
        # The First Schedule (pages 70-198): its Orders, each with its rules numbered from 1, split by
        # split_orders() with these settings in place of the sections' own (SECTIONS_ONLY).
        "orders": {
            "pages": range(70, 199),
            # "आदेश 21", or "[आदेश 11" where an Act put in or replaced the Order.
            "order_heading": r"^\W{0,3}\[?\s*आदेश\s+(\d{1,2}\s?[क-ह]?)\s*\]?$",
            # The Orders end where Appendix क starts (page 198).
            "end_at": r"^\W{0,3}परिशिष्ट",
            # Page 75: Order 5's heading is printed "अध्याय 5" (both copies): see line_fixes.
            # Order 15 is left out of this edition, printed only as a row of asterisks with its
            # footnote, above Order 15क: {Order: (page, y of the row)}.
            "omitted_orders": {"15": (104, 481)},
            # Footnote markers set in an Order title's size, not the markers' (so not found as markers):
            # {page: {footnote: [y]}}. Orders 8 and 37.
            "extra_marks": {86: {"3": [620.8]}, 176: {"2": [184.3]}},
            # Order 15's title, which the text doesn't print, from the edition's rule list (page 50).
            "order_titles": {"15": "प्रथम सुनवाई में वाद का निपटारा"},
            # Titles printed over two lines that don't end open ("…जिन पर रजामन्दी / हो गई है …").
            "order_title_lines": {"14": 2, "27": 2},
            # The ordinary Orders 11 and 15, which the text doesn't print: their rule titles from the list.
            "listed_orders": ["11", "15"],
            # This type's ह्य, read ह्म (as in the IPC and IEA): "ग्राह्म", "अग्राह्मता" (cropped).
            "word_fixes": {"ग्राह्म": "ग्राह्य"},
            # Rules omitted later, printed only as a row of asterisks with a footnote saying so:
            # {(page, y of the row): rule} (Order 5 r.19क, Order 6 r.5, Order 41 rr.13, 15, 18).
            "omitted_rules": {(78, 387): "19क", (81, 134): "5", (185, 654): "13", (186, 266): "15", (186, 483): "18"},
            # OCR lines a step garbled, read by eye from a crop of the PDF: (page, as read, as printed).
            # Order 20 r.16's dash read "-म", Order 38 r.6's "—(1)" read "-) 1" and Order 8 r.1क's
            # "—(1)" read "-+(1)", so none was found as a rule; Order 32 r.2क's number read "10क".
            "line_fixes": [(75, "अध्याय 5", "आदेश 5"),
                           (119, "डिक्री-ममालिक", "डिक्री—मालिक"),
                           (179, "वहां कुर्की-) 1 जहां", "वहां कुर्की—(1) जहां"),
                           (87, "गया है-+(1)", "गया है—(1)"),
                           (160, "[10क वाद-मित्र", "[2क. वाद-मित्र"),
                           # Order 33 r.1's dash read "-", so its title ran on into the text.
                           (165, "सकेंगे-निम्नलिखित", "सकेंगे—निम्नलिखित"),
                           # Order 16क r.1(ख)(i): two printed lines read as one, in the wrong order, and a
                           # stray copy of the second.
                           (110, "है, और () ऐसा कोई स्थान जिसे राज्य सरकार ने साधारण या विशेष आदेश द्वारा अतिरिक्त जेल घोषित किया",
                            "(i) ऐसा कोई स्थान जिसे राज्य सरकार ने साधारण या विशेष आदेश द्वारा अतिरिक्त जेल घोषित किया है, और"),
                           (110, "^, और$", ""),
                           # Order 27 r.8क's title: both copies print a stray "9" after "में", which
                           # OCR read "में) 9". Kept as printed.
                           (156, "कुछ मामलों में) 9 सरकार", "कुछ मामलों में9 सरकार"),
                           # Order 37's title: its footnote marker read as a digit.
                           (176, "2***संक्षिप्त प्रक्रिया", "*** संक्षिप्त प्रक्रिया"),
                           # Brackets OCR lost or read as "(", ")", "3 शु", "ज़" or ";", found by
                           # counting "[" and "]" on each line against the text layer.
                           (86, "अग्राह्मता 18—", "अग्राह्यता ।]—"),
                           (86, "3 शुलिखित कथन", "[लिखित कथन"),
                           (92, "स्पिष्टीकरण—जहां", "[स्पष्टीकरण—जहां"),
                           (139, "व्यावृत्ति)—", "व्यावृत्ति]—"),
                           (147, "(3) (इण्डियन", "(3) [इण्डियन"),
                           (162, "परन्तु न्यायालय वाद-मित्र", "[परन्तु न्यायालय वाद-मित्र"),
                           (172, "(8क मोचन", "[8क. मोचन"),
                           (172, "(प्रतिवादी द्वारा", "[प्रतिवादी द्वारा"),
                           (176, "(४) प्राप्तवय", "[(iv) प्राप्तवय"),
                           (183, "। ज़ापन के साथ", "। [ज्ञापन के साथ"),
                           (191, "(निर्धन व्यक्तियों]", "[निर्धन व्यक्तियों]"),
                           (192, "5. प्रथम बार", "5. [प्रथम बार"),
                           (192, "करने, मुद्रण]", "करने, [मुद्रण]"),
                           (194, "आदेश; द्वारा", "आदेश] द्वारा"),
                           (196, "स्पष्टीकरण—यह तथ्य", "[स्पष्टीकरण—यह तथ्य"),
                           (198, "विस्तार नहीं है, समरूपी", "विस्तार नहीं है,] समरूपी")],
        },
        # This copy (2019) prints the sub-heading above §33 "निर्णय और कुर्की"; the 2018 copy of the
        # same edition prints "निर्णय और डिक्री", §33's own title. The 2018 reading is shown.
        "word_fixes": {"निर्णय और कुर्की": "निर्णय और डिक्री",
                       # The same for §148क's title: this copy "केविटर", the 2018 copy and its own
                       # text "केवियट".
                       "केविटर दायर": "केवियट दायर",
                       # The text layer's "1" put back before the dash with a space, as in the IEA.
                       "स्पष्टीकरण 1 —": "स्पष्टीकरण 1—", "स्पष्टीकरण 2 —": "स्पष्टीकरण 2—",
                       # The space left between two brackets once their markers are erased (§58).
                       "[ [": "[[",
                       # §60's footnote: OCR lost the "ii" of "(ii)" (footnotes take no decisions).
                       "1948 द्वारा खण्ड () का लोप": "1948 द्वारा खण्ड (ii) का लोप",
                       # §1's footnote: the spacing OCR leaves in "यू०पी०" and "पृ०", and "पु०" for पृ०.
                       "यू ०पी ०": "यू०पी०", "पृ ०": "पृ०", "पु० 239": "पृ० 239"},
    },
}

LETTERS = "कखगघङचछजझञटठ"  # 41क = 41A, 105ठ = 105L
# The number can be lost in OCR; an inserted chapter is bracketed and footnoted ("! [अध्याय 21क").
CHAPTER = re.compile(r"^[\s\[!'’‘*|]{0,6}अध्याय\s*(\d+\s?[क-ह]?)?\s*[\]!'’*|]{0,3}$")
# A paragraph's first word; an amendment bracket can come before it ("[(ख) कोई मजिस्ट्रेट …").
MARKER = re.compile(r"^\[?(\(\s*(\d+[क-ह]?|[क-ह]{1,2}|[ivxl]+)\s*\)|परंतु|परन्तु|स्पष्टीकरण|दृष्टांत|उदाहरण)")
# A footnote's superscript number before such a start, read as a mark: "“[(ख)", "' [स्पष्टीकरण".
LEAD_MARK = re.compile(r"^[!'’‘“”*|]+\s*(?=\[|परंतु|परन्तु|स्पष्टीकरण)")
# A line ending in one of these words goes on with the number it names, so a "(3)" starting the
# next line is that number ("धारा 193 की उपधारा / (3) के अधीन"), not a sub-section marker.
REFERENCE_END = re.compile(r"(उपधारा|उपखंड|खंड|धारा|अध्याय|पैरा|स्तंभ|अनुच्छेद)$")
CITATION = re.compile(r"^\d{4}\s+का\s+\d+$")  # margin note "2023 का 45": an Act cited in the text
# A chapter's lettered sub-part, a short centred line: "क-समन", "ख—गिरफ्तारी का वारंट".
PART = re.compile(r"^([क-ह])\s*[-—–.]+\s*(\S.{0,60})$")


def part_title(line: dict) -> str | None:
    match = PART.match(line["text"].strip())
    # The fifth part is ङ, which OCR reads as ड (a twelfth part would be needed for ड).
    return f"{match[1].replace('ड', 'ङ')}—{match[2].strip()}" if match and line["x"] > 180 else None
END_PUNCT = ("।", ":", ";", "—", ":—", ",—")

# Clause markers: (1), (2) … sub-sections; (क), (ख) … clauses; (i), (ii) … sub-clauses.
CLAUSE_LETTERS = "कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह"
ROMANS = "i ii iii iv v vi vii viii ix x xi xii xiii xiv xv xvi xvii xviii xix xx".split()
# "(४ " with its ")" lost is a marker too.
LINE_MARKER = re.compile(r"^\(\s*([^()\s]{0,5})\s*\)|^\(([०-९]{1,2})(?=\s)")
# Numbers the OCR can misread unnoticed: a danda or Devanagari digit inside a number ("धारा 4।"
# for 111, "487।" for 1871, "उपधारा (६)"), or a sub-section "(0)". The Gazette prints numbers in
# Latin digits and a danda after a space.
SUSPECT_NUMBER = re.compile(r"[0-9]+[।|][0-9]*|[०-९]+|\(0\)")


def marker_kind(token: str) -> tuple[str, int] | None:
    if re.fullmatch(r"[0-9]{1,2}", token):
        return "1", int(token)
    if token in ROMANS:
        return "i", ROMANS.index(token) + 1
    if len(token) == 1 and token in CLAUSE_LETTERS:
        return "क", CLAUSE_LETTERS.index(token) + 1
    return None


def marker_text(kind: tuple[str, int]) -> str:
    return str(kind[1]) if kind[0] == "1" else ROMANS[kind[1] - 1] if kind[0] == "i" else CLAUSE_LETTERS[kind[1] - 1]


def fix_markers(lines: list[dict], number: str, name: str | None = None) -> list[str]:
    """Check the clause markers that start lines ("(क) (i) …" starts with two) against their
    sequence, and repair the ones the OCR misread: "(पं)" for (ii), "(ं)" for (i), "(को)" for (क),
    "(ड)" for (ङ) after (घ). A marker that is no marker is read as the one just before the next
    marker; failing that, as the next in the current list, unless the next marker continues
    that list. Each repair is reported."""
    notes = []
    found = []  # (line, start, end, token) for each marker at the start of a line
    previous = ""
    for line in lines:
        text = line["text"].strip()
        cites, previous = REFERENCE_END.search(previous), text
        if cites:
            continue  # "उपधारा / (3) के अधीन": a number cited, not a marker
        pos = 0
        while (m := LINE_MARKER.match(text[pos:])) and len(found) < 10_000:
            found.append((line, pos, pos + m.end(), (m[1] or m[2]).replace("]", "")))
            pos += m.end()
            pos += len(text[pos:]) - len(text[pos:].lstrip())
    last = {"1": 0, "क": 0, "i": 0}
    current = None
    for j, (line, a, b, token) in enumerate(found):
        if re.fullmatch(r"[0-9]{1,2}[क-ह]|[क-ह]{2}", token):
            continue  # an inserted sub-section or clause ("(1ख)", "(खक)"): outside the sequence
        kind = marker_kind(token)
        expected = [(t, last[t] + 1) for t in ("1", "क", "i")]
        if kind == ("क", CLAUSE_LETTERS.index("ड") + 1) and ("क", CLAUSE_LETTERS.index("ङ") + 1) in expected:
            kind = ("क", CLAUSE_LETTERS.index("ङ") + 1)
        elif kind is None:
            after = next((k for *_, t in found[j + 1:] if (k := marker_kind(t))), None)
            guess = [e for e in expected if after == (e[0], e[1] + 1)]
            if not guess and current and (after is None or after[0] != current or after[1] > last[current] + 1):
                guess = [(current, last[current] + 1)]
            if not guess:
                notes.append(f"{name or f'धारा {number}'}: clause marker \"({token})\" not understood: {line['text'][:50]}")
                continue
            kind = guess[0]
        if marker_text(kind) != token:
            notes.append(f"{name or f'धारा {number}'}: clause marker \"({token})\" read as ({marker_text(kind)}) — fixed")
        text = line["text"].strip()
        if text[a:b].strip() != f"({marker_text(kind)})":
            line["text"] = text[:a] + f"({marker_text(kind)})" + " " * (text[b - 1:b] != ")") + text[b:]
            # Later markers on this line have moved: re-read their positions.
            shift = len(line["text"]) - len(text)
            found[j + 1:] = [(l, a2 + shift, b2 + shift, t) if l is line else (l, a2, b2, t) for l, a2, b2, t in found[j + 1:]]
        last[kind[0]] = kind[1]
        if kind[0] == "1":
            last["क"] = last["i"] = 0
        elif kind[0] == "क":
            last["i"] = 0
        current = kind[0]
    return notes


# Recurring OCR slips the two readings share, fixed everywhere.
WORD_FIXES = {"प्रारभिक": "प्रारंभिक", "सं ०": "सं०", "दूद": "द्द", "रदद": "रद्द", "नि: शुल्क": "नि:शुल्क",
              # The PDFs print षड्यंत्र with a visible halant; OCR reads its ड as ड़.
              "षड़्यंत्र": "षड्यंत्र", "षड़यंत्र": "षड्यंत्र", "तात््विक": "तात्त्विक", "किन््तहीं": "किन्हीं", "किन्तहीं": "किन्हीं",
              # "दृ" read as "इ" ("इृष्टांत" is no word: इ never takes a vowel sign).
              "इृ": "दृ", "इष्टांत": "दृष्टांत", "इष्टात": "दृष्टांत",
              "अभिन्रास": "अभित्रास", "पश्चातवर्ती": "पश्चात्वर्ती", "अभिवाकू": "अभिवाक्",
              # The CrPC font's "र्माने": "जुर्माने का" is read "जुर्मानि" or "जुमनि".
              "जुर्मानि": "जुर्माने", "जुमनि": "जुर्माने",
              "रजिस्ट्री कृत": "रजिस्ट्रीकृत", "रजिस्ट्री करण": "रजिस्ट्रीकरण", "वस्तुं": "वस्तु", "समपह्त": "समपहृत", "सद्धाव": "सद्भाव", "तदूनुसार": "तद्नुसार",
              # The CrPC PDF doubles the व of वक्ता ("अधिववक्ता", in its own text layer too).
              "ववक्त": "वक्त", "विनिश्वय": "विनिश्चय", "अधिनिर्णीति": "अधिनिर्णीत", "स्वी कार": "स्वीकार",
              "स्वी कृ": "स्वीकृ", "समपहत": "समपहृत", "यधा": "यथा",
              "चिहिनत": "चिह्नित", "चिहन": "चिह्न", "अभिन्रस्त": "अभित्रस्त", "विर्द्ध": "विरुद्ध",
              # Headings, which have no second reading: margin headings (BNSS), chapter titles.
              "प्रारंक्िक": "प्रारंभिक", "तल्नाशी": "तलाशी", "तल्लाशी": "तलाशी", "सपत्ति": "संपत्ति",
              "जाचों": "जांचों", "मामल्रों": "मामलों", "नयूसेंस": "न्यूसेंस", "अधनीस्थ": "अधीनस्थ",
              "मजिस्ट्रैट": "मजिस्ट्रेट",
              # BNS headings: chapter 19 ("आपराधिक अभित्रास, …"), chapter 6's part ("… बलात् श्रम के विषय में").
              "अभितन्रास": "अभित्रास", "बल्नात्": "बलात्", "मिध्या": "मिथ्या",
              # IPC titles: हृ read as ह्म or ह्व, न inserted, स्र read as ख्र.
              "अभिनत्रास": "अभित्रास", "उपहतति": "उपहति", "ख्रोत": "स्रोत", "हृत्या": "हत्या", "अपह्वत": "अपहृत", "अपह्ृत": "अपहृत", "व्यपह्मत": "व्यपहृत",
              "किन्द्रीय": "केन्द्रीय",  # IPC footnotes
              # IPC chapter titles, whose markers are set in the title's larger type and so are read:
              # chapter 7 ("सेना ²[नौसेना और वायुसेना]"), chapter 18 ("संपत्ति ¹*** चिह्नों").
              "सेना 2 “नौसेना": "सेना [नौसेना", "संपत्ति 1 चिह्नों संबंधी": "संपत्ति *** चिह्नों संबंधी"}
# Recurring slips of one Act only (ACTS[act]["word_fixes"]), set by main() for the Act being split:
# kept apart from WORD_FIXES, so that no other Act's text changes.
ACT_FIXES: dict[str, str] = {}
# The visarga (ः) is printed like a colon and read as ":", sometimes as both ("पूर्णतः:").
VISARGA = re.compile("(?<=[ऀ-ॿ])ः?:ः?")

# CrPC sections whose wording in this (about 2016) edition may predate the Criminal Law
# (Amendment) Act, 2018: those it is known to have changed, plus any section citing the IPC
# rape provisions (section 376 and its sub-sections), whose lists that Act extended.
AMENDED_2018 = {"154", "173", "309", "374", "438", "439"}
NOTE_2018 = ("यह पाठ लगभग 2016 के संस्करण से है। दंड विधि (संशोधन) अधिनियम, 2018 ने इस धारा में "
             "परिवर्तन किया हो सकता है; 30 जून 2024 को प्रभावी पाठ के लिए अद्यतन आधिकारिक संस्करण देखें।")
NOTE_2019 = ("यह पाठ 2019 से पहले का है, जब यह संहिता जम्मू-कश्मीर पर लागू नहीं थी; जम्मू-कश्मीर पुनर्गठन "
             "अधिनियम, 2019 के बाद इसका विस्तार बदल गया।")
# The PDF prints the original section 41(2) again after section 41D (page 14): Act 5 of 2009 replaced
# it, and the new (2) is printed in section 41. The text stays as printed, with this caution.
# The IEA copy is from June 2018 (its last amendment footnoted is of 2013): it predates the
# Criminal Law (Amendment) Act, 2018, which changed the rape provisions §§53A and 146 cite, and the
# 2019 change to §1's extent.
IEA_AMENDED_2018 = {"53A", "146"}
NOTE_IEA_2018 = ("यह पाठ जून 2018 के संस्करण से है। दंड विधि (संशोधन) अधिनियम, 2018 ने इस धारा में परिवर्तन किया "
                 "हो सकता है; 30 जून 2024 को प्रभावी पाठ के लिए अद्यतन आधिकारिक संस्करण देखें।")
NOTE_IEA_2019 = ("यह पाठ 2019 से पहले का है, जब यह अधिनियम जम्मू-कश्मीर राज्य पर लागू नहीं था; जम्मू-कश्मीर "
                 "पुनर्गठन अधिनियम, 2019 के बाद इसका विस्तार बदल गया।")
# The CPC edition prints the Commercial Courts Act, 2015's changes into every suit's text, though
# its §16 makes them only for suits over commercial disputes of a specified value: where the
# general text is replaced or left out, it is printed nowhere in the edition.
CPC_NOTES = {
    "26": ("इस धारा की उपधारा (2) का परन्तुक वाणिज्यिक न्यायालय अधिनियम, 2015 (2016 का 4) की धारा 16 और अनुसूची से "
           "जोड़ा गया है; वह केवल निर्दिष्ट मूल्य के वाणिज्यिक विवादों के वादों पर लागू होता है।"),
    "35": ("इस प्रति में धारा 35 का वह पाठ छपा है जो वाणिज्यिक न्यायालय अधिनियम, 2015 (2016 का 4) की धारा 16 और अनुसूची "
           "ने रखा। वह पाठ केवल निर्दिष्ट मूल्य के वाणिज्यिक विवादों के वादों पर लागू होता है; बाकी वादों पर इस धारा का "
           "पहले वाला पाठ लागू है, जो इस प्रति में नहीं छपा।"),
    "35A": ("इस प्रति में इस धारा की उपधारा (2) नहीं छपी। वाणिज्यिक न्यायालय अधिनियम, 2015 (2016 का 4) की धारा 16 और "
            "अनुसूची ने उसका लोप केवल निर्दिष्ट मूल्य के वाणिज्यिक विवादों के वादों के लिए किया है; बाकी वादों पर वह "
            "लागू है, पर उसका पाठ इस प्रति में नहीं है।"),
}
# The First Schedule's rules and Orders that the Commercial Courts Act, 2015 changed, as their own
# footnotes say ("2016 के अधिनियम सं० 4 की धारा 16 और अनुसूची द्वारा प्रतिस्थापित/अंतःस्थापित").
CCA = "वाणिज्यिक न्यायालय अधिनियम, 2015 (2016 का 4) की धारा 16 और अनुसूची"
ONLY = "केवल निर्दिष्ट मूल्य के वाणिज्यिक विवादों के वादों पर लागू होता है"
RULE_REPLACED = (f"इस प्रति में यह नियम {CCA} के अनुसार बदला हुआ छपा है। वह बदलाव {ONLY}; बाकी वादों पर इस नियम का "
                 "पहले वाला पाठ लागू है, जो इस प्रति में नहीं छपा।")
RULE_ADDED = f"यह नियम {CCA} से जोड़ा गया है; यह {ONLY}।"
RULE_PART_ADDED = f"इस नियम में {CCA} से जोड़ा गया अंश {ONLY}।"
for rule in ("5-1", "8-1", "20-1"):
    CPC_NOTES[rule] = RULE_REPLACED
for rule in ("6-3A", "6-15A", "7-2A", "8-3A", "19-4", "19-5", "19-6"):
    CPC_NOTES[rule] = RULE_ADDED
for rule in ("8-5", "8-10", "18-2", "18-4"):
    CPC_NOTES[rule] = RULE_PART_ADDED
CPC_NOTES.update({
    "order-11": (f"इस प्रति में आदेश 11 का वह पाठ छपा है जो {CCA} ने रखा; वह {ONLY}। बाकी वादों पर पहले वाला आदेश 11 "
                 "लागू है, जिसका पाठ इस प्रति में नहीं छपा; उसके नियमों के शीर्षक नीचे इस प्रति की नियम-सूची से दिए गए हैं।"),
    "order-13A": f"यह आदेश {CCA} से जोड़ा गया है; यह {ONLY}।",
    "order-15": (f"{CCA} ने इस आदेश का लोप केवल निर्दिष्ट मूल्य के वाणिज्यिक विवादों के वादों के लिए किया है, पर इस प्रति में "
                 "यह आदेश छपा ही नहीं। बाकी वादों पर यह लागू है; इसके नियमों के शीर्षक नीचे इस प्रति की नियम-सूची से दिए गए हैं।"),
    "order-15A": f"यह आदेश {CCA} से रखा गया है; यह {ONLY}।",
})
# A rule of an Order the Act put in or replaced carries its Order's note, shortened.
CPC_ORDER_RULE_NOTES = {
    "11": f"इस प्रति में आदेश 11 का वह पाठ छपा है जो {CCA} ने रखा; वह {ONLY}। बाकी वादों पर पहले वाला आदेश 11 लागू है, जो इस प्रति में नहीं छपा।",
    "13A": f"आदेश 13क {CCA} से जोड़ा गया है; यह {ONLY}।",
    "15A": f"आदेश 15क {CCA} से रखा गया है; यह {ONLY}।",
}
NOTE_41D = ("इस धारा के अंत में छपी उपधारा (2) वास्तव में धारा 41 की पुरानी उपधारा (2) है, जिसे दंड प्रक्रिया "
            "संहिता (संशोधन) अधिनियम, 2008 (2009 का 5) ने बदल दिया था; नई उपधारा (2) धारा 41 में है। स्रोत PDF "
            "में यह यहीं छपी है, इसलिए यहां वैसे ही दिखाई गई है।")
# BNS §106(2) (hit and run) was left out of the notification that brought the BNS into force on
# 1 July 2024 (S.O. 850(E), 23 February 2024); no notification has brought it in since.
NOTE_BNS_106 = ("उपधारा (2) अभी लागू नहीं है: 1 जुलाई 2024 से भारतीय न्याय संहिता लागू करने वाली अधिसूचना "
                "(का.आ. 850(अ), 23 फरवरी 2024) में इसे छोड़ दिया गया था, और इसे लागू करने की कोई अधिसूचना "
                "दिसंबर 2026 तक नहीं आई है। पाठ राजपत्र में जैसा छपा है वैसा ही दिखाया गया है।")
# The IPC copy prints §376(2)'s omitted clause the wrong way round: a row of asterisks for (क)(i),
# which is in force, while (झ), which Act 22 of 2018 omitted (the English text's clause (i)), is
# still printed. The text stays as printed, with this caution (docs/TEXT-PIPELINE.md).
NOTE_IPC_376 = ("इस प्रति में उपधारा (2) के खंड (क) का उपखंड (i) तारांकन (* * *) से हटा हुआ दिखाया गया है और "
                "खंड (झ) (सोलह वर्ष से कम आयु की स्त्री से बलात्संग) छपा है; वास्तव में बात उलटी है। दंड विधि (संशोधन) "
                "अधिनियम, 2018 (2018 का 22) की धारा 4 ने खंड (झ) का लोप किया था (अंग्रेजी पाठ में यही “खंड (i)” है, "
                "जिसका उल्लेख फुटनोट में है) और यह मामला नई उपधारा (3) में रखा, जो इस धारा के अंत में “जो कोई, सोलह "
                "वर्ष से कम आयु की…” वाले पैरा के रूप में बिना संख्या के छपी है। खंड (क) का उपखंड (i) (जिस पुलिस थाने "
                "में पुलिस अधिकारी नियुक्त है, उसकी सीमाओं के भीतर बलात्संग) लागू रहा; भारतीय न्याय संहिता की धारा "
                "64(2)(क)(i) में भी यही है। पाठ स्रोत PDF में जैसा छपा है वैसा ही दिखाया गया है।")


def clean(text: str) -> str:
    for wrong, right in WORD_FIXES.items():
        text = text.replace(wrong, right)
    # Sequences no Hindi word contains, left by OCR: a double halant, where a letter printed
    # with a visible halant is also read twice ("किनन््हीं", "पन््द्रह"), a halant after a vowel
    # sign ("अवरु्द्ध"), two vowel signs on one letter ("अभिगूृहीत").
    text = re.sub("([\u0915-\u0939])\\1\u094d\u094d", "\\1\u094d", text)
    text = re.sub("\u094d{2,}", "\u094d", text)
    text = re.sub("([\u093e-\u094c])\u094d", r"\1", text)
    text = text.replace("\u0942\u0943", "\u0943")
    for wrong, right in WORD_FIXES.items():  # again: the halant removed above can complete a slip ("जु्मनि")
        text = text.replace(wrong, right)
    for wrong, right in ACT_FIXES.items():
        text = text.replace(wrong, right)
    # A colon inside a word or after a bare letter is the visarga ("पुन:", "अंशत:", "दु:साहसिक");
    # after a vowel sign or halant it is a colon ("है:", "अर्थात्:—").
    text = VISARGA.sub(lambda m: "\u0903" if "\u0903" in m[0] or re.match("[\u0915-\u0939\u093c]", text[m.start() - 1])
                       or re.match("[\u0900-\u097f]", text[m.end():m.end() + 1]) else m[0], text)
    text = re.sub(r"\((\w{1,4})\]\)", r"(\1)", text)  # "(1])" → "(1)"
    text = re.sub("इल[ल्र]+ैक्ट्रानिक", "इलैक्ट्रानिक", text)  # "इललैक्ट्रानिक", "इलरैक्ट्रानिक"
    text = re.sub("प्रथमद्?ष्ट्या", "प्रथमदृष्ट्या", text)  # the "दृ" of प्रथमदृष्ट्या lost
    text = re.sub("प्रथमदृष्ट[\u094dय\u093c]+ा", "प्रथमदृष्ट्या", text)  # CrPC: "प्रथमदृष्टय़ा", as षडय़ंत्र
    # षड्यंत्र: the CrPC typeface prints it "षडय़ंत्र", read as "षडयंत्र", "षडयुंत्र", "षडयृंत्र".
    text = re.sub("षडय\u093c?[\u0941\u0943]?ंत्र", "षड्यंत्र", text)
    text = text.replace("अन्तर्ग्स्त", "अन्तर्ग्रस्त")
    # The BNS type's "प्रे" of दुष्प्रेरण, दुष्प्रेरक, दुष्प्रेरित, which both OCR models read "प्ररे" or "प्रर".
    text = re.sub("दुष्प्ररे?", "दुष्प्रेर", text)
    text = text.replace("दृव", "द्व")  # "दृवारा": no word has दृ before व
    text = re.sub("(?<![\u0900-\u097f])हए(?![\u0900-\u097f])", "हुए", text)
    text = re.sub("शर्ते(?![\u0900-\u097f])", "शर्तें", text)  # the CrPC's bindu, small in its type
    # "धारा 41। की": a "1" OCR read as "।" next to digits put back from the PDF (CrPC).
    text = re.sub("(?<=[0-9])।(?=\\s?(?:के|की|का|और|से|या|में|तक)(?![\u0900-\u097f]))", "", text)
    # Words broken before their क्ष: "परी क्षा", "निरी क्षण", "पुनरी क्षण" (but "की क्षति" is two words).
    text = re.sub("(परी|प्रती|समी|निरी|पुनरी) (क्ष)", r"\1\2", text)
    # The CrPC font's "रद्द" read as "रह": "रद्द कर देगा", "रद्द करना" (but "रह गया", "रह चुका").
    text = re.sub("(?<![\u0900-\u097f])रह(?= कर (?:देगा|सकता|सकेगा|दिया)| करना| किया)", "रद्द", text)
    # A row of asterisks marking omitted text ("*      *      *", IPC §4) is read as "न न न न न".
    if re.fullmatch(r"\*?\s*न(?:\s+[न*]){2,}\s*", text):
        return "* * * * *"
    # A stray "$" is never part of the Hindi text (BNSS §1 prints a broken glyph "ps" there).
    return re.sub(r"[0-9]*\$", "", text)


def latin_id(number: str) -> str:
    """'41क' → '41A', '105ठ' → '105L', '173' → '173'."""
    base, letters = re.match(r"(\d+)(.*)", number.replace("ड", "ङ")).groups()
    return base + "".join(chr(ord("A") + LETTERS.index(ch)) for ch in letters if ch in LETTERS)


# extracted/<act>/verified.csv lists what a person has proofread against the PDF, one row each:
# a section by its number ("41A" or "41क"), and the other items by kind and id: "rule:21-58",
# "form:B-4A", "schedule-1:223" (a page of the First Schedule), "annex".
PROOFREAD_KINDS = ("rule", "form", "schedule-1", "annex")


def proofread_rows(act: str) -> list[str]:
    """Every id in extracted/<act>/verified.csv, as written."""
    path = Path(f"extracted/{act}/verified.csv")
    if not path.exists():
        return []
    return [row["section"].strip() for row in csv.DictReader(path.open(encoding="utf-8")) if row["section"].strip()]


def proofread_kind(value: str) -> str | None:
    """The kind of a verified.csv id ("rule:21-58" → "rule"), or None for a section."""
    kind = value.partition(":")[0]
    return kind if kind in PROOFREAD_KINDS else None


def proofread_items(act: str, kind: str) -> set[str]:
    """The ids of one kind of item listed in verified.csv: "rule" → {"21-58", …}; "annex" → {""}."""
    return {value.partition(":")[2] for value in proofread_rows(act) if proofread_kind(value) == kind}


def unknown_proofread(act: str, kind: str, ids: set[str]) -> list[str]:
    """A problem line for every verified.csv id of this kind that names no such item."""
    return [f"verified.csv: no {kind} \"{i}\"" for i in sorted(proofread_items(act, kind) - ids)]


def load_pages(act: str) -> list[dict]:
    pages = []
    for page in ACTS[act]["pages"]:
        path = Path(f"extracted/{act}/pages/page-{page:03d}.json")
        if path.exists():
            pages.append(json.loads(path.read_text(encoding="utf-8")))
    return pages


# --- tables ----------------------------------------------------------------------

TABLE_MARK = "\u2063"  # starts the stand-in line for a table in a section's lines


def load_tables(act: str) -> list[dict]:
    """The tables scripts/ocr_tables.py rebuilt, column by column."""
    return [json.loads(p.read_text(encoding="utf-8")) for p in sorted(Path(f"extracted/{act}/tables").glob("*.json"))]


def table_line(tables: list[dict], placed: set[int], page_no: int, line: dict) -> dict | bool | None:
    """For a body line where a table is printed: the first such line becomes the table's stand-in,
    the rest are dropped (False). None for a line outside every table."""
    for k, table in enumerate(tables):
        for page, top, _rows, bottom in table["parts"]:
            if page == page_no and top <= line["y"] < bottom:
                if k in placed:
                    return False
                placed.add(k)
                return dict(line, text=f"{TABLE_MARK}{k}")
    return None


def place_tables(paras: list[str], tables: list[dict]) -> tuple[list[str], list[dict]]:
    """Take the tables' stand-ins out of the paragraphs; each table is placed before paragraph `at`."""
    text, placed = [], []
    for para in paras:
        if para.startswith(TABLE_MARK):
            table = tables[int(para[1:])]
            placed.append({"at": len(text), "caption": table["caption"], "head": table["head"], "rows": table["rows"]})
        else:
            text.append(para)
    return text, placed


def table_cell(text: str) -> str:
    text = clean(text)
    text = re.sub(r"\s*\.{2,}\s*|(?<=,)\.+", " ", text)   # specks in the ruled columns: "घाटवाल,... आदि"
    text = text.replace("|", "।")
    text = re.sub(r"(?<=[\u0900-\u097f])- (?=[\u0900-\u097f])", "-", text)  # "गृह- अतिचार" across a line end
    return re.sub(r"\s+", " ", text).strip()


# --- paragraphs ----------------------------------------------------------------

# The IPC numbers some lists in words: "पहला—", "दूसरा—" … (§§ 21, 320, 370).
ORDINAL = re.compile(r"^\[?(पहला|दूसरा|तीसरा|चौथा|पांचवां|छठा|छठवां|सातवां|आठवां|नवां|दसवां|ग्यारहवां|बारहवां)\s*—")
CLAUSE_END = re.compile(r"(?:[।:;,—]|[;,]\s*(?:या|और|अथवा|तथा))\]?\s*$")
HEADING = re.compile(r"^[\W\d]*(दृष्टांत|दृष्टान्त|उदाहरण|स्पष्टीकरण)[\W\d]*$")


def standalone(line: dict, left: float) -> bool:
    """A centred "दृष्टांत", or a row of asterisks marking omitted text: a paragraph of its own."""
    if not line:
        return False
    text = clean(line["text"])
    return text == "* * * * *" or (line["x"] > left + 100 and bool(HEADING.match(text)))


def paragraphs(lines: list[dict], left: float, hanging: bool = True, keep_hyphen: bool = False,
               relative_indent: bool = False) -> list[str]:
    """Join wrapped lines into paragraphs.

    A paragraph starts at a sub-section, clause or proviso marker; at a line that is
    indented after a line ending a sentence; or at a line that moves back out to the left
    of the current paragraph's continuation lines ("और उसका सार ..." after a list of clauses).
    The Gazette (BNSS) sets clauses with a hanging indent, so a line back at the margin after a
    one-line clause is new text; the CrPC wraps clauses to the margin (hanging=False), so there
    it is new text after a line that ends a clause, or after a short clause line (a clause line
    wraps only when it is full: "(ख) जनजाति क्षेत्रों को," then "लागू नहीं होंगे, …").
    A marker right after a line ending "उपधारा", "खंड" … is the number that line cites.
    With keep_hyphen (ACTS[act]["keep_line_hyphens"]), a compound broken at its hyphen keeps it
    ("एक-" / "दूसरे" → "एक-दूसरे"): these Word-made texts never hyphenate a word at a line end.
    With relative_indent (ACTS[act]["relative_indent"]), a line indented past the current paragraph's
    own continuation lines after a sentence end starts a new paragraph, also inside an indented block
    (the IEA sets §32's clauses and illustrations at 108pt, each paragraph's first line at 144)."""
    out: list[list[str]] = []
    cont_x = first_x = None
    prev_line: dict = {}
    for line in lines:
        text, x = line["text"].strip(), line["x"]
        prev = out[-1][-1] if out else ""
        cites = REFERENCE_END.search(prev.strip())
        clause_ended = (not hanging and prev_line.get("short") and x <= left + 4 and not cites
                        and bool(out) and re.match(r"^\([^0-9)]", out[-1][0]))
        new = (
            not out
            or text.startswith(TABLE_MARK) or prev.startswith(TABLE_MARK)
            or (MARKER.match(text) and not cites)
            or ORDINAL.match(text)
            or clause_ended
            or (cont_x is not None and x < cont_x - 8)
            # A one-line clause, then text back at the left edge (more than one indent step).
            or (cont_x is None and first_x is not None and x < first_x - 30 and (hanging or prev.endswith(END_PUNCT)))
            or (x > left + 12 and prev.rstrip("]").endswith(END_PUNCT) and (cont_x is None or cont_x < left + 8))
            or (relative_indent and cont_x is not None and x > cont_x + 12 and prev.rstrip("]").endswith(END_PUNCT))
            # A heading or an asterisk row stands alone: glued to what follows, its indented next line
            # would set the paragraph's margin, and the line after it split the sentence.
            or standalone(line, left) or standalone(prev_line, left)
        )
        if (new and cont_x is not None and x < cont_x - 8 and len(out[-1]) > 1 and prev_line["x"] > x + 8
                and re.search("[\u0900-\u0963]$", prev) and CLAUSE_END.search(out[-1][-2])
                and not MARKER.match(text) and not ORDINAL.match(text) and not standalone(line, left)):
            # Back out to the left in mid-sentence, after an indented line that followed the end of
            # a clause: that line was not this paragraph's continuation but the first line of a new
            # one ("छठवां—" after "पांचवां—…; या").
            out.append([out[-1].pop(), text])
            cont_x, first_x = x, prev_line["x"]
        elif new:
            out.append([text])
            cont_x, first_x = None, x
        else:
            out[-1].append(text)
            cont_x = x if cont_x is None else min(cont_x, x)
        prev_line = line
    joined = []
    for para in out:
        text = ""
        for part in para:
            text = (text + part if keep_hyphen else text[:-1] + part) if text.endswith("-") and not text.endswith(" -") \
                else (text + " " + part if text else part)
        joined.append(re.sub(r"\s+", " ", text).strip())
    return [p for p in joined if p]


# --- second-reading flags -------------------------------------------------------

def has_letters(token: str) -> bool:
    return bool(re.search(r"[ऀ-ॣ०-ॿ]", token)) and not re.fullmatch(r"[\d\W]+", token)


def number_flags(page: dict) -> dict[int, list[str]]:
    """Body lines with a number that may be misread (SUSPECT_NUMBER), for checking in the PDF."""
    flags: dict[int, list[str]] = {}
    for i, line in enumerate(page["body"]):
        text = LINE_MARKER.sub("", line["text"].strip())  # clause markers are checked by sequence
        for m in SUSPECT_NUMBER.finditer(text):
            flags.setdefault(i, []).append(f"अंक जांचें ({m[0]}): {line['text']}")
    return flags


def page_flags(page: dict) -> dict[int, list[str]]:
    """Words where the second reading differs from the first, keyed by body-line index."""
    if not page.get("b"):
        return {}
    a = [(i, tok) for i, line in enumerate(page["body"]) for tok in clean(line["text"]).split()]
    b = clean(page["b"]).split()
    flags: dict[int, list[str]] = {}
    matcher = difflib.SequenceMatcher(a=[t for _, t in a], b=b, autojunk=False)
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal" or i1 == i2:
            continue
        words = [t for _, t in a[i1:i2]]
        other = b[j1:j2]
        if not any(has_letters(w) for w in words + other):
            continue  # numbers and punctuation: handled by the number repair / text layer
        if all(len(re.sub(r"\W", "", w)) <= 2 for w in words + other):
            continue  # one-letter clause markers and fragments: too short to judge out of context
        line = page["body"][a[i1][0]]
        # "@page:y" locates the line, so a reviewer can see it in the PDF.
        flags.setdefault(a[i1][0], []).append(f"{' '.join(words)} ⟷ {' '.join(other) or '∅'} @{page['page']}:{line['y']}")
    return flags


# --- BNSS -------------------------------------------------------------------------

BNSS_START = re.compile(r"^(\d{0,3})\s*\.\s*(.*)$")

def margin_blocks(page: dict) -> list[tuple[float, str]]:
    """Margin headings on a Gazette page as (top y, text), citations left out."""
    blocks: list[list[dict]] = []
    for side in ("left", "right"):
        prev = None
        for line in sorted(page.get(side, []), key=lambda l: l["y"]):
            if CITATION.match(line["text"]):
                prev = None
                continue
            # A heading ends with "।", and the next one can follow straight after it. Until its "।" a heading
            # goes on across a gap of up to two lines: some pages set its lines further apart (BNS page
            # 103), and OCR can lose one of its lines (BNS 19, BNSS 216).
            if prev is None or line["y"] - (prev["y"] + prev["h"]) > 26 or re.search(r"[।|]\s*$", prev["text"]):
                blocks.append([line])
            else:
                blocks[-1].append(line)
            prev = line
    return [(b[0]["y"], re.sub(r"\s+", " ", " ".join(l["text"] for l in b)).strip()) for b in blocks]


def heading_title(text: str) -> str:
    return re.sub(r"\s*[।|.]\s*$", "", text).strip()


def margin_title(text: str) -> str:
    """A margin heading: specks in the narrow margin column are read as dots ("परिवाद .... वाले")."""
    return heading_title(re.sub(r"\s+", " ", re.sub(r"(?<![0-9])[._]+(?![0-9])", " ", text)))


def read_as(read: str, number: int) -> bool:
    """True when OCR may have read `number` as `read`: in the Gazette's type each 1 is kept, read
    as 4 or lost ("45" for 115, "42" for 112, "406" for 106)."""
    return bool(read) and re.fullmatch("".join("[14]?" if d == "1" else d for d in str(number)), read) is not None


# A BNS sub-heading inside a chapter, centred above the section it starts: "उपहति के विषय में".
SUBHEADING = re.compile(r"विषय(?:ों)?\s+में$")
# The Evidence Acts group their chapters into Parts: a centred "भाग 2" above "अध्याय", its number
# sometimes lost in OCR; the IEA prints the Part's title under it.
DIVISION = re.compile(r"^[\W]{0,3}भाग\s*(\d+)?\s*[\W]{0,3}$")


def loose_subheading(text: str) -> bool:
    """A sub-heading that doesn't end "… के विषय में" (the Evidence Acts: "निकटता से संबद्ध तथ्य",
    "स्वीकृतियां"), for Acts with "any_subheading": a short line that is no clause marker, no
    "दृष्टांत" and ends no sentence. Only asked of a centred line right above a section start."""
    return (not MARKER.match(text) and not HEADING.match(clean(text)) and not re.search(r"[।|:;,—-]\s*$", text)
            and len(text.split()) <= 14)


def split_gazette(act: str, pages: list[dict]) -> tuple[list[dict], list[dict], list[str]]:
    cfg = ACTS[act]
    problems: list[str] = []
    sections: list[dict] = []
    chapters: list[dict] = []
    expected = 1
    current = None
    pending_chapter = None  # chapter number seen, title lines still being collected
    divisions: list[dict] = []  # "भाग N" (Acts with "divisions")
    pending_division = None  # a Part seen, its first chapter not yet
    # Every line that looks like a section start ("173. …", indented), in order, so a start whose
    # printed number was misread ("45." for 115, "247." for 241, "." for 111) can be placed by
    # the start after it.
    starts = [(pi, i, m[1]) for pi, page in enumerate(pages) for i, line in enumerate(page["body"])
              if line["x"] > cfg["start_x"] and (m := BNSS_START.match(line["text"].strip()))]
    after = {(pi, i): starts[k + 1][2] if k + 1 < len(starts) else "" for k, (pi, i, _) in enumerate(starts)}

    tables = load_tables(act)
    placed: set[int] = set()
    first = {(pi, i) for pi, i, _ in starts}

    def subheading(pi: int, i: int, text: str) -> bool:
        """A centred "… के विषय में" line with a section starting on the next line. With
        "any_subheading", any centred heading there (a long one starts left of 200)."""
        lines = pages[pi]["body"]
        following = (pi, i + 1) if i + 1 < len(lines) else (pi + 1, 0)
        if cfg.get("any_subheading") and lines[i]["x"] > cfg["start_x"] + 20 and loose_subheading(text) and following in first:
            return True
        return lines[i]["x"] > 200 and bool(SUBHEADING.search(text)) and not MARKER.match(text) and following in first

    for pi, page in enumerate(pages):
        flags = page_flags(page)
        for i, extra in number_flags(page).items():
            flags.setdefault(i, []).extend(extra)
        headings = margin_blocks(page)
        lines = page["body"]
        for i, line in enumerate(lines):
            slot = table_line(tables, placed, page["page"], line)
            if slot is not None:
                if slot and current is not None:
                    current["lines"].append(slot)
                continue
            text = line["text"].strip()
            if cfg.get("divisions"):
                division = DIVISION.match(text)
                if division:
                    # A Part: kept on the chapter after it, numbered in sequence as the chapters are.
                    pending_division = {"number": str(len(divisions) + 1)}
                    if division[1] and division[1] != pending_division["number"]:
                        problems.append(f"भाग {pending_division['number']}: printed number read as \"{division[1]}\" "
                                        f"(page {page['page']}) — fixed")
                    divisions.append(pending_division)
                    current = None
                    continue
                if pending_division is not None and not CHAPTER.match(text):
                    # The Part's title, when it has one, up to its first chapter.
                    pending_division["title_hi"] = (pending_division.get("title_hi", "") + " " + text).strip()
                    continue
            chap = CHAPTER.match(text)
            if chap:
                # The Act's chapters run in sequence with no inserted ones; the printed number is
                # sometimes misread ("7" for 11) or lost.
                number = str(int(chapters[-1]["number"]) + 1) if chapters else "1"
                if chap[1] and chap[1] != number:
                    problems.append(f"अध्याय {number}: printed number read as \"{chap[1]}\" (page {page['page']}) — fixed")
                pending_chapter = {"number": number, **({"division": pending_division} if pending_division else {}),
                                   "title_hi": "", "sections": []}
                pending_division = None
                chapters.append(pending_chapter)
                current = None
                continue
            start = BNSS_START.match(text) if line["x"] > cfg["start_x"] else None
            number = None
            if start:
                n = int(start[1]) if start[1] else None
                if n != expected and read_as(after[(pi, i)], expected + 1):
                    number = expected  # the next start is expected + 1: this one's number was misread
                    problems.append(f"धारा {expected}: printed number read as \"{start[1]}.\", placed by the next "
                                    f"section (page {page['page']}) — fixed")
                elif n != expected and read_as(start[1], expected):
                    number = expected
                    problems.append(f"धारा {expected}: printed number read as \"{start[1]}.\", a misread 1 "
                                    f"(page {page['page']}) — fixed")
                elif n is not None and expected <= n <= expected + 10:
                    # Within a few of the expected number: one missed start must not make every
                    # later section unreachable.
                    number = n
            part = part_title(line) if number is None else None
            if not part and number is None and subheading(pi, i, text):
                part = text
                # A heading on two lines (BNS 357: "असहाय व्यक्ति … की संविदा / का भंग के विषय में"): its
                # first line, set as wide as the body, went to the section before. Take it back when it
                # sits right above, under a paragraph's space, and ends no sentence.
                above = lines[i - 1] if i >= 2 else None
                if (above is not None and current is not None and current["lines"] and current["lines"][-1] is above
                        and line["y"] - above["y"] < 20 and above["y"] - lines[i - 2]["y"] > 22
                        and not re.search(r"[।:;,—]\s*$", above["text"])):
                    part = current["lines"].pop()["text"].strip() + " " + text
                # Right under the chapter's title, which also ends "… के विषय में" (BNS chapter 4:
                # "दुष्प्रेरण, आपराधिक षड़यंत्र और प्रयत्न के विषय में", then "दुष्प्रेरण के विषय में").
                if pending_chapter is not None and not pending_chapter["sections"] and not SUBHEADING.search(pending_chapter["title_hi"]):
                    part = None
            if part and chapters:
                chapters[-1].setdefault("parts", []).append({"title_hi": part, "from": str(expected)})
                continue
            if number is None and pending_chapter is not None and not pending_chapter["sections"]:
                # Every line between "अध्याय N" and its first section is the chapter's title.
                if not MARKER.match(text):
                    pending_chapter["title_hi"] = (pending_chapter["title_hi"] + " " + text).strip()
                    continue
            if number is not None:
                for missing in range(expected, number):
                    problems.append(f"धारा {missing} not found (before page {page['page']})")
                title = min(headings, key=lambda h: abs(h[0] - line["y"]), default=(None, ""))
                found_title = title[1] if title[0] is not None and abs(title[0] - line["y"]) < 12 else ""
                if not found_title and str(number) in cfg.get("faint_titles", {}):
                    found_title = cfg["faint_titles"][str(number)]
                    problems.append(f"धारा {number}: margin heading printed too faint for OCR, read by eye (page {page['page']})")
                elif not found_title:
                    problems.append(f"धारा {number}: no margin heading (page {page['page']})")
                current = {
                    "number": str(number),
                    "chapter": chapters[-1]["number"] if chapters else "",
                    "title_hi": margin_title(found_title),
                    "lines": [dict(line, text=start[2])],
                    "pages": [page["page"]],
                    "flags": list(flags.get(i, [])),
                }
                sections.append(current)
                if chapters:
                    chapters[-1]["sections"].append(str(number))
                expected = number + 1
                continue
            if current is not None:
                current["lines"].append(line)
                if page["page"] not in current["pages"]:
                    current["pages"].append(page["page"])
                current["flags"] += flags.get(i, [])

    for n in range(expected, cfg["last"] + 1):
        problems.append(f"धारा {n} not found (end of text)")
    lefts = sorted(round(l["x"]) for s in sections for l in s["lines"])
    left = lefts[len(lefts) // 4] if lefts else 128
    for s in sections:
        problems += fix_markers(s["lines"], s["number"])
        # The Gazette text has no square brackets: one after a number is OCR noise ("धारा 311]").
        text_hi, s["tables"] = place_tables(paragraphs(s.pop("lines"), left, keep_hyphen=cfg.get("keep_line_hyphens", False)), tables)
        s["text_hi"] = [re.sub(r"(?<=[0-9])\]", "", t) for t in text_hi]
    for c in chapters:
        c["title_hi"] = clean(heading_title(c["title_hi"]))
        if c.get("division", {}).get("title_hi"):
            c["division"]["title_hi"] = clean(heading_title(c["division"]["title_hi"]))
    return sections, chapters, problems


# --- CrPC -------------------------------------------------------------------------

# "154. शीर्षक—(1) …", "[41क. …" for an inserted section (the dot is sometimes lost in OCR).
# "ड" is how the OCR reads the letter ङ in "105ङ", or "ड:" (IPC "489ङ.").
CRPC_START = re.compile(r"^\W{0,3}\[?\s*(\d{1,3}[क-ठड]{0,2})\s*[.,:]*\s+(\S.*)$")
LAYER_MARKER = re.compile(r"\((?:[ivxl]+|[0-9]{1,2}[क-ह]?|[क-ह]{1,2})\)")
# A bracketed token in an OCR line that may be a marker: "(1)", "(क)", "(ii)", and the misread
# ones "()", "(!)", "(])", "(ए)".
OCR_MARKER = re.compile(r"\([^()\s]{0,5}\)")


def layer_markers(act: str, page_no: int) -> list[tuple[float, float, str]]:
    """Clause and sub-section markers in the PDF's own text layer (CrPC, IPC), which has them right
    where OCR misreads the small type ("(ए)" for "(i)", "()" for "(1)"): (x, y, marker), in reading order."""
    out = []
    for w in pdf_text_layer(Path(ACTS[act]["pdf"]), page_no):
        for m in LAYER_MARKER.finditer(w.text):
            out.append((w.x0, w.y0, m[0]))
    return out


def take_layer_markers(line: dict, markers: list[tuple[float, float, str]]) -> None:
    """Replace the bracketed tokens of a line by the text layer's markers on the same line, when
    there are as many of each: they are the same markers, in the same order."""
    ocr = list(OCR_MARKER.finditer(line["text"]))
    if not ocr:
        return
    layer = [mk for x, y, mk in sorted(markers) if abs(y - line["y"]) < 6]
    if len(layer) != len(ocr):
        return
    text = line["text"]
    for m, marker in reversed(list(zip(ocr, layer))):
        text = text[:m.start()] + marker + text[m.end():]
    line["text"] = text


# The dash that ends a section's heading; OCR sometimes reads it as a hyphen ("सकेंगे-(1)").
HEAD_DASH = re.compile(r"—|-(?=\s*[(‘'\"])")


# Where a number is, in an OCR line whose digits did not line up with the PDF's: a run of digits,
# with a lost "1" read as "।" or "]" inside it ("87।" for 1871), or a lone "।" / "]" standing
# for a number ("धारा । या धारा 3" for "धारा 11 या धारा 13"), or nothing where a number was
# ("1872 (1872 का 1)" read "872 (872 का )", "स्पष्टीकरण 1—" read "स्पष्टीकरण —").
DIGIT_SLOT = re.compile(r"[0-9#][0-9।|\]#]*|(?<=\s)[।|\]](?=[\s,;])|(?<=का )(?=\))|(?<=स्पष्टीकरण )(?=—)")


def restore_digits(text: str, digits: list[str]) -> str | None:
    """Put the PDF text layer's numbers into the line, one per slot, when the slots match them:
    as many slots as numbers, and the digits OCR did read in each slot found, in order, in its
    number ("3" in 13, "87" in 1871)."""
    slots = list(DIGIT_SLOT.finditer(text))
    if len(slots) != len(digits):
        return None
    for slot, number in zip(slots, digits):
        read = re.sub(r"[^0-9]", "", slot[0])
        if not re.search(".*".join(map(re.escape, read)), number):
            return None
    for slot, number in reversed(list(zip(slots, digits))):
        text = text[:slot.start()] + number + text[slot.end():]
    return text


def plain_footnotes(act: str, page_no: int, notes: list[dict], foot_y: float | None, owners: list[tuple[float, dict]],
                    current: dict) -> list[tuple[list[dict], str]]:
    """The footnotes on a CrPC or IPC page (its lines below the footnote rule), each with the
    sections (or forms) it belongs to: those whose text has its marker. The text layer has both
    numbers: the superscript marker in the text and the footnote's own number at the margin, each
    set in its own size (ACTS[act]["footnote_sizes"]). A footnote without a marker found goes to
    `current`, the page's last one. `owners` is the (y, owner) of each body line on the page."""
    sizes = ACTS[act]["footnote_sizes"]
    # The row's numbers replace the citation only when it opens the footnote, not one cited inside it.
    cite_first = ACTS[act].get("citation_first", False)
    # On the Act's first page, a footnote whose markers all stand above its first section is the
    # preamble's, which the site doesn't show: it is left out.
    drop_preamble = ACTS[act].get("drop_preamble_notes", False) and page_no == min(ACTS[act]["pages"])
    layer = [w for w in pdf_text_layer(Path(ACTS[act]["pdf"]), page_no) if re.fullmatch(r"[0-9]{1,4}", w.text)]
    marks: dict[str, list[float]] = {}  # a footnote can be cited more than once on a page
    for w in layer:
        if len(w.text) <= 2 and sizes["mark"][0] <= w.y1 - w.y0 < sizes["mark"][1] and foot_y is not None \
                and w.y0 < foot_y - sizes.get("rule_gap", 2):
            marks.setdefault(w.text, []).append(w.y0)
    for number, ys in ACTS[act].get("extra_marks", {}).get(page_no, {}).items():
        marks.setdefault(number, []).extend(ys)  # markers the layer sets at body size, found by eye
    numbers = [(w.text, w.y0) for w in layer
               if len(w.text) <= 2 and w.y1 - w.y0 < sizes["number"] and w.x0 < 80 and foot_y is not None and w.y0 >= foot_y - 3]
    page_notes: list[list] = []  # [number, section, text]
    for line in notes:
        # The footnote's fixed words, as OCR varies them ("अधनियम", "सं0", "2005के").
        text = re.sub(r"अधनियम|अधिनिय(?= )", "अधिनियम", line["text"])
        text = re.sub(r"सं\s?[0०](?=\s)|सं(?= [0-9])", "सं०", text)
        text = re.sub(r"(?<=[0-9])(?=के )", " ", re.sub(r"^\W*[०-९]+\.", "", text))
        # "{year} के अधिनियम सं० {no.} की धारा {section} द्वारा …": the three numbers from
        # the text layer's row (OCR loses their 1s), the words after them from OCR.
        row = [w.text for w in sorted(layer, key=lambda w: w.x0)
               if abs(w.y0 - line["y"]) < 4 and w.y1 - w.y0 >= sizes["row"]]  # not the footnote's own number
        act = re.search(r"के\s+अधिनियम\s+सं\s?०.*?की\s+धारा\s+\S+\s+(?=और|द्वारा)", text)
        if act and len(row) >= 3 and re.fullmatch(r"(19|20)[0-9]{2}", row[0]) \
                and not (cite_first and re.search("[ऀ-ॿ]", text[:act.start()])):
            text = f"{row[0]} के अधिनियम सं० {row[1]} की धारा {row[2]} " + text[act.end():]
        elif line.get("unsure"):
            text = restore_digits(text, line["pdf_digits"]) or text
        text = re.sub(r"^[^ऀ-ॿ\d(“‘]*", "", text).strip()
        number = next((n for n, y in numbers if abs(y - line["y"]) < 4), None)
        if number:
            # "2 ]1980 के …", or the number run into the year: "11978 के …" for "1 1978".
            text = re.sub(rf"^{number}(?=(?:19|20)[0-9]{{2}}\b)|^[0-9]{{1,2}}(?:\s+|(?=[^0-9\s]))", "", text)
            text = re.sub(r"^[^ऀ-ॿ\d(“‘]*", "", text)
        text = re.sub(r"(?<=[0-9])।(?=\s)", "", clean(text))
        if number or not page_notes:
            owners_of = []
            for y_mark in marks.get(number, []):
                above = [s for y, s in owners if y <= y_mark + 3]
                if above and above[-1] not in owners_of:
                    owners_of.append(above[-1])
            page_notes.append([number, [] if drop_preamble and marks.get(number) and not owners_of
                               else owners_of or [current], text])
        else:
            page_notes[-1][2] += " " + text
    return [(owners_of, text) for _number, owners_of, text in page_notes if owners_of]


# A lettered rule's number as OCR reads it (CPC): the layer's digits, then the letter apart, after a
# stray "उ" (the 3 read again) or "।" ("3 उख", "1 ।ग"); or the letter first, after an amendment
# bracket ("[क 11", "[उक 3").
LETTERED_START = re.compile(r"^(?P<pre>\W{0,3}\[?\s*)(?P<n>\d{1,3})\s+[\[।]?\s*उ?(?P<l>[क-ठ])\s+(?P<rest>\S.*)$")
LETTERED_LABEL = re.compile(r"^(?P<pre>\W{0,2}\[?\()उ?(?P<l>[क-ठ])\)\s+(?P<n>\d{1,2})\s+(?P<rest>\S.*)$")
# A sub-rule's digit placed again after its label: "(1) 1 जहां", "[(1क) 1 यदि" (CPC rules).
REPEATED_DIGIT = re.compile(r"^(\[?\((\d+)[क-ठ]?\))\s+\2\s+(?=\S)")
LETTER_FIRST = re.compile(r"^(?P<pre>\W{0,2}\[)\s*उ?(?P<l>[क-ठ])\s+(?P<n>\d{1,3})\.?\s+(?P<rest>\S.*)$")

# An Order's title left open at a line's end ("…वादों में दस्तावेजों का प्रकटन,") goes on with the next line.
TITLE_OPEN = re.compile(r"(,|—|-|\s(और|या|तथा|के|की|का|में|से|द्वारा))$")

# "161 से 165क तक—…द्वारा निरसित": one entry for a run of repealed sections (IPC).
RANGE = re.compile(r"^से\s+(\d{1,3}[क-ठ]{0,2})\s+तक\s*—")
# The CPC prints such a run "68—72. …निरसित ।" ("dash_ranges").
DASH_RANGE = re.compile(r"^(\W{0,3}\[?\s*)(\d{1,3})\s*[—–-]\s*(\d{1,3})\.\s+(\S.*)$")


def split_plain(act: str, pages: list[dict]) -> tuple[list[dict], list[dict], list[str]]:
    problems: list[str] = []
    sections: list[dict] = []
    chapters: list[dict] = []
    current = None
    pending_chapter = None
    last_base = 0
    cfg = ACTS[act]
    divisions: list[dict] = []  # "भाग N" (Acts with "divisions")
    pending_division = None  # a Part seen, its first chapter not yet
    ended = False  # past the Act's last section ("end_at")

    def body_of(page: dict) -> list[dict]:
        # Below the footnote rule: footnotes. Above 52pt: the running page number.
        foot_y = page.get("footnote_y")
        return [l for l in page["body"] if l["y"] >= 52 and (foot_y is None or l["y"] < foot_y - 2)]

    def looks_like_start(body: list[dict], k: int) -> re.Match | None:
        line = body[k]
        start = CRPC_START.match(line["text"].strip())
        if (start and 80 < line["x"] < ACTS[act].get("start_x_max", float("inf"))
                and HEAD_DASH.search(" ".join(l["text"] for l in body[k:k + 3]))):
            return start
        return None

    tables = load_tables(act)
    placed: set[int] = set()

    def who(n) -> str:
        """A section ("धारा 12"), or in the CPC's First Schedule a rule ("आदेश 21 नियम 12")."""
        return f"आदेश {chapters[-1]['number']} नियम {n}" if cfg.get("order_heading") and chapters else f"धारा {n}"

    def name_of(entry: dict) -> str:
        """The same for a section or rule found: "धारा 12", "आदेश 21 नियम 12", or an Order's own lines "आदेश 11"."""
        if "order" in entry:
            return f"आदेश {entry['order']} नियम {entry['number']}"
        return entry["number"].replace("order-", "आदेश ") if entry["number"].startswith("order-") else f"धारा {entry['number']}"

    # A section start or chapter heading whose number OCR lost ("7ख रिश्वत—" for 171ख, "अध्याय ."
    # for अध्याय 1) takes it from the text layer first, so it is found as one.
    for page in pages:
        for line in body_of(page):
            if not line.get("unsure"):
                continue
            digits = line["pdf_digits"]
            if re.fullmatch(r"\W*अध्याय\s*[.।|#]?\s*", line["text"].strip()) and len(digits) == 1:
                restored = f"अध्याय {digits[0]}"
            else:
                restored = restore_digits(line["text"], digits)
                if not (restored and CRPC_START.match(restored.strip())):
                    continue
            problems.append(f"page {page['page']}: number put back from the PDF: {restored[:50]} — fixed")
            line["text"] = restored
            line["unsure"] = False

    for number, (page_no, y) in cfg.get("omitted_sections", {}).items():
        # A section omitted later, printed as a row of asterisks only: the row starts its entry.
        page = next(page for page in pages if page["page"] == page_no)
        row = next(line for line in body_of(page) if abs(line["y"] - y) < 4 and set(line["text"]) <= {"*", " "})
        row["text"] = f"{number}. [निरसित ।]—{row['text']}"
        problems.append(f"धारा {number}: printed only as a row of asterisks (page {page_no}), listed as \"[निरसित ।]\"")
    for (page_no, y), number in cfg.get("omitted_rules", {}).items():
        # A rule omitted later, printed only as a row of asterisks (CPC Order 5 r.19क): the row
        # starts its entry, listed "[निरसित ।]" as the edition's rule list lists such rules.
        page = next(page for page in pages if page["page"] == page_no)
        row = next(line for line in body_of(page) if abs(line["y"] - y) < 4 and set(line["text"]) <= {"*", " "})
        row["text"] = f"{number}. [निरसित ।]—{row['text']}"
        problems.append(f"page {page_no}: rule {number} printed only as a row of asterisks, listed as \"[निरसित ।]\"")
    if cfg.get("order_heading"):
        # A lettered rule's number as OCR reads it beside the layer's digits: "3 उख …" (3ख, the 3
        # read again as उ), "1 ।ग …", or "[क 11 …" (11क, its letter before its number).
        for page in pages:
            body = body_of(page)
            for k, line in enumerate(body):
                m = LETTERED_START.match(line["text"]) or LETTER_FIRST.match(line["text"])
                if not m:
                    continue
                read = line["text"]
                line["text"] = f"{m['pre']}{m['n']}{m['l']}. {m['rest']}"
                if looks_like_start(body, k):
                    problems.append(f"page {page['page']}: rule number read as \"{read[:12]}\", read as {m['n']}{m['l']}")
                else:
                    line["text"] = read
            for line in body:
                # A lettered sub-rule's label the same way: "(उख) 3 …" or "[(क) 1 …" for (3ख), (1क).
                if m := LETTERED_LABEL.match(line["text"]):
                    read = line["text"]
                    line["text"] = f"{m['pre']}{m['n']}{m['l']}) {m['rest']}"
                    problems.append(f"page {page['page']}: sub-rule label read as \"{read[:10]}\", read as ({m['n']}{m['l']})")
    for number, (page_no, y) in cfg.get("omitted_orders", {}).items():
        # An Order the edition leaves out, printed only as a row of asterisks (CPC Order 15): a
        # heading is put in above the row, so the row and its footnote are the Order's, not the rule's before.
        page = next(page for page in pages if page["page"] == page_no)
        row = next(line for line in body_of(page) if abs(line["y"] - y) < 4 and set(line["text"]) <= {"*", " "})
        page["body"].insert(page["body"].index(row), {"x": row["x"], "y": row["y"] - 0.5, "h": 9.0, "text": f"आदेश {number}", "conf": 100})
        problems.append(f"आदेश {number}: printed only as a row of asterisks (page {page_no}); its heading put in")
    if cfg.get("dash_ranges"):
        # "68—72. …" is written in the IPC's form, "68. से 72 तक—…", so it is found as one entry.
        for page in pages:
            for line in body_of(page):
                if m := DASH_RANGE.match(line["text"].strip()):
                    line["text"] = f"{m[1]}{m[2]}. से {m[3]} तक—{m[4]}"
                    problems.append(f"page {page['page']}: sections {m[2]}–{m[3]} printed as one entry")

    # Every line that looks like a section start, in order, so one whose number lost a digit
    # ("6." for 116) can be placed by the start after it.
    starts = [(page["page"], id(line), m[1]) for page in pages for body in [body_of(page)]
              for k, line in enumerate(body) if (m := looks_like_start(body, k))]
    start_ids = {line_id for _, line_id, _ in starts}
    bodies = [body_of(page) for page in pages]

    def subheading(pi: int, k: int, text: str) -> bool:
        """A centred "… के विषय में" line with a section starting on the next line (IPC: "चोरी के विषय में")."""
        body = bodies[pi]
        following = body[k + 1] if k + 1 < len(body) else next((b[0] for b in bodies[pi + 1:] if b), None)
        if (cfg.get("any_subheading") and body[k]["x"] > 150 and loose_subheading(text)
                and following is not None and id(following) in start_ids):
            return True
        return (body[k]["x"] > 140 and bool(SUBHEADING.search(text)) and not MARKER.match(text)
                and following is not None and id(following) in start_ids)
    after = {(page_no, line_id): starts[k + 1][2] if k + 1 < len(starts) else ""
             for k, (page_no, line_id, _) in enumerate(starts)}

    for pi, page in enumerate(pages):
        flags = page_flags(page)
        foot_y = page.get("footnote_y")
        body = bodies[pi]
        markers = layer_markers(act, page["page"])
        for line in body:
            take_layer_markers(line, markers)
        # Where each line ends, from the text layer (OCR lines carry only their start): a clause
        # line that stops well short of the text's right edge ends its clause.
        words = pdf_text_layer(Path(ACTS[act]["pdf"]), page["page"])
        if cfg.get("danda_space_from_layer"):
            # The type sets a space before "।", which OCR sometimes drops ("है।"): put it back on a
            # line whose every "।" stands apart in the text layer (a few are set close: left as read).
            for line in page["body"]:
                band = [w.text for w in words if abs(w.y0 - line["y"]) < 4 and "।" in w.text]
                if band and all(text == "।" for text in band):
                    danda = r"(?<=[^\s\d(\[])।(?!\d)" if cfg["danda_space_from_layer"] == "not_by_digits" else r"(?<=\S)।"
                    line["text"] = re.sub(danda, " ।", line["text"])
        for line in body:
            line["x1"] = max((w.x1 for w in words if abs(w.y0 - line["y"]) < 4 and w.x1 > line["x"]), default=0)
        right = max((line["x1"] for line in body), default=0)
        for line in body:
            line["short"] = 0 < line["x1"] < right - 60
        owners: list[tuple[float, dict]] = []  # (y, section) of each body line on the page
        notes = [l for l in page["body"] if foot_y is not None and l["y"] >= foot_y - 2]
        for k, line in enumerate(body):
            i = page["body"].index(line)
            slot = table_line(tables, placed, page["page"], line)
            if slot is not None:
                if slot and current is not None:
                    current["lines"].append(slot)
                continue
            text = line["text"].strip()
            if ended:
                continue
            if cfg.get("end_at") and current is not None and re.match(cfg["end_at"], text):
                ended = True  # current stays: the page's footnotes are still its sections'
                problems.append(f"page {page['page']}: text after the last section left out: {text[:60]}")
                continue
            if cfg.get("order_heading") and (order := re.match(cfg["order_heading"], text)):
                # The CPC's First Schedule: "आदेश N" opens an Order, and its rules are numbered from 1.
                # The heading and its title lines own the Order's own footnotes ("[आदेश 11").
                printed = order[1].replace(" ", "")
                head = {"number": f"order-{latin_id(printed)}", "lines": [], "pages": [page["page"]], "flags": [], "footnotes": []}
                pending_chapter = {"number": latin_id(printed), **({"label": printed} if latin_id(printed) != printed else {}),
                                   "title_hi": "", "sections": [], "head": head}
                chapters.append(pending_chapter)
                owners.append((line["y"], head))
                current, last_base = head, 0
                continue
            if cfg.get("parts_as_chapters"):
                # No chapters (CPC): "भाग N" opens a group, and a centred "प्रारम्भिक" before the
                # first section opens group 0.
                division = DIVISION.match(text)
                if division or (not chapters and text == cfg["parts_as_chapters"]):
                    group = str(sum(c["number"] != "0" for c in chapters) + 1) if division else "0"
                    if division and division[1] and division[1] != group:
                        problems.append(f"भाग {group}: printed number read as \"{division[1]}\" (page {page['page']}) — fixed")
                    pending_chapter = {"number": group, "title_hi": "" if division else text, "sections": []}
                    chapters.append(pending_chapter)
                    current = None
                    continue
            if cfg.get("divisions"):
                division = DIVISION.match(text)
                if division:
                    # A Part: kept on the chapter after it, numbered in sequence as the chapters are.
                    pending_division = {"number": str(len(divisions) + 1)}
                    if division[1] and division[1] != pending_division["number"]:
                        problems.append(f"भाग {pending_division['number']}: printed number read as \"{division[1]}\" "
                                        f"(page {page['page']}) — fixed")
                    divisions.append(pending_division)
                    current = None
                    continue
                if pending_division is not None and not CHAPTER.match(text):
                    # The Part's title (IEA: "सबूत के विषय में"), up to its first chapter.
                    pending_division["title_hi"] = (pending_division.get("title_hi", "") + " " + text).strip()
                    continue
            chap = CHAPTER.match(text)
            if chap and chap[1]:
                pending_chapter = {"number": chap[1].replace(" ", ""),
                                   **({"division": pending_division} if pending_division else {}),
                                   "title_hi": "", "sections": []}
                pending_division = None
                chapters.append(pending_chapter)
                current = None
                continue
            start = looks_like_start(body, k)
            number = None
            if start:
                base = int(re.match(r"\d+", start[1])[0])
                letters = start[1][len(str(base)):].replace("ड", "ङ")
                previous = sections[-1]["number"] if sections else ""
                previous_letter = (sections[-1].get("label") or "")[len(str(base)):] if sections else ""
                if not letters and base == last_base and len(previous_letter) == 1 and previous_letter in LETTERS[:-1]:
                    # "105." after 105झ: the letter (ञ) was lost.
                    number = f"{base}{LETTERS[LETTERS.index(previous_letter) + 1]}"
                    problems.append(f"{who(number)}: printed number read as \"{start[1]}\", placed by the section "
                                    f"before it (page {page['page']}) — fixed")
                elif after.get((page["page"], id(line))) == str(last_base + 2) and start[1] != str(last_base + 1):
                    number = str(last_base + 1)  # the next start is two on: this one's number was misread
                    problems.append(f"{who(number)}: printed number read as \"{start[1]}\", placed by the next "
                                    f"section (page {page['page']}) — fixed")
                elif (last_base < base <= last_base + 15 and not letters) or (
                        base == last_base and letters and latin_id(start[1]) > previous) or (
                        last_base < base <= last_base + 15 and letters):
                    number = str(base) + letters
            if ((cfg.get("parts_as_chapters") or cfg.get("order_heading")) and number is None
                    and pending_chapter is not None and not pending_chapter["sections"]
                    and not (cfg.get("order_heading") and set(text) <= {"*", " "})):
                # Before a Part's first section: its title is the first line, and any line after it
                # is a sub-heading ("निष्पादन", then "साधारण" above §36). An Order's title can run
                # over two lines: a line that leaves it open ("…प्रकटन,") goes on with the next.
                if "head" in pending_chapter:
                    owners.append((line["y"], pending_chapter["head"]))
                if not pending_chapter["title_hi"]:
                    pending_chapter["title_hi"] = text
                elif "head" in pending_chapter and not pending_chapter.get("parts") and (
                        TITLE_OPEN.search(pending_chapter["title_hi"])
                        or pending_chapter.setdefault("title_lines", 1) < cfg.get("order_title_lines", {}).get(pending_chapter["number"], 1)):
                    pending_chapter["title_hi"] += " " + text
                    pending_chapter["title_lines"] = pending_chapter.get("title_lines", 1) + 1
                else:
                    pending_chapter.setdefault("parts", []).append({"title_hi": text, "from": None})
                continue
            part = part_title(line) if number is None else None
            if not part and number is None and subheading(pi, k, text):
                part = text
                # Right under the chapter's title, which also ends "… के विषय में" (IPC chapter 16).
                if pending_chapter is not None and not pending_chapter["sections"] and not SUBHEADING.search(pending_chapter["title_hi"]):
                    part = None
            if part and chapters:
                # It starts at the next section found ("489A" after the IPC's currency-notes heading).
                chapters[-1].setdefault("parts", []).append({"title_hi": part, "from": None})
                continue
            if number is None and pending_chapter is not None and not pending_chapter["sections"] and not cfg.get("order_heading"):
                # A chapter's title is centred; a line set at the text's edge after it is a
                # preamble (the IPC's "उद्देशिका—…", after "अध्याय 1 प्रस्तावना"), not shown.
                if pending_chapter["title_hi"] and line["x"] < 150:
                    continue
                if not MARKER.match(text):
                    pending_chapter["title_hi"] = (pending_chapter["title_hi"] + " " + text).strip()
                    continue
            span = RANGE.match(start[2]) if number is not None else None
            if number is not None:
                base = int(re.match(r"\d+", number)[0])
                for missing in range(last_base + 1, base):
                    problems.append(f"{who(missing)} not found (before page {page['page']})")
                last_base = base
                if span:
                    # The run's last section is covered too: "161 से 165क तक" ends at 165.
                    last_base = int(re.match(r"\d+", span[1])[0])
                current = {
                    **({"order": chapters[-1]["number"]} if cfg.get("order_heading") else {}),
                    "number": latin_id(number),
                    "label": f"{number}–{span[1]}" if span else number if latin_id(number) != number else None,
                    "chapter": chapters[-1]["number"] if chapters else "",
                    "title_hi": "",
                    "lines": [dict(line, text=start[2])],
                    "pages": [page["page"]],
                    "footnotes": [],
                    "flags": list(flags.get(i, [])),
                }
                sections.append(current)
                owners.append((line["y"], current))
                if chapters:
                    chapters[-1]["sections"].append(current["number"])
                    for opened in chapters[-1].get("parts", []):
                        opened["from"] = opened["from"] or current["number"]
                continue
            if current is not None:
                owners.append((line["y"], current))
                current["lines"].append(line)
                if page["page"] not in current["pages"]:
                    current["pages"].append(page["page"])
                current["flags"] += flags.get(i, [])
                if line.get("unsure"):
                    restored = restore_digits(line["text"], line["pdf_digits"])
                    if restored:
                        problems.append(f"{name_of(current)}: numbers put back from the PDF: {restored[:60]} — fixed")
                        line["text"] = restored
                    else:
                        current["flags"].append(f"अंक जांचें (PDF में: {', '.join(line['pdf_digits'])}): {line['text']}")
        # Footnotes: each goes to the section whose text has its marker (plain_footnotes).
        if notes and current is not None:
            fallback = current
            if cfg.get("title_notes_to_first") and pi == 0 and owners:
                fallback = owners[0][1]  # the Act's title footnote: on its first section
            for owners_of, text in plain_footnotes(act, page["page"], notes, foot_y, owners, fallback):
                for owner in owners_of:
                    owner["footnotes"].append(text)

    for n in range(last_base + 1, ACTS[act]["last"] + 1):
        problems.append(f"धारा {n} not found (end of text)")
    for s in sections:
        lines = s.pop("lines")
        for line in lines:
            line["text"] = LEAD_MARK.sub("", line["text"].strip())
        problems += fix_markers(lines, s["number"], name_of(s))
        # The heading runs from "N." to the em dash, sometimes over two lines.
        first = " ".join(l["text"] for l in lines[:3])
        parts = HEAD_DASH.split(first, 1)
        head, sep = parts[0], first[len(parts[0]):][:1] if len(parts) > 1 else ""
        if not sep and (bracket := re.match(r"\[[^\]]{1,80}\]", first)):
            # A repealed section printed without the dash: "478. [व्यापार चिह्न ।] व्यापार और … निरसित ।"
            head, sep = bracket[0], " "
        # A bold heading that holds a dash of its own runs to a later dash (read by eye).
        for _ in range(cfg.get("title_dashes", {}).get(s["number"], 1) - 1):
            rest = first[len(head) + len(sep):]
            more = HEAD_DASH.split(rest, 1)
            if len(more) > 1:
                head, sep = head + sep + more[0], rest[len(more[0]):][:1]
        if not sep:
            problems.append(f"{name_of(s)}: no heading found")
        # A run of repealed sections has no heading of its own: "से 165क तक".
        s["title_hi"] = "निरसित" if RANGE.match(first) else head.strip()
        consumed = len(head) + len(sep)
        for line in lines:
            take = min(consumed, len(line["text"]))
            line["text"] = line["text"][take:].strip()
            consumed = max(0, consumed - take - 1)
        lines = [l for l in lines if l["text"]]
        s["text_hi"], s["tables"] = place_tables(paragraphs(lines, 72, hanging=False,
                                                           keep_hyphen=cfg.get("keep_line_hyphens", False),
                                                           relative_indent=cfg.get("relative_indent", False)), tables)
        # Superscript footnote markers OCR'd as stray marks before "[": "' [परंतु", "*[(3)" → "[".
        s["text_hi"] = [re.sub(r"(^|\s)[!'’‘|*]\s*\[", r"\1[", p) for p in s["text_hi"]]
    for c in chapters:
        if "head" in c:
            lines = [dict(l, text=LEAD_MARK.sub("", l["text"].strip())) for l in c["head"].pop("lines")]
            c["head"]["text_hi"] = paragraphs(lines, 72, hanging=False) if lines else []
        c["title_hi"] = clean(heading_title(c["title_hi"]))
        if c.get("division", {}).get("title_hi"):
            c["division"]["title_hi"] = clean(heading_title(c["division"]["title_hi"]))
    return sections, chapters, problems


def asterisk_junk(line: dict) -> bool:
    """A line OCR made of a row of asterisks: their small glyphs read as "न न न न न", "ने ने ने ने",
    "हि नंद न न", or as they are. Short tokens only, and no digit or bracket."""
    tokens = line["text"].split()
    return len(tokens) >= 2 and all(len(t) <= 3 for t in tokens) and not re.search(r"[0-9()\[\]]", line["text"])


def asterisk_rows(act: str, pages: list[dict], pdf: str | None = None) -> list[str]:
    """Rows of asterisks that mark omitted text (three or more "*" words on one row of the text
    layer), put back from the layer as "* * * * *", however many the row prints (as in the other
    Acts, so it stands as a paragraph of its own): on the OCR line read in their place, or as a line
    of their own where OCR lost them. `pdf` is another copy's (the CPC's Appendices are compared
    with the 2018 copy). Returns what was done, for the report."""
    done = []
    for page in pages:
        rows: dict[int, list] = {}
        for w in pdf_text_layer(Path(pdf or ACTS[act]["pdf"]), page["page"]):
            if w.text == "*":
                rows.setdefault(round(w.y0), []).append(w)
        foot_y = page.get("footnote_y")
        for y, ws in sorted(rows.items()):
            if len(ws) < 3 or (foot_y is not None and y >= foot_y - 2):
                continue
            text = "* * * * *"
            near = [line for line in page["body"] if abs(line["y"] - y) < 4 and asterisk_junk(line)]
            if near:
                if near[0]["text"] != text:
                    done.append(f"page {page['page']}: row of asterisks read as \"{near[0]['text']}\" — fixed")
                near[0]["text"] = text
            else:
                page["body"].append({"x": round(min(w.x0 for w in ws), 1), "y": float(y), "h": 9.0, "text": text, "conf": 100})
                page["body"].sort(key=lambda line: line["y"])
                done.append(f"page {page['page']}: row of asterisks OCR lost put back at y {y}")
    return done


def prepare(act: str, pages: list[dict]) -> list[str]:
    """The fixes OCR's lines need before the split (ACTS[act]): lines a step garbled, lines it lost,
    a footnote rule's place, rows of asterisks. Returns what was done, for the report."""
    cfg = ACTS[act]
    fixed_lines = []
    for page_no, wrong, right in cfg.get("line_fixes", []):
        # "^…$" names a whole line ("^, और$"), where its words also stand in other lines of the page.
        whole = wrong.startswith("^") and wrong.endswith("$")
        hits = [line for page in pages if page["page"] == page_no for line in page["body"]
                if (line["text"] == wrong[1:-1] if whole else wrong in line["text"])]
        for line in hits:
            line["text"] = right if whole else line["text"].replace(wrong, right)
        fixed_lines.append(f"page {page_no}: line read as \"{wrong}\" set to \"{right}\" ({len(hits)} found)")
    for page_no, y, x, text in cfg.get("add_lines", []):
        body = next(page for page in pages if page["page"] == page_no)["body"]
        body.append({"x": x, "y": y, "h": 9.0, "text": text, "conf": 100})
        body.sort(key=lambda line: line["y"])
        fixed_lines.append(f"page {page_no}: line OCR lost put back at y {y}: \"{text}\"")
    for page in pages:
        if page["page"] in cfg.get("footnote_tops", {}):
            page["footnote_y"] = cfg["footnote_tops"][page["page"]]
    if cfg.get("asterisk_rows"):
        fixed_lines += asterisk_rows(act, pages)
    return fixed_lines


# The CPC's settings that are the sections' only: the First Schedule's Orders have their own ("orders").
SECTIONS_ONLY = {"pages", "orders", "parts_as_chapters", "dash_ranges", "omitted_sections", "line_fixes", "add_lines",
                 "footnote_tops", "title_notes_to_first", "end_at", "last"}


def split_orders(act: str) -> None:
    """The CPC's First Schedule (ACTS[act]["orders"]): its Orders, each a group of rules numbered
    from 1, split as the sections are, into content/<act>/orders.json and
    content/<act>/rules/<order>-<rule>.json ("21-11A"). Reports: extracted/<act>/rules-report.txt
    and rules-flags.csv."""
    global REFERENCE_END
    key = f"{act}-rules"
    cfg = ACTS[key] = {**{k: v for k, v in ACTS[act].items() if k not in SECTIONS_ONLY}, **ACTS[act]["orders"], "last": 0}
    pages = [json.loads(path.read_text(encoding="utf-8")) for page in cfg["pages"]
             if (path := Path(f"extracted/{act}/pages/page-{page:03d}.json")).exists()]
    ACT_FIXES.update(ACTS[act]["orders"].get("word_fixes", {}))  # the rules only: the sections are written
    fixed_lines = prepare(key, pages)
    # A line ending "नियम", "उपनियम" or "आदेश" goes on with the number it names ("आदेश 21 के नियम / (3)").
    REFERENCE_END = re.compile(REFERENCE_END.pattern.replace(")$", "|(?<!अधि)नियम|आदेश)$"))
    rules, orders, problems = split_plain(key, pages)
    problems = fixed_lines + problems

    out = Path(f"content/{act}/rules")
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.json"):
        old.unlink()
    seen = set()
    proofread_rules = proofread_items(act, "rule")
    problems += unknown_proofread(act, "rule", {f"{r['order']}-{r['number']}" for r in rules})
    for r in rules:
        rid = f"{r['order']}-{r['number']}"
        if rid in seen:
            problems.append(f"आदेश {r['order']} नियम {r['number']} appears twice")
            continue
        seen.add(rid)
        note = CPC_NOTES.get(rid) or CPC_ORDER_RULE_NOTES.get(r["order"])
        record = {
            "number": rid,
            "order": r["order"],
            "rule": r["number"],
            **({"label": r["label"]} if r.get("label") else {}),
            "title_hi": clean(r["title_hi"]),
            **({"note_hi": note} if note else {}),
            "text_hi": [clean(REPEATED_DIGIT.sub(r"\1 ", t)) for t in r["text_hi"]],
            **({"footnotes": r["footnotes"]} if r.get("footnotes") else {}),
            "source": {"label": cfg["label"], **({"url": cfg["url"]} if cfg.get("url") else {}), "pdf_pages": r["pages"]},
            "verified": rid in proofread_rules,
            "flags": r["flags"],
        }
        (out / f"{rid}.json").write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    # The rule titles the edition's own list gives for an Order whose ordinary rules the text doesn't
    # print (Orders 11 and 15): scripts/check_rules.py reads the list.
    listed: dict[str, list[str]] = {}
    if cfg.get("listed_orders"):
        from check_rules import read_list
        for entry in read_list(act):
            if entry["order"] in cfg["listed_orders"]:
                listed.setdefault(entry["order"], []).append(clean(re.sub(r"\s*।\s*$", "", entry["title"])))
    records = []
    for o in orders:
        head = o["head"]
        note = CPC_NOTES.get(f"order-{o['number']}")
        records.append({
            "number": o["number"],
            **({"label": o["label"]} if o.get("label") else {}),
            "title_hi": o["title_hi"] or cfg.get("order_titles", {}).get(o["number"], ""),
            **({"note_hi": note} if note else {}),
            **({"text_hi": [clean(t) for t in head["text_hi"]]} if head["text_hi"] else {}),
            **({"footnotes": head["footnotes"]} if head["footnotes"] else {}),
            "rules": o["sections"],
            **({"listed_hi": listed[o["number"]]} if o["number"] in listed else {}),
            **({"parts": [dict(part, title_hi=clean(part["title_hi"])) for part in o["parts"]]} if o.get("parts") else {}),
            "source": {"label": cfg["label"], **({"url": cfg["url"]} if cfg.get("url") else {}), "pdf_pages": head["pages"]},
        })
    Path(f"content/{act}/orders.json").write_text(json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with Path(f"extracted/{act}/rules-flags.csv").open("w", encoding="utf-8", newline="") as f:
        f.write("rule,pdf_pages,flag\n")
        for r in rules:
            for flag in r["flags"]:
                f.write(f"{r['order']}-{r['number']},\"{' '.join(map(str, r['pages']))}\",\"{flag.replace(chr(34), chr(39))}\"\n")
    report = Path(f"extracted/{act}/rules-report.txt")
    report.write_text("\n".join(problems) + "\n", encoding="utf-8")
    flagged = sum(len(r["flags"]) for r in rules)
    print(f"{act}: {len(rules)} rules in {len(orders)} Orders from {len(pages)} pages; "
          f"{flagged} flagged words; {len(problems)} problems → {report}")


def main() -> None:
    act = sys.argv[1]
    cfg = ACTS[act]
    ACT_FIXES.update(cfg.get("word_fixes", {}))
    pages = load_pages(act)
    fixed_lines = prepare(act, pages)
    sections, chapters, problems = (split_plain if cfg.get("layout") == "plain" else split_gazette)(act, pages)
    problems = fixed_lines + problems

    out = Path(f"content/{act}/sections")
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.json"):
        old.unlink()
    # Sections a person has proofread against the PDF ("41A" or "41क").
    checked = set()
    numbers = {s["number"] for s in sections}
    for value in proofread_rows(act):
        if proofread_kind(value):
            continue
        if latin_id(value) in numbers:
            checked.add(latin_id(value))
        else:
            problems.append(f"verified.csv: no section \"{value}\"")
    seen = set()
    for s in sections:
        if s["number"] in seen:
            problems.append(f"धारा {s['number']} appears twice")
            continue
        seen.add(s["number"])
        gazette = [p + cfg["page_offset"] for p in s["pages"]]
        text_hi = [clean(t) for t in s["text_hi"]]
        note = None
        if act == "crpc":
            if s["number"] == "1":
                note = NOTE_2019
            elif s["number"] == "41D":
                note = NOTE_41D
            elif s["number"] in AMENDED_2018 or any(re.search(r"\b376", t) for t in text_hi):
                note = NOTE_2018
        elif act == "bns":
            note = NOTE_BNS_106 if s["number"] == "106" else None
        elif act == "ipc":
            note = NOTE_IPC_376 if s["number"] == "376" else None
        elif act == "iea":
            note = NOTE_IEA_2019 if s["number"] == "1" else NOTE_IEA_2018 if s["number"] in IEA_AMENDED_2018 else None
        elif act == "cpc":
            note = CPC_NOTES.get(s["number"])
        record = {
            "number": s["number"],
            **({"label": s["label"]} if s.get("label") else {}),
            "chapter": s["chapter"],
            "title_hi": clean(s["title_hi"]),
            **({"note_hi": note} if note else {}),
            "text_hi": text_hi,
            **({"tables": [dict(t, caption=clean(t["caption"]), head=[table_cell(c) for c in t["head"]],
                                rows=[[table_cell(c) for c in row] for row in t["rows"]])
                           for t in s["tables"]]} if s.get("tables") else {}),
            **({"footnotes": s["footnotes"]} if s.get("footnotes") else {}),
            "source": {"label": cfg["label"], **({"url": cfg["url"]} if cfg.get("url") else {}), "pdf_pages": s["pages"],
                       **({"gazette_pages": gazette} if cfg["page_offset"] else {})},
            "verified": s["number"] in checked,
            "flags": s["flags"],
        }
        (out / f"{s['number']}.json").write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for c in chapters:
        for part in c.get("parts", []):
            part["title_hi"] = clean(part["title_hi"])
        if not c["title_hi"] and c.get("parts"):
            # A chapter printed only as its parts (CrPC IV: "क—…", "ख—…").
            c["title_hi"] = "; ".join(part["title_hi"] for part in c["parts"])
    Path(f"content/{act}/chapters.json").write_text(
        json.dumps(chapters, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with Path(f"extracted/{act}/flags.csv").open("w", encoding="utf-8", newline="") as f:
        f.write("section,pdf_pages,flag\n")
        for s in sections:
            for flag in s["flags"]:
                f.write(f"{s['number']},\"{' '.join(map(str, s['pages']))}\",\"{flag.replace(chr(34), chr(39))}\"\n")
    report = Path(f"extracted/{act}/split-report.txt")
    report.write_text("\n".join(problems) + "\n", encoding="utf-8")
    flagged = sum(len(s["flags"]) for s in sections)
    print(f"{act}: {len(sections)} sections in {len(chapters)} chapters from {len(pages)} pages; "
          f"{flagged} flagged words; {len(problems)} problems → {report}")
    if cfg.get("orders"):
        split_orders(act)


if __name__ == "__main__":
    main()
