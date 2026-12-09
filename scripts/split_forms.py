"""Split the Second Schedule of an Act (its forms) into one JSON file per form, for the website.

Reads the form pages of extracted/<act>/pages/ (scripts/ocr_pages.py --layout form) and writes
content/<act>/forms/<number>.json, content/<act>/schedule-2.json (the Schedule's heading and the
forms in order) and extracted/<act>/forms-report.txt. Nothing is invented: a form that can't be
found is reported, not filled in.

A form starts at its centred heading "प्ररूप सं० N". OCR often loses or misreads the number
("प्रूप संख्या ।" for 1, "5]" for 51), so the expected sequence gives it, and every repair is
reported. The centred lines below the heading are the title, down to "(धारा 63 देखिए)", the
sections the form is made under; a centred "(धारा … देखिए)" further down (an endorsement) adds
its sections too.

Line layout is kept with tabs, which the site lays out as a row: "\\tX" is set to the right,
"\\tX\\t" in the centre, "A\\tB" is A at the left and B at the right (a seal and a signature).
Other lines are joined into paragraphs; a paragraph ends at a short line, before an indented
line or a gap, and before a clause marker.

"मैं" ("I") and "में" ("in") look alike in this type. OCR reads both as "मैं", and the forms use
both, so each "मैं" is decided by its sentence: it stays "मैं" only when the sentence has a
first-person verb ("हूं", "होऊंगा", ...) and the word before it can begin a clause ("कि", "और",
a comma ...). Where the sentence has such a verb but the word before is a noun, it becomes
"में" and is flagged for review.

Every form gets "flags": the words where the second OCR reading differs from the first, for
proofreading. "verified" is true for the forms listed in extracted/<act>/verified.csv ("form:<number>").

Usage: python3 scripts/split_forms.py bnss|crpc|bsa
"""

import json
import re
import sys
from pathlib import Path

from ocr_pages import BLANK, Word, form_lines, pdf_text_layer
from split_sections import (ACTS as SECTION_ACTS, LINE_MARKER, MARKER, asterisk_rows, clean, latin_id, page_flags, plain_footnotes,
                            proofread_items, unknown_proofread)

ACTS = {
    # The BNSS numbers are OCR'd (the number repair puts back lost 1s, but not a 1 read as 4:
    # "धारा 447" for 147), so every line with a number is flagged for checking in the PDF. The
    # CrPC's come from its text layer, exactly.
    "bnss": {"pages": range(260, 320), "last": 58, "letters": {}, "check_numbers": True},
    "crpc": {"pages": range(179, 208), "last": 56, "letters": {"44": "क"}, "check_numbers": False},  # 44क: inserted in 2005
    # The BSA's Schedule is one form, the certificate under §63(4)(ग), with no "प्ररूप सं०" heading:
    # its centred title starts it ("single"). Its Parts क and ख are centred lines inside it. The
    # Gazette's signature ("डॉ राजीव मणि, सचिव") and the printer's lines below it are not part of it.
    "bsa": {"pages": range(60, 62), "last": 1, "letters": {}, "check_numbers": False,
            "single": "प्रमाणपत्र", "end_at": r"^डॉ\s"},
}

HEADING = re.compile(r"^[\[('’‘*!|]{0,3}\s*(?:प्ररूप|प्रूप|प्ररुप|प्र\s?रूप)\s*सं\s*(?:ख्या|०|0|\.)?\s*(?P<number>.*?)\s*[\])]?$")
# "(धारा 63 देखिए)", "[धारा 35(3) देखिए]"; amended ones carry footnote marks and brackets:
# "' [(धारा 286, 413 और 416 देखिए)]", "[धारा 436, '[(436क)], 437, “[437क] … देखिए]".
SEE = re.compile(r"^\W{0,4}[\[(]\s*धारा(?:एं|ओं)?\s+(?P<sections>.+?)\s*देखिए\W*$")
# A footnote mark OCR reads before an inserted "[": "' [परंतु", "*[(3)", "“[437क]". In the CPC's
# Appendices the markers are erased before OCR, so what is read there is the printed "*" of an
# alternative to strike out ("*[या …]"): kept, as "*" (STARS).
MARK = re.compile(r"(^|\s|,)[!'’‘“”|*]\s*\[")
STARS = {"keep": False}
FIRST_PERSON = re.compile(r"हूं|हूँ|ऊंगा|ऊँगा|ूंगा|ूँगा|ूंगी|ूँगी|ऊंगी|(?:ू|ऊ)ं(?![ऀ-ॿ])")  # also "करूं", "दूं"
# Words after which "मैं" can begin a clause: "… के लिए मैं अपने को आबद्ध करता हूं".
CLAUSE_START = {"कि", "और", "तथा", "इसलिए", "अतः", "अत:", "लिए", "तो", "जो", "अब", "एतद्द्वारा", "इसके", "मैं",
                "यदि", "जब", "चूंकि", "क्योंकि"}
SENTENCE_END = re.compile(r"[।;]|:—")


def sequence_number(raw: str, expected: str) -> bool:
    """Whether the heading's number can be the expected one. The digit "1" is lost, or read as
    "।", "]" or "|", in this type ("4]" is 41, "0" is 10), so a reading that is the expected
    number with some 1s missing counts; an empty reading does not."""
    shown = re.sub(r"\D", "", re.sub(r"[।|\]l!]", "1", raw.replace(" ", "")))
    if not shown:
        return False
    rest = list(expected)
    for d in shown:
        if d not in rest:
            return False
        # The digits read must come in the expected order, with only 1s skipped before them.
        k = rest.index(d)
        if any(c != "1" for c in rest[:k]):
            return False
        rest = rest[k + 1:]
    return all(c == "1" for c in rest)


def parse_sections(text: str) -> list[str]:
    """The section numbers in a "देखिए" line, without sub-section and clause numbers:
    "35 (3)" → 35, "424(1)(ख)" → 424, "'[(436क)]" → 436A."""
    text = re.sub(r"(?<=\d)[।|]", "", text)
    text = re.sub(r"[\[\]!'’‘“”*|]", "", text)
    text = re.sub(r"(?<=\d)\s*\((?:\d{1,2}|[क-ह])\)", "", text)  # (1), (ख) after a number
    text = re.sub(r"(?<=\d)\s*\((?:\d{1,2}|[क-ह])\)", "", text)  # (1)(ख): both
    return [latin_id(n) for n in re.findall(r"\d+[क-ह]?", text)]


def tidy(text: str, stars: bool = True) -> str:
    """clean(), plus the slips of the form pages: stray footnote marks before "[", a lost "1"
    the number repair put before its brackets ("4641()" for "464(1)"), and "|" for "।". A table's
    cells are read without the markers erased: what stands before their "[" is a marker."""
    text = MARK.sub(r"\1*[" if STARS["keep"] and stars else r"\1[", clean(text)).replace("|", "।")
    return re.sub(r"(?<=\d)1\(\)", "(1)", text)


def decide_pronouns(text: str) -> tuple[str, list[int]]:
    """"मैं" and "में" by their sentence: "मैं" after a word that can begin a clause in a
    first-person sentence, "में" everywhere else. OCR reads each as the other. Returns the text
    and, for review, which of its "मैं"/"में" (counted from 0) became "में" although the
    sentence is in the first person."""
    out, doubts, seen = [], [], 0
    for sentence in re.finditer(r"[^।;]+[।;]?", text):
        part = sentence[0]
        first_person = bool(FIRST_PERSON.search(part))

        def decide(m: re.Match) -> str:
            nonlocal seen
            before = part[:m.start()].rstrip(" ")
            word = re.split(r"[ \t]|" + BLANK, before)[-1] if before else ""
            # Clause markers before it ("(1) (क) मैं……") leave it at the start of its sentence.
            starts = not re.sub(r"^(?:\(\s*\w{1,4}\s*\)\s*)+", "", before) or word in CLAUSE_START or before[-1] in ",—:"
            k, seen = seen, seen + 1
            if first_person and starts:
                return "मैं"
            if m[0] == "मैं" and first_person:
                doubts.append(k)
            return "में"

        out.append(re.sub(r"(?<![ऀ-ॿ])म[ेै]ं(?![ऀ-ॿ])", decide, part))
    return "".join(out), doubts


