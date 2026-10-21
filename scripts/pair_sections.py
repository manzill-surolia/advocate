"""Pair the sections of a new Act with those of the old Act it replaced, by comparing the two
official Hindi texts (BNS ↔ IPC: no official correspondence table is at hand).

The new codes mostly copy the old wording, so the texts themselves show which section became
which. Each paragraph of either Act (a section's title counts as one) is matched to the most
alike paragraph of the other: TF-IDF over words and word pairs, after evening out spellings the
two texts write differently (दण्ड/दंड) and cutting verb endings (the IPC's "करेगा" is the BNS's
"करता है"); see compare(). A pair of sections is proposed when enough of the old section's words
land in the new one, or enough of the new one's come from it. This finds the merges (IPC 378 +
379 → BNS 303), the splits (one old section into several new ones) and the definitions gathered
into one section (IPC 6–52A → BNS 2).

The proposal is a draft. Every weak, close or missing match is read by a person (or by Claude,
comparing the texts) and settled in extracted/mapping/<new>-<old>-decisions.csv:
  new,old,action,note
    pair     add the pair new–old
    unpair   remove the proposed pair new–old
    new      the new section has no counterpart (old blank): its proposed pairs are removed
    dropped  the old section has no counterpart (new blank): its proposed pairs are removed
    ok       the proposed pair new–old is right as it is (clears its flag)
The decisions are applied last, so the script and that file always reproduce the mapping.

Writes:
  content/mapping/<new>-<old>.csv       new,old  one row per pair, in the new Act's order; a blank
                                        old cell for a new section. Old sections the new Act
                                        dropped are on no row (as in bnss-crpc.csv).
  extracted/mapping/<new>-<old>-report.tsv
                                        every pair with its scores and the runner-up, and every
                                        unpaired section; "flag" names what still needs a look.

Usage: python3 scripts/pair_sections.py bns ipc
"""

import csv
import json
import math
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

PARA_MATCH = 0.3  # cosine at which a paragraph is taken to match one of the other Act
SHARE = 0.3  # share of a section's words that makes a pair
WEAK = 0.5  # a pair below this share, on both sides, is flagged
CLOSE = 0.1  # a runner-up within this of the best is flagged
IDF_POWER = 2  # rare words count for more (see Space)
CONTEXT = 0.3  # weight of the whole sections' likeness when choosing a paragraph's match
VERB_ENDINGS = ("ेंगे", "ेगा", "ेगी", "ता", "ती", "ते")
AUXILIARY = {"है", "हैं"}


def reading_order(act: str) -> list[str]:
    chapters = json.loads(Path(f"content/{act}/chapters.json").read_text(encoding="utf-8"))
    return [s for chapter in chapters for s in chapter["sections"]]


def load(act: str) -> dict[str, dict]:
    return {n: json.loads(Path(f"content/{act}/sections/{n}.json").read_text(encoding="utf-8"))
            for n in reading_order(act)}


def words(text: str) -> list[str]:
    """Devanagari words only, with spellings evened out: a nasal consonant + halant before
    another consonant becomes anusvara (दण्ड, दंड → दंड), chandrabindu becomes anusvara, nukta
    goes. Numbers, brackets and amendment marks drop out."""
    text = re.sub(r"[ङञणनम]्(?=[क-ह])", "ं", text).replace("ँ", "ं").replace("़", "")
    return re.findall(r"[\u0900-\u0963\u0971-\u097F]+", text)


def stems(text: str) -> list[str]:
    """Words with the verb endings cut off: the BNS turned the IPC's "जो कोई चोरी करेगा" into
    "जो कोई चोरी करता है", so करेगा, करता and करती all count as कर, and है goes."""
    out = []
    for w in words(text):
        if w in AUXILIARY:
            continue
        for ending in VERB_ENDINGS:
            if w.endswith(ending) and len(w) > len(ending) + 1:
                w = w[: -len(ending)]
                break
        out.append(w)
    return out


def features(text: str) -> Counter:
    w = stems(text)
    return Counter(w) + Counter(zip(w, w[1:]))


def paragraphs(section: dict) -> list[str]:
    return [p for p in [section["title_hi"], *section["text_hi"]] if words(p)]


