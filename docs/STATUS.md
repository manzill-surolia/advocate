# Status: what is done, what is pending

One block per row of the "New IPC vs Old" sheet, then the site itself. ✅ done · 🔄 in progress · ⬜ pending · ⚠️ needs a decision.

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
- ✅ Text rebuilt with OCR. Two models read every page, and every word where they differed was checked against the PDF ([TEXT-PIPELINE.md](TEXT-PIPELINE.md)).
- ✅ All sections split, 534 CrPC and 531 BNSS, with chapters and chapter parts.
- ✅ First Schedule (classification of offences), and the Second Schedule's forms (57 CrPC, 58 BNSS) with form pairing.
- ✅ Section pairing: 524 pairs, from BPRD's correspondence table.
- ✅ Site live: search, dark mode, links to the PDF page, verified badges, `/about/`.
- ✅ The right rail:
  - the counterpart card;
  - "what changed" lines for all 531 BNSS sections and the 10 dropped CrPC sections (`content/mapping/changes.csv`);
  - the AI assistant placeholder.
- ✅ Both rails at 1.5× CCAF's width.
- ⬜ Proofreading by a person: 0 of 534 CrPC and 0 of 531 BNSS sections are in `extracted/<act>/verified.csv`.
- ⬜ Checking the 541 "what changed" lines. They were written by comparing the two Hindi texts, with BPRD's table as a checklist. While writing them:
  - BNSS 242 turned out to be a change that BPRD's table misses: up to five offences of the same kind in a year can be charged together, up from three.
  - These OCR slips in section titles turned up. Fix them through `extracted/bnss/decisions.csv`:

    | Section | On the site now | Should read |
    |---|---|---|
    | BNSS 530 | "पद्धति में विचारण…" | "इलैक्ट्रानिक पद्धति में विचारण…" |
    | BNSS 146 | "में भत्ते परिवर्तन" | "भत्ते में परिवर्तन" |
    | BNSS 155 | "धारा ५54 … मैं असफलता" | "धारा 154 … में असफलता" |
    | CrPC 41D | text ends with a sub-section (2) about sections 109/110 | that sub-section looks like the old §41(2); check against the PDF |
- ⬜ A newer official CrPC Hindi copy. This one is from about 2016, so it lacks:
  - the Criminal Law (Amendment) Act, 2018 (§154, 173(1A), 309, 374, 438(4), 439);
  - the 2019 change to §1(2).

## IPC 1860 → BNS 2023

- ✅ Both PDFs uploaded. IPC is only in `Indian Laws/` so far; BNS is also in `source/bns/`.
- ⬜ IPC text. The PDF's text layer uses the legacy **Kruti Dev** font (`fo"k;` is विषय). A Kruti Dev → Unicode converter can recover it exactly, which is faster and more accurate than OCR. Then check it like the others.
- ⬜ BNS text. Made with "Microsoft Print to PDF", so there is no text layer: OCR, as for BNSS.
- ⬜ Sections, chapters, site pages, proofreading.
- ⬜ Section pairing. Either BPRD's "BNS to IPC" comparison table (same CAPT Bhopal series as the BNSS one; not uploaded yet), or built by comparing the two texts.
- ⬜ `src/lib/data.ts` handles exactly two Acts (`ActId = 'bnss' | 'crpc'`). It has to handle more Acts and pairs before BNS/IPC can go on the site.

## Indian Evidence Act 1872 → BSA 2023

- ✅ Both PDFs uploaded. The 1872 Act is only in `Indian Laws/`.
- ⬜ 1872 text. Same damaged text layer as the CrPC PDF (ि before its consonant, lost glyphs: "म" for "में"), so OCR.
- ⬜ BSA text. No text layer, so OCR.
- ⬜ Sections, site pages, proofreading.
- ⬜ Section pairing: BPRD's "BSA to IEA" table, or built from the two texts.

## CPC 1908: unchanged

- ✅ PDF uploaded (`Indian Laws/`).
- ⬜ Text. Damaged text layer, so OCR.
- ⬜ Sections, and the First Schedule (Orders and Rules), which is most of the Code.
- ⬜ Site pages. With no counterpart, the right rail's card would say "यह कानून बदला नहीं है".

## Special and local laws

- **Motor Vehicles Act, 1988**
  - ✅ PDF uploaded (`Indian Laws/`).
  - ⬜ Text: damaged text layer, so OCR.
  - ⬜ Check that this edition includes the Motor Vehicles (Amendment) Act, 2019.
  - ⬜ Site pages.
- **Income Tax**
  - ⬜ No PDF yet.
  - ⚠️ The sheet's "No change" is out of date. The **Income-tax Act, 2025 replaced the Income-tax Act, 1961 from 1 April 2026**, so it is an old ↔ new pair like the criminal laws.

## Site-wide

- ⬜ **AI assistant backend.** The panel and its plumbing are in place. Still needed:
  - Claude API behind a Cloudflare Worker, with the key kept on the server;
  - answers that cite and link the sections that apply (the panel already renders links);
  - rate limits;
  - a "not legal advice" notice;
  - privacy, since visitors will describe their cases (DPDP Act, 2023);
  - client-side navigation (Astro's `ClientRouter`), so an answer still being written survives a click.
- ⬜ More Acts in the act switcher and the data layer (see BNS/IPC above).