def is_centred(x: float, x1: float, left: float, right: float, wide: bool = False) -> bool:
    """Set in the middle: as far in from the left margin as from the right, and not full width.
    In the body (wide=False) also short: a one-line paragraph, indented at its start and ending
    short of the margin, can be about as far in from both."""
    return x - left > 4 and right - x1 > 4 and abs((x + x1) / 2 - (left + right) / 2) < 16 \
        and (wide or x1 - x < 0.7 * (right - left))


def layout(lines: list[dict], left: float, right: float, hanging: bool = False) -> list[tuple[str, list[dict]]]:
    """The form's lines as paragraphs, alignment kept with tabs (see the module docstring), each
    with the lines it was made from. With hanging (the CPC's forms), a line starts a paragraph when
    it is set in further than the line before it, not than the margin: a clause's first line is set
    in, and its other lines further out (the decrees' "(i) …" at 144 pt, then 108)."""
    middle = (left + right) / 2
    paras: list[tuple[str, list[dict]]] = []
    flow: list[dict] = []   # the lines of the paragraph being built
    pitch = sorted(b["y"] - a["y"] for a, b in zip(lines, lines[1:]) if 0 < b["y"] - a["y"] < 30)
    pitch_mid = pitch[len(pitch) // 2] if pitch else 15

    def close() -> None:
        if flow:
            text = ""
            for line in flow:
                part = line["text"]
                text = text[:-1] + part if text.endswith("-") and not text.endswith(" -") else (f"{text} {part}" if text else part)
            paras.append((re.sub(r" +", " ", text).strip(), list(flow)))
            flow.clear()

    previous = None
    for line in lines:
        text, x, x1 = line["text"], line["x"], line.get("x1", right)
        centred = is_centred(x, x1, left, right)
        right_set = x > middle + 20  # running text never starts right of the middle
        if "\t" in text or centred or right_set:
            close()
            paras.append((text if "\t" in text else f"\t{text}\t" if centred else f"\t{text}", [line]))
        else:
            # A short line ends its paragraph, unless (hanging) it ends in a blank and the next line
            # is set back out at the margin, with a word: "1. ता०……को उसने प्रतिवादी को……" goes on
            # "रुपए उधार दिए थे …" (an addressee's "……निगम के सचिव……" is followed by "……उक्त वाद में").
            runs_on = hanging and x < flow[0]["x"] - 12 and flow[-1]["text"].endswith("……") \
                and not text.startswith("……") if flow else False
            new = (
                not flow
                or (x > flow[-1]["x"] + 12 if hanging else x > left + 12)
                or MARKER.match(text)
                or (flow[-1].get("x1", right) < right - 40 and not runs_on)
                # A party's line, its name at the end of a leader: "ग घ च और ज ……प्रतिवादी".
                or (hanging and len(flow) == 1 and re.search(r"……\s*(?:वादी|प्रतिवादी|अपीलार्थी|प्रत्यर्थी)\W?$", flow[-1]["text"]))
                or (previous is not None and line["y"] - previous["y"] > 1.8 * pitch_mid)
            )
            if new:
                close()
            flow.append(line)
        previous = line
    close()
    return paras


def split(act: str) -> tuple[list[dict], dict, list[str]]:
    cfg = ACTS[act]
    problems: list[str] = []
    forms: list[dict] = []
    schedule = {"title_hi": "", "sections": [], "forms": []}
    current: dict | None = None
    before_first: list[str] = []
    ended = False
    for page_no in cfg["pages"]:
        path = Path(f"extracted/{act}/pages/page-{page_no:03d}.json")
        if not path.exists():
            problems.append(f"page {page_no}: not read yet")
            continue
        page = json.loads(path.read_text(encoding="utf-8"))
        if page.get("layout") != "form":
            problems.append(f"page {page_no}: read with layout {page.get('layout')!r}, not 'form'")
        flags = page_flags(page)
        foot_y = page.get("footnote_y")
        # Below the footnote rule: the amending Acts, and the "*" notes ("जो वांछित न हो उसे काट
        # दीजिए"). Small type there that is neither is the form's own text, set small to fit.
        notes = [l for l in page["body"] if foot_y is not None and l["y"] >= foot_y - 2
                 and re.search(r"अधिनियम|काट दीजिए", l["text"])]
        body = [l for l in page["body"] if l not in notes]
        # The margins: where the full-width lines of running text start and end.
        right = max((l.get("x1", 0) for l in body), default=540)
        left = min((l["x"] for l in body if l.get("x1", 0) > right - 15 and "\t" not in l["text"]),
                   default=min((l["x"] for l in body), default=72))
        middle = (left + right) / 2
        title_open = False
        owners: list[tuple[float, dict]] = []  # (y, form) of each body line, for the footnotes
        for line in body:
            i = page["body"].index(line)
            text = line["text"].strip()
            if cfg.get("end_at") and re.match(cfg["end_at"], text):
                ended = True
            if ended:
                continue
            centred = is_centred(line["x"], line.get("x1", right), left, right, wide=True)
            if cfg.get("single") and current is None and centred and text == cfg["single"]:
                # The one form's title; the Schedule's "(धारा … देखिए)" above it is the form's own.
                current = {"base": "1", "letter": "", "title": [text], "sections": list(schedule["sections"]),
                           "lines": [], "pages": [page_no], "flags": [], "footnotes": []}
                forms.append(current)
                owners.append((line["y"], current))
                continue
            heading = HEADING.match(text) if centred else None
            if heading:
                expected_base = int(re.match(r"\d+", forms[-1]["base"])[0]) if forms else 0
                previous = forms[-1] if forms else None
                letter = ""
                if previous and cfg["letters"].get(previous["base"]) and not previous.get("letter") \
                        and re.search("[क-ह]", heading["number"]):
                    number, letter = previous["base"], cfg["letters"][previous["base"]]
                else:
                    number = str(expected_base + 1)
                ok = sequence_number(heading["number"].rstrip(letter), number)
                if not ok:
                    problems.append(f"प्ररूप {number}{letter}: printed number read as {heading['number']!r} (page {page_no}) — placed by sequence")
                elif heading["number"].rstrip(letter).replace(" ", "") != number:
                    problems.append(f"प्ररूप {number}{letter}: printed number read as {heading['number']!r} (page {page_no}) — fixed")
                current = {"base": number, "letter": letter, "title": [], "sections": [], "lines": [],
                           "pages": [page_no], "flags": [], "footnotes": []}
                forms.append(current)
                owners.append((line["y"], current))
                title_open = True
                continue
            if current is None:
                # The Schedule's own heading: "द्वितीय अनुसूची", "(धारा 522 देखिए)".
                see = SEE.match(text)
                if see:
                    schedule["sections"] = parse_sections(see["sections"])
                else:
                    before_first.append(text)
                continue
            owners.append((line["y"], current))
            if page_no not in current["pages"]:
                current["pages"].append(page_no)
            current["flags"] += flags.get(i, [])
            see = SEE.match(text) if centred else None
            if see:
                current["sections"] += [s for s in parse_sections(tidy(see["sections"])) if s not in current["sections"]]
                if title_open:
                    title_open = False
                    continue
            elif title_open and centred and len(current["title"]) < 3:
                current["title"].append(text)
                continue
            title_open = False
            current["lines"].append(dict(line, left=left, right=right, page=page_no))
            numbers = [n for n in re.findall(r"[0-9]+", LINE_MARKER.sub("", text)) if n != "2023"]
            if cfg["check_numbers"] and numbers:
                current["flags"].append(f"अंक जांचें ({', '.join(numbers)}): {text} @{page_no}:{line['y']}")
        if notes and current is not None:
            for owners_of, text in plain_footnotes(act, page_no, notes, foot_y, owners, current):
                for owner in owners_of:
                    owner["footnotes"].append(text)
    schedule["title_hi"] = clean(before_first[0]) if before_first else ""
    # Every number in sequence, the lettered ones after their base.
    want = []
    for n in range(1, cfg["last"] + 1):
        want.append(str(n))
        if str(n) in cfg["letters"]:
            want.append(str(n) + cfg["letters"][str(n)])
    have = [f["base"] + f["letter"] for f in forms]
    for missing in [n for n in want if n not in have]:
        problems.append(f"प्ररूप {missing} not found")
    for extra in [n for n in have if n not in want]:
        problems.append(f"प्ररूप {extra}: not expected")
    records = []
    for f in forms:
        label = f["base"] + f["letter"]
        lines = f["lines"]
        paras: list[tuple[str, list[dict]]] = []
        if lines:
            # Lines keep their own page's margins: a form can run over two pages.
            by_page: list[list[dict]] = []
            for line in lines:
                if by_page and by_page[-1][0]["page"] == line["page"]:
                    by_page[-1].append(line)
                else:
                    by_page.append([line])
            for group in by_page:
                paras += layout(group, group[0]["left"], group[0]["right"])
        decided, doubts = [], []
        for text, source in paras:
            text, which = decide_pronouns(tidy(text))
            decided.append(text)
            # "@page:y" of the line each doubtful "मैं" is on, so a reviewer can see it in the PDF.
            places = [l for l in source for _ in re.findall(r"(?<![ऀ-ॿ])म[ेै]ं(?![ऀ-ॿ])", l["text"])]
            doubts += [f"में ⟷ मैं @{places[k]['page']}:{places[k]['y']}" for k in which if k < len(places)]
        if not f["title"]:
            problems.append(f"प्ररूप {label}: no title found")
        if not f["sections"]:
            problems.append(f"प्ररूप {label}: no '(धारा … देखिए)' line found")
        records.append({
            "number": latin_id(label),
            **({"label": label} if f["letter"] else {}),
            "title_hi": tidy(" ".join(f["title"])),
            "sections": f["sections"],
            "text_hi": decided,
            **({"footnotes": f["footnotes"]} if f["footnotes"] else {}),
            "pages": f["pages"],
            "flags": f["flags"] + doubts,
        })
    schedule["forms"] = [r["number"] for r in records]
    return records, schedule, problems


# --- The CPC's Appendices -------------------------------------------------------------------------
#
# The CPC's First Schedule ends with eight Appendices of forms, "परिशिष्ट क" to "परिशिष्ट ज", each
# headed by its letter and its title ("अभिवचन"). Appendix क is in four divisions, "(1) वादों के
# शीर्षक" to "(4) लिखित कथन": the first two are lists, a page each here, and the other two number
# their forms from 1. Every other Appendix numbers its forms from 1 too. A form starts at its
# centred "संख्यांक N"; the centred lines below are its title, down to the provision it is made
# under, "(आदेश 5 के नियम 1 और 5)" or "(धारा 34)", printed on the title's last line or the next.
#
# Forms are read as the Second Schedules are (layout(), the मैं/में decision), with three more
# things: tables (the ruled ones are rebuilt cell by cell from the PDF's ruling lines and the words
# OCR found in each cell), registers printed sideways (their titles and their column groups read
# from the page turned upright, the rest as printed), and the उपाबंध after the last Appendix.

APPENDICES = {
    "cpc": {
        "pdf": "source/cpc/cpc-1908-hindi.pdf",
        "folder": "extracted/cpc/appendix-pages",
        "turned": "extracted/cpc/appendix-turned",
        "pages": range(198, 298),
        "start": (198, 620),  # "परिशिष्ट क" (the Orders above it are split_sections.split_orders')
        # Pages printed sideways, and the band of each (y, PDF points) that is: p. 294's lower half is
        # the Second-Fifth Schedules and the उपाबंध, printed upright.
        "sideways": {293: (0, 842), 294: (0, 476)},
        # Footnotes whose marker the text layer lacks (a renumbered form's "¹[10]"): the form they belong to.
        "footnote_owner": {281: "F-10"},
        # Appendix क's divisions, as the First Schedule's list of its Appendices names them (p. 69).
        "divisions": {"1": "वादों के शीर्षक", "2": "विशिष्ट मामलों में पक्षकारों का वर्णन", "3": "वादपत्र", "4": "लिखित कथन"},
        # Each series of numbered forms: its last number and its lettered numbers.
        "series": {"A3": (49, {}), "A4": (16, {}), "B": (19, {"4": "क"}), "C": (12, {}),
                   "D": (23, {"3": "क", "5": "क", "7": "कखगघङच"}), "E": (42, {"16": "क"}),
                   "F": (10, {}), "G": (14, {}), "H": (15, {"2": "क", "11": "क"})},
        # OCR lines a step garbled, read by eye from a crop of the PDF: (page, as read, as printed).
        # The registers' titles are read from the turned pages, which have no text layer to take
        # their numbers from: "4।" for 41, "9" for 19, and the forms' own numbers 14 and 15.
        "line_fixes": [(199, "थयिधास्थिति, भारत संघ या……[राज्य", "[यथास्थिति, भारत संघ या……]राज्य"),
                       (293, "^संख्यांक 4$", "संख्यांक 14"), (293, "वर्ष 9……का", "वर्ष 19……का"),
                       (294, "^संख्यांक 5$", "संख्यांक 15"), (294, "(आदेश 4। का नियम 9)", "(आदेश 41 का नियम 9)"),
                       (294, "वर्ष 9……की", "वर्ष 19……की"),
                       # Form ख 11 prints its alternatives one above the other ("शपथ लेता हूं" over
                       # "प्रतिज्ञान करता हूं"), which OCR reads as two broken lines: written "A / B".
                       (227, "मैं…… शपथ लेता हूं\tकथन “कि", "मैं…… शपथ लेता हूं / प्रतिज्ञान करता हूं और यह कथन करता हूं कि :—"),
                       (227, "^मैं\tग्रतिज्ञान करता हूं और यह कथन करता हूं कि :$", ""),
                       (227, "में निकाला गया\t……", "में निकाला गया / निकाली गई ता०…… का समन / की सूचना……पर तामील के के लिए मुझे ता०……को प्राप्त हुआ था । / हुई थी ।"),
                       (227, "^में निकाली गई ता$", ""),
                       (227, "^जलन ……पर तामील के$", ""),
                       (227, "^की सूचना$", ""),
                       (227, "^के लिए मुझे ता ० ……कोप्राप्त हुआ था।$", ""),
                       (227, "^हुई थी ।$", ""),
                       (227, "- न की तामील उस पर तारीख", "समन / सूचना की तामील उस पर तारीख"),
                       (227, "^सूचना$", ""),
                       (227, "_पूर्वाहन में उसकी प्रति उसको निवित्त करके और मूल रमन पर", "पूर्वाह्न / अपराह्न में उसकी प्रति उसको निवित्त करके और मूल समन / सूचना पर"),
                       (227, "^अपराह्न\tसूचना$", ""),
                       (228, "उक्त - मेने की तामील पर तारीख……को लगभग…… बजे", "उक्त समन / सूचना की तामील पर तारीख……को लगभग……बजे"),
                       (228, "^सूचना$", ""),
                       (228, "_पूर्वाहन में उसकी एक प्रति उसको निविदत्त करके और मूल पर मन उसके", "पूर्वाह्न / अपराह्न में उसकी एक प्रति उसको निविदत्त करके और मूल पर समन / सूचना उसके"),
                       (228, "^अपराह्न\tसूचना$", ""),
                       (228, "जानता हूं और……में मैं उक्त\tऔर वहां तारीख……को लगभग बजे हि - एव\tथे मैने उक्त", "जानता हूं और……में मैं उक्त गृह गया और वहां तारीख……को लगभग बजे पूर्वाह्न / अपराह्न में मैंने उक्त"),
                       (228, "^जानता हूं और\tउक्त गृह गया और वहां तारीख\tलगभग ब अपरात्न में मैंने उक्त$", ""),
                       (228, "^शपथ ली ।$", "समक्ष शपथ ली । / प्रतिज्ञान किया ।"),
                       (228, "^न प्रतिज्ञान किया$", ""),
                       # ङ 7's provision, inserted in 1976: its marker read "1", its "[" lost.
                       (261, "किया जाए 1 (आदेश 21 का नियम 16)]", "किया जाए [(आदेश 21 का नियम 16)]"),
                       # ख 4क: its heading lines, and the "]" that closes the inserted form.
                       (225, "की ……में……के न्यायालय में 19……का वाद", "……में……के न्यायालय में 19……का वाद"),
                       (225, "भमय\tवादी", "भ म य\tवादी"), (225, "कखग\tप्रतिवादी", "क ख ग\tप्रतिवादी"),
                       (225, r"^तारीख……\|\|$", "तारीख……]"),
                       # ङ 12's box beside its text ("डिक्री", "मूल……" …) is its table: its words OCR read
                       # into the text lines next to it are taken out.
                       (263, "ड्क्री\t19……के……संख्यांक", "19……के……संख्यांक"), (263, "मूल…… की डिक्री द्वारा", "की डिक्री द्वारा"),
                       (263, "मूल\tदर्ज……रुपए", "दर्ज……रुपए"), (263, "…… राशि उक्त डिक्रीदार", "राशि उक्त डिक्रीदार"),
                       (263, "…… आपको……रुपए की उक्त राशि", "आपको……रुपए की उक्त राशि"),
                       # क (4) 1's rows 4-6 and ग 11's last row, set in two columns, which OCR ran together.
                       (218, "5. 4. ……रुपए के बारे के सिवाय वही प्रतिरक्षा है जो\t1. 2. में है।",
                        "4. / 5. / 6. ……रुपए के बारे के सिवाय वही प्रतिरक्षा है जो 1. / 2. / 3. में है ।"),
                       (218, "^रथ\t.$", ""), (218, "^6.\t3.$", ""),
                       (235, "5. 5. यह कि ण का विवाह कभी नहीं हुआ 5.", "5. यह कि ण का विवाह कभी नहीं हुआ ।\t5."),
                       # ङ 16क: the same, and its list as printed ("*3. मै विवाहित हूं" prints "मै").
                       (265, "'सवलिय फ़ज़त गा पर निम्नलिखित", "शपथ / सत्यनिष्ठ प्रतिज्ञान पर निम्नलिखित"),
                       (265, "2.्मैं……में निवास", "2. मैं……में निवास"), (265, "3. विवाहित मै\tहूं", "*3. मै विवाहित हूं"),
                       (265, "(च) गृह सम्पत्ति ।", "(घ) गृह सम्पत्ति ।"), (265, "(ड) अन्य संपत्ति ।", "(ङ) अन्य संपत्ति ।"),
                       # The उपाबंध's clause letters (ङ), (ञ), (ण) and its sub-clause (iii) of (थ).
                       (295, "(ड) इस अधिनियम की धारा 13", "(ङ) इस अधिनियम की धारा 13"),
                       (295, "(न) इस अधिनियम की धारा 30", "(ञ) इस अधिनियम की धारा 30"),
                       (296, "(गण) इस", "(ण) इस"), (296, "() उक्त धारा 72", "(i) उक्त धारा 72"),
                       (296, "(पं) कोई वाद", "(ii) कोई वाद"), (296, "(7) किसी स्थावर", "(iii) किसी स्थावर"),
                       # च 1's blank, its leader read "|..."; छ 3's "संख्यांक" with dots that aren't there.
                       (276, "|... कि……", "कि……"), (282, "संख्यांक.... वाले", "संख्यांक वाले")],
        # "ता०" (तारीख), read "ता ०" in every form; "न्यायनिर्णीत" read "न्यायनिर्णीति" (checked in a crop).
        # "पैरा 4 और 5": OCR's own "3" (or "५") for the 5 left beside the layer's 5. "(iv)" read "(४)", as
        # in the CrPC; the costs tables' "आ०" (आने) read "आण०". Each checked in a crop: the party letters
        # "ङच" read "डच"; "अकिंचन" read "अर्किंचन" or "अर्किचन"; "अनुसूची" read "अनूसूची"; ख 1 and 2's "कृपया ध्यान दें—1." read "—. 1.".
        "word_fixes": {"ग्राह्म": "ग्राह्य", "(शीर्षीक)": "(शीर्षक)", "ता ०": "ता०", "न्यायनिर्णीति": "न्यायनिर्णीत",
                       "और 3 5 में": "और 5 में", "और ५ 5 में": "और 5 में", "(४)": "(iv)", "आण०": "आ०",
                       "लायू": "लागू", "रु0": "रु०",
                       " डच ": " ङच ", "अर्किंचन": "अकिंचन", "अर्किचन": "अकिंचन", "अंकिचनता": "अकिंचनता",
                       "अनूसूची": "अनुसूची", "ध्यान दें—. 1.": "ध्यान दें—1."},
    },
}

APPENDIX = re.compile(r"^\W{0,2}परिशिष्ट\s+(?P<letter>[क-ह])\W{0,2}$")
DIVISION = re.compile(r"^\(\s*(?P<number>[1-9])\s*\)\s*(?P<title>\S.*)$")
# "संख्यांक 4", and as OCR gives the amended ones: a footnote marker before it ("1 [संख्यांक 4", the "["
# read "शु" or "पू": "3 शुसंख्यांक 16क") or before the number ("संख्यांक 1 [9]"), or after it
# ("संख्यांक 11 7"); a lettered number read apart, the 3 read again as "उ" ("संख्यांक 3 उक").
FORM_NUMBER = re.compile(r"^(?:[0-9]{1,2}\s*)?\W{0,4}(?:शु|शू|पू|पु)?\[?\s*(?:प्ररूप\s+)?संख्यांक\s*(?:[0-9]{1,2}\s+(?=\[))?"
                         r"\[?\s*(?P<number>[0-9]{0,2})\s?उ?(?P<letter>[क-ह]?)\s*\]?(?:\s+[0-9]{1,2})?\s*$")
# In round brackets, or square ones where an Act inserted the form: "[आदेश 21 का नियम 41 (2)]",
# "[(आदेश 21 का नियम 16)]".
PROVISION = re.compile(r"\[?[(\[]\s*(?P<inner>(?:आदेश|आदेशिका|धारा)\s[^()\[\]]*(?:\([^()]*\)[^()\[\]]*)*)[)\]]\W{0,3}$")
SCHEDULES = re.compile(r"^\W{0,2}दूसरी\s+अनुसूची")
ANNEX = re.compile(r"^\W{0,2}उपाब[न]?्?[धंन]\W{0,2}$|^\W{0,2}उपाबंध\W{0,2}$|^\W{0,2}उपाबन्ध\W{0,2}$")
TABLE_MARK = "{{table:%d}}"


def parse_provision(inner: str) -> tuple[list[str], list[str]]:
    """The rules and sections a form is made under: "आदेश 5 के नियम 1 और 5" → rules 5-1, 5-5;
    "आदेश 34 का नियम 4—जहां …" → 34-4; "धारा 34" → section 34. Sub-rules and clauses are left out."""
    # घ 3 prints "(आदेशिका 34 का नियम 2 …)" for "आदेश 34": shown as printed, read as the Order.
    text = re.split(r"[—–]", inner)[0].replace("आदेशिका", "आदेश")
    text = re.sub(r"(?<=[0-9क-ह])\s*\((?:[0-9]{1,2}|[क-ह]|[ivx]+)\)", "", text)
    rules: list[str] = []
    sections: list[str] = []
    for part in re.split(r"[,;]?\s*(?:और|तथा)?\s*(?=आदेश|धारा)", text):
        if m := re.match(r"आदेश\s+([0-9]+\s?[क-ह]?)\s*(?:,|के|का|की)?\s*नियम\s+(.*)", part):
            order = latin_id(m[1].replace(" ", ""))
            rules += [f"{order}-{latin_id(n)}" for n in re.findall(r"[0-9]+[क-ह]?", m[2])]
        elif part.startswith("धारा"):
            sections += [latin_id(n) for n in re.findall(r"[0-9]+[क-ह]?", part)]
    return rules, sections


# A clause label (i)-(vi) as OCR reads it in this type: "(7)", "()", "(ए)", "(॥)", "(पं)", "(0)" …
ROMAN_READ = re.compile(r"^(\*?\[?)\((?:(?:7|77|ए|॥|पं|प|0|2|i|ii|iii|iv|v|vi|)\)(?=[\s\]])|0(?=\s))")
ROMANS = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii"]


def roman_labels(paras: list[tuple[str, list[dict]]]) -> list[tuple[str, list[dict]]]:
    """The decrees' clauses (i), (ii) … numbered in turn within each numbered paragraph ("4. …"), or
    after a paragraph that opens a list ("… किए जाने पर,—"): OCR reads hardly one of them right ("(7)",
    "()", "(ए)", "(0"), in both copies. A list that starts at "(1)" is the plaints' (1), (2): left as
    read. A clause set apart as if centred is a clause."""
    out, k, arabic = [], 0, False
    for text, source in paras:
        if text != text.strip("\t") and re.match(r"^\*?\[?\((?:\d{1,2}|[ivx]{1,4})?\)?\s", text.strip("\t")):
            text = text.strip("\t")
        if re.match(r"^\d{1,2}\.\s", text):
            k, arabic = 0, False
        if re.match(r"^\*?\[?\(1\)\s", text):
            arabic = True
        m = ROMAN_READ.match(text)
        if m and not arabic and k < len(ROMANS):
            text = f"{m[1]}({ROMANS[k]})" + text[m.end():]
            k += 1
        elif not re.match(r"^\*?\[?\(", text) and text.rstrip().endswith("—"):
            k, arabic = 0, False
        out.append((text, source))
    return out


def expected_numbers(last: int, letters: dict[str, str]) -> list[str]:
    out = []
    for n in range(1, last + 1):
        out.append(str(n))
        out += [f"{n}{letter}" for letter in letters.get(str(n), "")]
    return out


def turned_to_printed(box: tuple[float, float, float, float], height: float) -> tuple[float, float, float, float]:
    """A box on a page turned a quarter turn clockwise, on the page as printed (PDF points)."""
    x0, y0, x1, y1 = box
    return y0, height - x1, y1, height - x0


def turned_lines(turned_page: dict, band: tuple[float, float], height: float) -> list[dict]:
    """The lines of a page read turned upright, from its words in the band printed sideways only:
    a line Tesseract drew across the whole turned page also holds the upright half's text, now on
    its side and misread. Each line gets its box on the page as printed ("printed")."""
    def inside(box: list[float]) -> bool:
        _x0, y0, _x1, y1 = turned_to_printed(tuple(box), height)
        return band[0] <= y0 and y1 <= band[1]

    words = [w for w in turned_page.get("words", []) if inside(w[1:])]
    blanks = [tuple(b) for b in turned_page.get("blanks", []) if inside(b)]
    rows: list[list[list]] = []
    for w in sorted(words, key=lambda w: (w[2] + w[4]) / 2):
        middle = (w[2] + w[4]) / 2
        if rows and abs(sum((v[2] + v[4]) / 2 for v in rows[-1]) / len(rows[-1]) - middle) < 6:
            rows[-1].append(w)
        else:
            rows.append([w])
    found = [Word(w[0], w[1], w[2], w[3], w[4], (0, 0, k)) for k, row in enumerate(rows) for w in row]
    out = []
    for line in form_lines(found, list(blanks), []):
        box = (line["x"], line["y"], line["x1"], line["y"] + line["h"])
        out.append(dict(line, printed=turned_to_printed(box, height)))
    return out


def table_cells(pdf, page_no: int, band: tuple[float, float] | None, read: list[dict], words: list,
                turned_words: list) -> list[dict]:
    """The page's ruled tables, each {"bbox", "rows": [[{"t", "c", "r"}...]...]}: a row lists the
    cells that start in it, with their column and row spans. A cell's text is its own reading
    (ocr_pages.py --cells-only, "read"), or else the page's words whose middle is in it: on a
    sideways page those read from the turned page for a tall narrow cell (its text runs up the
    page). A sideways table is turned too, so it reads as the register it is: its columns across."""
    page = pdf.pages[page_no - 1]
    tables = []
    for found in page.find_tables():
        xs = sorted({round(v, 1) for row in found.rows for c in row.cells if c for v in (c[0], c[2])})
        ys = sorted({round(v, 1) for row in found.rows for c in row.cells if c for v in (c[1], c[3])})

        def index(values: list[float], v: float) -> int:
            return min(range(len(values)), key=lambda i: abs(values[i] - v))

        cells = []
        for row in found.rows:
            for c in row.cells:
                if not c:
                    continue
                x0, top, x1, bottom = c
                own = next((r["text"] for r in read if all(abs(a - b) < 0.6 for a, b in zip(r["bbox"], c))), None)
                if own is not None:
                    cells.append({"t": tidy(own, stars=False), "col": index(xs, x0), "row": index(ys, top),
                                  "c": index(xs, x1) - index(xs, x0), "r": index(ys, bottom) - index(ys, top)})
                    continue
                sideways_cell = band is not None and band[0] <= top and bottom <= band[1]
                tall = sideways_cell and (bottom - top) > 1.5 * (x1 - x0)
                pool = turned_words if tall else words
                inside = [w for w in pool if x0 <= (w[1] + w[3]) / 2 <= x1 and top <= (w[2] + w[4]) / 2 <= bottom]
                if tall:  # read up the page: lines are columns from left to right, words bottom to top
                    inside.sort(key=lambda w: (round(w[1] / 6), -w[4]))
                else:
                    inside.sort(key=lambda w: (round(w[2] / 4), w[1]))
                text = tidy(" ".join(w[0] for w in inside), stars=False)
                cells.append({"t": text, "col": index(xs, x0), "row": index(ys, top),
                              "c": index(xs, x1) - index(xs, x0), "r": index(ys, bottom) - index(ys, top)})
        if band is not None and found.bbox[1] >= band[0] and found.bbox[3] <= band[1]:
            nrows = len(ys) - 1
            cells = [{"t": c["t"], "col": nrows - c["row"] - c["r"], "row": c["col"], "c": c["r"], "r": c["c"]} for c in cells]
        grid: dict[int, list[dict]] = {}
        for c in sorted(cells, key=lambda c: (c["row"], c["col"])):
            # The costs tables' head "वादी | प्रतिवादी" is one cell to pdfplumber (the rule between
            # them is not found): two cells, half the columns each.
            halves = c["t"].split("\t")
            if len(halves) == 2 and c["c"] > 1 and c["c"] % 2 == 0 and c["r"] == 1:
                grid.setdefault(c["row"], []).extend({"t": h, "c": c["c"] // 2} for h in halves)
                continue
            grid.setdefault(c["row"], []).append({"t": c["t"], **({"c": c["c"]} if c["c"] > 1 else {}),
                                                  **({"r": c["r"]} if c["r"] > 1 else {})})
        tables.append({"bbox": found.bbox, "rows": [grid[k] for k in sorted(grid)]})
    return tables


def split_appendices(act: str, cfg: dict) -> tuple[list[dict], list[dict], dict, list[str]]:
    """The forms, the Appendices and the उपाबंध of an Act's First Schedule (the CPC)."""
    import pdfplumber

    from split_sections import ACT_FIXES
    ACT_FIXES.update(cfg.get("word_fixes", {}))
    STARS["keep"] = True
    pdf = pdfplumber.open(cfg["pdf"])
    problems: list[str] = []
    appendices: list[dict] = []
    forms: list[dict] = []
    annex: dict = {"heading": [], "lines": [], "pages": [], "footnotes": []}
    current: dict | None = None
    series = ""
    title_open = False
    mode = "before"  # before, forms, schedules, annex
    for page_no in cfg["pages"]:
        path = Path(f"{cfg['folder']}/page-{page_no:03d}.json")
        if not path.exists():
            problems.append(f"page {page_no}: not read yet")
            continue
        page = json.loads(path.read_text(encoding="utf-8"))
        fixes = [(wrong, right) for wrong_page, wrong, right in cfg.get("line_fixes", []) if wrong_page == page_no]
        found_fixes: set[str] = set()

        def fix_lines(lines: list[dict]) -> list[dict]:
            for wrong, right in fixes:
                for line in lines:
                    if re.fullmatch(r"\^.*\$", wrong) and re.fullmatch(wrong[1:-1], line["text"]):
                        line["text"] = right
                        found_fixes.add(wrong)
                    elif not wrong.startswith("^") and wrong in line["text"]:
                        line["text"] = line["text"].replace(wrong, right)
                        found_fixes.add(wrong)
            return [l for l in lines if l["text"]]

        page["body"] = fix_lines(page["body"])
        asterisk_rows(act, [page], cfg["pdf"])  # the उपाबंध's rows of asterisks, which OCR loses
        flags = page_flags(page)
        foot_y = page.get("footnote_y")
        notes = [l for l in page["body"] if foot_y is not None and l["y"] >= foot_y - 2]
        body = [l for l in page["body"] if l not in notes]
        band = cfg.get("sideways", {}).get(page_no)
        words = page.get("words", [])
        turned, turned_words = [], []
        turned_path = Path(f"{cfg['turned']}/page-{page_no:03d}.json")
        if band is not None and not turned_path.exists():
            problems.append(f"page {page_no}: not read turned yet")
            band = None
        if band is not None:
            turned_page = json.loads(turned_path.read_text(encoding="utf-8"))
            height = float(pdf.pages[page_no - 1].height)
            turned_words = [[w[0], *turned_to_printed(tuple(w[1:]), height)] for w in turned_page.get("words", [])]
            turned = fix_lines(turned_lines(turned_page, band, height))
        tables = table_cells(pdf, page_no, band, page.get("cells", []), words, turned_words) if words or page.get("cells") else []

        def in_table(box: tuple[float, float, float, float]) -> int | None:
            cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
            return next((k for k, t in enumerate(tables) if t["bbox"][0] - 2 <= cx <= t["bbox"][2] + 2
                         and t["bbox"][1] - 2 <= cy <= t["bbox"][3] + 2), None)

        # The page's lines in reading order, with the margins they are set against: on a sideways
        # page, first the lines read from the turned page (the band), then those below it.
        groups: list[list[dict]] = []
        if turned:
            groups.append(turned)
        groups.append([l for l in body if band is None or l["y"] >= band[1]])
        # A line OCR read across a table's rule (च 1's "मूल\tयह साबित कर दिया है …"): the words in the
        # table are its cell's, already read with it; the line is the rest, beside the table.
        for line in groups[-1]:
            for t in tables:
                x0, y0, x1, y1 = t["bbox"]
                if x0 <= line["x"] < x1 and y0 <= line["y"] <= y1 and line.get("x1", 0) > x1 + 50:
                    line["text"] = line["text"].split("\t", 1)[-1]
                    line["x"] = x1 + 6
        for wrong, _right in fixes:
            if wrong not in found_fixes:
                problems.append(f"page {page_no}: line fix {wrong!r} found nothing")
        owners: list[tuple[float, dict]] = []
        headings: list[float] = []  # the y of each form number and title line on the page
        if page_no == cfg["start"][0]:
            # The start page's footnotes marked above the first Appendix are the Orders' (stage B's).
            owners.append((0, {"footnotes": []}))
        placed_tables: set[int] = set()

        def place_table(j: int, y: float, left: float, right: float) -> None:
            placed_tables.add(j)
            if page_no not in current["pages"]:
                current["pages"].append(page_no)
            current.setdefault("tables", []).append({"rows": tables[j]["rows"]})
            current["lines"].append({"x": left, "x1": right, "y": y, "h": 0,
                                     "text": "\t" + TABLE_MARK % (len(current["tables"]) - 1),
                                     "left": left, "right": right, "page": page_no})

        for group in groups:
            # The margins: where the full-width lines of running text start and end, tables aside.
            text_lines = [l for l in group if in_table(l.get("printed") or (l["x"], l["y"], l.get("x1", l["x"]), l["y"] + l["h"])) is None] or group
            right = max((l.get("x1", 0) for l in text_lines), default=540)
            left = min((l["x"] for l in text_lines if l.get("x1", 0) > right - 15 and "\t" not in l["text"]),
                       default=min((l["x"] for l in text_lines), default=72))
            if group is turned:
                # A register's title is set in the middle of the register, not of the page: of its
                # table's length, which is the turned page's width.
                along = tables[0]["bbox"] if tables else (0, band[0], 0, band[1])
                middle = float(pdf.pages[page_no - 1].height) - (along[1] + along[3]) / 2
                left = min(l["x"] for l in text_lines) - 20
                right = 2 * middle - left
            for line in group:
                printed = line.get("printed") or (line["x"], line["y"], line.get("x1", line["x"]), line["y"] + line["h"])
                if mode == "before":
                    if (page_no, line["y"]) < cfg["start"]:
                        continue
                    mode = "forms"
                text = tidy(line["text"].strip())
                centred = is_centred(line["x"], line.get("x1", right), left, right, wide=True)
                # A heading pushed off the middle by a footnote marker before it: short, and well in.
                short = line["x"] > left + 120 and line.get("x1", right) - line["x"] < 130
                k = in_table(printed)
                # A table goes in where it stands: before the first line below its top (OCR may have
                # found no line inside it at all).
                for j, t in enumerate(tables):
                    if j not in placed_tables and current is not None and (k == j or (group is not turned and t["bbox"][1] < printed[1])):
                        place_table(j, line["y"], left, right)
                if k is not None:
                    continue
                if mode == "forms" and SCHEDULES.match(text):
                    mode = "schedules"
                if mode == "schedules" and ANNEX.match(text):
                    mode = "annex"
                    annex["heading"].append(text)
                    continue
                if mode == "schedules":
                    continue
                if mode == "annex":
                    owners.append((line["y"], annex))
                    if page_no not in annex["pages"]:
                        annex["pages"].append(page_no)
                    if not annex["lines"] and not re.match(r"^\W{0,2}\d{1,3}\.\s", text):
                        annex["heading"].append(text)  # the Act's name and number, "अध्याय 5", its heading
                    else:
                        annex["lines"].append(dict(line, left=left, right=right, page=page_no))
                    continue
                heading = APPENDIX.match(text) if centred or short else None
                if heading:
                    letter = heading["letter"].replace("ड", "ङ")
                    appendices.append({"number": latin_id("1" + letter)[1:], "label": letter, "title_hi": "",
                                       "divisions": [], "forms": [], "pages": [page_no]})
                    series = appendices[-1]["number"]
                    current, title_open = None, False
                    continue
                appendix = appendices[-1] if appendices else None
                if appendix is not None and not appendix["title_hi"] and centred:
                    appendix["title_hi"] = text
                    continue
                division = DIVISION.match(text) if appendix is not None and appendix["number"] == "A" else None
                # The next division in turn, by its title (a plaint's prayer "(2) उसको रोक रखे जाने …" is
                # numbered and set in the middle too).
                if division and (division["number"] != str(len(appendix["divisions"]) + 1)
                                 or cfg["divisions"].get(division["number"]) != division["title"].strip(" ।")):
                    division = None
                if division:
                    # A division of Appendix क. Its text before its first numbered form (all of it, in
                    # the lists (1) and (2); (4)'s general defences) is a page of its own, "A1" … "A4".
                    n = division["number"]
                    appendix["divisions"].append({"number": n, "title_hi": division["title"]})
                    series = f"A{n}"
                    current = {"id": series, "series": series, "label": "", "title": [division["title"]],
                               "rules": [], "sections": [], "lines": [], "pages": [page_no], "flags": [],
                               "footnotes": [], "intro": True}
                    forms.append(current)
                    appendix["forms"].append(series)
                    owners.append((line["y"], current))
                    title_open = False
                    continue
                number = FORM_NUMBER.match(text) if centred or short else None
                if number and series in cfg["series"]:
                    last, letters = cfg["series"][series]
                    want = expected_numbers(last, letters)
                    done = [f["label"] for f in forms if f["series"] == series]
                    expected = next((n for n in want if n not in done), "?")
                    read = number["number"] + number["letter"].replace("ड", "ङ")
                    if read != expected:
                        problems.append(f"{series} संख्यांक {expected}: printed number read as {number['number']!r} (page {page_no}) — placed by sequence")
                    form_id = f"{series}-{latin_id(expected)}" if expected != "?" else f"{series}-?{len(done) + 1}"
                    current = {"id": form_id, "series": series, "label": expected, "title": [], "rules": [],
                               "sections": [], "lines": [], "pages": [page_no], "flags": [], "footnotes": [],
                               "inserted": bool(re.match(r"^[0-9\s'’‘*]*(?:\[|शु|शू|पू|पु)", text))}
                    headings.append(line["y"])
                    forms.append(current)
                    appendix["forms"].append(form_id)
                    owners.append((line["y"], current))
                    title_open = True
                    continue
                if current is None:
                    if text:
                        problems.append(f"page {page_no}: line before any form: {text[:60]}")
                    continue
                owners.append((line["y"], current))
                if page_no not in current["pages"]:
                    current["pages"].append(page_no)
                current["flags"] += flags.get(page["body"].index(line), []) if line in page["body"] else []
                # A title line is set in the middle; one pushed off it by a marker is still near it.
                near_middle = line["x"] > left + 8 and abs((line["x"] + line.get("x1", right)) / 2 - (left + right) / 2) < 30
                # The line right after the number is the title's first, however wide it is set.
                if title_open and (centred or near_middle or not current["title"]):
                    headings.append(line["y"])
                    provision = PROVISION.search(text)
                    if provision:
                        rules, sections = parse_provision(provision["inner"])
                        current["rules"] += rules
                        current["sections"] += sections
                        current["provision"] = provision[0].strip()
                        before = text[:provision.start()].strip()
                        if before:
                            current["title"].append(before)
                        title_open = False
                        continue
                    # The title ends at "(शीर्षक)", or, in a form made under no provision, at the
                    # form's own first line: a blank to fill, "बनाम", "प्रेषिती", a paragraph "1. ".
                    if text.strip("() ") == "शीर्षक" or len(current["title"]) >= 3 \
                            or (current["title"] and re.search(r"……|^बनाम|^प्रेषिती|^\d{1,2}\.\s", text)):
                        title_open = False
                    else:
                        current["title"].append(text)
                        continue
                title_open = False
                current["lines"].append(dict(line, text=text, left=left, right=right, page=page_no))
        for j, t in enumerate(tables):
            if j not in placed_tables and current is not None:
                place_table(j, t["bbox"][1], left, right)  # below the page's last line
        if notes and (current is not None or mode == "annex") and cfg.get("footnotes", True):
            owner = annex if mode == "annex" else current
            fixed = cfg.get("footnote_owner", {}).get(page_no)
            fixed = next((f for f in forms if f["id"] == fixed), None) if fixed else None
            # A marker on a form's number or title is set at the heading's size, larger than the text's.
            extra = SECTION_ACTS[act].setdefault("extra_marks", {})
            extra[page_no] = marks = {k: list(v) for k, v in extra.get(page_no, {}).items()}
            layer = pdf_text_layer(Path(cfg["pdf"]), page_no)
            for w in layer:
                if re.fullmatch(r"[0-9]{1,2}", w.text) and 6.5 <= w.y1 - w.y0 < 8 \
                        and any(abs(w.y0 - y) < 8 for y in headings):
                    marks.setdefault(w.text, []).append(w.y0)
            # A "*" note has no number: it is its own note, and belongs to the forms on the page with a
            # "*" in their text, found in the text layer (OCR loses some) or in OCR's lines.
            stars = [l for l in notes if l["text"].lstrip().startswith("*")]
            starred: list[dict] = []
            for w in layer:
                above = [o for y, o in owners if y <= w.y0 + 3] if "*" in w.text and w.y0 < foot_y - 4 else []
                if above and above[-1] not in starred:
                    starred.append(above[-1])
            starred += [f for f in forms if f not in starred
                        and any(l["page"] == page_no and "*" in l["text"] for l in f["lines"])]
            placed = plain_footnotes(act, page_no, [l for l in notes if l not in stars], foot_y, owners, owner)
            for star in stars:
                placed += [(starred or owners_of, text)
                           for owners_of, text in plain_footnotes(act, page_no, [star], foot_y, owners, owner)]
            for owners_of, text in placed:
                for o in [fixed] if fixed else owners_of:
                    if text not in o["footnotes"]:  # a note marked twice in one form ("*") is printed once
                        o["footnotes"].append(text)
    # A division's page with no text of its own (its numbered forms start at once) is not kept.
    for f in [f for f in forms if f.get("intro") and not f["lines"]]:
        forms.remove(f)
        for a in appendices:
            if f["id"] in a["forms"]:
                a["forms"].remove(f["id"])
    # Every number of every series, in order.
    for key, (last, letters) in cfg["series"].items():
        have = [f["label"] for f in forms if f["series"] == key and not f.get("intro")]
        want = expected_numbers(last, letters)
        for n in want:
            if n not in have:
                problems.append(f"{key} संख्यांक {n} not found")
        for n in have:
            if n not in want:
                problems.append(f"{key} संख्यांक {n}: not expected")
    records = []
    for f in forms:
        paras: list[tuple[str, list[dict]]] = []
        by_page: list[list[dict]] = []
        for line in f["lines"]:
            if by_page and by_page[-1][0]["page"] == line["page"]:
                by_page[-1].append(line)
            else:
                by_page.append([line])
        for group in by_page:
            more = layout(group, group[0]["left"], group[0]["right"], hanging=True)
            # A paragraph carried over a page goes on at the next page's margin, after no stop.
            if paras and more and "\t" not in paras[-1][0] + more[0][0] \
                    and more[0][1][0]["x"] < group[0]["left"] + 6 and not re.search(r"[।;:—\]]\s*$", paras[-1][0]) \
                    and not TABLE_MARK.split("%")[0] in paras[-1][0] + more[0][0]:
                paras[-1] = (f"{paras[-1][0]} {more[0][0]}", paras[-1][1] + more[0][1])
                more = more[1:]
            paras += more
        paras = roman_labels(paras)
        decided, doubts = [], []
        for text, source in paras:
            if re.fullmatch(r"\{\{table:\d+\}\}", text.strip("\t")):
                decided.append(text.strip("\t"))
                continue
            text, which = decide_pronouns(tidy(text))
            # A blank printed as a row of dots ("……......19 के") is a blank like any other.
            text = re.sub(r"…*\.{3,}…*", "……", text)
            if text in ("(शीर्षक)", "बनाम"):  # set in the middle, if a little off it on some pages
                text = f"\t{text}\t"
            decided.append(text)
            places = [l for l in source for _ in re.findall(r"(?<![ऀ-ॿ])म[ेै]ं(?![ऀ-ॿ])", l["text"])]
            doubts += [f"में ⟷ मैं @{places[k]['page']}:{places[k]['y']}" for k in which if k < len(places)]
        # A table carried over a page (घ 1's costs) goes on as one: its next part follows it at once,
        # as wide.
        tables = f.get("tables", [])
        k = 0
        while k + 1 < len(decided):
            a, b = (re.fullmatch(r"\{\{table:(\d+)\}\}", t) for t in decided[k:k + 2])
            width = lambda t: max(sum(c.get("c", 1) for c in row) for row in t["rows"])
            if a and b and width(tables[int(a[1])]) == width(tables[int(b[1])]):
                tables[int(a[1])]["rows"] += tables.pop(int(b[1]))["rows"]
                del decided[k + 1]
                decided = [TABLE_MARK % (int(m[1]) - 1) if (m := re.fullmatch(r"\{\{table:(\d+)\}\}", t)) and int(m[1]) > int(b[1])
                           else t for t in decided]
                continue
            k += 1
        if not f["title"]:
            problems.append(f"{f['id']}: no title found")
        records.append({
            "number": f["id"],
            "appendix": f["series"][0],
            **({"label": f["label"]} if f["label"] else {}),
            # A form an Act inserted or substituted opens its "[" before its number: shown before its title,
            # as a rule's is.
            "title_hi": ("[" if f.get("inserted") else "") + tidy(" ".join(f["title"])),
            **({"provision_hi": f["provision"]} if f.get("provision") else {}),
            "rules": f["rules"],
            "sections": f["sections"],
            "text_hi": decided,
            **({"tables": f["tables"]} if f.get("tables") else {}),
            **({"footnotes": f["footnotes"]} if f["footnotes"] else {}),
            "pages": f["pages"],
            "flags": f["flags"] + doubts,
        })
    # The उपाबंध is set as an Act's sections are: a paragraph starts at "97." or at a clause, "(1)",
    # "(क)", "(यक)", "(iii)", or is a row of asterisks; every other line goes on with the one before.
    annex_paras: list[str] = []
    first_x = 0.0
    for line in annex["lines"]:
        text = line["text"].strip()
        # A clause's closing words, after its sub-clauses, are set back further than a continuation.
        if annex_paras and first_x - line["x"] > 50:
            annex_paras.append(text)
            first_x = line["x"]
            continue
        if not annex_paras or re.match(r"^\W{0,2}(?:\d{1,3}\.\s|\((?:\d{1,2}|[क-ह]{1,2}|[ivx]{1,4})\))", text) \
                or text == "* * * * *":
            annex_paras.append(text)
            first_x = line["x"]
        else:
            annex_paras[-1] = annex_paras[-1][:-1] + text if annex_paras[-1].endswith("-") else f"{annex_paras[-1]} {text}"
    annex_paras = [tidy(t) for t in annex_paras]
    annex_record = {"title_hi": annex["heading"][0] if annex["heading"] else "", "heading_hi": annex["heading"][1:],
                    "text_hi": annex_paras, **({"footnotes": annex["footnotes"]} if annex["footnotes"] else {}),
                    "pages": annex["pages"]}
    for a in appendices:
        a["title_hi"] = tidy(a["title_hi"])
    return records, appendices, annex_record, problems


def main_appendices(act: str) -> None:
    cfg = APPENDICES[act]
    scfg = SECTION_ACTS[act]
    records, appendices, annex, problems = split_appendices(act, cfg)
    rules = {p.stem for p in Path(f"content/{act}/rules").glob("*.json")}
    sections = {p.stem for p in Path(f"content/{act}/sections").glob("*.json")}
    # A section inside an entry for a run of repealed sections ("68–72"): cited by that entry.
    in_run = {}
    for f in Path(f"content/{act}/sections").glob("*.json"):
        label = json.loads(f.read_text(encoding="utf-8")).get("label", "")
        if m := re.fullmatch(r"(\d+)–(\d+)", label):
            in_run.update({str(n): f.stem for n in range(int(m[1]), int(m[2]) + 1)})
    # The Orders the edition prints in another form, whose ordinary rules it lists by title only
    # (Order 11, printed as for commercial suits): a form made under one of them (Appendix ग's
    # interrogatories and discovery) is made under the ordinary rule, so it cites the Order's page,
    # even where the commercial Order has a rule of that number.
    listed = {o["number"] for o in json.loads(Path(f"content/{act}/orders.json").read_text(encoding="utf-8")) if o.get("listed_hi")}
    out = Path(f"content/{act}/forms")
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.json"):
        old.unlink()

    def source(pages: list[int]) -> dict:
        return {"label": scfg["label"], "url": scfg["url"], "pdf_pages": pages}

    proofread_forms = proofread_items(act, "form")
    problems += unknown_proofread(act, "form", {r["number"] for r in records})
    for r in records:
        for rule in r["rules"]:
            if rule.split("-")[0] in listed:
                problems.append(f"{r['number']}: cites नियम {rule}, the ordinary Order's rule, listed by title on its page (known)")
            elif rule not in rules:
                problems.append(f"{r['number']}: cites नियम {rule}, which is not in content/{act}/rules")
        for k, sec in enumerate(r["sections"]):
            if sec not in sections and sec in in_run:
                problems.append(f"{r['number']}: cites धारा {sec}, part of the entry {in_run[sec]} (known)")
                r["sections"][k] = in_run[sec]
            elif sec not in sections:
                problems.append(f"{r['number']}: cites धारा {sec}, which is not in content/{act}/sections")
        pages = r.pop("pages")
        flags = r.pop("flags")
        record = {**r, "source": source(pages), "verified": r["number"] in proofread_forms, "flags": flags}
        (out / f"{r['number']}.json").write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for a in appendices:
        a["source"] = source(a.pop("pages"))
    Path(f"content/{act}/appendices.json").write_text(json.dumps(appendices, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    annex["source"] = source(annex.pop("pages"))
    annex["verified"] = "" in proofread_items(act, "annex")
    Path(f"content/{act}/annex.json").write_text(json.dumps(annex, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    report = Path(f"extracted/{act}/forms-report.txt")
    report.write_text("\n".join(problems) + "\n", encoding="utf-8")
    counts = ", ".join(f"{a['label']} {len(a['forms'])}" for a in appendices)
    print(f"{act}: {len(records)} forms in {len(appendices)} Appendices ({counts}); "
          f"{sum(len(json.loads((out / f'{r['number']}.json').read_text(encoding='utf-8'))['flags']) for r in records)} flagged words; "
          f"{len(problems)} problems → {report}")


def main() -> None:
    act = sys.argv[1]
    if act in APPENDICES:
        main_appendices(act)
        return
    cfg = SECTION_ACTS[act]
    records, schedule, problems = split(act)
    sections = {p.stem for p in Path(f"content/{act}/sections").glob("*.json")}
    out = Path(f"content/{act}/forms")
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.json"):
        old.unlink()
    proofread_forms = proofread_items(act, "form")
    problems += unknown_proofread(act, "form", {r["number"] for r in records})
    for r in records:
        for s in r["sections"]:
            if s not in sections:
                problems.append(f"प्ररूप {r.get('label', r['number'])}: cites धारा {s}, which is not in content/{act}/sections")
        pages = r.pop("pages")
        gazette = [p + cfg["page_offset"] for p in pages]
        flags = r.pop("flags")
        record = {**r, "source": {"label": cfg["label"], "url": cfg["url"], "pdf_pages": pages,
                                  **({"gazette_pages": gazette} if cfg["page_offset"] else {})},
                  "verified": r["number"] in proofread_forms, "flags": flags}
        (out / f"{r['number']}.json").write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    Path(f"content/{act}/schedule-2.json").write_text(json.dumps(schedule, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    report = Path(f"extracted/{act}/forms-report.txt")
    report.write_text("\n".join(problems) + "\n", encoding="utf-8")
    flagged = sum(len(json.loads((out / f"{r['number']}.json").read_text(encoding="utf-8"))["flags"]) for r in records)
    print(f"{act}: {len(records)} forms; {flagged} flagged words; {len(problems)} problems → {report}")


if __name__ == "__main__":
    main()