class Space:
    """TF-IDF vectors over every paragraph of both Acts. The IDF is raised to IDF_POWER, so the
    rare words that name an offence ("चोरी", "जारकर्म") outweigh the punishment clause that
    hundreds of sections share ("… तीन वर्ष तक की हो सकेगी, या जुर्माने से, या दोनों से …")."""

    def __init__(self, units: list[Counter]):
        df = Counter(g for unit in units for g in unit)
        self.idf = {g: math.log(len(units) / n) ** IDF_POWER for g, n in df.items()}

    def vector(self, counts: Counter) -> dict:
        v = {g: n * self.idf.get(g, 0.0) for g, n in counts.items()}
        norm = math.sqrt(sum(x * x for x in v.values())) or 1.0
        return {g: x / norm for g, x in v.items()}


class Index:
    """Cosine of one vector against many, through an inverted index."""

    def __init__(self, vectors: list[dict]):
        self.size = len(vectors)
        self.postings: dict = defaultdict(list)
        for i, v in enumerate(vectors):
            for g, x in v.items():
                self.postings[g].append((i, x))

    def cosines(self, v: dict) -> list[float]:
        out = [0.0] * self.size
        for g, x in v.items():
            for i, y in self.postings.get(g, ()):
                out[i] += x * y
        return out


def compare(new: dict[str, dict], old: dict[str, dict]):
    """Each paragraph of either Act → the most alike paragraph of the other, its words counted
    towards that pair of sections. A paragraph's likeness to another is its cosine, plus
    CONTEXT × the likeness of their two whole sections, which settles between paragraphs that
    are alike only in their boilerplate. It lands only if its own cosine reaches PARA_MATCH.

    Returns (landed, size): landed[(side, n)] counts, for section n of that side, the words that
    landed in each section of the other side; size[(side, n)] is its word count."""
    units = [(side, n, p) for side, sections in (("new", new), ("old", old))
             for n, s in sections.items() for p in paragraphs(s)]
    counts = [features(p) for _, _, p in units]
    space = Space(counts)
    vectors = [space.vector(c) for c in counts]
    sections = {}
    for (side, n, _), c in zip(units, counts):
        sections.setdefault((side, n), Counter()).update(c)
    section_vectors = {key: space.vector(c) for key, c in sections.items()}

    landed: dict[tuple[str, str], Counter] = defaultdict(Counter)
    size: Counter = Counter()
    for side, other in (("new", "old"), ("old", "new")):
        targets = [i for i, u in enumerate(units) if u[0] == other]
        target_index = Index([vectors[i] for i in targets])
        target_sections = [n for n in (old if other == "old" else new)]
        section_index = Index([section_vectors[(other, n)] for n in target_sections])
        section_rank = {n: i for i, n in enumerate(target_sections)}
        context: dict[str, list[float]] = {}
        for i, (s, n, p) in enumerate(units):
            if s != side:
                continue
            size[(side, n)] += len(words(p))
            if n not in context:
                context[n] = section_index.cosines(section_vectors[(side, n)])
            cos = target_index.cosines(vectors[i])
            best = max(range(len(targets)),
                       key=lambda k: cos[k] + CONTEXT * context[n][section_rank[units[targets[k]][1]]])
            if cos[best] >= PARA_MATCH:
                landed[(side, n)][units[targets[best]][1]] += len(words(p))
    return landed, size


def read_decisions(path: Path) -> list[dict]:
    if not path.exists():
        return []
    with path.open(encoding="utf-8") as f:
        return [row for row in csv.DictReader(f) if row["action"].strip()]


