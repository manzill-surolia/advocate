# Status: what is done, what is pending

This is the project checklist. **Keep it current:**
- every session and every PR updates it (✅ done · 🔄 in progress · ⬜ pending · ⚠️ needs a decision);
- every plan carries a copy of it, showing the state the change will leave.

Where work stands right now (branch, PR, next step) is in [HANDOVER.md](HANDOVER.md).

The official PDFs are in `Indian Laws/`. The five that are also in `source/` are byte-for-byte the same files, so git stores them once.

| Old law | New law | On the site |
|---|---|---|
| भारतीय दंड संहिता, 1860 (IPC) | भारतीय न्याय संहिता, 2023 (BNS) | ⬜ |
| दंड प्रक्रिया संहिता, 1973 (CrPC) | भारतीय नागरिक सुरक्षा संहिता, 2023 (BNSS) | ✅ |
| भारतीय साक्ष्य अधिनियम, 1872 (IEA) | भारतीय साक्ष्य अधिनियम, 2023 (BSA) | ⬜ |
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
- ⬜ Proofreading: 0 of 534 / 0 of 531 checked by a person.
- ⬜ Checking the 541 change lines. BPRD's table misses BNSS 242 (three → five offences charged together).
- ⬜ A newer official CrPC Hindi copy with the 2018 amendment (§154, 173(1A), 309, 374, 438(4), 439) and the 2019 §1(2) change.

## IPC 1860 → BNS 2023

- ✅ Both PDFs uploaded. IPC is only in `Indian Laws/` so far; BNS is also in `source/bns/`.
- ⬜ IPC text: legacy Kruti Dev font (`fo"k;` = विषय). Convert to Unicode with a font converter rather than OCR, then check.
- ⬜ BNS text: no text layer, so OCR (as for BNSS).
- ⬜ Sections, chapters, site pages, proofreading.
- ⬜ Section pairing: BPRD's "BNS to IPC" comparison table (not uploaded yet), or build it from the two texts.

## Indian Evidence Act 1872 → BSA 2023

- ✅ Both PDFs uploaded. The 1872 Act is only in `Indian Laws/`.
- ⬜ 1872 text: damaged text layer like the CrPC PDF, so OCR.
- ⬜ BSA text: no text layer, so OCR.
- ⬜ Sections, site pages, proofreading.
- ⬜ Pairing: BPRD's "BSA to IEA" table, or build it from the two texts.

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
- ⬜ AI assistant backend:
  - Claude API behind a Cloudflare Worker, key kept server-side;
  - answers that link to sections (the panel already renders links);
  - rate limits;
  - "not legal advice" notice;
  - privacy (DPDP Act, 2023);
  - then in-page navigation (Astro's `ClientRouter`), so an answer still being written survives a click.
- ⬜ `src/lib/data.ts` assumes exactly two Acts (`ActId = 'bnss' | 'crpc'`). It has to handle N Acts before BNS/IPC can go on the site.
