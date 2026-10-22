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
proofreading. "verified" stays false until a person has checked the form against the PDF.

Usage: python3 scripts/split_forms.py bnss|crpc|bsa
"""

import json
import re
import sys
from pathlib import Path

from ocr_pages import BLANK
from split_sections import ACTS as SECTION_ACTS, LINE_MARKER, MARKER, clean, latin_id, page_flags, plain_footnotes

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
# A footnote mark OCR reads before an inserted "[": "' [परंतु", "*[(3)", "“[437क]".
MARK = re.compile(r"(^|\s|,)[!'’‘“”|*]\s*\[")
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


def tidy(text: str) -> str:
    """clean(), plus the slips of the form pages: stray footnote marks before "[", a lost "1"
    the number repair put before its brackets ("4641()" for "464(1)"), and "|" for "।"."""
    text = MARK.sub(r"\1[", clean(text)).replace("|", "।")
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


def layout(lines: list[dict], left: float, right: float) -> list[tuple[str, list[dict]]]:
    """The form's lines as paragraphs, alignment kept with tabs (see the module docstring), each
    with the lines it was made from."""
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
            new = (
                not flow
                or x > left + 12
                or MARKER.match(text)
                or flow[-1].get("x1", right) < right - 40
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


def main() -> None:
    act = sys.argv[1]
    cfg = SECTION_ACTS[act]
    records, schedule, problems = split(act)
    sections = {p.stem for p in Path(f"content/{act}/sections").glob("*.json")}
    out = Path(f"content/{act}/forms")
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.json"):
        old.unlink()
    for r in records:
        for s in r["sections"]:
            if s not in sections:
                problems.append(f"प्ररूप {r.get('label', r['number'])}: cites धारा {s}, which is not in content/{act}/sections")
        pages = r.pop("pages")
        gazette = [p + cfg["page_offset"] for p in pages]
        flags = r.pop("flags")
        record = {**r, "source": {"label": cfg["label"], "url": cfg["url"], "pdf_pages": pages,
                                  **({"gazette_pages": gazette} if cfg["page_offset"] else {})},
                  "verified": False, "flags": flags}
        (out / f"{r['number']}.json").write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    Path(f"content/{act}/schedule-2.json").write_text(json.dumps(schedule, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    report = Path(f"extracted/{act}/forms-report.txt")
    report.write_text("\n".join(problems) + "\n", encoding="utf-8")
    flagged = sum(len(json.loads((out / f"{r['number']}.json").read_text(encoding="utf-8"))["flags"]) for r in records)
    print(f"{act}: {len(records)} forms; {flagged} flagged words; {len(problems)} problems → {report}")


if __name__ == "__main__":
    main()