def main() -> None:
    new_id, old_id = sys.argv[1:3]
    new, old = load(new_id), load(old_id)
    new_order, old_order = list(new), list(old)
    out_csv = Path(f"content/mapping/{new_id}-{old_id}.csv")
    report = Path(f"extracted/mapping/{new_id}-{old_id}-report.tsv")
    decisions = read_decisions(Path(f"extracted/mapping/{new_id}-{old_id}-decisions.csv"))

    landed, size = compare(new, old)
    old_to_new = {o: landed[("old", o)] for o in old_order}
    new_to_old = {n: landed[("new", n)] for n in new_order}

    def share_old(o: str, n: str) -> float:
        """Share of old section o's words found in new section n."""
        return old_to_new[o][n] / size[("old", o)]

    def share_new(n: str, o: str) -> float:
        """Share of new section n's words that come from old section o."""
        return new_to_old[n][o] / size[("new", n)]

    proposed = {(n, o) for o in old_to_new for n in old_to_new[o] if share_old(o, n) >= SHARE}
    proposed |= {(n, o) for n in new_to_old for o in new_to_old[n] if share_new(n, o) >= SHARE}

    # Hand decisions, applied last.
    pairs = set(proposed)
    settled_new: set[str] = set()
    settled_old: set[str] = set()
    settled_pairs: set[tuple[str, str]] = set()
    for d in decisions:
        n, o, action = d["new"].strip(), d["old"].strip(), d["action"].strip()
        if (n and n not in new) or (o and o not in old):
            sys.exit(f"decision names a section that isn't there: {d}")
        if action == "pair":
            pairs.add((n, o))
            settled_pairs.add((n, o))
        elif action == "unpair":
            pairs.discard((n, o))
            settled_pairs.add((n, o))
        elif action == "ok":
            if (n, o) not in pairs:
                sys.exit(f"'ok' for a pair that isn't proposed: {d}")
            settled_pairs.add((n, o))
        elif action == "new":
            pairs = {p for p in pairs if p[0] != n}
            settled_new.add(n)
        elif action == "dropped":
            pairs = {p for p in pairs if p[1] != o}
            settled_old.add(o)
        else:
            sys.exit(f"unknown action: {d}")

    by_new: dict[str, list[str]] = defaultdict(list)
    by_old: dict[str, list[str]] = defaultdict(list)
    for n, o in pairs:
        by_new[n].append(o)
        by_old[o].append(n)
    rank_new = {n: i for i, n in enumerate(new_order)}
    rank_old = {o: i for i, o in enumerate(old_order)}

    out_csv.parent.mkdir(parents=True, exist_ok=True)
    with out_csv.open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow([new_id, old_id])
        for n in new_order:
            for o in sorted(by_new[n], key=rank_old.get) or [""]:
                writer.writerow([n, o])

    # The report: every pair and every unpaired section, flagged where a look is still needed.
    def runner_up(o: str, n: str) -> tuple[str, float]:
        others = [(m, share_old(o, m)) for m in old_to_new[o] if m != n]
        return max(others, key=lambda t: t[1], default=("", 0.0))

    rows = []
    for n, o in sorted(pairs, key=lambda p: (rank_new[p[0]], rank_old[p[1]])):
        so, sn = share_old(o, n), share_new(n, o)
        other, other_share = runner_up(o, n)
        flag = ""
        if (n, o) not in settled_pairs and n not in settled_new and o not in settled_old:
            if (n, o) not in proposed:
                flag = "ADDED"
            elif max(so, sn) < WEAK:
                flag = "WEAK"
            elif other and other_share >= max(so, CLOSE) - CLOSE and (other, o) not in pairs:
                flag = "CLOSE"
        rows.append([n, o, f"{so:.2f}", f"{sn:.2f}", other, f"{other_share:.2f}", flag,
                     new[n]["title_hi"], old[o]["title_hi"]])
    for n in new_order:
        if not by_new[n]:
            best = max(new_to_old[n].items(), key=lambda t: t[1], default=("", 0))[0]
            rows.append([n, "", "", "", best, f"{share_new(n, best):.2f}" if best else "",
                         "" if n in settled_new else "NEW?", new[n]["title_hi"], ""])
    for o in old_order:
        if not by_old[o]:
            best = max(old_to_new[o].items(), key=lambda t: t[1], default=("", 0))[0]
            rows.append(["", o, "", "", best, f"{share_old(o, best):.2f}" if best else "",
                         "" if o in settled_old else "DROPPED?", "", old[o]["title_hi"]])
    report.parent.mkdir(parents=True, exist_ok=True)
    with report.open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f, delimiter="\t", lineterminator="\n")
        writer.writerow([new_id, old_id, f"share of {old_id}", f"share of {new_id}", "runner-up",
                         "its share", "flag", f"{new_id} title", f"{old_id} title"])
        writer.writerows(rows)

    flags = Counter(r[6] for r in rows if r[6])
    paired_old = sum(1 for o in old_order if by_old[o])
    print(f"{len(pairs)} pairs; {new_id}: {sum(1 for n in new_order if by_new[n])} of {len(new_order)} paired, "
          f"{old_id}: {paired_old} of {len(old_order)} paired; {len(decisions)} decisions")
    print("open flags:", dict(sorted(flags.items())) or "none")
    print(f"→ {out_csv}, report → {report}")


if __name__ == "__main__":
    main()
