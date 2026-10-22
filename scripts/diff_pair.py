"""Word diff of each section of a new Act against its counterparts in the old Act, for writing
the "what changed" lines in content/mapping/changes.csv. A reading aid: it writes nothing.

The pairs come from content/mapping/<new>-<old>.csv. Wording the new codes change everywhere is
treated as unchanged, so that what is left is what changed: future to present tense ("करेगा" →
"करता है"), हर → प्रत्येक, न → नहीं, small words, punctuation, and (1)/(क) labels for "पहला —".
Number words are never hidden ("तीन वर्ष" → "पांच वर्ष"); still, check every number in both
texts before writing it into a line.

Output, per section: "[-old words-] {+new words+}" with a few unchanged words around each change.
"WORDING-ONLY" marks a section with nothing left after that filter; when an old section is merged
from several, each starts with ⟨IPC n⟩.

Usage: python3 scripts/diff_pair.py bns ipc [section | first-last ...]   (no sections: all)
       python3 scripts/diff_pair.py bns ipc --wording-only                (list WORDING-ONLY ones)
"""

import csv
import difflib
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

CONTEXT = 5  # unchanged words shown on each side of a change
SMALL_WORDS = {
    "है", "हैं", ",", ";", ":", "।", "—", '"', "¶", "(", ")", "कि", "भी", "कोई", "किसी", "यह", "वह", "तो",
    "ही", "ऐसे", "ऐसा", "ऐसी", "हर", "प्रत्येक", "एक", "न", "नहीं", "हो", "होगा", "होगी", "तथा", "और", "अथवा",
    "या", "जो", "के", "का", "की", "को", "में", "से", "पर", "द्वारा",
}
LABEL = re.compile(r"\(?[0-9a-zक-हivx]{1,4}\)|\(\d+\)|\([क-ह]\)|उपधारा|धारा|खंड")


def section(act: str, n: str) -> dict:
    return json.loads(Path(f"content/{act}/sections/{n}.json").read_text(encoding="utf-8"))


def words(text: str) -> list[str]:
    """Words, with amendment brackets and omission stars dropped and spellings evened out
    (दण्ड, दंड → दंड) so that they don't show as changes."""
    text = re.sub(r"[\[\]*#]", " ", text)
    text = re.sub(r"ण्(?=[टठडढ])|न्(?=[तथदध])|म्(?=[पफबभ])|ङ्(?=[कखगघ])|ञ्(?=[चछजझ])", "ं", text)
    text = text.replace("ँ", "ं").replace("़", "").replace("“", '"').replace("”", '"')
    text = text.replace("—", " — ").replace("–", " — ")
    return re.sub(r"\s*([,;:।])", r" \1", text).split()


def section_words(act: str, n: str, label: bool) -> list[str]:
    s = section(act, n)
    head = [f"⟨{act.upper()} {n}⟩"] if label else []
    return head + words(s["title_hi"]) + ["¶"] + [w for p in s["text_hi"] for w in words(p) + ["¶"]]


def wording_only(old: list[str], new: list[str]) -> bool:
    """True when two spans differ only in wording the new codes change everywhere."""
    def core(ws):
        return [re.sub(r"(ेगा|ेगी|ेंगे|ता|ती|ते|े|ा|ी)$", "", w) for w in ws
                if w not in SMALL_WORDS and not LABEL.fullmatch(w)]
    return core(old) == core(new)


def diff(new_id: str, old_id: str, n: str, olds: list[str]) -> tuple[str, bool]:
    """(the diff to print, whether anything is left beyond wording)."""
    new = section_words(new_id, n, label=False)
    old = [w for o in olds for w in section_words(old_id, o, label=len(olds) > 1)]
    segments: list[tuple] = []  # ("same", words) or ("changed", old words, new words)
    for tag, a1, a2, b1, b2 in difflib.SequenceMatcher(a=old, b=new, autojunk=False).get_opcodes():
        if tag == "equal" or wording_only(old[a1:a2], new[b1:b2]):
            if segments and segments[-1][0] == "same":
                segments[-1] = ("same", segments[-1][1] + new[b1:b2])
            else:
                segments.append(("same", new[b1:b2]))
        else:
            segments.append(("changed", old[a1:a2], new[b1:b2]))
    out = []
    for i, seg in enumerate(segments):
        if seg[0] == "changed":
            if seg[1]:
                out.append("[-" + " ".join(seg[1]) + "-]")
            if seg[2]:
                out.append("{+" + " ".join(seg[2]) + "+}")
            continue
        w = seg[1]
        first, last = i == 0, i == len(segments) - 1
        if first and last:
            out.append("…")
        elif first:
            out.append(("… " if len(w) > CONTEXT else "") + " ".join(w[-CONTEXT:]))
        elif last:
            out.append(" ".join(w[:CONTEXT]) + (" …" if len(w) > CONTEXT else ""))
        elif len(w) > 2 * CONTEXT:
            out.append(" ".join(w[:CONTEXT]) + " … " + " ".join(w[-CONTEXT:]))
        else:
            out.append(" ".join(w))
    return " ".join(out), any(seg[0] == "changed" for seg in segments)


def main() -> None:
    new_id, old_id, *args = sys.argv[1:]
    pairs: dict[str, list[str]] = defaultdict(list)
    with open(f"content/mapping/{new_id}-{old_id}.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row[old_id]:
                pairs[row[new_id]].append(row[old_id])
    chapters = json.loads(Path(f"content/{new_id}/chapters.json").read_text(encoding="utf-8"))
    order = [s for chapter in chapters for s in chapter["sections"]]

    if args == ["--wording-only"]:
        same = [n for n in order if pairs[n] and not diff(new_id, old_id, n, pairs[n])[1]]
        print(f"{len(same)} sections differ only in wording:", " ".join(same))
        return

    chosen = []
    for arg in args or order:
        first, _, last = arg.partition("-")
        chosen += order[order.index(first):order.index(last or first) + 1]
    for n in chosen:
        title = section(new_id, n)["title_hi"]
        if not pairs[n]:
            print(f"## {new_id.upper()} {n} (new) | {title}\n")
            continue
        text, changed = diff(new_id, old_id, n, pairs[n])
        print(f"## {new_id.upper()} {n} ← {old_id.upper()} {', '.join(pairs[n])} | {title}"
              + ("" if changed else " | WORDING-ONLY") + "\n" + (text if changed else "") + "\n")


if __name__ == "__main__":
    main()
